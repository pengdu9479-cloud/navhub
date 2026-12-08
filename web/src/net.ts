import type { NetMode } from './types';

export type ResolvedMode = 'lan' | 'wan';

const PRIVATE_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /\.local$/i,
  /\.lan$/i,
  /^::1$/,
  /^f[cd][0-9a-f]{2}:/i,
  /^fe80:/i,
];

export function isPrivateHost(hostname: string): boolean {
  return PRIVATE_PATTERNS.some((pattern) => pattern.test(hostname));
}

export function resolveMode(mode: NetMode): ResolvedMode {
  if (mode === 'lan' || mode === 'wan') return mode;
  if (typeof window === 'undefined') return 'lan';
  return isPrivateHost(window.location.hostname) ? 'lan' : 'wan';
}

export function urlFor(bookmark: { url: string; wanUrl: string }, mode: ResolvedMode): string {
  return mode === 'wan' && bookmark.wanUrl ? bookmark.wanUrl : bookmark.url;
}
