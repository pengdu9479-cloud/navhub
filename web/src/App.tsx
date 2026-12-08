import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from './api';
import type {
  AppData,
  Bookmark,
  Folder,
  NetMode,
  Status,
  ThemeMode,
  Wallpaper,
  WeatherLocation,
} from './types';
import { resolveMode, urlFor } from './net';
import { ConfirmProvider, useConfirm } from './components/Confirm';
import { ToastProvider, useToast } from './components/Toast';
import { Layout, type View } from './components/Layout';
import { Login } from './components/Login';
import { Home } from './components/Home';
import { Manage } from './components/Manage';
import { Backup } from './components/Backup';
import { Settings } from './components/Settings';
import { BookmarkModal } from './components/BookmarkModal';
import { FavoritesView } from './components/FavoritesView';
import { FolderModal } from './components/FolderModal';
import { WallpaperLayer } from './components/WallpaperLayer';
import { WallpaperModal } from './components/WallpaperModal';
import { BrandMark, IconAlert, IconRefresh } from './icons';

const THEME_KEY = 'navhub-theme';
const DEFAULT_WALLPAPER: Wallpaper = { type: 'preset', value: 'sonoma' };

function initialTheme(): ThemeMode {
  const stored = localStorage.getItem(THEME_KEY);
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
}

export default function App() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <AppInner />
      </ConfirmProvider>
    </ToastProvider>
  );
}

type BootState = 'loading' | 'ready' | 'error';

interface BookmarkModalState {
  bookmark: Bookmark | null;
  folderId: number | null;
  favorite?: boolean;
}

interface FolderModalState {
  folder: Folder | null;
  parentId: number | null;
}

function AppInner() {
  const toast = useToast();
  const confirm = useConfirm();

  const [boot, setBoot] = useState<BootState>('loading');
  const [status, setStatus] = useState<Status | null>(null);
  const [authed, setAuthed] = useState(false);
  const [data, setData] = useState<AppData | null>(null);
  const [view, setView] = useState<View>('home');
  const [theme, setTheme] = useState<ThemeMode>(initialTheme);
  const [netMode, setNetMode] = useState<NetMode>(() => {
    const stored = localStorage.getItem('navhub-net-mode');
    return stored === 'lan' || stored === 'wan' || stored === 'auto' ? stored : 'auto';
  });
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
  );
  const [bookmarkModal, setBookmarkModal] = useState<BookmarkModalState | null>(null);
  const [folderModal, setFolderModal] = useState<FolderModalState | null>(null);
  const [wallpaperOpen, setWallpaperOpen] = useState(false);
  const [weatherVersion, setWeatherVersion] = useState(0);

  const resolvedTheme: 'light' | 'dark' =
    theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    const onUnauthorized = () => {
      setAuthed(false);
      setData(null);
    };
    window.addEventListener('navhub:unauthorized', onUnauthorized);
    return () => window.removeEventListener('navhub:unauthorized', onUnauthorized);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('navhub-net-mode', netMode);
  }, [netMode]);

  useEffect(() => {
    const title = data?.siteTitle ?? status?.siteTitle ?? '导航坞';
    document.title = `${title} · NavHub`;
  }, [data?.siteTitle, status?.siteTitle]);

  useEffect(() => {
    let cancelled = false;

    async function bootApp() {
      try {
        const current = await api.status();
        if (cancelled) return;
        setStatus(current);

        try {
          await api.me();
          const state = await api.state();
          if (cancelled) return;
          setData(state);
          setAuthed(true);
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) {
            setAuthed(false);
          } else {
            throw error;
          }
        }
        if (!cancelled) setBoot('ready');
      } catch {
        if (!cancelled) setBoot('error');
      }
    }

    void bootApp();
    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback(async () => {
    const state = await api.state();
    setData(state);
  }, []);

  const handleAuthenticated = useCallback(async () => {
    const current = await api.status();
    setStatus(current);
    const state = await api.state();
    setData(state);
    setAuthed(true);
    setBoot('ready');
  }, []);

  const activeMode = resolveMode(netMode);
  const activeWallpaper = data?.preferences?.wallpaper ?? DEFAULT_WALLPAPER;

  const openBookmark = useCallback((bookmark: Bookmark) => {
    window.open(urlFor(bookmark, activeMode), '_blank', 'noopener,noreferrer');
    void api.visitBookmark(bookmark.id).catch(() => {});
    setData((previous) => {
      if (!previous) return previous;
      return {
        ...previous,
        stats: { ...previous.stats, clicks: previous.stats.clicks + 1 },
        bookmarks: previous.bookmarks.map((item) =>
          item.id === bookmark.id
            ? { ...item, clicks: item.clicks + 1, lastOpenedAt: new Date().toISOString() }
            : item,
        ),
      };
    });
  }, [activeMode]);

  const deleteBookmark = useCallback(
    async (bookmark: Bookmark) => {
      const ok = await confirm({
        title: '删除书签',
        message: `「${bookmark.title}」将从导航中移除，确定删除吗？`,
        confirmText: '删除',
        danger: true,
      });
      if (!ok) return;
      try {
        await api.deleteBookmark(bookmark.id);
        await refresh();
        toast('书签已删除', 'success');
      } catch (error) {
        toast(error instanceof ApiError ? error.message : '删除失败', 'error');
      }
    },
    [confirm, refresh, toast],
  );

  const toggleFavorite = useCallback(
    async (bookmark: Bookmark) => {
      try {
        await api.updateBookmark(bookmark.id, { favorite: !bookmark.favorite });
        await refresh();
      } catch (error) {
        toast(error instanceof ApiError ? error.message : '操作失败', 'error');
      }
    },
    [refresh, toast],
  );

  const togglePin = useCallback(
    async (bookmark: Bookmark) => {
      try {
        await api.updateBookmark(bookmark.id, { pinned: !bookmark.pinned });
        await refresh();
      } catch (error) {
        toast(error instanceof ApiError ? error.message : '操作失败', 'error');
      }
    },
    [refresh, toast],
  );

  const deleteFolder = useCallback(
    async (folder: Folder) => {
      if (!data) return;
      const descendants = new Set<number>([folder.id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const item of data.folders) {
          if (item.parentId != null && descendants.has(item.parentId) && !descendants.has(item.id)) {
            descendants.add(item.id);
            changed = true;
          }
        }
      }
      const affected = data.bookmarks.filter(
        (bookmark) => bookmark.folderId != null && descendants.has(bookmark.folderId),
      ).length;

      const ok = await confirm({
        title: `删除分组「${folder.name}」？`,
        message:
          affected > 0
            ? `分组（含子分组）里的 ${affected} 个书签不会被删除，会移动到「未分类」。`
            : '这个分组下没有书签，删除后无法恢复。',
        confirmText: '删除分组',
        danger: true,
      });
      if (!ok) return;

      try {
        await api.deleteFolder(folder.id);
        await refresh();
        toast('分组已删除', 'success');
      } catch (error) {
        toast(error instanceof ApiError ? error.message : '删除失败', 'error');
      }
    },
    [confirm, data, refresh, toast],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* 忽略网络错误 */
    }
    setAuthed(false);
    setData(null);
    setView('home');
  }, []);

  const cycleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme]);

  const applyWallpaper = useCallback(async (wallpaper: Wallpaper) => {
    const preferences = await api.updatePreferences({ wallpaper });
    setData((previous) => (previous ? { ...previous, preferences } : previous));
  }, []);

  const uploadWallpaper = useCallback(async (dataUrl: string) => {
    const result = await api.uploadWallpaper(dataUrl);
    setData((previous) =>
      previous
        ? { ...previous, preferences: { ...previous.preferences, wallpaper: result.wallpaper } }
        : previous,
    );
  }, []);

  const weatherLocationChanged = useCallback((location: WeatherLocation) => {
    setData((previous) =>
      previous
        ? { ...previous, preferences: { ...previous.preferences, weatherLocation: location } }
        : previous,
    );
    setWeatherVersion((value) => value + 1);
  }, []);

  const titleSaved = useCallback((title: string) => {
    setData((previous) => (previous ? { ...previous, siteTitle: title } : previous));
    setStatus((previous) => (previous ? { ...previous, siteTitle: title } : previous));
  }, []);

  const nav = useCallback((next: View) => {
    setView(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const headerData = useMemo(() => data, [data]);

  if (boot === 'loading') {
    return (
      <>
        <WallpaperLayer wallpaper={activeWallpaper} />
        <div className="boot-screen">
          <BrandMark size={52} />
          <p>正在载入导航坞…</p>
        </div>
      </>
    );
  }

  if (boot === 'error') {
    return (
      <>
        <WallpaperLayer wallpaper={activeWallpaper} />
        <div className="boot-screen">
          <span className="boot-error">
            <IconAlert size={26} />
          </span>
          <h1>无法连接到服务</h1>
          <p>服务可能还在启动，或者网络暂时不可用。</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            <IconRefresh size={16} />
            重新加载
          </button>
        </div>
      </>
    );
  }

  if (!authed || !headerData) {
    return (
      <>
        <WallpaperLayer wallpaper={activeWallpaper} />
        <Login
          initialized={Boolean(status?.initialized)}
          siteTitle={status?.siteTitle ?? '导航坞'}
          onDone={handleAuthenticated}
        />
      </>
    );
  }

  return (
    <>
      <WallpaperLayer wallpaper={activeWallpaper} />
      <Layout
        view={view}
        onNavigate={nav}
        siteTitle={headerData.siteTitle}
        version={status?.version ?? '1.0.0'}
        stats={headerData.stats}
        resolvedTheme={resolvedTheme}
        onToggleTheme={cycleTheme}
        onLogout={() => void logout()}
      >
        {view === 'home' ? (
          <Home
            data={headerData}
            onOpen={openBookmark}
            onEdit={(bookmark) => setBookmarkModal({ bookmark, folderId: bookmark.folderId })}
            onDelete={(bookmark) => void deleteBookmark(bookmark)}
            onToggleFavorite={(bookmark) => void toggleFavorite(bookmark)}
            onAdd={(folderId) => setBookmarkModal({ bookmark: null, folderId })}
            onGoBackup={() => nav('backup')}
            netMode={netMode}
            activeMode={activeMode}
            onNetModeChange={setNetMode}
            onOpenWallpaper={() => setWallpaperOpen(true)}
            onOpenSettings={() => nav('settings')}
            weatherVersion={weatherVersion}
          />
        ) : null}

        {view === 'favorites' ? (
          <FavoritesView
            data={headerData}
            activeMode={activeMode}
            onOpen={openBookmark}
            onEdit={(bookmark) => setBookmarkModal({ bookmark, folderId: bookmark.folderId })}
            onDelete={(bookmark) => void deleteBookmark(bookmark)}
            onToggleFavorite={(bookmark) => void toggleFavorite(bookmark)}
            onTogglePin={(bookmark) => void togglePin(bookmark)}
            onAdd={() => setBookmarkModal({ bookmark: null, folderId: null, favorite: true })}
            onGoHome={() => nav('home')}
          />
        ) : null}

        {view === 'manage' ? (
          <Manage
            data={headerData}
            onAddBookmark={(folderId) => setBookmarkModal({ bookmark: null, folderId })}
            onEditBookmark={(bookmark) => setBookmarkModal({ bookmark, folderId: bookmark.folderId })}
            onDeleteBookmark={(bookmark) => void deleteBookmark(bookmark)}
            onNewFolder={(parentId) => setFolderModal({ folder: null, parentId })}
            onEditFolder={(folder) => setFolderModal({ folder, parentId: folder.parentId })}
            onDeleteFolder={(folder) => void deleteFolder(folder)}
            onTogglePin={(bookmark) => void togglePin(bookmark)}
            onToggleFavorite={(bookmark) => void toggleFavorite(bookmark)}
            activeMode={activeMode}
          />
        ) : null}

        {view === 'backup' ? (
          <Backup data={headerData} onDataChanged={refresh} onGoHome={() => nav('home')} />
        ) : null}

        {view === 'settings' ? (
          <Settings
            data={headerData}
            version={status?.version ?? '1.0.0'}
            theme={theme}
            onThemeChange={setTheme}
            onTitleSaved={titleSaved}
            onLogout={() => void logout()}
            onOpenWallpaper={() => setWallpaperOpen(true)}
            onWeatherLocationChanged={weatherLocationChanged}
          />
        ) : null}
      </Layout>

      {bookmarkModal ? (
        <BookmarkModal
          bookmark={bookmarkModal.bookmark}
          folders={headerData.folders}
          defaultFolderId={bookmarkModal.folderId}
          defaultFavorite={bookmarkModal.favorite}
          onClose={() => setBookmarkModal(null)}
          onSaved={refresh}
        />
      ) : null}

      {folderModal ? (
        <FolderModal
          folder={folderModal.folder}
          folders={headerData.folders}
          defaultParentId={folderModal.parentId}
          onClose={() => setFolderModal(null)}
          onSaved={refresh}
        />
      ) : null}

      {wallpaperOpen ? (
        <WallpaperModal
          current={headerData.preferences.wallpaper}
          onClose={() => setWallpaperOpen(false)}
          onApply={applyWallpaper}
          onUpload={uploadWallpaper}
        />
      ) : null}
    </>
  );
}
