import express from 'express';
import dns from 'node:dns/promises';
import net from 'node:net';
import { requireAuth } from '../auth.js';

const router = express.Router();

const cache = new Map();
const HIT_TTL = 7 * 24 * 60 * 60 * 1000;
const MISS_TTL = 60 * 60 * 1000;
const MAX_CACHE = 800;
const MAX_BYTES = 300 * 1024;
const ALLOW_PRIVATE = process.env.ICON_ALLOW_PRIVATE === 'true';
const USER_AGENT = 'Mozilla/5.0 (compatible; NavHub/1.0; +https://github.com/)';

const ALLOWED_TYPES = new Set([
  'image/x-icon',
  'image/vnd.microsoft.icon',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/svg+xml',
]);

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
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.lan')
  ) {
    throw new Error('私有地址');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('私有地址');
    return;
  }
  const addresses = await dns.lookup(host, { all: true, verbatim: true });
  if (!addresses.length) throw new Error('域名解析失败');
  if (addresses.some((entry) => isPrivateIp(entry.address))) throw new Error('私有地址');
}

async function request(url) {
  let current = url;
  for (let hop = 0; hop < 4; hop += 1) {
    const response = await fetch(current, {
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
      headers: { 'user-agent': USER_AGENT, accept: 'image/*' },
    });

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location) return null;
      current = new URL(location, current).toString();
      const next = new URL(current);
      if (next.protocol !== 'http:' && next.protocol !== 'https:') return null;
      await assertPublicHost(next.hostname);
      continue;
    }
    return response;
  }
  return null;
}

async function readLimited(response) {
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

function remember(key, entry) {
  if (cache.size >= MAX_CACHE) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, entry);
}

async function loadIcon(pageUrl) {
  const origin = new URL(pageUrl).origin;
  const host = new URL(pageUrl).hostname;
  const cached = cache.get(host);
  if (cached && Date.now() - cached.at < (cached.buf ? HIT_TTL : MISS_TTL)) {
    return cached.buf ? cached : null;
  }

  await assertPublicHost(host);

  const candidates = [`${origin}/favicon.ico`, `${origin}/apple-touch-icon.png`];
  for (const candidate of candidates) {
    try {
      const response = await request(candidate);
      if (!response || !response.ok) continue;
      const type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!ALLOWED_TYPES.has(type)) continue;
      const declared = Number(response.headers.get('content-length') || 0);
      if (declared > MAX_BYTES) continue;
      const buf = await readLimited(response);
      if (!buf || !buf.length) continue;
      const entry = { buf, type, at: Date.now() };
      remember(host, entry);
      return entry;
    } catch {
      /* 尝试下一个候选地址 */
    }
  }

  remember(host, { buf: null, at: Date.now() });
  return null;
}

router.get('/icon', requireAuth, async (req, res) => {
  const raw = String(req.query.url ?? '');
  let pageUrl;
  try {
    pageUrl = new URL(raw);
  } catch {
    return res.status(400).end();
  }
  if (pageUrl.protocol !== 'http:' && pageUrl.protocol !== 'https:') {
    return res.status(400).end();
  }

  try {
    const icon = await loadIcon(pageUrl.toString());
    if (!icon) return res.status(404).end();
    res.setHeader('Content-Type', icon.type);
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(icon.buf);
  } catch {
    res.status(404).end();
  }
});

export default router;
