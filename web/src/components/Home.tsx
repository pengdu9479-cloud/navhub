import { useEffect, useMemo, useRef, useState } from 'react';
import type { AppData, Bookmark, Folder, NetMode } from '../types';
import type { ResolvedMode } from '../net';
import { urlFor } from '../net';
import { hostOf, tagsOf, classNames } from '../util';
import { SiteIcon } from './SiteIcon';
import { WeatherWidget } from './WeatherWidget';
import { ClockWidget } from './ClockWidget';
import { WebSearch } from './WebSearch';
import {
  IconExternal,
  IconImage,
  IconPencil,
  IconPin,
  IconPlus,
  IconSearch,
  IconStar,
  IconTrash,
  IconUpload,
  IconX,
} from '../icons';

interface HomeProps {
  data: AppData;
  onOpen: (bookmark: Bookmark) => void;
  onEdit: (bookmark: Bookmark) => void;
  onDelete: (bookmark: Bookmark) => void;
  onAdd: (folderId: number | null) => void;
  onGoBackup: () => void;
  onToggleFavorite: (bookmark: Bookmark) => void;
  netMode: NetMode;
  activeMode: ResolvedMode;
  onNetModeChange: (mode: NetMode) => void;
  onOpenWallpaper: () => void;
  onOpenSettings: () => void;
  weatherVersion: number;
}

function buildFolderOrder(folders: Folder[]): Array<{ folder: Folder; depth: number }> {
  const children = new Map<number | null, Folder[]>();
  for (const folder of folders) {
    const key = folder.parentId ?? null;
    const list = children.get(key) ?? [];
    list.push(folder);
    children.set(key, list);
  }
  for (const list of children.values()) {
    list.sort((a, b) => a.sort - b.sort || a.id - b.id);
  }

  const out: Array<{ folder: Folder; depth: number }> = [];
  const walk = (parentId: number | null, depth: number) => {
    for (const folder of children.get(parentId) ?? []) {
      out.push({ folder, depth });
      walk(folder.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

export function Home({
  data,
  onOpen,
  onEdit,
  onDelete,
  onAdd,
  onGoBackup,
  onToggleFavorite,
  netMode,
  activeMode,
  onNetModeChange,
  onOpenWallpaper,
  onOpenSettings,
  weatherVersion,
}: HomeProps) {
  const [query, setQuery] = useState('');
  const [folderId, setFolderId] = useState<number | null>(null);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const orderedFolders = useMemo(() => buildFolderOrder(data.folders), [data.folders]);

  const counts = useMemo(() => {
    const map = new Map<number, number>();
    for (const bookmark of data.bookmarks) {
      if (bookmark.folderId == null) continue;
      map.set(bookmark.folderId, (map.get(bookmark.folderId) ?? 0) + 1);
    }
    return map;
  }, [data.bookmarks]);

  const unfiled = data.bookmarks.filter((bookmark) => bookmark.folderId == null).length;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (event.key === '/' && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === 'Escape' && document.activeElement === searchRef.current) {
        setQuery('');
        searchRef.current?.blur();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return data.bookmarks.filter((bookmark) => {
      if (favoritesOnly && !bookmark.favorite) return false;
      if (folderId === -1) {
        if (bookmark.folderId != null) return false;
      } else if (folderId != null && bookmark.folderId !== folderId) {
        return false;
      }
      if (!keyword) return true;
      const haystack = `${bookmark.title} ${bookmark.url} ${bookmark.tags} ${bookmark.description}`.toLowerCase();
      return haystack.includes(keyword);
    });
  }, [data.bookmarks, favoritesOnly, folderId, query]);

  const pinned = filtered.filter((bookmark) => bookmark.pinned);
  const searching = query.trim().length > 0;
  const activeFolder =
    folderId == null || folderId === -1
      ? null
      : data.folders.find((folder) => folder.id === folderId) ?? null;
  const sectionTitle = folderId === -1 ? '未分类' : activeFolder?.name ?? '全部书签';

  const showPinnedSection = !searching && !favoritesOnly && pinned.length > 0;
  const regular = showPinnedSection ? filtered.filter((bookmark) => !bookmark.pinned) : filtered;
  const hasWanUrl = data.bookmarks.some((bookmark) => Boolean(bookmark.wanUrl));
  const favoriteCount = data.bookmarks.filter((bookmark) => bookmark.favorite).length;

  return (
    <div className="page home-page">
      <header className="page-head">
        <div>
          <h1>常用网页</h1>
          <p>
            {data.stats.bookmarks} 个书签 · {data.stats.folders} 个分组 · 点击卡片即可在新标签页打开
          </p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-ghost" onClick={onOpenWallpaper}>
            <IconImage size={17} />
            壁纸
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onAdd(folderId != null && folderId > 0 ? folderId : null)}
          >
            <IconPlus size={17} />
            添加书签
          </button>
        </div>
      </header>

      <WebSearch />

      <div className="widgets">
        <WeatherWidget key={weatherVersion} onOpenSettings={onOpenSettings} />
        <ClockWidget />
      </div>

      <div className="toolbar">
        <div className="search-box">
          <IconSearch size={18} />
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索标题、网址或标签"
            aria-label="搜索书签"
            type="search"
          />
          {query ? (
            <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label="清空搜索">
              <IconX size={15} />
            </button>
          ) : (
            <kbd className="search-hint">/</kbd>
          )}
        </div>

        {hasWanUrl ? (
          <div className="net-switch" role="group" aria-label="访问方式">
            <span>访问</span>
            {([
              ['auto', '自动'],
              ['lan', '内网'],
              ['wan', '外网'],
            ] as const).map(([value, label]) => (
              <button
                type="button"
                key={value}
                className={classNames('net-switch-btn', netMode === value && 'is-active')}
                onClick={() => onNetModeChange(value)}
                title={
                  value === 'auto'
                    ? `自动识别（当前${activeMode === 'lan' ? '内网' : '外网'}）`
                    : `固定使用${label}地址`
                }
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="chips" role="group" aria-label="按分组筛选">
        <button
          type="button"
          className={classNames('chip', folderId === null && !favoritesOnly && 'is-active')}
          onClick={() => {
            setFolderId(null);
            setFavoritesOnly(false);
          }}
        >
          全部
          <span className="chip-count">{data.bookmarks.length}</span>
        </button>
        <button
          type="button"
          className={classNames('chip chip-favorite', favoritesOnly && 'is-active')}
          onClick={() => {
            setFolderId(null);
            setFavoritesOnly(true);
          }}
        >
          <IconStar size={12} filled={favoritesOnly} />
          收藏
          <span className="chip-count">{favoriteCount}</span>
        </button>
        {orderedFolders.map(({ folder, depth }) => (
          <button
            type="button"
            key={folder.id}
            className={classNames('chip', folderId === folder.id && 'is-active')}
            onClick={() => {
              setFolderId(folder.id);
              setFavoritesOnly(false);
            }}
            style={{ marginLeft: depth > 0 ? 6 : 0 }}
          >
            {folder.name}
            <span className="chip-count">{counts.get(folder.id) ?? 0}</span>
          </button>
        ))}
        {unfiled > 0 ? (
          <button
            type="button"
            className={classNames('chip', folderId === -1 && 'is-active')}
            onClick={() => {
              setFolderId(-1);
              setFavoritesOnly(false);
            }}
          >
            未分类
            <span className="chip-count">{unfiled}</span>
          </button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-mark">
            <IconPin size={26} />
          </div>
          <h2>{searching ? '没有找到匹配的书签' : favoritesOnly ? '还没有收藏的书签' : '这里还空着'}</h2>
          <p>
            {searching
              ? '换个关键词试试，或者清空搜索查看全部书签。'
              : favoritesOnly
                ? '在书签上点星标，或者编辑书签时打开「星标收藏」，就会出现在这里。'
                : '添加常用网站，或者把浏览器里导出的书签文件直接导入进来。'}
          </p>
          <div className="empty-actions">
            {favoritesOnly ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setFavoritesOnly(false);
                  setFolderId(null);
                }}
              >
                查看全部书签
              </button>
            ) : null}
            <button type="button" className="btn btn-primary" onClick={() => onAdd(folderId != null && folderId > 0 ? folderId : null)}>
              <IconPlus size={17} />
              添加书签
            </button>
            <button type="button" className="btn btn-ghost" onClick={onGoBackup}>
              <IconUpload size={17} />
              导入浏览器书签
            </button>
          </div>
        </div>
      ) : (
        <>
          {showPinnedSection ? (
            <section className="bookmark-section">
              <div className="section-head">
                <h2>
                  <IconPin size={15} />
                  置顶
                </h2>
                <span>{pinned.length} 个</span>
              </div>
              <div className="bookmark-grid">
                {pinned.map((bookmark) => (
                  <BookmarkCard
                    key={bookmark.id}
                    bookmark={bookmark}
                    onOpen={onOpen}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onToggleFavorite={onToggleFavorite}
                    activeMode={activeMode}
                  />
                ))}
              </div>
            </section>
          ) : null}

          <section className="bookmark-section">
            <div className="section-head">
              <h2>
                {searching ? '搜索结果' : favoritesOnly ? '收藏' : showPinnedSection ? '其他书签' : sectionTitle}
              </h2>
              <span>{regular.length} 个</span>
            </div>
            {regular.length === 0 ? (
              <p className="inline-empty">
                {showPinnedSection ? '没有更多书签了。' : '这个分组下还没有书签。'}
              </p>
            ) : (
              <div className="bookmark-grid">
                {regular.map((bookmark) => (
                  <BookmarkCard
                    key={bookmark.id}
                    bookmark={bookmark}
                    onOpen={onOpen}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onToggleFavorite={onToggleFavorite}
                    activeMode={activeMode}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

interface CardProps {
  bookmark: Bookmark;
  activeMode: ResolvedMode;
  onOpen: (bookmark: Bookmark) => void;
  onEdit: (bookmark: Bookmark) => void;
  onDelete: (bookmark: Bookmark) => void;
  onToggleFavorite: (bookmark: Bookmark) => void;
}

function BookmarkCard({ bookmark, activeMode, onOpen, onEdit, onDelete, onToggleFavorite }: CardProps) {
  const tags = tagsOf(bookmark.tags).slice(0, 2);
  const target = urlFor(bookmark, activeMode);

  return (
    <article
      className="bookmark-card"
      role="link"
      tabIndex={0}
      onClick={() => onOpen(bookmark)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(bookmark);
        }
      }}
      aria-label={`打开 ${bookmark.title}`}
    >
      <SiteIcon bookmark={bookmark} size={40} />
      <div className="card-text">
        <div className="card-title" title={bookmark.title}>
          {bookmark.favorite ? (
            <span className="card-star" title="已收藏">
              <IconStar size={12} filled />
            </span>
          ) : null}
          {bookmark.pinned ? (
            <span className="card-pin" title="已置顶">
              <IconPin size={12} />
            </span>
          ) : null}
          {bookmark.title}
        </div>
        <div className="card-host" title={target}>
          {hostOf(target)}
        </div>
        {tags.length > 0 ? (
          <div className="card-tags">
            {tags.map((tag) => (
              <span key={tag} className="tag">
                {tag}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      <div className="card-actions">
        <button
          type="button"
          className={classNames('icon-btn', Boolean(bookmark.favorite) && 'is-starred')}
          title={bookmark.favorite ? '取消收藏' : '收藏'}
          aria-label={bookmark.favorite ? '取消收藏' : '收藏'}
          onClick={(event) => {
            event.stopPropagation();
            onToggleFavorite(bookmark);
          }}
        >
          <IconStar size={15} filled={Boolean(bookmark.favorite)} />
        </button>
        <button
          type="button"
          className="icon-btn"
          title="编辑"
          aria-label={`编辑 ${bookmark.title}`}
          onClick={(event) => {
            event.stopPropagation();
            onEdit(bookmark);
          }}
        >
          <IconPencil size={15} />
        </button>
        <button
          type="button"
          className="icon-btn"
          title="删除"
          aria-label={`删除 ${bookmark.title}`}
          onClick={(event) => {
            event.stopPropagation();
            onDelete(bookmark);
          }}
        >
          <IconTrash size={15} />
        </button>
      </div>
      <span className="card-open" aria-hidden="true">
        <IconExternal size={14} />
      </span>
    </article>
  );
}
