import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import type { WeatherData } from '../types';
import { WeatherIcon } from './WeatherIcon';
import { IconRefresh } from '../icons';

interface WeatherWidgetProps {
  onOpenSettings: () => void;
}

function weekday(date: string) {
  try {
    return new Intl.DateTimeFormat('zh-CN', { weekday: 'short' }).format(new Date(`${date}T12:00:00`));
  } catch {
    return '';
  }
}

export function WeatherWidget({ onOpenSettings }: WeatherWidgetProps) {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [error, setError] = useState('');
  const [needCity, setNeedCity] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await api.weather();
      setWeather(data);
      setError('');
      setNeedCity(false);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        setNeedCity(true);
        setError('还没有设置天气城市');
      } else {
        setError(caught instanceof ApiError ? caught.message : '天气加载失败');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 30 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [load]);

  if (loading) {
    return (
      <article className="widget weather-widget is-loading" aria-busy="true">
        <span className="widget-eyebrow">天气</span>
        <div className="weather-skeleton" />
      </article>
    );
  }

  if (!weather) {
    return (
      <article className="widget weather-widget">
        <span className="widget-eyebrow">天气</span>
        <div className="weather-error">
          <span>{error || '天气加载失败'}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={needCity ? onOpenSettings : () => void load()}>
            {needCity ? '设置城市' : '重试'}
          </button>
        </div>
      </article>
    );
  }

  const { current, daily, location } = weather;
  const today = daily[0];
  const place = location.region && location.region !== location.name ? `${location.name} · ${location.region}` : location.name;

  return (
    <article className="widget weather-widget">
      <div className="widget-head">
        <span className="widget-eyebrow">天气 · {place}</span>
        <button type="button" className="icon-btn widget-refresh" onClick={() => void load()} aria-label="刷新天气">
          <IconRefresh size={14} />
        </button>
      </div>

      <div className="weather-now">
        <WeatherIcon code={current.code} size={52} isDay={current.isDay} />
        <div className="weather-main">
          <span className="weather-temp">{current.temperature}°</span>
          <span className="weather-text">{current.text}</span>
        </div>
        {today ? (
          <div className="weather-range">
            <span>最高 {today.max}°</span>
            <span>最低 {today.min}°</span>
          </div>
        ) : null}
      </div>

      <div className="weather-facts">
        体感 {current.apparent}° · 湿度 {current.humidity}% · 风 {current.wind} km/h
      </div>

      <div className="weather-days">
        {daily.slice(1, 4).map((day) => (
          <div className="weather-day" key={day.date}>
            <span className="weather-day-label">{weekday(day.date)}</span>
            <WeatherIcon code={day.code} size={22} />
            <span className="weather-day-temp">
              {day.max}°<em>/{day.min}°</em>
            </span>
          </div>
        ))}
      </div>
    </article>
  );
}
