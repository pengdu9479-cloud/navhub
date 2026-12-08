import type { Wallpaper } from '../types';
import { wallpaperBackground } from '../wallpapers';

export function WallpaperLayer({ wallpaper }: { wallpaper: Wallpaper }) {
  const background = wallpaperBackground(wallpaper);
  return (
    <>
      <div
        className={`wallpaper-layer ${wallpaper.type === 'none' ? 'is-none' : ''}`}
        style={{ backgroundImage: background }}
        aria-hidden="true"
      />
      <div className="wallpaper-shade" aria-hidden="true" />
    </>
  );
}
