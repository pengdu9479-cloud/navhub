import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { requireAuth } from '../auth.js';
import { WALLPAPER_DIR } from '../config.js';
import { HttpError, normalizeUrl } from '../util.js';
import { fetchPageTitle } from '../pageTitle.js';
import {
  defaultWallpaper,
  detectLocation,
  geocodeCity,
  getPreferences,
  getWallpaper,
  getWeather,
  getWeatherLocation,
  normalizeWallpaper,
  setWallpaper,
  setWeatherLocation,
} from '../weather.js';

const router = express.Router();
router.use(requireAuth);

const MAX_WALLPAPER_BYTES = 8 * 1024 * 1024;

function customWallpaperFile(value) {
  if (typeof value !== 'string') return null;
  const name = path.basename(value);
  const file = path.join(WALLPAPER_DIR, name);
  return fs.existsSync(file) ? file : null;
}

function removeCustomWallpaper(wallpaper) {
  if (wallpaper?.type !== 'custom') return;
  const file = customWallpaperFile(wallpaper.value);
  if (file) {
    try {
      fs.unlinkSync(file);
    } catch {
      /* ignore */
    }
  }
}

router.get('/preferences', (req, res) => {
  res.json(getPreferences());
});

router.patch('/preferences', (req, res) => {
  const body = req.body ?? {};
  if (Object.prototype.hasOwnProperty.call(body, 'wallpaper')) {
    const next = normalizeWallpaper(body.wallpaper);
    const previous = getWallpaper();
    setWallpaper(next);
    if (previous.type === 'custom' && previous.value !== next.value) {
      removeCustomWallpaper(previous);
    }
  }
  res.json(getPreferences());
});

router.post('/page-title', async (req, res) => {
  const url = normalizeUrl(req.body?.url);
  const title = await fetchPageTitle(url);
  res.json({ title });
});

router.get('/weather', async (req, res) => {
  let location = getWeatherLocation();
  if (!location) {
    const detected = await detectLocation();
    if (detected) location = setWeatherLocation(detected);
  }
  if (!location) throw new HttpError(409, '请先在设置里选择天气城市');
  res.json(await getWeather(location));
});

router.post('/weather/location', async (req, res) => {
  const location = await geocodeCity(req.body?.city);
  setWeatherLocation(location);
  const weather = await getWeather(location);
  res.json({ location, weather });
});

router.post('/wallpaper', (req, res) => {
  const dataUrl = String(req.body?.dataUrl ?? '');
  const match = /^data:image\/(png|jpe?g|webp);base64,([a-z0-9+/=\s]+)$/i.exec(dataUrl);
  if (!match) throw new HttpError(400, '只支持 PNG / JPEG / WebP 图片');

  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (!buffer.length) throw new HttpError(400, '图片内容为空');
  if (buffer.length > MAX_WALLPAPER_BYTES) throw new HttpError(413, '图片不能超过 8MB');

  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const filename = `wp-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(WALLPAPER_DIR, filename), buffer);

  const previous = getWallpaper();
  const wallpaper = setWallpaper({ type: 'custom', value: `/api/wallpapers/${filename}` });
  if (previous.type === 'custom') removeCustomWallpaper(previous);

  res.status(201).json({ wallpaper });
});

router.delete('/wallpaper', (req, res) => {
  const previous = getWallpaper();
  removeCustomWallpaper(previous);
  const wallpaper = setWallpaper(defaultWallpaper());
  res.json({ wallpaper });
});

router.get('/wallpapers/:file', (req, res) => {
  const file = customWallpaperFile(`/api/wallpapers/${req.params.file}`);
  if (!file) throw new HttpError(404, '壁纸不存在');
  const ext = path.extname(file).slice(1).toLowerCase();
  const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  try {
    const data = fs.readFileSync(file);
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(data);
  } catch {
    throw new HttpError(404, '壁纸不存在');
  }
});

export default router;
