import type {
  AppData,
  Bookmark,
  BookmarkInput,
  Folder,
  ImportResult,
  Profile,
  Snapshot,
  Status,
  Preferences,
  Wallpaper,
  WeatherData,
  WeatherLocation,
} from './types';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401) {
      window.dispatchEvent(new CustomEvent('navhub:unauthorized'));
    }
    const message =
      data && typeof data === 'object' && 'error' in data
        ? String((data as { error?: unknown }).error)
        : `请求失败（${response.status}）`;
    throw new ApiError(message, response.status);
  }

  return data as T;
}

export const api = {
  status: () => request<Status>('/api/status'),
  me: () => request<Profile>('/api/me'),
  setup: (password: string, siteTitle: string) =>
    request<{ ok: boolean; siteTitle: string }>('/api/setup', {
      method: 'POST',
      body: JSON.stringify({ password, siteTitle }),
    }),
  login: (password: string) =>
    request<{ ok: boolean }>('/api/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  logout: () => request<{ ok: boolean }>('/api/logout', { method: 'POST' }),
  state: () => request<AppData>('/api/state'),

  createBookmark: (input: BookmarkInput) =>
    request<{ bookmark: Bookmark }>('/api/bookmarks', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateBookmark: (id: number, input: Partial<BookmarkInput>) =>
    request<{ bookmark: Bookmark }>(`/api/bookmarks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  deleteBookmark: (id: number) =>
    request<{ ok: boolean }>(`/api/bookmarks/${id}`, { method: 'DELETE' }),
  visitBookmark: (id: number) =>
    request<{ ok: boolean }>(`/api/bookmarks/${id}/visit`, { method: 'POST' }),

  createFolder: (name: string, parentId: number | null) =>
    request<{ folder: Folder }>('/api/folders', {
      method: 'POST',
      body: JSON.stringify({ name, parentId }),
    }),
  updateFolder: (id: number, patch: { name?: string; parentId?: number | null }) =>
    request<{ folder: Folder }>(`/api/folders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteFolder: (id: number) =>
    request<{ ok: boolean; moved: number }>(`/api/folders/${id}`, { method: 'DELETE' }),

  importBookmarks: (format: 'html' | 'json', content: string, mode: 'merge' | 'replace') =>
    request<ImportResult>('/api/import', {
      method: 'POST',
      body: JSON.stringify({ format, content, mode }),
    }),

  snapshots: () => request<{ snapshots: Snapshot[] }>('/api/snapshots'),
  createSnapshot: (note: string) =>
    request<{ snapshot: Snapshot }>('/api/snapshots', {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
  restoreSnapshot: (id: number) =>
    request<{ ok: boolean }>(`/api/snapshots/${id}/restore`, { method: 'POST' }),
  deleteSnapshot: (id: number) =>
    request<{ ok: boolean }>(`/api/snapshots/${id}`, { method: 'DELETE' }),

  updateSettings: (patch: { siteTitle?: string }) =>
    request<{ ok: boolean; siteTitle: string }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  changePassword: (oldPassword: string, newPassword: string) =>
    request<{ ok: boolean }>('/api/change-password', {
      method: 'POST',
      body: JSON.stringify({ oldPassword, newPassword }),
    }),

  preferences: () => request<Preferences>('/api/preferences'),
  updatePreferences: (patch: { wallpaper?: Wallpaper }) =>
    request<Preferences>('/api/preferences', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  uploadWallpaper: (dataUrl: string) =>
    request<{ wallpaper: Wallpaper }>('/api/wallpaper', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    }),
  deleteWallpaper: () =>
    request<{ wallpaper: Wallpaper }>('/api/wallpaper', { method: 'DELETE' }),
  pageTitle: (url: string) =>
    request<{ title: string }>('/api/page-title', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
  weather: () => request<WeatherData>('/api/weather'),
  setWeatherCity: (city: string) =>
    request<{ location: WeatherLocation; weather: WeatherData }>('/api/weather/location', {
      method: 'POST',
      body: JSON.stringify({ city }),
    }),
};

export function download(path: string) {
  const anchor = document.createElement('a');
  anchor.href = path;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}
