export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function badRequest(message) {
  return new HttpError(400, message);
}

export function notFound(message = '资源不存在') {
  return new HttpError(404, message);
}

export function cleanText(value, { max = 500, field = '内容', required = false } = {}) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text && required) throw badRequest(`${field}不能为空`);
  if (text.length > max) throw badRequest(`${field}不能超过 ${max} 个字符`);
  return text;
}

export function toId(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw badRequest('参数不合法');
  return n;
}

export function toBool(value) {
  return value === true || value === 1 || value === '1' || value === 'true';
}

/**
 * 规范化用户输入的网址：补全协议、校验协议、丢弃账号密码部分。
 */
export function normalizeUrl(input) {
  let raw = String(input ?? '').trim();
  if (!raw) throw badRequest('网址不能为空');
  if (raw.length > 2048) throw badRequest('网址过长');
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;

  let url;
  try {
    url = new URL(raw);
  } catch {
    throw badRequest('网址格式不正确');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw badRequest('只支持 http / https 网址');
  }
  if (!url.hostname) throw badRequest('网址格式不正确');
  url.username = '';
  url.password = '';
  return url.toString();
}

/**
 * 用于判重的网址指纹：忽略协议、www 前缀、默认端口和末尾斜杠。
 */
export function urlKey(input) {
  try {
    const url = new URL(input);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const port = url.port && url.port !== '80' && url.port !== '443' ? `:${url.port}` : '';
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    return `${host}${port}${pathname}${url.search}`;
  } catch {
    return String(input);
  }
}

export function titleFromUrl(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
