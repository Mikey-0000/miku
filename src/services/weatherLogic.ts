// Pure weather helpers for the optional lock-screen weather widget (Open-Meteo, WMO weather codes).
export interface Weather {
  tempC: number;
  code: number;
  isDay: boolean;
  label: string;
  icon: string;
  fetchedAt: number;
}

const WMO: Array<[number[], string, string, string]> = [
  [[0], 'Clear', '☀', '☾'],
  [[1, 2], 'Partly cloudy', '⛅', '☁'],
  [[3], 'Overcast', '☁', '☁'],
  [[45, 48], 'Fog', '🌫', '🌫'],
  [[51, 53, 55, 56, 57], 'Drizzle', '🌦', '🌧'],
  [[61, 63, 65, 66, 67, 80, 81, 82], 'Rain', '🌧', '🌧'],
  [[71, 73, 75, 77, 85, 86], 'Snow', '❄', '❄'],
  [[95, 96, 99], 'Thunderstorm', '⛈', '⛈'],
];

export function describeWeather(code: number, isDay: boolean): { label: string; icon: string } {
  const hit = WMO.find(([codes]) => codes.includes(code));
  return hit ? { label: hit[1], icon: isDay ? hit[2] : hit[3] } : { label: 'Unknown', icon: '·' };
}

/** Round to ~11 km so an exact location is never stored or sent. */
export const coarse = (n: number): number => Math.round(n * 10) / 10;

export function weatherUrl(lat: number, lon: number): string {
  return `https://api.open-meteo.com/v1/forecast?latitude=${coarse(lat)}&longitude=${coarse(lon)}&current=temperature_2m,weather_code,is_day`;
}

/** Returns null for anything that is not a valid Open-Meteo "current" payload. */
export function parseWeather(json: unknown, now = Date.now()): Weather | null {
  const cur = (json as { current?: Record<string, unknown> } | null)?.current;
  if (!cur) return null;
  const tempC = Number(cur.temperature_2m);
  const code = Number(cur.weather_code);
  if (!Number.isFinite(tempC) || !Number.isFinite(code) || cur.temperature_2m === null || cur.weather_code === null) return null;
  const isDay = Number(cur.is_day) === 1;
  return { tempC, code, isDay, ...describeWeather(code, isDay), fetchedAt: now };
}

export const fmtTemp = (c: number, fahrenheit = false): string => (fahrenheit ? `${Math.round((c * 9) / 5 + 32)}°F` : `${Math.round(c)}°C`);
export const isFresh = (w: Weather | null, now = Date.now(), maxAgeMs = 30 * 60 * 1000): boolean => !!w && now - w.fetchedAt < maxAgeMs;

/** The track that plays after `currentId` in the queue (wraps around), or null if the queue has fewer than two tracks. */
export function upNext(ids: string[], currentId: string): string | null {
  if (ids.length < 2) return null;
  const i = ids.indexOf(currentId);
  return ids[(i + 1) % ids.length] ?? null;
}
