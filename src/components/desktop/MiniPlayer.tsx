import { usePlayer } from '@/store/playerStore';
import { Icon } from '@/components/Icon';
import { launch } from '@/services/launch';

/** Taskbar mini player: previous / play-pause / next and the current track title. */
export function MiniPlayer() {
  const { tracks, currentId, playing, time, duration } = usePlayer((s) => ({ tracks: s.tracks, currentId: s.currentId, playing: s.playing, time: s.time, duration: s.duration }));
  const track = tracks.find((t) => t.id === currentId);
  const pct = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;
  const play = () => {
    const st = usePlayer.getState();
    if (!st.currentId && st.tracks[0]) void st.playTrack(st.tracks[0].id);
    else void st.toggle();
  };
  return (
    <div className="mini-player" role="group" aria-label="Mini player">
      <button className="mp-btn" onClick={() => void usePlayer.getState().prev()} aria-label="Previous track"><Icon name="prev" size={14} /></button>
      <button className="mp-btn mp-play" onClick={play} aria-label={playing ? 'Pause' : 'Play'} data-testid="mini-play"><Icon name={playing ? 'pause' : 'play'} size={14} /></button>
      <button className="mp-btn" onClick={() => void usePlayer.getState().next()} aria-label="Next track"><Icon name="next" size={14} /></button>
      <button className="mp-title" onClick={() => launch('player')} title="Open Player" data-testid="mini-title">
        <span>{track ? track.title : 'No track'}</span>
        <i style={{ width: `${pct}%` }} />
      </button>
    </div>
  );
}
