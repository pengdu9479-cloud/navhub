import { useMemo, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import type { Folder } from '../types';
import { Modal } from './Modal';
import { useToast } from './Toast';
import { IconAlert } from '../icons';

interface FolderModalProps {
  folder: Folder | null;
  folders: Folder[];
  defaultParentId: number | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

export function FolderModal({ folder, folders, defaultParentId, onClose, onSaved }: FolderModalProps) {
  const toast = useToast();
  const [name, setName] = useState(folder?.name ?? '');
  const [parentId, setParentId] = useState<number | null>(folder?.parentId ?? defaultParentId ?? null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const blocked = useMemo(() => {
    const set = new Set<number>();
    if (!folder) return set;
    set.add(folder.id);
    const children = new Map<number | null, Folder[]>();
    for (const item of folders) {
      const key = item.parentId ?? null;
      children.set(key, [...(children.get(key) ?? []), item]);
    }
    const walk = (id: number) => {
      for (const child of children.get(id) ?? []) {
        if (set.has(child.id)) continue;
        set.add(child.id);
        walk(child.id);
      }
    };
    walk(folder.id);
    return set;
  }, [folder, folders]);

  const options = useMemo(() => {
    const children = new Map<number | null, Folder[]>();
    for (const item of folders) {
      if (blocked.has(item.id)) continue;
      const key = item.parentId ?? null;
      children.set(key, [...(children.get(key) ?? []), item]);
    }
    for (const list of children.values()) list.sort((a, b) => a.sort - b.sort || a.id - b.id);

    const out: Array<{ folder: Folder; depth: number }> = [];
    const walk = (id: number | null, depth: number) => {
      for (const child of children.get(id) ?? []) {
        out.push({ folder: child, depth });
        walk(child.id, depth + 1);
      }
    };
    walk(null, 0);
    return out.filter(({ folder: item }) => item.parentId == null || !blocked.has(item.parentId));
  }, [blocked, folders]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError('请填写分组名称');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (folder) {
        await api.updateFolder(folder.id, { name: name.trim(), parentId });
        toast('分组已更新', 'success');
      } else {
        await api.createFolder(name.trim(), parentId);
        toast('分组已创建', 'success');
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
      title={folder ? '编辑分组' : '新建分组'}
      subtitle="分组可以嵌套，用来归档不同用途的网站。"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            取消
          </button>
          <button type="submit" form="folder-form" className="btn btn-primary" disabled={busy}>
            {busy ? '保存中…' : folder ? '保存修改' : '创建分组'}
          </button>
        </>
      }
    >
      <form id="folder-form" className="form-stack" onSubmit={handleSubmit}>
        <label className="field">
          <span>分组名称</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="例如：开发工具"
            maxLength={80}
            autoFocus
          />
        </label>

        <label className="field">
          <span>上级分组</span>
          <select
            value={parentId == null ? 'none' : String(parentId)}
            onChange={(event) => setParentId(event.target.value === 'none' ? null : Number(event.target.value))}
          >
            <option value="none">无（放在顶层）</option>
            {options.map(({ folder: item, depth }) => (
              <option key={item.id} value={item.id}>
                {`${'　'.repeat(depth)}${item.name}`}
              </option>
            ))}
          </select>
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
