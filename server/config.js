import fs from 'node:fs';
import path from 'node:path';

const pkg = JSON.parse(
  fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);

const env = process.env;

export const VERSION = pkg.version;
export const PORT = Number(env.PORT || 8686);
export const HOST = env.HOST || '0.0.0.0';
export const DATA_DIR = path.resolve(env.DATA_DIR || './data');
export const DB_FILE = path.join(DATA_DIR, 'navhub.db');
export const SNAPSHOT_DIR = path.join(DATA_DIR, 'snapshots');
export const WALLPAPER_DIR = path.join(DATA_DIR, 'wallpapers');
export const DIST_DIR = path.resolve(env.DIST_DIR || './dist');

export const SESSION_COOKIE = 'navhub_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const COOKIE_SECURE = env.COOKIE_SECURE === 'true';

export function ensureDataDirs() {
  for (const dir of [DATA_DIR, SNAPSHOT_DIR, WALLPAPER_DIR]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}
