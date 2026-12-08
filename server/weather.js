import { getSetting, setSetting } from './db.js';
import { HttpError } from './util.js';

const CACHE_TTL = 10 * 60 * 1000;
const cache = new Map();

const PRESETS = new Set(['sonoma', 'ocean', 'dusk', 'forest', 'sand', 'midnight']);

export function defaultWallpaper() {
  return { type: 'preset', value: 'sonoma' };
}

export function getWallpaper() {
  try {
    const parsed = JSON.parse(getSetting('wallpaper', 'null'));
    if (parsed && typeof parsed === 'object' && typeof parsed.value === 'string') return parsed;
  } catch {
    /* 使用默认值 */
  }
  return defaultWallpaper();
}

export function normalizeWallpaper(input) {
  if (!input || typeof input !== 'object') throw new HttpError(400, '壁纸参数不正确');
  if (input.type === 'none') return { type: 'none', value: '' };
  if (input.type === 'preset') {
    const value = String(input.value ?? '');
    if (!PRESETS.has(value)) throw new HttpError(400, '未知的壁纸');
    return { type: 'preset', value };
  }
  if (input.type === 'custom') {
    const value = String(input.value ?? '');
    if (!/^\/api\/wallpapers\/[a-z0-9._-]+$/i.test(value)) throw new HttpError(400, '壁纸地址不正确');
    return { type: 'custom', value };
  }
  throw new HttpError(400, '壁纸参数不正确');
}

export function setWallpaper(wallpaper) {
  setSetting('wallpaper', JSON.stringify(wallpaper));
  return wallpaper;
}

export function getWeatherLocation() {
  try {
    const parsed = JSON.parse(getSetting('weather_location', 'null'));
    if (parsed && typeof parsed.latitude === 'number' && typeof parsed.longitude === 'number') {
      return parsed;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function setWeatherLocation(location) {
  setSetting('weather_location', JSON.stringify(location));
  return location;
}

export function getPreferences() {
  return { wallpaper: getWallpaper(), weatherLocation: getWeatherLocation() };
}

export async function detectLocation() {
  try {
    const response = await fetch('https://ipwho.is/', {
      signal: AbortSignal.timeout(6000),
      headers: { 'user-agent': 'NavHub/1.0' },
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data || data.success === false || typeof data.latitude !== 'number') return null;
    const detected = {
      name: data.city || data.region || '当前位置',
      region: data.region || '',
      country: data.country || '',
      latitude: data.latitude,
      longitude: data.longitude,
    };
    if (data.city) {
      try {
        const localized = await geocodeCity(data.city);
        detected.name = localized.name || detected.name;
        detected.region = localized.region || detected.region;
        detected.country = localized.country || detected.country;
      } catch {
        /* 保留英文城市名 */
      }
    }
    return detected;
  } catch {
    return null;
  }
}

export async function geocodeCity(city) {
  const name = String(city ?? '').trim();
  if (!name) throw new HttpError(400, '请填写城市名称');
  if (name.length > 40) throw new HttpError(400, '城市名称过长');

  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', name);
  url.searchParams.set('count', '5');
  url.searchParams.set('language', 'zh');
  url.searchParams.set('format', 'json');

  let data;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: { 'user-agent': 'NavHub/1.0' },
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    data = await response.json();
  } catch {
    throw new HttpError(502, '城市搜索服务暂时不可用');
  }

  const first = data?.results?.[0];
  if (!first) throw new HttpError(404, `没有找到「${name}」，换个写法试试`);

  return {
    name: first.name,
    region: first.admin1 ?? '',
    country: first.country ?? '',
    latitude: first.latitude,
    longitude: first.longitude,
  };
}

const WEATHER_TEXT = new Map([
  [0, '晴'],
  [1, '大部晴朗'],
  [2, '多云'],
  [3, '阴'],
  [45, '雾'],
  [48, '雾凇'],
  [51, '小毛毛雨'],
  [53, '毛毛雨'],
  [55, '大毛毛雨'],
  [56, '冻毛毛雨'],
  [57, '强冻毛毛雨'],
  [61, '小雨'],
  [63, '中雨'],
  [65, '大雨'],
  [66, '冻雨'],
  [67, '强冻雨'],
  [71, '小雪'],
  [73, '中雪'],
  [75, '大雪'],
  [77, '米雪'],
  [80, '小阵雨'],
  [81, '阵雨'],
  [82, '强阵雨'],
  [85, '小阵雪'],
  [86, '强阵雪'],
  [95, '雷阵雨'],
  [96, '雷阵雨伴冰雹'],
  [99, '强雷暴伴冰雹'],
]);

export function weatherText(code) {
  return WEATHER_TEXT.get(Number(code)) ?? '未知';
}

export async function getWeather(location) {
  const key = `${location.latitude.toFixed(2)},${location.longitude.toFixed(2)}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL) return cached.data;

  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(location.latitude));
  url.searchParams.set('longitude', String(location.longitude));
  url.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day',
  );
  url.searchParams.set('daily', 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset');
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('forecast_days', '4');

  let raw;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(9000),
      headers: { 'user-agent': 'NavHub/1.0' },
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    raw = await response.json();
  } catch {
    throw new HttpError(502, '天气服务暂时不可用，请稍后重试');
  }

  if (!raw?.current || !raw?.daily?.time) throw new HttpError(502, '天气数据格式异常');

  const data = {
    location,
    timezone: raw.timezone ?? 'auto',
    current: {
      time: raw.current.time,
      temperature: Math.round(raw.current.temperature_2m),
      apparent: Math.round(raw.current.apparent_temperature),
      humidity: Math.round(raw.current.relative_humidity_2m),
      wind: Math.round(raw.current.wind_speed_10m),
      code: raw.current.weather_code,
      text: weatherText(raw.current.weather_code),
      isDay: Boolean(raw.current.is_day),
    },
    daily: raw.daily.time.slice(0, 4).map((date, index) => ({
      date,
      code: raw.daily.weather_code[index],
      text: weatherText(raw.daily.weather_code[index]),
      max: Math.round(raw.daily.temperature_2m_max[index]),
      min: Math.round(raw.daily.temperature_2m_min[index]),
      sunrise: raw.daily.sunrise?.[index] ?? null,
      sunset: raw.daily.sunset?.[index] ?? null,
    })),
    updatedAt: new Date().toISOString(),
  };

  cache.set(key, { at: Date.now(), data });
  return data;
}
