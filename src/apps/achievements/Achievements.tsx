import type { AppProps } from '../AppView';
import { ACHIEVEMENTS } from '@/data/achievements';
import { WALLPAPERS } from '@/data/catalog';
import { useAch } from '@/store/achStore';
import { Icon } from '@/components/Icon';
import { cls } from '@/services/util';

export function Achievements(_: AppProps) {
  const { stats, unlocked, external } = useAch();
  const snap = { stats, ...external };
  const total = ACHIEVEMENTS.length;
  const got = unlocked.length;
  return (
    <div className="ach" data-testid="achievements">
      <div className="ach-head">
        <div className="ach-ring" role="img" aria-label={`${got} of ${total} achievements`}>
          <svg viewBox="0 0 36 36" width="64" height="64">
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--line-soft)" strokeWidth="3" />
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--accent)" strokeWidth="3" strokeDasharray={`${(got / total) * 97.4} 97.4`} transform="rotate(-90 18 18)" strokeLinecap="round" />
          </svg>
          <b>{Math.round((got / total) * 100)}%</b>
        </div>
        <div>
          <h2>Achievements <span className="jp dim">実績</span></h2>
          <p className="dim">{got} of {total} unlocked · secrets, high scores and exploring all count.</p>
        </div>
      </div>
      <ul className="ach-grid">
        {ACHIEVEMENTS.map((a) => {
          const done = unlocked.includes(a.id);
          const pr = a.progress?.(snap);
          const reward = a.reward ? WALLPAPERS.find((w) => w.id === a.reward) : undefined;
          return (
            <li key={a.id} className={cls('ach-card', done && 'done')} data-ach={a.id} data-done={done}>
              <div className="ach-ico"><Icon name={done ? 'star' : 'lock'} size={22} /></div>
              <div className="ach-txt">
                <b>{a.title} <small className="jp dim">{a.jp}</small></b>
                <span className="dim">{a.desc}</span>
                {pr && !done && (
                  <span className="ach-bar" aria-label={`${pr[0]} of ${pr[1]}`}><i style={{ width: `${(pr[0] / pr[1]) * 100}%` }} /><small>{pr[0]}/{pr[1]}</small></span>
                )}
                {reward && <em className="ach-reward">🎁 {reward.name} wallpaper</em>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
