import express from 'express';
import {
  createSnapshot,
  deleteSnapshot,
  dumpState,
  getSnapshot,
  importBookmarks,
  listSnapshots,
  maybeAutoSnapshot,
  restoreSnapshot,
  snapshotFilePath,
} from '../backup.js';
import { requireAuth } from '../auth.js';
import { buildBookmarkHtml } from '../bookmarkHtml.js';
import { badRequest, cleanText, notFound, toId } from '../util.js';
import { getSetting } from '../db.js';

const router = express.Router();
router.use(requireAuth);

function stamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
}

router.post('/import', (req, res) => {
  const format = String(req.body?.format ?? '').toLowerCase();
  if (format !== 'html' && format !== 'json') throw badRequest('导入格式仅支持 html 或 json');
  const mode = req.body?.mode === 'replace' ? 'replace' : 'merge';
  const content = req.body?.content;
  if (typeof content !== 'string' || !content.trim()) throw badRequest('导入内容为空');

  const result = importBookmarks({ format, content, mode });
  res.json(result);
});

router.get('/export/html', (req, res) => {
  const state = dumpState();
  const siteTitle = getSetting('site_title', '导航坞');
  const html = buildBookmarkHtml(state, siteTitle);
  const filename = `navhub-bookmarks-${stamp()}.html`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(html);
});

router.get('/export/json', (req, res) => {
  const state = dumpState();
  const filename = `navhub-backup-${stamp()}.json`;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(JSON.stringify(state, null, 2));
});

router.get('/snapshots', (req, res) => {
  maybeAutoSnapshot();
  res.json({ snapshots: listSnapshots() });
});

router.post('/snapshots', (req, res) => {
  const note = cleanText(req.body?.note, { max: 100, field: '备注' }) || '手动备份';
  res.status(201).json({ snapshot: createSnapshot('manual', note) });
});

router.get('/snapshots/:id/download', (req, res) => {
  const snapshot = getSnapshot(toId(req.params.id));
  if (!snapshot) throw notFound('快照不存在');

  const filename = `navhub-backup-${snapshot.createdAt.slice(0, 10)}-${snapshot.id}.json`;
  res.sendFile(
    snapshotFilePath(snapshot),
    {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    },
    (error) => {
      if (error && !res.headersSent) {
        res.status(410).json({ error: '快照文件已丢失' });
      }
    },
  );
});

router.post('/snapshots/:id/restore', (req, res) => {
  const result = restoreSnapshot(toId(req.params.id));
  if (!result) throw notFound('快照不存在');
  res.json(result);
});

router.delete('/snapshots/:id', (req, res) => {
  const ok = deleteSnapshot(toId(req.params.id));
  if (!ok) throw notFound('快照不存在');
  res.json({ ok: true });
});

export default router;
