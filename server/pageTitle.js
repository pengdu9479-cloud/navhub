import dns from 'node:dns/promises';
import net from 'node:net';
import { decodeEntities } from './bookmarkHtml.js';
import { HttpError } from './util.js';

const MAX_BYTES = 512 * 1024;
const ALLOW_PRIVATE = process.env.ICON_ALLOW_PRIVATE === 'true';
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  const v6 = ip.toLowerCase();
  if (v6 === '::1' || v6 === '::') return true;
  if (v6.startsWith('fe80') || v6.startsWith('fc') || v6.startsWith('fd')) return true;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v6);
  if (mapped) return isPrivateIp(mapped[1]);
  return false;
}

async function assertPublicHost(hostname) {
  if (ALLOW_PRIVATE) return;
  const host = hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.lan') || host.endsWith('.internal')) {
    throw new HttpError(403, '内网地址不支持自动获取标题');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new HttpError(403, '内网地址不支持自动获取标题');
    return;
  }
  const addresses = await dns.lookup(host, { all: true, verbatim: true });
  if (!addresses.length) throw new HttpError(422, '域名解析失败');
  if (addresses.some((entry) => isPrivateIp(entry.address))) {
    throw new HttpError(403, '内网地址不支持自动获取标题');
  }
}

function cleanTitle(value) {
  return decodeEntities(String(value).replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

export function parsePageTitle(html) {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (title) {
    const cleaned = cleanTitle(title[1]);
    if (cleaned) return cleaned;
  }
  const og =
    /<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']*)["']/i.exec(html) ||
    /<meta[^>]+content=["']([^"']*)["'][^>]*property=["']og:title["']/i.exec(html);
  return og ? cleanTitle(og[1]) : '';
}

export function decodeHtml(buffer, contentType = '') {
  const fromHeader = /charset\s*=\s*["']?([\w-]+)/i.exec(contentType)?.[1];
  let charset = fromHeader?.toLowerCase();
  if (!charset) {
    const head = buffer.subarray(0, 4096).toString('latin1');
    charset = /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(head)?.[1]?.toLowerCase();
  }
  try {
    return new TextDecoder(charset || 'utf-8').decode(buffer);
  } catch {
    return new TextDecoder('utf-8').decode(buffer);
  }
}

async function readLimited(response) {
  const reader = response.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel().catch(() => {});
      break;
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

/**
 * 抓取网页标题：只解析 HTML 的 title / og:title，限制大小与跳转次数。
 */
export async function fetchPageTitle(rawUrl) {
  let current = new URL(rawUrl);
  if (current.protocol !== 'http:' && current.protocol !== 'https:') {
    throw new HttpError(400, '只支持 http / https 网址');
  }

  for (let hop = 0; hop < 4; hop += 1) {
    await assertPublicHost(current.hostname);
    let response;
    try {
      response = await fetch(current, {
        redirect: 'manual',
        signal: AbortSignal.timeout(6000),
        headers: { 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml' },
      });
    } catch {
      throw new HttpError(422, '网页无法访问');
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location) break;
      current = new URL(location, current);
      if (current.protocol !== 'http:' && current.protocol !== 'https:') {
        throw new HttpError(422, '网页跳转到了不支持的地址');
      }
      continue;
    }

    if (!response.ok) throw new HttpError(422, `网页返回 ${response.status}`);
    const type = (response.headers.get('content-type') || '').toLowerCase();
    if (!type.includes('text/html') && !type.includes('application/xhtml')) {
      throw new HttpError(422, '这个地址不是网页');
    }

    const buffer = await readLimited(response);
    const title = parsePageTitle(decodeHtml(buffer, type));
    if (!title) throw new HttpError(422, '没有找到网页标题');
    return title;
  }

  throw new HttpError(422, '网页跳转次数过多');
}
