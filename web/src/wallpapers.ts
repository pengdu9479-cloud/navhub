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
    name: '晨光',
    css: 'radial-gradient(1100px 760px at 9% 6%, rgba(255, 198, 152, 0.95) 0%, rgba(255, 198, 152, 0) 58%), radial-gradient(900px 720px at 88% 12%, rgba(198, 180, 238, 0.9) 0%, rgba(198, 180, 238, 0) 55%), radial-gradient(1000px 820px at 72% 96%, rgba(128, 208, 190, 0.9) 0%, rgba(128, 208, 190, 0) 58%), linear-gradient(135deg, #f8ede1 0%, #eee3ee 48%, #dcece7 100%)',
    thumb: 'linear-gradient(135deg, #f8c9a4 0%, #d9c6f0 55%, #9fd8cb 100%)',
    tone: 'light',
  },
  {
    id: 'ocean',
    name: '深海',
    css: 'radial-gradient(1000px 760px at 14% 8%, rgba(58, 140, 164, 0.95) 0%, rgba(58, 140, 164, 0) 60%), radial-gradient(900px 700px at 86% 20%, rgba(22, 56, 92, 0.95) 0%, rgba(22, 56, 92, 0) 58%), radial-gradient(1100px 900px at 68% 100%, rgba(14, 110, 104, 0.95) 0%, rgba(14, 110, 104, 0) 56%), linear-gradient(150deg, #081826 0%, #0f3346 52%, #0a3d40 100%)',
    thumb: 'linear-gradient(135deg, #2f7f9e 0%, #12394f 58%, #0f766e 100%)',
    tone: 'dark',
  },
  {
    id: 'dusk',
    name: '晚霞',
    css: 'radial-gradient(1000px 720px at 12% 16%, rgba(255, 170, 120, 0.95) 0%, rgba(255, 170, 120, 0) 58%), radial-gradient(900px 680px at 84% 10%, rgba(196, 96, 140, 0.9) 0%, rgba(196, 96, 140, 0) 56%), radial-gradient(1100px 900px at 70% 100%, rgba(96, 80, 160, 0.95) 0%, rgba(96, 80, 160, 0) 60%), linear-gradient(160deg, #241d38 0%, #523451 45%, #a35f55 100%)',
    thumb: 'linear-gradient(135deg, #ffb27a 0%, #c86b98 48%, #6b5aa6 100%)',
    tone: 'dark',
  },
  {
    id: 'forest',
    name: '苔原',
    css: 'radial-gradient(1000px 760px at 12% 8%, rgba(176, 204, 160, 0.95) 0%, rgba(176, 204, 160, 0) 58%), radial-gradient(900px 700px at 88% 16%, rgba(70, 112, 88, 0.9) 0%, rgba(70, 112, 88, 0) 56%), radial-gradient(1100px 900px at 64% 100%, rgba(36, 78, 60, 0.95) 0%, rgba(36, 78, 60, 0) 58%), linear-gradient(145deg, #e4ebda 0%, #8fab8c 46%, #2f5a48 100%)',
    thumb: 'linear-gradient(135deg, #b9d2a8 0%, #6f9478 52%, #335f4c 100%)',
    tone: 'light',
  },
  {
    id: 'sand',
    name: '沙丘',
    css: 'radial-gradient(1000px 760px at 14% 10%, rgba(248, 220, 186, 0.95) 0%, rgba(248, 220, 186, 0) 58%), radial-gradient(900px 700px at 86% 16%, rgba(226, 176, 146, 0.95) 0%, rgba(226, 176, 146, 0) 56%), radial-gradient(1100px 900px at 70% 100%, rgba(196, 146, 112, 0.95) 0%, rgba(196, 146, 112, 0) 60%), linear-gradient(140deg, #fbf1e3 0%, #eed7c0 50%, #d3a87f 100%)',
    thumb: 'linear-gradient(135deg, #f7e3c8 0%, #e8bf9f 55%, #cfa27d 100%)',
    tone: 'light',
  },
  {
    id: 'midnight',
    name: '午夜',
    css: 'radial-gradient(900px 700px at 16% 10%, rgba(60, 72, 120, 0.95) 0%, rgba(60, 72, 120, 0) 60%), radial-gradient(900px 680px at 86% 14%, rgba(74, 46, 96, 0.95) 0%, rgba(74, 46, 96, 0) 56%), radial-gradient(1100px 900px at 66% 100%, rgba(14, 54, 72, 0.95) 0%, rgba(14, 54, 72, 0) 58%), linear-gradient(150deg, #080b12 0%, #161c30 55%, #0a242c 100%)',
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
