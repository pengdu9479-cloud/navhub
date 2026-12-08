const ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  '#39': "'",
};

export function decodeEntities(input) {
  return String(input).replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity) => {
    const key = entity.toLowerCase();
    if (key.startsWith('#x')) {
      const code = Number.parseInt(key.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (key.startsWith('#')) {
      const code = Number.parseInt(key.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return Object.prototype.hasOwnProperty.call(ENTITIES, key) ? ENTITIES[key] : match;
  });
}

export function escapeHtml(input) {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanText(html) {
  return decodeEntities(String(html).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function parseAttributes(source) {
  const attrs = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let match;
  while ((match = re.exec(source))) {
    attrs[match[1].toUpperCase()] = decodeEntities(match[3] ?? match[4] ?? match[5] ?? '');
  }
  return attrs;
}

/**
 * 解析浏览器导出的 Netscape 书签 HTML（Chrome / Edge / Firefox / Safari 通用格式）。
 * 返回按「文件夹路径 + 书签」扁平化的数组。
 */
export function parseBookmarkHtml(html) {
  const source = String(html ?? '');
  if (!source.trim()) return [];

  const tokens =
    /<h3\b([^>]*)>([\s\S]*?)<\/h3>|<a\b([^>]*)>([\s\S]*?)<\/a>|<dl\b[^>]*>|<\/dl>/gi;
  const stack = [];
  let pendingFolder = null;
  const items = [];

  let match;
  while ((match = tokens.exec(source))) {
    const token = match[0].toLowerCase();

    if (token.startsWith('<dl')) {
      stack.push(pendingFolder);
      pendingFolder = null;
    } else if (token.startsWith('</dl')) {
      stack.pop();
    } else if (token.startsWith('<h3')) {
      const name = cleanText(match[2]);
      pendingFolder = name ? { name } : null;
    } else if (token.startsWith('<a')) {
      const attrs = parseAttributes(match[3] || '');
      const href = String(attrs.HREF || '').trim();
      if (!/^https?:\/\//i.test(href) && !/^(data|javascript|mailto):/i.test(href)) continue;
      if (!/^https?:\/\//i.test(href)) continue;

      const path = stack
        .filter((entry) => entry && entry.name)
        .map((entry) => entry.name);

      let icon = '';
      if (attrs.ICON && /^data:image\//i.test(attrs.ICON) && attrs.ICON.length < 20000) {
        icon = attrs.ICON;
      } else if (attrs.ICON && /^https?:\/\//i.test(attrs.ICON)) {
        icon = attrs.ICON;
      }

      items.push({
        path,
        title: cleanText(match[4]) || href,
        url: href,
        icon,
        addDate: Number(attrs.ADD_DATE) || null,
      });
    }
  }

  return items;
}

function unixSeconds(value) {
  const time = Date.parse(String(value ?? '').replace(' ', 'T') + 'Z');
  return Number.isFinite(time) ? Math.floor(time / 1000) : Math.floor(Date.now() / 1000);
}

/**
 * 生成可被 Chrome / Edge / Firefox / Safari 重新导入的书签 HTML。
 */
export function buildBookmarkHtml(state, siteTitle = 'NavHub 导航坞') {
  const folders = Array.isArray(state.folders) ? state.folders : [];
  const bookmarks = Array.isArray(state.bookmarks) ? state.bookmarks : [];

  const childrenOf = new Map();
  for (const folder of folders) {
    const key = folder.parentId ?? null;
    if (!childrenOf.has(key)) childrenOf.set(key, []);
    childrenOf.get(key).push(folder);
  }
  for (const list of childrenOf.values()) {
    list.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.id - b.id);
  }

  const bookmarksOf = new Map();
  for (const bookmark of bookmarks) {
    const key = bookmark.folderId ?? null;
    if (!bookmarksOf.has(key)) bookmarksOf.set(key, []);
    bookmarksOf.get(key).push(bookmark);
  }

  const seen = new Set();
  const lines = [];

  const renderBookmarks = (folderId, depth) => {
    const pad = '    '.repeat(depth);
    for (const bookmark of bookmarksOf.get(folderId) ?? []) {
      const addDate = unixSeconds(bookmark.createdAt);
      const icon = bookmark.icon ? ` ICON="${escapeHtml(bookmark.icon)}"` : '';
      lines.push(
        `${pad}<DT><A HREF="${escapeHtml(bookmark.url)}" ADD_DATE="${addDate}"${icon}>${escapeHtml(
          bookmark.title,
        )}</A>`,
      );
    }
  };

  const renderFolder = (folder, depth) => {
    if (!folder || seen.has(folder.id)) return;
    seen.add(folder.id);
    const pad = '    '.repeat(depth);
    const addDate = unixSeconds(folder.createdAt);
    lines.push(`${pad}<DT><H3 ADD_DATE="${addDate}" LAST_MODIFIED="${addDate}">${escapeHtml(folder.name)}</H3>`);
    lines.push(`${pad}<DL><p>`);
    renderFolderChildren(folder.id, depth + 1);
    lines.push(`${pad}</DL><p>`);
  };

  const renderFolderChildren = (parentId, depth) => {
    for (const child of childrenOf.get(parentId) ?? []) {
      renderFolder(child, depth);
    }
    renderBookmarks(parentId, depth);
  };

  const now = Math.floor(Date.now() / 1000);
  const header = [
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
    '<!-- This is an automatically generated file.',
    '     It will be read and overwritten.',
    '     DO NOT EDIT! -->',
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    `<TITLE>${escapeHtml(siteTitle)}</TITLE>`,
    `<H1>${escapeHtml(siteTitle)}</H1>`,
    '<DL><p>',
    `    <DT><H3 ADD_DATE="${now}" LAST_MODIFIED="${now}" PERSONAL_TOOLBAR_FOLDER="true">${escapeHtml(
      siteTitle,
    )}</H3>`,
    '    <DL><p>',
  ];

  renderFolderChildren(null, 2);

  const footer = ['    </DL><p>', '</DL><p>', ''];
  return [...header, ...lines, ...footer].join('\n');
}
