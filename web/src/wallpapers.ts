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
    name: '晨雾',
    css: 'radial-gradient(1000px 760px at 12% 6%, rgba(255, 255, 255, 0.6) 0%, rgba(255, 255, 255, 0) 60%), radial-gradient(900px 700px at 86% 12%, rgba(198, 181, 158, 0.55) 0%, rgba(212, 197, 176, 0) 58%), radial-gradient(1000px 800px at 70% 100%, rgba(214, 197, 175, 0.55) 0%, rgba(226, 211, 190, 0) 60%), linear-gradient(145deg, #f5ecdf 0%, #ebdfd0 55%, #e1d4c2 100%)',
    thumb: 'linear-gradient(135deg, #f5ecdf 0%, #ebdfd0 55%, #e1d4c2 100%)',
    tone: 'light',
  },
  {
    id: 'ocean',
    name: '深海',
    css: 'radial-gradient(1000px 760px at 15% 10%, rgba(92, 118, 124, 0.55) 0%, rgba(92, 118, 124, 0) 60%), radial-gradient(900px 700px at 85% 20%, rgba(52, 70, 78, 0.6) 0%, rgba(52, 70, 78, 0) 58%), linear-gradient(155deg, #141b1f 0%, #1d292e 52%, #27363b 100%)',
    thumb: 'linear-gradient(135deg, #1d292e 0%, #27363b 100%)',
    tone: 'dark',
  },
  {
    id: 'dusk',
    name: '晚照',
    css: 'radial-gradient(1000px 760px at 12% 12%, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0) 58%), radial-gradient(900px 700px at 85% 18%, rgba(206, 174, 163, 0.55) 0%, rgba(214, 184, 174, 0) 56%), linear-gradient(145deg, #f5ece6 0%, #e9d9d1 55%, #dcc6bc 100%)',
    thumb: 'linear-gradient(135deg, #f5ece6 0%, #e9d9d1 55%, #dcc6bc 100%)',
    tone: 'light',
  },
  {
    id: 'forest',
    name: '苔原',
    css: 'radial-gradient(1000px 760px at 15% 10%, rgba(255, 255, 255, 0.5) 0%, rgba(255, 255, 255, 0) 58%), radial-gradient(900px 700px at 85% 18%, rgba(170, 186, 158, 0.55) 0%, rgba(178, 192, 168, 0) 56%), linear-gradient(145deg, #eff1e8 0%, #e0e5d6 55%, #cdd6c2 100%)',
    thumb: 'linear-gradient(135deg, #eff1e8 0%, #e0e5d6 55%, #cdd6c2 100%)',
    tone: 'light',
  },
  {
    id: 'sand',
    name: '沙丘',
    css: 'radial-gradient(1000px 760px at 14% 10%, rgba(255, 255, 255, 0.5) 0%, rgba(255, 255, 255, 0) 58%), radial-gradient(900px 700px at 86% 16%, rgba(206, 180, 144, 0.55) 0%, rgba(214, 190, 156, 0) 56%), linear-gradient(140deg, #f8f0e2 0%, #ecddc8 55%, #dfcaae 100%)',
    thumb: 'linear-gradient(135deg, #f8f0e2 0%, #ecddc8 55%, #dfcaae 100%)',
    tone: 'light',
  },
  {
    id: 'midnight',
    name: '午夜',
    css: 'radial-gradient(900px 700px at 16% 10%, rgba(74, 80, 92, 0.5) 0%, rgba(74, 80, 92, 0) 60%), radial-gradient(900px 680px at 86% 14%, rgba(56, 52, 60, 0.55) 0%, rgba(56, 52, 60, 0) 56%), linear-gradient(150deg, #101216 0%, #181b21 55%, #20242b 100%)',
    thumb: 'linear-gradient(135deg, #101216 0%, #181b21 55%, #20242b 100%)',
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
