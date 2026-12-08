import express from 'express';
import { getDb, getSetting } from '../db.js';
import { getPreferences } from '../weather.js';
import { requireAuth } from '../auth.js';
import {
  badRequest,
  cleanText,
  normalizeUrl,
  notFound,
  titleFromUrl,
  toBool,
  toId,
} from '../util.js';

const router = express.Router();
router.use(requireAuth);

const BOOKMARK_COLUMNS = `
  id, folder_id AS folderId, title, url, description, tags, icon, wan_url AS wanUrl,
  favorite, pinned, sort, clicks, last_opened_at AS lastOpenedAt,
  created_at AS createdAt, updated_at AS updatedAt
`;

function cleanTags(value) {
  return String(value ?? '')
    .split(/[,，;；]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 20)
    .join(',');
}

function cleanIcon(value) {
  const icon = String(value ?? '').trim();
  if (!icon) return '';
  if (/^data:image\//i.test(icon) && icon.length <= 20000) return icon;
  if (/^https?:\/\//i.test(icon) && icon.length <= 2048) return icon;
  if (/^\/icons\/[a-z0-9._-]+\.(png|svg|webp|jpe?g|ico)$/i.test(icon)) return icon;
  return '';
}

function folderExists(id) {
  return Boolean(getDb().prepare('SELECT 1 FROM folders WHERE id = ?').get(id));
}

function wouldCreateCycle(id, parentId) {
  if (parentId == null) return false;
  if (parentId === id) return true;
  const rows = getDb()
    .prepare(
      `WITH RECURSIVE up(id, parent_id) AS (
         SELECT id, parent_id FROM folders WHERE id = ?
         UNION ALL
         SELECT f.id, f.parent_id FROM folders f JOIN up ON f.id = up.parent_id
       ) SELECT id FROM up`,
    )
    .all(parentId);
  return rows.some((row) => Number(row.id) === Number(id));
}

router.get('/state', (req, res) => {
  const db = getDb();
  const folders = db
    .prepare(
      'SELECT id, name, parent_id AS parentId, sort, created_at AS createdAt FROM folders ORDER BY sort, id',
    )
    .all();
  const bookmarks = db
    .prepare(`SELECT ${BOOKMARK_COLUMNS} FROM bookmarks ORDER BY pinned DESC, sort, id`)
    .all();

  res.json({
    folders,
    bookmarks,
    siteTitle: getSetting('site_title', '导航坞'),
    preferences: getPreferences(),
    stats: {
      folders: folders.length,
      bookmarks: bookmarks.length,
      pinned: bookmarks.filter((bookmark) => bookmark.pinned).length,
      favorites: bookmarks.filter((bookmark) => bookmark.favorite).length,
      clicks: bookmarks.reduce((sum, bookmark) => sum + (bookmark.clicks || 0), 0),
    },
  });
});

/* ------------------------------- 文件夹 ------------------------------- */

router.post('/folders', (req, res) => {
  const name = cleanText(req.body?.name, { max: 80, field: '文件夹名称', required: true });
  const parentId = toId(req.body?.parentId);
  if (parentId != null && !folderExists(parentId)) throw badRequest('父文件夹不存在');

  const db = getDb();
  const { maxSort } = db
    .prepare('SELECT COALESCE(MAX(sort), -1) AS maxSort FROM folders WHERE parent_id IS ?')
    .get(parentId);
  const info = db
    .prepare('INSERT INTO folders(name, parent_id, sort) VALUES(?, ?, ?)')
    .run(name, parentId, maxSort + 1);

  const folder = db
    .prepare('SELECT id, name, parent_id AS parentId, sort, created_at AS createdAt FROM folders WHERE id = ?')
    .get(Number(info.lastInsertRowid));
  res.status(201).json({ folder });
});

router.patch('/folders/:id', (req, res) => {
  const id = toId(req.params.id);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM folders WHERE id = ?').get(id);
  if (!existing) throw notFound('文件夹不存在');

  let name = existing.name;
  if (Object.prototype.hasOwnProperty.call(req.body ?? {}, 'name')) {
    name = cleanText(req.body.name, { max: 80, field: '文件夹名称', required: true });
  }

  let parentId = existing.parent_id;
  if (Object.prototype.hasOwnProperty.call(req.body ?? {}, 'parentId')) {
    parentId = toId(req.body.parentId);
    if (parentId != null) {
      if (!folderExists(parentId)) throw badRequest('父文件夹不存在');
      if (wouldCreateCycle(id, parentId)) throw badRequest('不能把文件夹移动到它自己或子文件夹里');
    }
  }

  db.prepare('UPDATE folders SET name = ?, parent_id = ? WHERE id = ?').run(name, parentId, id);
  const folder = db
    .prepare('SELECT id, name, parent_id AS parentId, sort, created_at AS createdAt FROM folders WHERE id = ?')
    .get(id);
  res.json({ folder });
});

router.delete('/folders/:id', (req, res) => {
  const id = toId(req.params.id);
  const db = getDb();
  const existing = db.prepare('SELECT id FROM folders WHERE id = ?').get(id);
  if (!existing) throw notFound('文件夹不存在');

  const { n: moved } = db
    .prepare(
      `WITH RECURSIVE tree(id) AS (
         SELECT id FROM folders WHERE id = ?
         UNION ALL SELECT f.id FROM folders f JOIN tree t ON f.parent_id = t.id
       ) SELECT COUNT(*) AS n FROM bookmarks WHERE folder_id IN (SELECT id FROM tree)`,
    )
    .get(id);

  db.prepare('DELETE FROM folders WHERE id = ?').run(id);
  res.json({ ok: true, moved });
});

/* -------------------------------- 书签 -------------------------------- */

router.post('/bookmarks', (req, res) => {
  const body = req.body ?? {};
  const url = normalizeUrl(body.url);
  const title = cleanText(body.title, { max: 300, field: '标题' }) || titleFromUrl(url);
  const folderId = toId(body.folderId);
  if (folderId != null && !folderExists(folderId)) throw badRequest('文件夹不存在');

  const description = cleanText(body.description, { max: 1000, field: '描述' });
  const tags = cleanTags(body.tags);
  const icon = cleanIcon(body.icon);
  const wanUrl = body.wanUrl ? normalizeUrl(body.wanUrl) : '';
  const favorite = toBool(body.favorite) ? 1 : 0;
  const pinned = toBool(body.pinned) ? 1 : 0;

  const db = getDb();
  const { maxSort } = db
    .prepare('SELECT COALESCE(MAX(sort), -1) AS maxSort FROM bookmarks WHERE folder_id IS ?')
    .get(folderId);
  const info = db
    .prepare(
      `INSERT INTO bookmarks(title, url, folder_id, description, tags, icon, wan_url, favorite, pinned, sort)
       VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(title, url, folderId, description, tags, icon, wanUrl, favorite, pinned, maxSort + 1);

  const bookmark = db.prepare(`SELECT ${BOOKMARK_COLUMNS} FROM bookmarks WHERE id = ?`).get(
    Number(info.lastInsertRowid),
  );
  res.status(201).json({ bookmark });
});

router.patch('/bookmarks/:id', (req, res) => {
  const id = toId(req.params.id);
  const db = getDb();
  const existing = db.prepare(`SELECT ${BOOKMARK_COLUMNS} FROM bookmarks WHERE id = ?`).get(id);
  if (!existing) throw notFound('书签不存在');

  const body = req.body ?? {};
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);

  const url = has('url') ? normalizeUrl(body.url) : existing.url;
  const title = has('title')
    ? cleanText(body.title, { max: 300, field: '标题' }) || titleFromUrl(url)
    : existing.title;
  const folderId = has('folderId') ? toId(body.folderId) : existing.folderId;
  if (folderId != null && !folderExists(folderId)) throw badRequest('文件夹不存在');
  const description = has('description')
    ? cleanText(body.description, { max: 1000, field: '描述' })
    : existing.description;
  const tags = has('tags') ? cleanTags(body.tags) : existing.tags;
  const icon = has('icon') ? cleanIcon(body.icon) : existing.icon;
  const wanUrl = has('wanUrl')
    ? String(body.wanUrl ?? '').trim()
      ? normalizeUrl(body.wanUrl)
      : ''
    : existing.wanUrl;
  const favorite = has('favorite') ? (toBool(body.favorite) ? 1 : 0) : existing.favorite;
  const pinned = has('pinned') ? (toBool(body.pinned) ? 1 : 0) : existing.pinned;

  db.prepare(
    `UPDATE bookmarks
        SET title = ?, url = ?, folder_id = ?, description = ?, tags = ?, icon = ?, wan_url = ?,
            favorite = ?, pinned = ?, updated_at = datetime('now')
      WHERE id = ?`,
  ).run(title, url, folderId, description, tags, icon, wanUrl, favorite, pinned, id);

  const bookmark = db.prepare(`SELECT ${BOOKMARK_COLUMNS} FROM bookmarks WHERE id = ?`).get(id);
  res.json({ bookmark });
});

router.delete('/bookmarks/:id', (req, res) => {
  const id = toId(req.params.id);
  const info = getDb().prepare('DELETE FROM bookmarks WHERE id = ?').run(id);
  if (!info.changes) throw notFound('书签不存在');
  res.json({ ok: true });
});

router.post('/bookmarks/:id/visit', (req, res) => {
  const id = toId(req.params.id);
  const info = getDb()
    .prepare(
      `UPDATE bookmarks SET clicks = clicks + 1, last_opened_at = datetime('now') WHERE id = ?`,
    )
    .run(id);
  if (!info.changes) throw notFound('书签不存在');
  res.json({ ok: true });
});

router.get('/stats', (req, res) => {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT COUNT(*) AS bookmarks,
              COALESCE(SUM(clicks), 0) AS clicks
         FROM bookmarks`,
    )
    .get();
  const { n: folders } = db.prepare('SELECT COUNT(*) AS n FROM folders').get();
  res.json({ ...row, folders });
});

export default router;
