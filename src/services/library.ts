// Track library: bundled original demo tracks + user-imported audio stored in IndexedDB.
import { readMp4Tags } from './mp4Tags';
import { DEMO_TRACKS, demoTrackUrl, trackDuration } from './synth';
import { albumArt } from './art';
import { readId3 } from './id3';
import { idbAll, idbDelete, idbGet, idbSet } from './idb';
import { uid } from './util';

export interface TrackMeta {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  source: 'demo' | 'import';
  art: string;
  bpm?: number;
  chartStartBeat?: number;
}

interface StoredTrack {
  meta: TrackMeta;
  blob: Blob;
}

/** 'auto' hides the built-in synthesised demos as soon as you have imported music of your own. */
export type DemoMode = 'auto' | 'on' | 'off';
export const composeLibrary = (demos: TrackMeta[], imported: TrackMeta[], mode: DemoMode): TrackMeta[] =>
  mode === 'on' || (mode === 'auto' && imported.length === 0) ? [...demos, ...imported] : imported.length ? imported : demos;

export const demoTracks = (): TrackMeta[] =>
  DEMO_TRACKS.map((d) => ({
    id: d.id,
    title: d.title,
    artist: d.artist,
    album: d.album,
    duration: trackDuration(d),
    source: 'demo' as const,
    art: albumArt(d.title),
    bpm: d.bpm,
    chartStartBeat: d.chartStartBeat,
  }));

export async function loadImported(): Promise<TrackMeta[]> {
  const all = await idbAll<StoredTrack>('tracks');
  return all.map((e) => e.value.meta).sort((a, b) => a.title.localeCompare(b.title));
}

const objectUrls = new Map<string, string>();

export async function resolveTrackUrl(track: TrackMeta): Promise<string | null> {
  if (track.source === 'demo') {
    const spec = DEMO_TRACKS.find((d) => d.id === track.id);
    return spec ? demoTrackUrl(spec) : null;
  }
  const hit = objectUrls.get(track.id);
  if (hit) return hit;
  const stored = await idbGet<StoredTrack>('tracks', track.id);
  if (!stored) return null;
  const url = URL.createObjectURL(stored.blob);
  objectUrls.set(track.id, url);
  return url;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

function probeDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const a = new Audio();
    a.preload = 'metadata';
    const done = (d: number) => {
      a.removeAttribute('src');
      resolve(isFinite(d) ? d : 0);
    };
    a.onloadedmetadata = () => done(a.duration);
    a.onerror = () => done(0);
    a.src = url;
    setTimeout(() => done(0), 4000);
  });
}

export async function importAudioFile(file: File): Promise<TrackMeta | null> {
  if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/i.test(file.name)) return null;
  const base = file.name.replace(/\.[^.]+$/, '');
  let title = base;
  let artist = 'Unknown artist';
  let album = 'Imported';
  let art = '';
  try {
    if (/\.(m4a|mp4|aac)$/i.test(file.name) || file.type === 'audio/mp4' || file.type === 'audio/x-m4a') {
      const tags = readMp4Tags(new Uint8Array(await file.slice(0, 80_000_000).arrayBuffer()));
      title = tags.title || title;
      artist = tags.artist || artist;
      album = tags.album || album;
      if (tags.picture) art = await blobToDataUrl(new Blob([tags.picture.data.slice().buffer as ArrayBuffer], { type: tags.picture.mime }));
    } else if (/mp3$/i.test(file.name) || file.type === 'audio/mpeg') {
      const head = new Uint8Array(await file.slice(0, 1_500_000).arrayBuffer());
      const tags = readId3(head);
      title = tags.title || title;
      artist = tags.artist || artist;
      album = tags.album || album;
      if (tags.picture) art = await blobToDataUrl(new Blob([tags.picture.data.slice().buffer as ArrayBuffer], { type: tags.picture.mime }));
    }
  } catch {
    /* tags are optional */
  }
  const url = URL.createObjectURL(file);
  const duration = await probeDuration(url);
  URL.revokeObjectURL(url);
  const meta: TrackMeta = {
    id: uid('trk'),
    title,
    artist,
    album,
    duration,
    source: 'import',
    art: art || albumArt(title),
  };
  await idbSet('tracks', meta.id, { meta, blob: file } satisfies StoredTrack);
  return meta;
}

export async function deleteImported(id: string): Promise<void> {
  await idbDelete('tracks', id);
  const u = objectUrls.get(id);
  if (u) URL.revokeObjectURL(u);
  objectUrls.delete(id);
}
