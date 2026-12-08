export interface WallpaperPreset {
  id: string;
  name: string;
  css: string;
  thumb: string;
  tone: 'light' | 'dark';
}

export const WALLPAPERS: WallpaperPreset[] = [
  {
    id: 'sonoma',
    name: '索诺玛',
    css: 'radial-gradient(1200px 820px at 12% 8%, #f8c9a4 0%, rgba(248,201,164,0) 62%), radial-gradient(900px 760px at 86% 10%, #c9b9f0 0%, rgba(201,185,240,0) 58%), radial-gradient(1100px 900px at 72% 95%, #8fd6c6 0%, rgba(143,214,198,0) 60%), linear-gradient(135deg, #f9ecdd 0%, #e9e2f2 52%, #d7ecea 100%)',
    thumb: 'linear-gradient(135deg, #f8c9a4 0%, #d9c6f0 55%, #9fd8cb 100%)',
    tone: 'light',
  },
  {
    id: 'ocean',
    name: '深海',
    css: 'radial-gradient(1000px 760px at 18% 10%, #2f7f9e 0%, rgba(47,127,158,0) 62%), radial-gradient(900px 700px at 82% 18%, #193d63 0%, rgba(25,61,99,0) 58%), radial-gradient(1100px 900px at 65% 100%, #0f766e 0%, rgba(15,118,110,0) 55%), linear-gradient(150deg, #0b1f33 0%, #12394f 50%, #0c4a4f 100%)',
    thumb: 'linear-gradient(135deg, #2f7f9e 0%, #12394f 58%, #0f766e 100%)',
    tone: 'dark',
  },
  {
    id: 'dusk',
    name: '暮色',
    css: 'radial-gradient(1000px 720px at 15% 18%, #ffb27a 0%, rgba(255,178,122,0) 60%), radial-gradient(900px 680px at 82% 12%, #c86b98 0%, rgba(200,107,152,0) 58%), radial-gradient(1100px 900px at 70% 100%, #6b5aa6 0%, rgba(107,90,166,0) 62%), linear-gradient(160deg, #2a2440 0%, #5b3a5e 52%, #b96a63 100%)',
    thumb: 'linear-gradient(135deg, #ffb27a 0%, #c86b98 48%, #6b5aa6 100%)',
    tone: 'dark',
  },
  {
    id: 'forest',
    name: '林间',
    css: 'radial-gradient(1000px 760px at 14% 10%, #a8c79b 0%, rgba(168,199,155,0) 60%), radial-gradient(900px 700px at 86% 16%, #4e7a5e 0%, rgba(78,122,94,0) 58%), radial-gradient(1100px 900px at 62% 100%, #2f5d4a 0%, rgba(47,93,74,0) 60%), linear-gradient(145deg, #dfe8d6 0%, #89a98a 48%, #335f4c 100%)',
    thumb: 'linear-gradient(135deg, #b9d2a8 0%, #6f9478 52%, #335f4c 100%)',
    tone: 'light',
  },
  {
    id: 'sand',
    name: '暖沙',
    css: 'radial-gradient(1000px 760px at 16% 12%, #f3d9b8 0%, rgba(243,217,184,0) 60%), radial-gradient(900px 700px at 84% 18%, #e4b49a 0%, rgba(228,180,154,0) 58%), radial-gradient(1100px 900px at 68% 100%, #cfa27d 0%, rgba(207,162,125,0) 62%), linear-gradient(140deg, #faf0e2 0%, #efd9c4 50%, #d9b08c 100%)',
    thumb: 'linear-gradient(135deg, #f7e3c8 0%, #e8bf9f 55%, #cfa27d 100%)',
    tone: 'light',
  },
  {
    id: 'midnight',
    name: '午夜',
    css: 'radial-gradient(900px 700px at 18% 12%, #3d4a7a 0%, rgba(61,74,122,0) 62%), radial-gradient(900px 680px at 84% 14%, #4a2f5e 0%, rgba(74,47,94,0) 58%), radial-gradient(1100px 900px at 66% 100%, #123b4f 0%, rgba(18,59,79,0) 60%), linear-gradient(150deg, #0b0e18 0%, #1a2038 55%, #0d2a33 100%)',
    thumb: 'linear-gradient(135deg, #3d4a7a 0%, #1a2038 55%, #0d2a33 100%)',
    tone: 'dark',
  },
];

export function wallpaperBackground(wallpaper: { type: string; value: string }): string {
  if (wallpaper.type === 'custom') return `url("${wallpaper.value}")`;
  if (wallpaper.type === 'preset') {
    return WALLPAPERS.find((preset) => preset.id === wallpaper.value)?.css ?? WALLPAPERS[0].css;
  }
  return 'none';
}
