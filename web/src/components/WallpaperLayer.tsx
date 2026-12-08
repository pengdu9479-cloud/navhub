import { useEffect } from 'react';
import type { Wallpaper } from '../types';
import { WALLPAPERS, wallpaperBackground } from '../wallpapers';

export function WallpaperLayer({ wallpaper }: { wallpaper: Wallpaper }) {
  const background = wallpaperBackground(wallpaper);

  useEffect(() => {
    const root = document.documentElement;
    const preset = wallpaper.type === 'preset' ? WALLPAPERS.find((item) => item.id === wallpaper.value) : undefined;

    if (wallpaper.type === 'none') {
      root.dataset.wallpaperTone = 'light';
      return;
    }
    if (preset) {
      root.dataset.wallpaperTone = preset.tone;
      return;
    }
    if (wallpaper.type !== 'custom') return;

    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 20;
        const context = canvas.getContext('2d');
        if (!context) return;
        context.drawImage(image, 0, 0, 32, 20);
        const { data } = context.getImageData(0, 0, 32, 20);
        let luminance = 0;
        for (let index = 0; index < data.length; index += 4) {
          luminance += 0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2];
        }
        root.dataset.wallpaperTone = luminance / (data.length / 4) < 128 ? 'dark' : 'light';
      } catch {
        root.dataset.wallpaperTone = 'light';
      }
    };
    image.src = wallpaper.value;
    return () => {
      cancelled = true;
    };
  }, [wallpaper]);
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
