import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(dirname, '..');
const fixture = fs.readFileSync(path.join(dirname, 'fixtures/chrome-bookmarks.html'), 'utf8');

let child;
let base;
let workDir;
let cookie = '';

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForHealth() {
  for (let i = 0; i < 120; i += 1) {
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return;
    } catch {
      /* 服务还没起来 */
    }
    await sleep(100);
  }
  throw new Error('服务启动超时');
}

async function api(pathname, { method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(`${base}${pathname}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  const setCookies = response.headers.getSetCookie();
  for (const value of setCookies) {
    const pair = value.split(';')[0];
    const [, cookieValue] = pair.split('=');
    cookie = cookieValue ? pair : '';
  }

  return { status: response.status, data, headers: response.headers };
}

before(async () => {
  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  workDir = path.join(root, '.tmp', `api-test-${Date.now()}`);
  fs.mkdirSync(workDir, { recursive: true });

  child = spawn(process.execPath, ['server/index.js'], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      DATA_DIR: workDir,
      DIST_DIR: path.join(workDir, 'dist'),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stderr.on('data', (chunk) => process.stderr.write(chunk));
  child.stdout.on('data', () => {});

  await waitForHealth();
});

after(async () => {
  if (child) {
    const exited = new Promise((resolve) => child.once('exit', resolve));
    child.kill('SIGTERM');
    await Promise.race([exited, sleep(3000)]);
  }
  fs.rmSync(workDir, { recursive: true, force: true });
});

test('NavHub API 端到端流程', async (t) => {
  let bookmarkId;

  await t.test('未登录时接口返回 401', async () => {
    const response = await api('/api/state');
    assert.equal(response.status, 401);
  });

  await t.test('首次启动处于未初始化状态', async () => {
    const response = await api('/api/status');
    assert.equal(response.status, 200);
    assert.equal(response.data.initialized, false);
  });

  await t.test('拒绝过短密码', async () => {
    const response = await api('/api/setup', { method: 'POST', body: { password: '123' } });
    assert.equal(response.status, 400);
  });

  await t.test('完成初始化并写入示例数据', async () => {
    const response = await api('/api/setup', {
      method: 'POST',
      body: { password: 'test-123456', siteTitle: '测试导航' },
    });
    assert.equal(response.status, 200);
    assert.equal(response.data.siteTitle, '测试导航');
    assert.ok(cookie.includes('navhub_session'));

    const state = await api('/api/state');
    assert.equal(state.status, 200);
    assert.equal(state.data.stats.bookmarks, 7);
    assert.equal(state.data.stats.folders, 2);

    const titles = state.data.bookmarks.map((item) => item.title);
    assert.ok(titles.includes('抖音'));
    assert.ok(titles.includes('小红书'));
    assert.ok(titles.includes('百度'));
    const douyin = state.data.bookmarks.find((item) => item.title === '抖音');
    const xiaohongshu = state.data.bookmarks.find((item) => item.title === '小红书');
    const baidu = state.data.bookmarks.find((item) => item.title === '百度');
    assert.equal(douyin.icon, '/icons/douyin.png');
    assert.equal(xiaohongshu.icon, '/icons/xiaohongshu.png');
    assert.equal(baidu.icon, '/icons/baidu.png');
  });

  await t.test('密码错误无法登录，正确密码可以登录', async () => {
    const wrong = await api('/api/login', { method: 'POST', body: { password: 'wrong-pass' } });
    assert.equal(wrong.status, 401);

    const right = await api('/api/login', { method: 'POST', body: { password: 'test-123456' } });
    assert.equal(right.status, 200);
  });

  await t.test('创建分组、书签并自动补全协议', async () => {
    const folder = await api('/api/folders', { method: 'POST', body: { name: '开发工具' } });
    assert.equal(folder.status, 201);
    const folderId = folder.data.folder.id;

    const created = await api('/api/bookmarks', {
      method: 'POST',
      body: {
        title: '示例站点',
        url: 'example.com',
        wanUrl: 'https://example.com/wan',
        folderId,
        tags: '测试，工具',
        favorite: true,
        pinned: true,
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.bookmark.url, 'https://example.com/');
    assert.equal(created.data.bookmark.tags, '测试,工具');
    assert.equal(created.data.bookmark.wanUrl, 'https://example.com/wan');
    assert.equal(created.data.bookmark.favorite, 1);
    assert.equal(created.data.bookmark.pinned, 1);
    bookmarkId = created.data.bookmark.id;
  });

  await t.test('PATCH 修改书签', async () => {
    const response = await api(`/api/bookmarks/${bookmarkId}`, {
      method: 'PATCH',
      body: { title: '示例站点（已改）', pinned: false, wanUrl: 'https://example.com/wan-2', favorite: true },
    });
    assert.equal(response.status, 200);
    assert.equal(response.data.bookmark.title, '示例站点（已改）');
    assert.equal(response.data.bookmark.wanUrl, 'https://example.com/wan-2');
    assert.equal(response.data.bookmark.favorite, 1);
    assert.equal(response.data.bookmark.pinned, 0);

    const state = await api('/api/state');
    assert.equal(state.data.stats.favorites, 1);
  });

  await t.test('拒绝 javascript: 等非法协议', async () => {
    const response = await api('/api/bookmarks', {
      method: 'POST',
      body: { title: 'bad', url: 'javascript:alert(1)' },
    });
    assert.equal(response.status, 400);
  });

  await t.test('导入浏览器 HTML 时去重并保留目录结构', async () => {
    const response = await api('/api/import', {
      method: 'POST',
      body: { format: 'html', content: fixture, mode: 'merge' },
    });
    assert.equal(response.status, 200);
    assert.equal(response.data.added, 3);
    assert.equal(response.data.skipped, 1);
    assert.equal(response.data.foldersCreated, 2);

    const state = await api('/api/state');
    const titles = state.data.bookmarks.map((item) => item.title);
    assert.ok(titles.includes('MDN Web Docs'));
    assert.ok(titles.includes('React'));
    assert.ok(!titles.includes('bad'), 'javascript 书签应被跳过');

    const folder = state.data.folders.find((item) => item.name === '前端');
    assert.ok(folder);
    assert.ok(folder.parentId, '前端应该是子分组');
  });

  await t.test('删除分组时子分组一并删除，书签移动到未分类', async () => {
    const parent = await api('/api/folders', { method: 'POST', body: { name: '临时父分组' } });
    const child = await api('/api/folders', {
      method: 'POST',
      body: { name: '临时子分组', parentId: parent.data.folder.id },
    });
    const bookmark = await api('/api/bookmarks', {
      method: 'POST',
      body: { title: '临时书签', url: 'https://temp.example', folderId: child.data.folder.id },
    });

    const removed = await api(`/api/folders/${parent.data.folder.id}`, { method: 'DELETE' });
    assert.equal(removed.status, 200);
    assert.ok(removed.data.moved >= 1);

    const state = await api('/api/state');
    const ids = state.data.folders.map((item) => item.id);
    assert.ok(!ids.includes(parent.data.folder.id));
    assert.ok(!ids.includes(child.data.folder.id));

    const moved = state.data.bookmarks.find((item) => item.id === bookmark.data.bookmark.id);
    assert.ok(moved);
    assert.equal(moved.folderId, null);
  });

  await t.test('导出 HTML 与 JSON', async () => {
    const html = await api('/api/export/html');
    assert.equal(html.status, 200);
    assert.match(html.headers.get('content-type'), /text\/html/);
    assert.match(html.data, /^<!DOCTYPE NETSCAPE-Bookmark-file-1>/);
    assert.match(html.data, /developer\.mozilla\.org/);
    assert.match(html.headers.get('content-disposition'), /attachment/);

    const json = await api('/api/export/json');
    assert.equal(json.status, 200);
    assert.equal(json.data.app, 'navhub');
    assert.ok(Array.isArray(json.data.bookmarks));
    const exported = json.data.bookmarks.find((item) => item.title === '示例站点（已改）');
    assert.equal(exported.wanUrl, 'https://example.com/wan-2');
    assert.equal(exported.favorite, 1);
  });

  await t.test('创建手动快照并列出', async () => {
    const created = await api('/api/snapshots', { method: 'POST', body: { note: '测试备份' } });
    assert.equal(created.status, 201);
    assert.equal(created.data.snapshot.kind, 'manual');

    const list = await api('/api/snapshots');
    assert.equal(list.status, 200);
    assert.ok(list.data.snapshots.some((item) => item.id === created.data.snapshot.id));
  });

  await t.test('删除书签后可以从快照恢复', async () => {
    const before = await api('/api/state');
    const snapshot = await api('/api/snapshots', { method: 'POST', body: { note: '回滚点' } });
    const snapshotId = snapshot.data.snapshot.id;

    const removed = await api(`/api/bookmarks/${bookmarkId}`, { method: 'DELETE' });
    assert.equal(removed.status, 200);
    const afterDelete = await api('/api/state');
    assert.equal(afterDelete.data.stats.bookmarks, before.data.stats.bookmarks - 1);

    const restored = await api(`/api/snapshots/${snapshotId}/restore`, { method: 'POST' });
    assert.equal(restored.status, 200);
    const afterRestore = await api('/api/state');
    assert.equal(afterRestore.data.stats.bookmarks, before.data.stats.bookmarks);
    assert.ok(afterRestore.data.bookmarks.some((item) => item.id === bookmarkId));
  });

  await t.test('壁纸偏好与自定义壁纸上传', async () => {
    const state = await api('/api/state');
    assert.equal(state.data.preferences.wallpaper.type, 'preset');

    const preset = await api('/api/preferences', {
      method: 'PATCH',
      body: { wallpaper: { type: 'preset', value: 'ocean' } },
    });
    assert.equal(preset.status, 200);
    assert.equal(preset.data.wallpaper.value, 'ocean');

    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const uploaded = await api('/api/wallpaper', { method: 'POST', body: { dataUrl: png } });
    assert.equal(uploaded.status, 201);
    assert.match(uploaded.data.wallpaper.value, /^\/api\/wallpapers\/wp-/);

    const image = await api(uploaded.data.wallpaper.value);
    assert.equal(image.status, 200);
    assert.match(image.headers.get('content-type'), /image\/png/);

    const removed = await api('/api/wallpaper', { method: 'DELETE' });
    assert.equal(removed.status, 200);
    assert.equal(removed.data.wallpaper.type, 'preset');

    const missing = await api(uploaded.data.wallpaper.value);
    assert.equal(missing.status, 404);
  });

  await t.test('跨站写请求被拒绝', async () => {
    const response = await api('/api/bookmarks', {
      method: 'POST',
      headers: { origin: 'https://evil.example' },
      body: { title: 'csrf', url: 'https://csrf.example' },
    });
    assert.equal(response.status, 403);

    const allowed = await api('/api/bookmarks', {
      method: 'POST',
      headers: { origin: base },
      body: { title: 'same-origin', url: 'https://same-origin.example' },
    });
    assert.equal(allowed.status, 201);
  });

  await t.test('修改密码后会话仍然有效且旧密码失效', async () => {
    const changed = await api('/api/change-password', {
      method: 'POST',
      body: { oldPassword: 'test-123456', newPassword: 'new-123456' },
    });
    assert.equal(changed.status, 200);

    const state = await api('/api/state');
    assert.equal(state.status, 200);

    const oldLogin = await api('/api/login', { method: 'POST', body: { password: 'test-123456' } });
    assert.equal(oldLogin.status, 401);

    const newLogin = await api('/api/login', { method: 'POST', body: { password: 'new-123456' } });
    assert.equal(newLogin.status, 200);
  });

  await t.test('退出登录后受保护接口重新返回 401', async () => {
    const logout = await api('/api/logout', { method: 'POST' });
    assert.equal(logout.status, 200);

    const state = await api('/api/state');
    assert.equal(state.status, 401);
  });
});
