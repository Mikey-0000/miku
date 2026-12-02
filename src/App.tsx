import { useCallback, useEffect, useState } from 'react';
import { useSystem } from '@/store/systemStore';
import { useFs } from '@/store/fsStore';
import { usePlayer } from '@/store/playerStore';
import { useWindows } from '@/store/windowStore';
import { useSystemEffects, useViewportFit } from '@/hooks/useSystemEffects';
import { useShortcuts } from '@/hooks/useShortcuts';
import { useReactive } from '@/hooks/useReactive';
import { useAchievements } from '@/hooks/useAchievements';
import { useSankuTime } from '@/hooks/useSankuTime';
import { StageMode } from '@/components/desktop/StageMode';
import { Boot, LockScreen, PowerOn, Shutdown } from '@/components/desktop/BootFlow';
import { PhoneShell } from '@/components/desktop/PhoneShell';
import { useIsPhone } from '@/hooks/usePhone';
import { Desktop } from '@/components/desktop/Desktop';
import { Taskbar, NotificationCenter } from '@/components/desktop/Taskbar';
import { Tour, useAutoTour } from '@/components/desktop/Tour';
import { CommandPalette } from '@/components/desktop/CommandPalette';
import { SeasonOverlay } from '@/components/desktop/SeasonOverlay';
import { useBackgroundJobs } from '@/hooks/useBackgroundJobs';
import { useDayStart } from '@/hooks/useDayStart';
import { ToyLayer } from '@/components/desktop/ToyLayer';
import { MiniMiku } from '@/components/desktop/MiniMiku';
import { StartMenu } from '@/components/desktop/StartMenu';
import { ContextMenu } from '@/components/desktop/ContextMenu';
import { TaskView } from '@/components/desktop/TaskView';
import { Toasts } from '@/components/desktop/Toasts';
import { Overlays } from '@/components/desktop/Overlays';
import { ShortcutsSheet } from '@/components/desktop/ShortcutsSheet';

export function App() {
  const phase = useSystem((s) => s.phase);
  const startOpen = useSystem((s) => s.startOpen);
  const crt = useSystem((s) => s.settings.crt);
  const shortcuts = useSystem((s) => s.showShortcuts);
  const [notifOpen, setNotifOpen] = useState(false);
  const phone = useIsPhone();

  useAutoTour(phase === 'desktop');
  useDayStart(phase === 'desktop');
  useBackgroundJobs(phase === 'desktop');
  useSystemEffects();
  useEffect(() => {
    document.documentElement.dataset.phone = String(phone);
  }, [phone]);
  useShortcuts(phase === 'desktop');
  useReactive();
  useAchievements(phase === 'desktop');
  useSankuTime(phase === 'desktop');
  useViewportFit(useCallback(() => useWindows.getState().fit(), []));

  useEffect(() => {
    void useFs.getState().hydrate();
    void usePlayer.getState().init();
  }, []);

  // Block the native browser context menu everywhere inside the OS.
  useEffect(() => {
    const h = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('input, textarea')) e.preventDefault();
    };
    window.addEventListener('contextmenu', h);
    return () => window.removeEventListener('contextmenu', h);
  }, []);

  return (
    <>
      {phase === 'poweroff' && <PowerOn />}
      {phase === 'boot' && <Boot />}
      {phase === 'lock' && <LockScreen />}
      {phase === 'shutdown' && <Shutdown />}
      {phase === 'desktop' && <SeasonOverlay />}
      {phase === 'desktop' && phone && <PhoneShell />}
      {phase === 'desktop' && !phone && (
        <>
          <Desktop />
          <TaskView />
          <Taskbar notifOpen={notifOpen} setNotifOpen={setNotifOpen} />
          {startOpen && <StartMenu />}
          {notifOpen && <NotificationCenter onClose={() => setNotifOpen(false)} />}
          <ToyLayer />
          <MiniMiku />
          <Overlays />
        </>
      )}
      {shortcuts && phase === 'desktop' && <ShortcutsSheet />}
      {phase === 'desktop' && <CommandPalette />}
      {phase === 'desktop' && <Tour />}
      <StageMode />
      <Toasts />
      <ContextMenu />
      {crt && <div className="crt" aria-hidden="true" />}
    </>
  );
}
