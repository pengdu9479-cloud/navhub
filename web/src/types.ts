export interface Folder {
  id: number;
  name: string;
  parentId: number | null;
  sort: number;
  createdAt: string;
}

export interface Bookmark {
  id: number;
  folderId: number | null;
  title: string;
  url: string;
  wanUrl: string;
  description: string;
  tags: string;
  icon: string;
  favorite: number;
  pinned: number;
  sort: number;
  clicks: number;
  lastOpenedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Snapshot {
  id: number;
  kind: 'import' | 'manual' | 'auto' | 'restore' | string;
  note: string;
  filename: string;
  format: string;
  itemCount: number;
  folderCount: number;
  size: number;
  createdAt: string;
}

export interface Stats {
  folders: number;
  bookmarks: number;
  pinned: number;
  favorites: number;
  clicks: number;
}

export interface Wallpaper {
  type: 'preset' | 'custom' | 'none';
  value: string;
}

export interface WeatherLocation {
  name: string;
  region?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

export interface WeatherCurrent {
  time: string;
  temperature: number;
  apparent: number;
  humidity: number;
  wind: number;
  code: number;
  text: string;
  isDay: boolean;
}

export interface WeatherDay {
  date: string;
  code: number;
  text: string;
  max: number;
  min: number;
  sunrise: string | null;
  sunset: string | null;
}

export interface WeatherData {
  location: WeatherLocation;
  timezone: string;
  current: WeatherCurrent;
  daily: WeatherDay[];
  updatedAt: string;
}

export interface Preferences {
  wallpaper: Wallpaper;
  weatherLocation: WeatherLocation | null;
}

export interface AppData {
  folders: Folder[];
  bookmarks: Bookmark[];
  siteTitle: string;
  preferences: Preferences;
  stats: Stats;
}

export interface Status {
  initialized: boolean;
  siteTitle: string;
  version: string;
}

export interface Profile {
  ok: boolean;
  siteTitle: string;
  version: string;
  epoch: number;
}

export interface ImportResult {
  ok: boolean;
  mode: 'merge' | 'replace';
  added: number;
  skipped: number;
  foldersCreated: number;
  snapshot: Snapshot;
}

export interface BookmarkInput {
  title: string;
  url: string;
  wanUrl: string;
  folderId: number | null;
  description: string;
  tags: string;
  favorite: boolean;
  pinned: boolean;
}

export type ThemeMode = 'light' | 'dark' | 'system';
export type NetMode = 'auto' | 'lan' | 'wan';
