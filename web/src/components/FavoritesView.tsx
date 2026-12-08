import { useMemo, useState } from 'react';
import type { AppData, Bookmark } from '../types';
import type { ResolvedMode } from '../net';
import { urlFor } from '../net';
import { classNames, formatRelative, hostOf, tagsOf } from '../util';
import { SiteIcon } from './SiteIcon';
import {
  IconPencil,
  IconPin,
  IconPlus,
  IconSearch,
  IconStar,
  IconTrash,
} from '../icons';

interface FavoritesViewProps {
  data: AppData;
  activeMode: ResolvedMode;
  onOpen: (bookmark: Bookmark) => void;
  onEdit: (bookmark: Bookmark) => void;
  onDelete: (bookmark: Bookmark) => void;
  onToggleFavorite: (bookmark: Bookmark) => void;
  onTogglePin: (bookmark: Bookmark) => void;
  onAdd: () => void;
  onGoHome: () => void;
}

interface Group {
  key: string;
  name: string;
  items: Bookmark[];
}

export function FavoritesView({
  data,
  activeMode,
  onOpen,
  onEdit,
  onDelete,
  onToggleFavorite,
  onTogglePin,
  onAdd,
  onGoHome,
}: FavoritesViewProps) {
  const [query, setQuery] = useState('');

  const favorites = data.bookmarks.filter((bookmark) => bookmark.favorite);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return favorites;
    return favorites.filter((bookmark) =>
      `${bookmark.title} ${bookmark.url} ${bookmark.description} ${bookmark.tags}`
        .toLowerCase()
        .includes(keyword),
    );
  }, [favorites, query]);

  const groups = useMemo<Group[]>(() => {
    const folderById = new Map(data.folders.map((folder) => [folder.id, folder]));
    const buckets = new Map<string, Group>();

    for (const bookmark of filtered) {
      const key = bookmark.folderId == null ? 'none' : String(bookmark.folderId);
      if (!buckets.has(key)) {
        const folder = bookmark.folderId == null ? null : folderById.get(bookmark.folderId);
        buckets.set(key, {
          key,
          name: folder?.name ?? '未分类',
          items: [],
        });
      }
      buckets.get(key)?.items.push(bookmark);
    }

    const order = new Map(data.folders.map((folder, index) => [String(folder.id), index]));
    return [...buckets.values()]
      .sort((a, b) => {
        if (a.key === 'none') return 1;
        if (b.key === 'none') return -1;
        return (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0);
      })
      .map((group) => ({
        ...group,
        items: group.items.sort(
          (a, b) => (b.pinned ?? 0) - (a.pinned ?? 0) || a.sort - b.sort || a.id - b.id,
        ),
      }));
  }, [data.folders, filtered]);

  return (
    <div className="page favorites-page">
      <header className="page-head">
        <div>
          <h1>网页收藏</h1>
          <p>收文章、教程和工具单页的地方。在导航页点星标，或者直接收藏一个新网页。</p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-primary" onClick={onAdd}>
            <IconPlus size={17} />
            收藏网页
          </button>
        </div>
      </header>

      {favorites.length === 0 ? (
        <div className="empty-state">
          <div className="empty-mark">
            <IconStar size={26} />
          </div>
          <h2>还没有网页收藏</h2>
          <p>在导航页给书签点星标，就能收进这里；也可以直接添加一个文章或工具页面。</p>
          <div className="empty-actions">
            <button type="button" className="btn btn-primary" onClick={onAdd}>
              <IconPlus size={17} />
              收藏网页
            </button>
            <button type="button" className="btn btn-ghost" onClick={onGoHome}>
              回到导航
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="toolbar">
            <div className="search-box">
              <IconSearch size={18} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索收藏的标题、网址、备注或标签"
                aria-label="搜索网页收藏"
                type="search"
              />
            </div>
            <span className="collection-total">{favorites.length} 个收藏</span>
          </div>

          {groups.length === 0 ? (
            <p className="inline-empty">没有匹配的收藏。</p>
          ) : (
            groups.map((group) => (
              <section className="collection-group" key={group.key}>
                <div className="section-head">
                  <h2>{group.name}</h2>
                  <span>{group.items.length} 篇</span>
                </div>
                <div className="collection-grid">
                  {group.items.map((bookmark) => (
                    <CollectionCard
                      key={bookmark.id}
                      bookmark={bookmark}
                      activeMode={activeMode}
                      onOpen={onOpen}
                      onEdit={onEdit}
                      onDelete={onDelete}
                      onToggleFavorite={onToggleFavorite}
                      onTogglePin={onTogglePin}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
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
  onTogglePin: (bookmark: Bookmark) => void;
}

function CollectionCard({
  bookmark,
  activeMode,
  onOpen,
  onEdit,
  onDelete,
  onToggleFavorite,
  onTogglePin,
}: CardProps) {
  const target = urlFor(bookmark, activeMode);
  const tags = tagsOf(bookmark.tags);

  return (
    <article
      className="collection-card"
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
      <div className="collection-top">
        <SiteIcon bookmark={bookmark} size={30} />
        <div className="collection-heading">
          <h3 title={bookmark.title}>{bookmark.title}</h3>
          <span title={target}>{hostOf(target)}</span>
        </div>
        <div className="collection-actions">
          <button
            type="button"
            className="icon-btn is-starred"
            title="取消收藏"
            aria-label="取消收藏"
            onClick={(event) => {
              event.stopPropagation();
              onToggleFavorite(bookmark);
            }}
          >
            <IconStar size={15} filled />
          </button>
          <button
            type="button"
            className={classNames('icon-btn', Boolean(bookmark.pinned) && 'is-accent')}
            title={bookmark.pinned ? '取消置顶' : '置顶'}
            aria-label={bookmark.pinned ? '取消置顶' : '置顶'}
            onClick={(event) => {
              event.stopPropagation();
              onTogglePin(bookmark);
            }}
          >
            <IconPin size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="编辑"
            aria-label="编辑收藏"
            onClick={(event) => {
              event.stopPropagation();
              onEdit(bookmark);
            }}
          >
            <IconPencil size={15} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            title="删除"
            aria-label="删除收藏"
            onClick={(event) => {
              event.stopPropagation();
              onDelete(bookmark);
            }}
          >
            <IconTrash size={15} />
          </button>
        </div>
      </div>

      {bookmark.description ? <p className="collection-note">{bookmark.description}</p> : null}

      <div className="collection-foot">
        {bookmark.pinned ? (
          <span className="collection-badge">
            <IconPin size={11} />
            置顶
          </span>
        ) : null}
        {tags.slice(0, 3).map((tag) => (
          <span key={tag} className="tag">
            {tag}
          </span>
        ))}
        <span className="collection-date">
          {bookmark.lastOpenedAt
            ? `上次打开 ${formatRelative(bookmark.lastOpenedAt)}`
            : `收藏于 ${formatRelative(bookmark.createdAt)}`}
        </span>
      </div>
    </article>
  );
}
