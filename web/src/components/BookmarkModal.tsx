import { useMemo, useRef, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import type { Bookmark, BookmarkInput, Folder } from '../types';
import { Modal } from './Modal';
import { useToast } from './Toast';
import { IconAlert } from '../icons';

interface BookmarkModalProps {
  bookmark: Bookmark | null;
  folders: Folder[];
  defaultFolderId: number | null;
  defaultFavorite?: boolean;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

function flattenFolders(folders: Folder[]): Array<{ folder: Folder; depth: number }> {
  const children = new Map<number | null, Folder[]>();
  for (const folder of folders) {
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
}

export function BookmarkModal({
  bookmark,
  folders,
  defaultFolderId,
  defaultFavorite = false,
  onClose,
  onSaved,
}: BookmarkModalProps) {
  const toast = useToast();
  const [title, setTitle] = useState(bookmark?.title ?? '');
  const [url, setUrl] = useState(bookmark?.url ?? '');
  const [titleLoading, setTitleLoading] = useState(false);
  const autoTitleRef = useRef(!bookmark);
  const titleRef = useRef(title);
  titleRef.current = title;
  const lastFetchRef = useRef('');
  const [wanUrl, setWanUrl] = useState(bookmark?.wanUrl ?? '');
  const [folderId, setFolderId] = useState<number | null>(bookmark?.folderId ?? defaultFolderId ?? null);
  const [tags, setTags] = useState(bookmark?.tags ?? '');
  const [description, setDescription] = useState(bookmark?.description ?? '');
  const [favorite, setFavorite] = useState(Boolean(bookmark?.favorite ?? defaultFavorite));
  const [pinned, setPinned] = useState(Boolean(bookmark?.pinned));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const options = useMemo(() => flattenFolders(folders), [folders]);
  const isEdit = Boolean(bookmark);

  async function fillTitle(raw: string) {
    const target = raw.trim();
    if (!target) return;
    if (titleRef.current.trim() && !autoTitleRef.current) return;
    if (lastFetchRef.current === target && titleRef.current.trim()) return;
    lastFetchRef.current = target;
    setTitleLoading(true);
    try {
      const result = await api.pageTitle(target);
      if (result.title && (autoTitleRef.current || !titleRef.current.trim())) {
        setTitle(result.title);
        autoTitleRef.current = true;
      }
    } catch {
      /* 抓不到就留空，用户可手填 */
    } finally {
      setTitleLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!url.trim()) {
      setError('请填写网址');
      return;
    }

    setBusy(true);
    let finalTitle = title.trim();
    if (!finalTitle) {
      try {
        const result = await api.pageTitle(url.trim());
        finalTitle = result.title;
        setTitle(result.title);
      } catch {
        /* 忽略，交给服务端用域名兜底 */
      }
    }

    const input: BookmarkInput = {
      title: finalTitle,
      url: url.trim(),
      wanUrl: wanUrl.trim(),
      folderId,
      description: description.trim(),
      tags: tags.trim(),
      favorite,
      pinned,
    };

    try {
      if (bookmark) {
        await api.updateBookmark(bookmark.id, input);
        toast('书签已更新', 'success');
      } else {
        await api.createBookmark(input);
        toast('书签已添加', 'success');
      }
      await onSaved();
      onClose();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : '保存失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={isEdit ? '编辑书签' : '添加书签'}
      subtitle="粘贴网址后会自动读取网页标题，也可以手动修改。"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            取消
          </button>
          <button type="submit" form="bookmark-form" className="btn btn-primary" disabled={busy}>
            {busy ? '保存中…' : isEdit ? '保存修改' : '添加书签'}
          </button>
        </>
      }
    >
      <form id="bookmark-form" className="form-stack" onSubmit={handleSubmit}>
        <label className="field">
          <span>网址（内网 / 默认）</span>
          <input
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://github.com 或 github.com"
            autoFocus={!isEdit}
            spellCheck={false}
            autoComplete="off"
            onPaste={(event) => {
              const pasted = event.clipboardData.getData('text');
              if (pasted.trim()) {
                window.setTimeout(() => void fillTitle(pasted), 0);
              }
            }}
            onBlur={(event) => void fillTitle(event.target.value)}
          />
        </label>

        <label className="field">
          <span>外网地址（可选）</span>
          <input
            value={wanUrl}
            onChange={(event) => setWanUrl(event.target.value)}
            placeholder="https://nas.example.com:5667/music/"
            spellCheck={false}
            autoComplete="off"
          />
          <small className="field-hint">填写后，外网访问导航坞时自动使用这个地址；留空则始终使用上面的网址。</small>
        </label>

        <label className="field">
          <span>
            标题
            {titleLoading ? <em className="field-inline-hint">正在获取网页标题…</em> : null}
          </span>
          <input
            value={title}
            onChange={(event) => {
              autoTitleRef.current = false;
              setTitle(event.target.value);
            }}
            placeholder={titleLoading ? '正在获取网页标题…' : '例如：GitHub（留空时使用域名）'}
            maxLength={300}
          />
        </label>

        <div className="field-row">
          <label className="field">
            <span>分组</span>
            <select
              value={folderId == null ? 'none' : String(folderId)}
              onChange={(event) => setFolderId(event.target.value === 'none' ? null : Number(event.target.value))}
            >
              <option value="none">未分类</option>
              {options.map(({ folder, depth }) => (
                <option key={folder.id} value={folder.id}>
                  {`${'　'.repeat(depth)}${folder.name}`}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>标签</span>
            <input
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder="开发, 工具（逗号分隔）"
              maxLength={200}
            />
          </label>
        </div>

        <label className="field">
          <span>备注 / 摘要</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="可选，写一段摘要或备注，收藏页会显示在这里"
            rows={3}
            maxLength={4000}
          />
        </label>

        <label className="switch-row">
          <span>
            <strong>星标收藏</strong>
            <small>收进「收藏」，首页和书签管理都可以快速筛选</small>
          </span>
          <span className={`switch ${favorite ? 'is-on' : ''}`}>
            <input
              type="checkbox"
              checked={favorite}
              onChange={(event) => setFavorite(event.target.checked)}
              aria-label="星标收藏"
            />
            <span className="switch-knob" />
          </span>
        </label>

        <label className="switch-row">
          <span>
            <strong>置顶显示</strong>
            <small>置顶的书签优先出现在首页顶部</small>
          </span>
          <span className={`switch ${pinned ? 'is-on' : ''}`}>
            <input
              type="checkbox"
              checked={pinned}
              onChange={(event) => setPinned(event.target.checked)}
              aria-label="置顶显示"
            />
            <span className="switch-knob" />
          </span>
        </label>

        {error ? (
          <p className="form-error">
            <IconAlert size={15} />
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
