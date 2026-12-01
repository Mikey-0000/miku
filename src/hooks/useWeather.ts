// Optional weather for the lock screen. Opt-in: needs the browser's location permission and talks to open-meteo.com.
import { useEffect, useState } from 'react';
import { loadJSON, saveJSON } from '@/services/storage';
import { isFresh, parseWeather, weatherUrl, coarse, type Weather } from '@/services/weatherLogic';

const KEY = 'miku-os:weather:v1';
interface Cache {
  w: Weather | null;
  lat?: number;
  lon?: number;
}
export type WeatherState = 'off' | 'loading' | 'ok' | 'denied' | 'error';

export function useWeather(enabled: boolean): { state: WeatherState; weather: Weather | null } {
  const [weather, setWeather] = useState<Weather | null>(() => loadJSON<Cache>(KEY, { w: null }).w);
  const [state, setState] = useState<WeatherState>(enabled ? 'loading' : 'off');

  useEffect(() => {
    if (!enabled) return setState('off');
    const cache = loadJSON<Cache>(KEY, { w: null });
    if (isFresh(cache.w)) {
      setWeather(cache.w);
      return setState('ok');
    }
    let dead = false;
    setState('loading');
    const fetchFor = async (lat: number, lon: number) => {
      try {
        const r = await fetch(weatherUrl(lat, lon));
        const w = r.ok ? parseWeather(await r.json()) : null;
        if (dead) return;
        if (!w) return setState('error');
        saveJSON(KEY, { w, lat: coarse(lat), lon: coarse(lon) } satisfies Cache);
        setWeather(w);
        setState('ok');
      } catch {
        if (!dead) setState(cache.w ? 'ok' : 'error'); // offline: keep showing the last reading
      }
    };
    if (cache.lat !== undefined && cache.lon !== undefined) void fetchFor(cache.lat, cache.lon);
    else if (!navigator.geolocation) setState('error');
    else navigator.geolocation.getCurrentPosition((p) => void fetchFor(p.coords.latitude, p.coords.longitude), () => !dead && setState('denied'), { timeout: 8000, maximumAge: 3_600_000 });
    return () => {
      dead = true;
    };
  }, [enabled]);

  return { state, weather };
}
