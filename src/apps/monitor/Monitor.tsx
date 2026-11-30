import { useEffect, useRef, useState } from 'react';
import type { AppProps } from '../AppView';
import { useWindows } from '@/store/windowStore';
import { appById } from '@/data/apps';
import { Icon } from '@/components/Icon';
import { cls, fmtBytes } from '@/services/util';
import { playSfx } from '@/services/sfx';

const N = 60;

function Graph({ data, color, label, value }: { data: number[]; color: string; label: string; value: string }) {
  const pts = data.map((v, i) => `${(i / (N - 1)) * 100},${100 - v}`).join(' ');
  return (
    <figure className="mo-graph">
      <figcaption><span>{label}</span><b>{value}</b></figcaption>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`${label} history`}>
        <polyline points={`0,100 ${pts} 100,100`} fill={color} fillOpacity="0.18" stroke="none" />
        <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        {[25, 50, 75].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="currentColor" strokeOpacity="0.12" vectorEffect="non-scaling-stroke" />)}
      </svg>
    </figure>
  );
}

/** Smooth random walk nudged by how many windows are open. */
function useSimulated(winCount: number) {
  const [state, setState] = useState(() => ({ cpu: Array(N).fill(8), mem: Array(N).fill(28), net: Array(N).fill(4) }));
  const base = useRef(winCount);
  base.current = winCount;
  useEffect(() => {
    const iv = setInterval(() => {
      setState((s) => {
        const next = (arr: number[], target: number, jitter: number) => {
          const last = arr[arr.length - 1];
          const v = Math.max(1, Math.min(98, last + (target - last) * 0.25 + (Math.random() - 0.5) * jitter));
          return [...arr.slice(1), v];
        };
        return {
          cpu: next(s.cpu, 6 + base.current * 7, 14),
          mem: next(s.mem, 26 + base.current * 4, 2),
          net: next(s.net, 3 + base.current * 1.5, 10),
        };
      });
    }, 1000);
    return () => clearInterval(iv);
  }, []);
  return state;
}

export function Monitor(_: AppProps) {
  const windows = useWindows((s) => s.windows);
  const { close, focus, minimize } = useWindows.getState();
  const [tab, setTab] = useState<'overview' | 'tasks' | 'env'>('overview');
  const sim = useSimulated(windows.length);
  const [est, setEst] = useState<{ usage?: number; quota?: number }>({});
  const t0 = useRef(performance.now());
  const [, tick] = useState(0);

  useEffect(() => {
    void navigator.storage?.estimate?.().then(setEst).catch(() => undefined);
    const iv = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(iv);
  }, []);

  const up = Math.floor((performance.now() - t0.current) / 1000);
  const last = (a: number[]) => a[a.length - 1];
  const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;

  return (
    <div className="mo">
      <nav className="st-tabs" role="tablist" aria-label="Monitor sections">
        {(['overview', 'tasks', 'env'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={cls('st-tab', tab === t && 'on')} onClick={() => setTab(t)}>
            {t === 'overview' ? 'Performance' : t === 'tasks' ? `Applications (${windows.length})` : 'Environment'}
          </button>
        ))}
      </nav>
      <div className="mo-body" role="tabpanel">
        {tab === 'overview' && (
          <>
            <div className="mo-sim" role="note">SIMULATED — these graphs are generated for the virtual machine and scale with the number of open windows. They are not real hardware readings.</div>
            <div className="mo-graphs">
              <Graph data={sim.cpu} color="var(--accent)" label="Virtual CPU" value={`${last(sim.cpu).toFixed(0)}%`} />
              <Graph data={sim.mem} color="var(--accent2)" label="Virtual memory" value={`${(last(sim.mem) * 0.39).toFixed(1)} GB / 39 GB`} />
              <Graph data={sim.net} color="#7dffb0" label="Virtual network" value={`${last(sim.net).toFixed(0)} kb/s`} />
            </div>
            <dl className="ar-dl">
              <dt>Session uptime (real)</dt><dd>{Math.floor(up / 60)}m {up % 60}s</dd>
              <dt>Open windows (real)</dt><dd>{windows.length}</dd>
              <dt>Minimised (real)</dt><dd>{windows.filter((w) => w.minimized).length}</dd>
            </dl>
          </>
        )}
        {tab === 'tasks' && (
          <>
            <p className="dim">Live list of open application windows. “End task” closes the window.</p>
            <table className="mo-table">
              <thead><tr><th>Application</th><th>Window</th><th>State</th><th>Size</th><th /></tr></thead>
              <tbody>
                {windows.map((w) => (
                  <tr key={w.id} data-win-row={w.id}>
                    <td><Icon name={appById(w.appId)?.icon ?? 'file'} size={14} /> {appById(w.appId)?.title ?? w.appId}</td>
                    <td>{w.title}</td>
                    <td>{w.minimized ? 'minimised' : w.maximized ? 'maximised' : 'running'}</td>
                    <td className="dim">{Math.round(w.w)}×{Math.round(w.h)}</td>
                    <td className="act">
                      <button className="btn small" onClick={() => focus(w.id)}>Focus</button>
                      <button className="btn small" onClick={() => minimize(w.id)}>Minimise</button>
                      <button className="btn small danger" onClick={() => { playSfx('close'); close(w.id); }}>End task</button>
                    </td>
                  </tr>
                ))}
                {windows.length === 0 && <tr><td colSpan={5} className="dim">No applications running.</td></tr>}
              </tbody>
            </table>
          </>
        )}
        {tab === 'env' && (
          <>
            <p className="dim">Real values reported by your browser (nothing is sent anywhere).</p>
            <dl className="ar-dl">
              <dt>Logical processors</dt><dd>{navigator.hardwareConcurrency ?? 'n/a'}</dd>
              <dt>Device memory</dt><dd>{(navigator as unknown as { deviceMemory?: number }).deviceMemory ? `${(navigator as unknown as { deviceMemory: number }).deviceMemory} GB (approx.)` : 'n/a'}</dd>
              <dt>JS heap in use</dt><dd>{heap ? fmtBytes(heap) : 'n/a (browser does not expose)'}</dd>
              <dt>Browser storage used</dt><dd>{est.usage != null ? `${fmtBytes(est.usage)} of ${fmtBytes(est.quota ?? 0)}` : 'n/a'}</dd>
              <dt>Screen</dt><dd>{screen.width}×{screen.height} @ {window.devicePixelRatio}×</dd>
              <dt>Language / time zone</dt><dd>{navigator.language} · {Intl.DateTimeFormat().resolvedOptions().timeZone}</dd>
              <dt>Network</dt><dd>{navigator.onLine ? 'online' : 'offline'}</dd>
            </dl>
          </>
        )}
      </div>
    </div>
  );
}
