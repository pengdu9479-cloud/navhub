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
  clicks: number;
}

export interface AppData {
  folders: Folder[];
  bookmarks: Bookmark[];
  siteTitle: string;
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
  pinned: boolean;
}

export type ThemeMode = 'light' | 'dark' | 'system';
export type NetMode = 'auto' | 'lan' | 'wan';
