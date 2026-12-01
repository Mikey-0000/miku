import { useEffect, useState } from 'react';
import { useSystem } from '@/store/systemStore';
import { isPhoneEnv, type PhoneEnv } from '@/services/phoneLogic';

const read = (): PhoneEnv => ({
  width: typeof window === 'undefined' ? 1280 : window.innerWidth,
  coarse: typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches,
});

/** True while the phone layout (launcher + full-screen apps) is active. */
export function useIsPhone(): boolean {
  const mode = useSystem((s) => s.settings.phoneMode);
  const [env, setEnv] = useState(read);
  useEffect(() => {
    const on = () => setEnv(read());
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    return () => {
      window.removeEventListener('resize', on);
      window.removeEventListener('orientationchange', on);
    };
  }, []);
  return isPhoneEnv(mode, env);
}
