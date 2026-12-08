import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { api, download, ApiError } from '../api';
import type { AppData, Snapshot } from '../types';
import { classNames, formatBytes, formatRelative, formatDate } from '../util';
import { useToast } from './Toast';
import { useConfirm } from './Confirm';
import {
  IconArchive,
  IconDownload,
  IconHardDrive,
  IconRefresh,
  IconTrash,
  IconUpload,
} from '../icons';

interface BackupProps {
  data: AppData;
  onDataChanged: () => Promise<void>;
  onGoHome: () => void;
}

interface PickedFile {
  name: string;
  format: 'html' | 'json';
  content: string;
  size: number;
}

const KIND_LABEL: Record<string, string> = {
  import: '导入',
  manual: '手动',
  auto: '自动',
  restore: '恢复',
};

function detectFormat(name: string, content: string): 'html' | 'json' {
  if (/\.json$/i.test(name)) return 'json';
  const head = content.trimStart().slice(0, 200);
  if (head.startsWith('{') || head.startsWith('[')) return 'json';
  return 'html';
}

export function Backup({ data, onDataChanged, onGoHome }: BackupProps) {
  const toast = useToast();
  const confirm = useConfirm();
  const inputRef = useRef<HTMLInputElement>(null);

  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadSnapshots = useCallback(async () => {
    try {
      const result = await api.snapshots();
      setSnapshots(result.snapshots);
    } catch (caught) {
      toast(caught instanceof ApiError ? caught.message : '读取备份列表失败', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadSnapshots();
  }, [loadSnapshots]);

  const totalSize = useMemo(
    () => snapshots.reduce((sum, snapshot) => sum + snapshot.size, 0),
    [snapshots],
  );

  async function pick(fileList: FileList | null) {
    const picked = fileList?.[0];
    if (!picked) return;
    if (picked.size > 20 * 1024 * 1024) {
      toast('文件超过 20MB，无法导入', 'error');
      return;
    }
    const content = await picked.text();
    setFile({
      name: picked.name,
      format: detectFormat(picked.name, content),
      content,
      size: picked.size,
    });
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    void pick(event.target.files);
    event.target.value = '';
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void pick(event.dataTransfer.files);
  }

  async function handleImport() {
    if (!file) return;

    if (mode === 'replace') {
      const ok = await confirm({
        title: '覆盖现有书签？',
        message: `导入前会自动创建一份快照，但当前 ${data.stats.bookmarks} 个书签会被清空，然后写入文件中的书签。确定继续吗？`,
        confirmText: '覆盖导入',
        danger: true,
      });
      if (!ok) return;
    }

    setImporting(true);
    try {
      const result = await api.importBookmarks(file.format, file.content, mode);
      toast(
        `导入完成：新增 ${result.added} 条，跳过重复或无效 ${result.skipped} 条`,
        'success',
      );
      setFile(null);
      await onDataChanged();
      await loadSnapshots();
    } catch (caught) {
      toast(caught instanceof ApiError ? caught.message : '导入失败，请检查文件格式', 'error');
    } finally {
      setImporting(false);
    }
  }

  async function handleBackupNow() {
    setBusy(true);
    try {
      await api.createSnapshot('手动备份');
      toast('已创建新的书签快照', 'success');
      await loadSnapshots();
    } catch (caught) {
      toast(caught instanceof ApiError ? caught.message : '备份失败', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore(snapshot: Snapshot) {
    const ok = await confirm({
      title: `恢复到 ${formatRelative(snapshot.createdAt)} 的快照？`,
      message: `当前的书签和分组会被这份快照替换（${snapshot.itemCount} 个书签）。恢复前会自动再备份一次，可以随时反悔。`,
      confirmText: '恢复快照',
      danger: true,
    });
    if (!ok) return;

    setBusy(true);
    try {
      await api.restoreSnapshot(snapshot.id);
      toast('已恢复快照', 'success');
      await onDataChanged();
      await loadSnapshots();
    } catch (caught) {
      toast(caught instanceof ApiError ? caught.message : '恢复失败', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(snapshot: Snapshot) {
    const ok = await confirm({
      title: '删除这份快照？',
      message: '快照文件会一并删除，且无法恢复。',
      confirmText: '删除',
      danger: true,
    });
    if (!ok) return;

    try {
      await api.deleteSnapshot(snapshot.id);
      toast('快照已删除', 'success');
      await loadSnapshots();
    } catch (caught) {
      toast(caught instanceof ApiError ? caught.message : '删除失败', 'error');
    }
  }

  return (
    <div className="page backup-page">
      <header className="page-head">
        <div>
          <h1>书签备份</h1>
          <p>把浏览器书签导入进来集中管理，或随时导出成 HTML / JSON 文件存到别处。</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => void handleBackupNow()} disabled={busy}>
          <IconHardDrive size={17} />
          立即备份
        </button>
      </header>

      <div className="backup-grid">
        <section className="panel import-panel">
          <div className="panel-head">
            <h2>
              <IconUpload size={18} />
              导入书签
            </h2>
            <span className="muted">支持 Chrome / Edge / Firefox / Safari 导出的 HTML</span>
          </div>

          <div
            className={classNames('dropzone', dragging && 'is-dragging', file && 'has-file')}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click();
            }}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".html,.htm,.json,text/html,application/json"
              onChange={onFileChange}
              hidden
            />
            {file ? (
              <>
                <span className="dropzone-icon">
                  <IconArchive size={22} />
                </span>
                <strong>{file.name}</strong>
                <span className="muted">
                  {file.format === 'html' ? '浏览器书签 HTML' : 'JSON 备份'} · {formatBytes(file.size)}
                </span>
                <span className="link">重新选择文件</span>
              </>
            ) : (
              <>
                <span className="dropzone-icon">
                  <IconUpload size={22} />
                </span>
                <strong>点击选择文件，或把文件拖到这里</strong>
                <span className="muted">浏览器导出的 .html 书签文件，或 NavHub 导出的 .json 备份</span>
              </>
            )}
          </div>

          <div className="mode-row" role="radiogroup" aria-label="导入方式">
            <label className={classNames('mode-option', mode === 'merge' && 'is-active')}>
              <input
                type="radio"
                name="import-mode"
                checked={mode === 'merge'}
                onChange={() => setMode('merge')}
              />
              <span>
                <strong>合并去重</strong>
                <small>保留现有书签，只补充新的网址</small>
              </span>
            </label>
            <label className={classNames('mode-option', mode === 'replace' && 'is-active')}>
              <input
                type="radio"
                name="import-mode"
                checked={mode === 'replace'}
                onChange={() => setMode('replace')}
              />
              <span>
                <strong>覆盖导入</strong>
                <small>清空现有书签后再导入（会先自动备份）</small>
              </span>
            </label>
          </div>

          <div className="panel-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleImport()}
              disabled={!file || importing}
            >
              {importing ? '导入中…' : file ? '开始导入' : '请先选择文件'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={onGoHome}>
              返回首页看看
            </button>
          </div>

          <details className="help">
            <summary>怎么从浏览器导出书签？</summary>
            <ul>
              <li>
                <strong>Chrome / Edge</strong>：书签管理器（Ctrl/Cmd+Shift+O）→ 右上角 ⋮ → 导出书签
              </li>
              <li>
                <strong>Firefox</strong>：书签 → 管理书签 → 导入和备份 → 导出书签到 HTML
              </li>
              <li>
                <strong>Safari</strong>：文件 → 导出 → 书签（导出为 HTML）
              </li>
            </ul>
          </details>
        </section>

        <section className="panel export-panel">
          <div className="panel-head">
            <h2>
              <IconDownload size={18} />
              导出与迁移
            </h2>
          </div>
          <p className="panel-note">
            导出的 HTML 可以直接再导回浏览器，JSON 则保留分组、标签、备注和点击次数，适合备份迁移。
          </p>
          <div className="export-actions">
            <button type="button" className="export-item" onClick={() => download('/api/export/html')}>
              <span className="export-icon">.html</span>
              <span>
                <strong>导出浏览器书签</strong>
                <small>可导入 Chrome / Edge / Firefox / Safari</small>
              </span>
            </button>
            <button type="button" className="export-item" onClick={() => download('/api/export/json')}>
              <span className="export-icon">.json</span>
              <span>
                <strong>导出完整备份</strong>
                <small>包含分组、标签、备注与打开次数</small>
              </span>
            </button>
          </div>
          <div className="export-stats">
            <div>
              <strong>{data.stats.bookmarks}</strong>
              <span>当前书签</span>
            </div>
            <div>
              <strong>{data.stats.folders}</strong>
              <span>分组</span>
            </div>
            <div>
              <strong>{snapshots.length}</strong>
              <span>快照</span>
            </div>
            <div>
              <strong>{formatBytes(totalSize)}</strong>
              <span>快照占用</span>
            </div>
          </div>
        </section>
      </div>

      <section className="panel snapshots-panel">
        <div className="panel-head">
          <h2>
            <IconArchive size={18} />
            快照历史
            <span className="panel-count">最近自动保留 30 份</span>
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void loadSnapshots()}>
            <IconRefresh size={15} />
            刷新
          </button>
        </div>

        {loading ? (
          <p className="inline-empty">正在读取快照…</p>
        ) : snapshots.length === 0 ? (
          <p className="inline-empty">还没有快照。导入书签或点击「立即备份」都会自动生成。</p>
        ) : (
          <div className="table-scroll">
            <table className="bookmark-table snapshot-table">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>类型</th>
                  <th>内容</th>
                  <th>大小</th>
                  <th aria-label="操作" />
                </tr>
              </thead>
              <tbody>
                {snapshots.map((snapshot) => (
                  <tr key={snapshot.id}>
                    <td>
                      <div className="cell-text">
                        <span className="cell-title" title={formatDate(snapshot.createdAt)}>
                          {formatRelative(snapshot.createdAt)}
                        </span>
                        <span className="cell-host">{snapshot.note || '—'}</span>
                      </div>
                    </td>
                    <td>
                      <span className={`badge badge-${snapshot.kind}`}>
                        {KIND_LABEL[snapshot.kind] ?? snapshot.kind}
                      </span>
                    </td>
                    <td>
                      <span className="muted">
                        {snapshot.itemCount} 个书签 · {snapshot.folderCount} 个分组
                      </span>
                    </td>
                    <td>
                      <span className="muted">{formatBytes(snapshot.size)}</span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          title="下载"
                          aria-label="下载快照"
                          onClick={() => download(`/api/snapshots/${snapshot.id}/download`)}
                        >
                          <IconDownload size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="恢复"
                          aria-label="恢复快照"
                          disabled={busy}
                          onClick={() => void handleRestore(snapshot)}
                        >
                          <IconRefresh size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          title="删除"
                          aria-label="删除快照"
                          onClick={() => void handleDelete(snapshot)}
                        >
                          <IconTrash size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
