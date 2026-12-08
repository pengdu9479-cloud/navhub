import { useMemo, useState } from 'react';
import type { AppData, Bookmark, Folder } from '../types';
import type { ResolvedMode } from '../net';
import { urlFor } from '../net';
import { classNames, formatRelative, hostOf, tagsOf } from '../util';
import { SiteIcon } from './SiteIcon';
import { IconFolderPlus, IconPencil, IconPin, IconPlus, IconSearch, IconStar, IconTrash } from '../icons';

interface ManageProps {
  data: AppData;
  onAddBookmark: (folderId: number | null) => void;
  onEditBookmark: (bookmark: Bookmark) => void;
  onDeleteBookmark: (bookmark: Bookmark) => void;
  onNewFolder: (parentId: number | null) => void;
  onEditFolder: (folder: Folder) => void;
  onDeleteFolder: (folder: Folder) => void;
  onTogglePin: (bookmark: Bookmark) => void;
  onToggleFavorite: (bookmark: Bookmark) => void;
  activeMode: ResolvedMode;
}

type Selection = 'all' | 'none' | 'favorites' | number;

export function Manage({
  data,
  onAddBookmark,
  onEditBookmark,
  onDeleteBookmark,
  onNewFolder,
  onEditFolder,
  onDeleteFolder,
  onTogglePin,
  onToggleFavorite,
  activeMode,
}: ManageProps) {
  const [selection, setSelection] = useState<Selection>('all');
  const [query, setQuery] = useState('');

  const folderMap = useMemo(() => new Map(data.folders.map((folder) => [folder.id, folder])), [data.folders]);

  const counts = useMemo(() => {
    const map = new Map<number, number>();
    for (const bookmark of data.bookmarks) {
      if (bookmark.folderId == null) continue;
      map.set(bookmark.folderId, (map.get(bookmark.folderId) ?? 0) + 1);
    }
    return map;
  }, [data.bookmarks]);

  const ordered = useMemo(() => {
    const children = new Map<number | null, Folder[]>();
    for (const folder of data.folders) {
      const key = folder.parentId ?? null;
      children.set(key, [...(children.get(key) ?? []), folder]);
    }
    for (const list of children.values()) list.sort((a, b) => a.sort - b.sort || a.id - b.id);
    const out: Array<{ folder: Folder; depth: number }> = [];
    const walk = (parentId: number | null, depth: number) => {
      for (const folder of children.get(parentId) ?? []) {
        out.push({ folder, depth });
        walk(folder.id, depth + 1);
      }
    };
    walk(null, 0);
    return out;
  }, [data.folders]);

  const unfiled = data.bookmarks.filter((bookmark) => bookmark.folderId == null).length;
  const favoriteCount = data.bookmarks.filter((bookmark) => bookmark.favorite).length;

  const rows = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return data.bookmarks
      .filter((bookmark) => {
        if (selection === 'favorites' && !bookmark.favorite) return false;
        if (selection === 'none' && bookmark.folderId != null) return false;
        if (typeof selection === 'number' && bookmark.folderId !== selection) return false;
        if (!keyword) return true;
        return `${bookmark.title} ${bookmark.url} ${bookmark.tags}`.toLowerCase().includes(keyword);
      })
      .sort((a, b) => {
        if (selection === 'all') return b.pinned - a.pinned || a.sort - b.sort || b.id - a.id;
        return a.sort - b.sort || a.id - b.id;
      });
  }, [data.bookmarks, query, selection]);

  const currentFolder = typeof selection === 'number' ? folderMap.get(selection) ?? null : null;
  const title =
    selection === 'all'
      ? '全部书签'
      : selection === 'none'
        ? '未分类'
        : selection === 'favorites'
          ? '收藏'
          : currentFolder?.name ?? '书签';
  const addFolderId = typeof selection === 'number' ? selection : null;

  return (
    <div className="page manage-page">
      <header className="page-head">
        <div>
          <h1>书签管理</h1>
          <p>整理分组、编辑标签，或者把不再需要的网站删掉。</p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-ghost" onClick={() => onNewFolder(addFolderId)}>
            <IconFolderPlus size={17} />
            新建分组
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onAddBookmark(addFolderId)}>
            <IconPlus size={17} />
            添加书签
          </button>
        </div>
      </header>

      <div className="manage-layout">
        <aside className="panel folder-panel">
          <div className="panel-head">
            <h2>分组</h2>
            <span className="muted">{data.folders.length}</span>
          </div>
          <div className="folder-list">
            <button
              type="button"
              className={classNames('folder-row', selection === 'all' && 'is-active')}
              onClick={() => setSelection('all')}
            >
              <span className="folder-name">全部书签</span>
              <span className="folder-count">{data.bookmarks.length}</span>
            </button>

            <button
              type="button"
              className={classNames('folder-row', selection === 'favorites' && 'is-active')}
              onClick={() => setSelection('favorites')}
            >
              <span className="folder-name">
                <IconStar size={13} filled className="folder-star" />
                收藏
              </span>
              <span className="folder-count">{favoriteCount}</span>
            </button>

            {ordered.map(({ folder, depth }) => (
              <div
                key={folder.id}
                className={classNames('folder-row', 'has-actions', selection === folder.id && 'is-active')}
                style={{ paddingLeft: 12 + depth * 16 }}
              >
                <button
                  type="button"
                  className="folder-select"
                  onClick={() => setSelection(folder.id)}
                  title={folder.name}
                >
                  <span className="folder-name">{folder.name}</span>
                  <span className="folder-count">{counts.get(folder.id) ?? 0}</span>
                </button>
                <span className="folder-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    title="重命名 / 移动"
                    aria-label={`编辑分组 ${folder.name}`}
                    onClick={() => onEditFolder(folder)}
                  >
                    <IconPencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    title="删除分组"
                    aria-label={`删除分组 ${folder.name}`}
                    onClick={() => onDeleteFolder(folder)}
                  >
                    <IconTrash size={14} />
                  </button>
                </span>
              </div>
            ))}

            {unfiled > 0 ? (
              <button
                type="button"
                className={classNames('folder-row', selection === 'none' && 'is-active')}
                onClick={() => setSelection('none')}
              >
                <span className="folder-name muted">未分类</span>
                <span className="folder-count">{unfiled}</span>
              </button>
            ) : null}
          </div>
          <button type="button" className="folder-add" onClick={() => onNewFolder(addFolderId)}>
            <IconPlus size={15} />
            新建分组
          </button>
        </aside>

        <section className="panel table-panel">
          <div className="panel-head">
            <h2>
              {title}
              <span className="panel-count">{rows.length} 个</span>
            </h2>
            <div className="mini-search">
              <IconSearch size={15} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="筛选"
                aria-label="筛选书签"
              />
            </div>
          </div>

          {rows.length === 0 ? (
            <p className="inline-empty">这个分组下还没有书签。</p>
          ) : (
            <div className="table-scroll">
              <table className="bookmark-table">
                <thead>
                  <tr>
                    <th>网站</th>
                    <th className="col-folder">分组</th>
                    <th className="col-tags">标签</th>
                    <th className="col-open">最近打开</th>
                    <th aria-label="操作" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((bookmark) => {
                    const folder = bookmark.folderId != null ? folderMap.get(bookmark.folderId) : null;
                    const target = urlFor(bookmark, activeMode);
                    return (
                      <tr key={bookmark.id}>
                        <td>
                          <div className="cell-site">
                            <SiteIcon bookmark={bookmark} size={30} />
                            <div className="cell-text">
                              <a
                                className="cell-title"
                                href={target}
                                target="_blank"
                                rel="noreferrer noopener"
                                title={bookmark.title}
                              >
                                {bookmark.pinned ? <IconPin size={12} className="cell-pin" /> : null}
                                {bookmark.title}
                              </a>
                              <span className="cell-host">{hostOf(target)}</span>
                            </div>
                          </div>
                        </td>
                        <td className="col-folder">
                          <span className="muted">{folder?.name ?? '未分类'}</span>
                        </td>
                        <td className="col-tags">
                          <div className="row-tags">
                            {tagsOf(bookmark.tags)
                              .slice(0, 2)
                              .map((tag) => (
                                <span key={tag} className="tag">
                                  {tag}
                                </span>
                              ))}
                          </div>
                        </td>
                        <td className="col-open">
                          <span className="muted" title={bookmark.lastOpenedAt ?? undefined}>
                            {bookmark.lastOpenedAt ? formatRelative(bookmark.lastOpenedAt) : '—'}
                          </span>
                        </td>
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              className={classNames('icon-btn', Boolean(bookmark.favorite) && 'is-starred')}
                              title={bookmark.favorite ? '取消收藏' : '收藏'}
                              aria-label={bookmark.favorite ? '取消收藏' : '收藏'}
                              onClick={() => onToggleFavorite(bookmark)}
                            >
                              <IconStar size={15} filled={Boolean(bookmark.favorite)} />
                            </button>
                            <button
                              type="button"
                              className={classNames('icon-btn', Boolean(bookmark.pinned) && 'is-accent')}
                              title={bookmark.pinned ? '取消置顶' : '置顶'}
                              aria-label={bookmark.pinned ? '取消置顶' : '置顶'}
                              onClick={() => onTogglePin(bookmark)}
                            >
                              <IconPin size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              title="编辑"
                              aria-label={`编辑 ${bookmark.title}`}
                              onClick={() => onEditBookmark(bookmark)}
                            >
                              <IconPencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              title="删除"
                              aria-label={`删除 ${bookmark.title}`}
                              onClick={() => onDeleteBookmark(bookmark)}
                            >
                              <IconTrash size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
