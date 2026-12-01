import { useEffect, useState } from 'react';
import { useSeason } from '@/hooks/useSeason';
import { usePlayer } from '@/store/playerStore';
import { loadLyrics } from '@/services/lyrics';
import { activeLine, type LrcLine } from '@/services/lrc';
import { useSystem } from '@/store/systemStore';
import { useWeather } from '@/hooks/useWeather';
import { fmtTemp, upNext } from '@/services/weatherLogic';
import { Icon } from '@/components/Icon';

/** Now-playing card, up-next and (opt-in) weather shown under the clock on the lock screen. */
export function LockWidgets() {
  const on = useSystem((s) => s.settings.lockWidgets);
  const wantWeather = useSystem((s) => s.settings.lockWeather);
  const tracks = usePlayer((s) => s.tracks);
  const currentId = usePlayer((s) => s.currentId);
  const playing = usePlayer((s) => s.playing);
  const time = usePlayer((s) => s.time);
  const season = useSeason();
  const { state, weather } = useWeather(on && wantWeather);
  const cur = tracks.find((t) => t.id === currentId) ?? tracks[0];
  const [lines, setLines] = useState<LrcLine[]>([]);
  useEffect(() => {
    let alive = true;
    setLines([]);
    if (cur?.id) void loadLyrics(cur.id).then((l) => alive && setLines(l?.lines ?? []));
    return () => { alive = false; };
  }, [cur?.id]);
  if (!on) return null;
  const li = playing ? activeLine(lines, time) : -1;
  const lyric = li >= 0 ? lines[li].text : '';
  const nextId = upNext(usePlayer.getState().queueIds(), cur?.id ?? '');
  const next = tracks.find((t) => t.id === nextId);
  const pl = usePlayer.getState();
  return (
    <div className="lock-widgets" data-testid="lock-widgets">
      {season.chip && <section className="lw-card lw-season" data-testid="lock-season" aria-label="Seasonal event"><b>{season.chip}</b></section>}
      {cur && (
        <section className="lw-card lw-np" aria-label="Now playing">
          <img src={cur.art} alt="" draggable={false} />
          <div className="lw-meta">
            <small className="dim">{playing ? 'NOW PLAYING' : 'PAUSED'}</small>
            <b data-testid="lw-title">{cur.title}</b>
            <small className="dim">{cur.artist}{next ? ` · up next: ${next.title}` : ''}</small>
            {lyric && <small className="lw-lyric" data-testid="lw-lyric" aria-live="off">♪ {lyric}</small>}
          </div>
          <div className="lw-ctl">
            <button className="mp-btn" aria-label={playing ? 'Pause' : 'Play'} onClick={() => void pl.toggle()} data-testid="lw-play"><Icon name={playing ? 'pause' : 'play'} size={16} /></button>
            <button className="mp-btn" aria-label="Next track" onClick={() => void pl.next()}><Icon name="next" size={16} /></button>
          </div>
        </section>
      )}
      {wantWeather && (
        <section className="lw-card lw-wx" aria-label="Weather" data-testid="lw-weather">
          {weather && state !== 'denied' ? (
            <>
              <span className="lw-ico" aria-hidden="true">{weather.icon}</span>
              <div className="lw-meta">
                <b>{fmtTemp(weather.tempC)}</b>
                <small className="dim">{weather.label}</small>
              </div>
            </>
          ) : (
            <small className="dim">{state === 'loading' ? 'Fetching weather…' : state === 'denied' ? 'Location permission denied — weather is off.' : 'Weather unavailable.'}</small>
          )}
        </section>
      )}
    </div>
  );
}
