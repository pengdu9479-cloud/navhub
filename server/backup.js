import fs from 'node:fs';
import path from 'node:path';
import { SNAPSHOT_DIR } from './config.js';
import { getDb, transaction } from './db.js';
import { normalizeUrl, urlKey, titleFromUrl } from './util.js';
import { parseBookmarkHtml } from './bookmarkHtml.js';

const KEEP_AUTO = 30;

export function dumpState() {
  const db = getDb();
  return {
    app: 'navhub',
    version: 1,
    exportedAt: new Date().toISOString(),
    folders: db
      .prepare(
        'SELECT id, name, parent_id AS parentId, sort, created_at AS createdAt FROM folders ORDER BY sort, id',
      )
      .all(),
    bookmarks: db
      .prepare(
        `SELECT id, folder_id AS folderId, title, url, description, tags, icon, wan_url AS wanUrl,
                favorite, pinned, sort, clicks, last_opened_at AS lastOpenedAt,
                created_at AS createdAt, updated_at AS updatedAt
           FROM bookmarks ORDER BY pinned DESC, sort, id`,
      )
      .all(),
  };
}

export function listSnapshots() {
  return getDb()
    .prepare(
      `SELECT id, kind, note, filename, format, item_count AS itemCount,
              folder_count AS folderCount, size, created_at AS createdAt
         FROM snapshots ORDER BY id DESC`,
    )
    .all();
}

export function getSnapshot(id) {
  return getDb()
    .prepare(
      `SELECT id, kind, note, filename, format, item_count AS itemCount,
              folder_count AS folderCount, size, created_at AS createdAt
         FROM snapshots WHERE id = ?`,
    )
    .get(id);
}

export function snapshotFilePath(snapshot) {
  return path.join(SNAPSHOT_DIR, path.basename(snapshot.filename));
}

export function createSnapshot(kind, note = '') {
  const state = dumpState();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${stamp}-${kind}.json`;
  const filePath = path.join(SNAPSHOT_DIR, filename);
  const json = JSON.stringify(state, null, 2);
  fs.writeFileSync(filePath, json, 'utf8');

  const info = getDb()
    .prepare(
      `INSERT INTO snapshots(kind, note, filename, format, item_count, folder_count, size)
       VALUES(?, ?, ?, 'json', ?, ?, ?)`,
    )
    .run(kind, note, filename, state.bookmarks.length, state.folders.length, Buffer.byteLength(json));

  pruneSnapshots();
  return getSnapshot(Number(info.lastInsertRowid));
}

export function deleteSnapshot(id) {
  const snapshot = getSnapshot(id);
  if (!snapshot) return false;
  try {
    fs.unlinkSync(snapshotFilePath(snapshot));
  } catch {
    /* 文件可能已被手动删除 */
  }
  getDb().prepare('DELETE FROM snapshots WHERE id = ?').run(id);
  return true;
}

function pruneSnapshots() {
  const rows = getDb()
    .prepare(
      "SELECT id, filename FROM snapshots WHERE kind IN ('import','auto','restore') ORDER BY id DESC",
    )
    .all();
  for (const row of rows.slice(KEEP_AUTO)) {
    try {
      fs.unlinkSync(path.join(SNAPSHOT_DIR, path.basename(row.filename)));
    } catch {
      /* ignore */
    }
    getDb().prepare('DELETE FROM snapshots WHERE id = ?').run(row.id);
  }
}

/**
 * 把 navhub JSON 的文件夹树转换成路径，便于统一按路径导入。
 */
function folderPaths(folders) {
  const byId = new Map(folders.map((folder) => [Number(folder.id), folder]));
  const cache = new Map();

  const pathOf = (id, guard = new Set()) => {
    const key = id ?? null;
    if (key === null) return [];
    if (cache.has(key)) return cache.get(key);
    if (guard.has(key)) return [];
    guard.add(key);
    const folder = byId.get(Number(key));
    if (!folder) return [];
    const parentPath = folder.parentId == null ? [] : pathOf(Number(folder.parentId), guard);
    const result = [...parentPath, String(folder.name ?? '').trim()].filter(Boolean);
    cache.set(key, result);
    return result;
  };

  return pathOf;
}

function parseImportPayload(format, content) {
  const raw = String(content ?? '');
  if (!raw.trim()) throw Object.assign(new Error('导入内容为空'), { status: 400 });

  if (format === 'html') {
    const items = parseBookmarkHtml(raw);
    if (!items.length) throw Object.assign(new Error('没有在文件中找到书签'), { status: 400 });
    return items.map((item) => ({
      path: item.path,
      title: item.title,
      url: item.url,
      icon: item.icon,
      description: '',
      tags: '',
    }));
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw Object.assign(new Error('JSON 文件解析失败'), { status: 400 });
  }

  if (data && data.app === 'navhub' && Array.isArray(data.bookmarks)) {
    const folders = Array.isArray(data.folders) ? data.folders : [];
    const pathOf = folderPaths(folders);
    return data.bookmarks.map((bookmark) => ({
      path: pathOf(bookmark.folderId ?? null),
      title: String(bookmark.title ?? ''),
      url: String(bookmark.url ?? ''),
      icon: String(bookmark.icon ?? ''),
      description: String(bookmark.description ?? ''),
      tags: String(bookmark.tags ?? ''),
      wanUrl: String(bookmark.wanUrl ?? ''),
      favorite: Number(bookmark.favorite) ? 1 : 0,
      pinned: Number(bookmark.pinned) ? 1 : 0,
      createdAt: bookmark.createdAt ?? null,
    }));
  }

  const list = Array.isArray(data) ? data : Array.isArray(data?.bookmarks) ? data.bookmarks : null;
  if (!list) throw Object.assign(new Error('无法识别的 JSON 结构，请使用 NavHub 导出的备份文件'), { status: 400 });

  return list.map((item) => {
    const folderPath = Array.isArray(item.path)
      ? item.path.map(String)
      : String(item.folder ?? '')
          .split('/')
          .map((part) => part.trim())
          .filter(Boolean);
    return {
      path: folderPath,
      title: String(item.title ?? ''),
      url: String(item.url ?? ''),
      icon: String(item.icon ?? ''),
      description: String(item.description ?? ''),
      tags: String(item.tags ?? ''),
      wanUrl: String(item.wanUrl ?? ''),
      favorite: Number(item.favorite) ? 1 : 0,
      pinned: Number(item.pinned) ? 1 : 0,
    };
  });
}

function ensureFolder(db, name, parentId, cache) {
  const key = `${parentId ?? 'root'}\u0000${name}`;
  if (cache.has(key)) return { id: cache.get(key), created: false };

  const existing = db
    .prepare('SELECT id FROM folders WHERE name = ? AND parent_id IS ?')
    .get(name, parentId);
  let id;
  let created = false;
  if (existing) {
    id = existing.id;
  } else {
    const { maxSort } = db
      .prepare('SELECT COALESCE(MAX(sort), -1) AS maxSort FROM folders WHERE parent_id IS ?')
      .get(parentId);
    id = Number(
      db
        .prepare('INSERT INTO folders(name, parent_id, sort) VALUES(?, ?, ?)')
        .run(name, parentId, maxSort + 1).lastInsertRowid,
    );
    created = true;
  }
  cache.set(key, id);
  return { id, created };
}

/**
 * 导入书签。mode = merge 合并去重 / replace 清空后导入。
 */
export function importBookmarks({ format, content, mode = 'merge' }) {
  const items = parseImportPayload(format, content);
  const replace = mode === 'replace';
  const db = getDb();

  const snapshot = createSnapshot('import', `${replace ? '覆盖导入' : '合并导入'}（${items.length} 条）`);

  const result = transaction(() => {
    if (replace) {
      db.exec('DELETE FROM bookmarks; DELETE FROM folders;');
    }

    const seen = new Set(
      db
        .prepare('SELECT url FROM bookmarks')
        .all()
        .map((row) => urlKey(row.url)),
    );
    const folderCache = new Map();
    const insert = db.prepare(
      `INSERT INTO bookmarks(title, url, folder_id, description, tags, icon, wan_url, favorite, pinned, sort)
       VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    let added = 0;
    let skipped = 0;
    let foldersCreated = 0;
    let sort = 0;

    for (const item of items) {
      let url;
      try {
        url = normalizeUrl(item.url);
      } catch {
        skipped += 1;
        continue;
      }
      const key = urlKey(url);
      if (seen.has(key)) {
        skipped += 1;
        continue;
      }
      seen.add(key);

      let parentId = null;
      for (const rawName of item.path) {
        const name = String(rawName).trim().slice(0, 80);
        if (!name) continue;
        const folder = ensureFolder(db, name, parentId, folderCache);
        parentId = folder.id;
        if (folder.created) foldersCreated += 1;
      }

      const title = String(item.title ?? '').trim().slice(0, 300) || titleFromUrl(url);
      const tags = String(item.tags ?? '').trim().slice(0, 200);
      const description = String(item.description ?? '').trim().slice(0, 4000);
      const icon = String(item.icon ?? '').trim().slice(0, 20000);
      let wanUrl = '';
      if (item.wanUrl) {
        try {
          wanUrl = normalizeUrl(item.wanUrl);
        } catch {
          wanUrl = '';
        }
      }

      insert.run(
        title,
        url,
        parentId,
        description,
        tags,
        icon,
        wanUrl,
        Number(item.favorite) ? 1 : 0,
        Number(item.pinned) ? 1 : 0,
        sort++,
      );
      added += 1;
    }

    return { added, skipped, foldersCreated };
  });

  return {
    ok: true,
    mode: replace ? 'replace' : 'merge',
    added: result.added,
    skipped: result.skipped,
    foldersCreated: result.foldersCreated,
    snapshot,
  };
}

export function restoreSnapshot(id) {
  const snapshot = getSnapshot(id);
  if (!snapshot) return null;

  let data;
  try {
    data = JSON.parse(fs.readFileSync(snapshotFilePath(snapshot), 'utf8'));
  } catch {
    throw Object.assign(new Error('快照文件已丢失或损坏'), { status: 410 });
  }
  if (!data || data.app !== 'navhub' || !Array.isArray(data.folders) || !Array.isArray(data.bookmarks)) {
    throw Object.assign(new Error('快照格式不正确'), { status: 422 });
  }

  const safety = createSnapshot('restore', `恢复快照 #${id} 前的自动备份`);
  const db = getDb();

  transaction(() => {
    db.exec('DELETE FROM bookmarks; DELETE FROM folders;');

    const insertFolder = db.prepare(
      'INSERT INTO folders(id, name, parent_id, sort, created_at) VALUES(?, ?, ?, ?, ?)',
    );
    const setParent = db.prepare('UPDATE folders SET parent_id = ? WHERE id = ?');

    for (const folder of data.folders) {
      const created =
        String(folder.createdAt ?? '').trim() || new Date().toISOString().slice(0, 19).replace('T', ' ');
      insertFolder.run(
        Number(folder.id),
        String(folder.name ?? '未命名'),
        null,
        Number(folder.sort ?? 0),
        created,
      );
    }
    for (const folder of data.folders) {
      if (folder.parentId != null) {
        setParent.run(Number(folder.parentId), Number(folder.id));
      }
    }

    const insertBookmark = db.prepare(
      `INSERT INTO bookmarks(id, title, url, folder_id, description, tags, icon, wan_url, favorite, pinned, sort,
                             clicks, last_opened_at, created_at, updated_at)
       VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const bookmark of data.bookmarks) {
      const created =
        String(bookmark.createdAt ?? '').trim() || new Date().toISOString().slice(0, 19).replace('T', ' ');
      insertBookmark.run(
        Number(bookmark.id),
        String(bookmark.title ?? ''),
        String(bookmark.url ?? ''),
        bookmark.folderId != null ? Number(bookmark.folderId) : null,
        String(bookmark.description ?? ''),
        String(bookmark.tags ?? ''),
        String(bookmark.icon ?? ''),
        String(bookmark.wanUrl ?? ''),
        Number(bookmark.favorite) ? 1 : 0,
        Number(bookmark.pinned) ? 1 : 0,
        Number(bookmark.sort ?? 0),
        Number(bookmark.clicks ?? 0),
        bookmark.lastOpenedAt ?? null,
        created,
        created,
      );
    }
  });

  return { ok: true, snapshot: safety, restored: snapshot };
}

export function statsOf(state) {
  const bookmarks = state.bookmarks;
  return {
    folders: state.folders.length,
    bookmarks: bookmarks.length,
    pinned: bookmarks.filter((bookmark) => bookmark.pinned).length,
    clicks: bookmarks.reduce((sum, bookmark) => sum + (bookmark.clicks || 0), 0),
  };
}

/**
 * 每 24 小时自动生成一次快照，由定时器调用。
 */
export function maybeAutoSnapshot() {
  const db = getDb();
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM bookmarks').get();
  if (!n) return null;
  const last = db
    .prepare("SELECT created_at AS createdAt FROM snapshots WHERE kind = 'auto' ORDER BY id DESC LIMIT 1")
    .get();
  const lastTime = last ? Date.parse(`${last.createdAt.replace(' ', 'T')}Z`) : 0;
  if (Number.isFinite(lastTime) && Date.now() - lastTime < 24 * 60 * 60 * 1000) {
    return null;
  }
  return createSnapshot('auto', '每日自动备份');
}
