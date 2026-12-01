import { useDaily } from '@/store/dailyStore';

/** Today's challenge, its streak and a one-click way to set it up. */
export function DailyCard({ kind, onPlay }: { kind: 'arcade' | 'puzzle'; onPlay: () => void }) {
  const state = useDaily((s) => s.state);
  const d = useDaily.getState().today();
  const done = useDaily.getState().done();
  const streak = useDaily.getState().streak();
  void state; // re-render when the store changes
  return (
    <section className="daily-card" data-testid="daily-card" data-kind={d.kind} data-done={done}>
      <b>Daily challenge {streak > 0 && <span className="daily-streak" data-testid="daily-streak">🔥 {streak}</span>}</b>
      <p>{d.text}</p>
      {done ? <small className="dim">Done for today ✓ Come back tomorrow.</small> : d.kind === kind ? <button className="btn small on" onClick={onPlay} data-testid="daily-play">Set it up</button> : <small className="dim">Today's challenge is in the {d.kind === 'arcade' ? 'Arcade' : 'Art Puzzles'}.</small>}
    </section>
  );
}
