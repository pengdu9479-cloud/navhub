import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildBookmarkHtml,
  decodeEntities,
  escapeHtml,
  parseBookmarkHtml,
} from '../server/bookmarkHtml.js';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const fixture = fs.readFileSync(path.join(dirname, 'fixtures/chrome-bookmarks.html'), 'utf8');

test('decodeEntities 支持常见实体与数字实体', () => {
  assert.equal(decodeEntities('a &amp; b &lt;c&gt; &quot;d&quot; &#39;e&#39;'), `a & b <c> "d" 'e'`);
  assert.equal(decodeEntities('&#x4F60;&#22909;'), '你好');
});

test('escapeHtml 转义特殊字符', () => {
  assert.equal(escapeHtml('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
});

test('解析 Chrome 导出的书签 HTML', () => {
  const items = parseBookmarkHtml(fixture);
  assert.equal(items.length, 4, '应该跳过 javascript: 伪协议');

  const mdn = items.find((item) => item.title === 'MDN Web Docs');
  assert.ok(mdn);
  assert.deepEqual(mdn.path, ['书签栏']);
  assert.equal(mdn.url, 'https://developer.mozilla.org/zh-CN/');
  assert.match(mdn.icon, /^data:image\/png/);

  const vite = items.find((item) => item.title === 'Vite & Tooling');
  assert.ok(vite);
  assert.deepEqual(vite.path, ['书签栏', '前端']);
  assert.equal(vite.url, 'https://vite.dev/');
});

test('解析空内容不抛错', () => {
  assert.deepEqual(parseBookmarkHtml(''), []);
  assert.deepEqual(parseBookmarkHtml('<html><body>no bookmarks</body></html>'), []);
});

test('导出 HTML 可以被重新解析', () => {
  const state = {
    folders: [
      { id: 1, name: '开发', parentId: null, sort: 0, createdAt: '2026-01-01 00:00:00' },
      { id: 2, name: '前端', parentId: 1, sort: 0, createdAt: '2026-01-01 00:00:00' },
    ],
    bookmarks: [
      {
        id: 1,
        folderId: 1,
        title: 'GitHub',
        url: 'https://github.com',
        icon: '',
        createdAt: '2026-01-01 00:00:00',
      },
      {
        id: 2,
        folderId: 2,
        title: 'Vite & <Tooling>',
        url: 'https://vite.dev/',
        icon: '',
        createdAt: '2026-01-01 00:00:00',
      },
    ],
  };

  const html = buildBookmarkHtml(state, '我的导航');
  assert.match(html, /^<!DOCTYPE NETSCAPE-Bookmark-file-1>/);
  assert.match(html, /<TITLE>我的导航<\/TITLE>/);

  const parsed = parseBookmarkHtml(html);
  const vite = parsed.find((item) => item.url === 'https://vite.dev/');
  assert.ok(vite);
  assert.equal(vite.title, 'Vite & <Tooling>');
  assert.deepEqual(vite.path, ['我的导航', '开发', '前端']);
});
