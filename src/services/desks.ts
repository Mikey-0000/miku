// Per-desktop wallpaper helpers (desk 0 uses the global wallpaper setting).
import { useSystem } from '@/store/systemStore';
import { useWindows } from '@/store/windowStore';

export function wallpaperFor(settings: { wallpaper: string; deskWallpapers: Record<string, string> }, desk: number): string {
  return desk === 0 ? settings.wallpaper : settings.deskWallpapers[String(desk)] ?? settings.wallpaper;
}

/** Set the wallpaper of the desktop you are currently on. */
export function setWallpaperHere(id: string): void {
  const { desk } = useWindows.getState();
  const sys = useSystem.getState();
  if (desk === 0) sys.setSetting('wallpaper', id);
  else sys.setSetting('deskWallpapers', { ...sys.settings.deskWallpapers, [String(desk)]: id });
}
