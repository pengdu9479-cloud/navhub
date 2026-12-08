import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeHtml, parsePageTitle } from '../server/pageTitle.js';

test('解析普通 title 并去掉多余空白', () => {
  assert.equal(
    parsePageTitle('<html><head><title>\n  飞牛 NAS ·  登录  \n</title></head></html>'),
    '飞牛 NAS · 登录',
  );
});

test('解析 HTML 实体与大小写标签', () => {
  assert.equal(parsePageTitle('<TITLE>Tom &amp; Jerry &lt;3</TITLE>'), 'Tom & Jerry <3');
});

test('没有 title 时回退到 og:title', () => {
  assert.equal(
    parsePageTitle('<meta property="og:title" content="AnGe Panel &amp; NavHub" />'),
    'AnGe Panel & NavHub',
  );
});

test('没有标题时返回空字符串', () => {
  assert.equal(parsePageTitle('<html><body>hello</body></html>'), '');
});

test('decodeHtml 按 UTF-8 解码', () => {
  const buffer = Buffer.from('<title>知乎</title>', 'utf8');
  assert.match(decodeHtml(buffer, 'text/html; charset=utf-8'), /知乎/);
});
