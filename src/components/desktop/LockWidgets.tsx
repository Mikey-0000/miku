import { usePlayer } from '@/store/playerStore';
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
  const { state, weather } = useWeather(on && wantWeather);
  if (!on) return null;
  const cur = tracks.find((t) => t.id === currentId) ?? tracks[0];
  const nextId = upNext(usePlayer.getState().queueIds(), cur?.id ?? '');
  const next = tracks.find((t) => t.id === nextId);
  const pl = usePlayer.getState();
  return (
    <div className="lock-widgets" data-testid="lock-widgets">
      {cur && (
        <section className="lw-card lw-np" aria-label="Now playing">
          <img src={cur.art} alt="" draggable={false} />
          <div className="lw-meta">
            <small className="dim">{playing ? 'NOW PLAYING' : 'PAUSED'}</small>
            <b data-testid="lw-title">{cur.title}</b>
            <small className="dim">{cur.artist}{next ? ` · up next: ${next.title}` : ''}</small>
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
