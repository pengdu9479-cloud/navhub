import { getDb } from './db.js';

const SEED_FOLDERS = ['常用网站', '收藏夹'];

/**
 * 首次初始化时写入两个分组和几条示例书签，方便直接上手。
 */
export function seedContent() {
  const db = getDb();
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM folders').get();
  if (n > 0) return;

  const insertFolder = db.prepare('INSERT INTO folders(name, parent_id, sort) VALUES(?, NULL, ?)');
  const ids = SEED_FOLDERS.map((name, index) => Number(insertFolder.run(name, index).lastInsertRowid));

  const insertBookmark = db.prepare(
    `INSERT INTO bookmarks(title, url, folder_id, description, tags, icon, pinned, sort)
     VALUES(?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const samples = [
    ['GitHub', 'https://github.com', '代码托管与开源项目', '开发,开源', '', 1],
    ['哔哩哔哩', 'https://www.bilibili.com', '视频社区', '影音', '', 0],
    ['知乎', 'https://www.zhihu.com', '问答社区', '阅读', '', 0],
    ['DeepSeek', 'https://chat.deepseek.com', 'AI 助手', 'AI,工具', '', 0],
    ['抖音', 'https://www.douyin.com', '短视频平台', '短视频,娱乐', '/icons/douyin.png', 0],
    ['小红书', 'https://www.xiaohongshu.com', '生活方式社区', '社区,生活', '/icons/xiaohongshu.png', 0],
    ['百度', 'https://www.baidu.com', '中文搜索引擎', '搜索,工具', '/icons/baidu.png', 0],
  ];
  samples.forEach(([title, url, description, tags, icon, pinned], index) => {
    insertBookmark.run(title, url, ids[0], description, tags, icon, pinned, index);
  });
}
