import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import type { AppData, ThemeMode, WeatherLocation } from '../types';
import { useToast } from './Toast';
import {
  IconAlert,
  IconCheck,
  IconHardDrive,
  IconImage,
  IconLogout,
  IconMoon,
  IconSettings,
  IconSun,
} from '../icons';
import { classNames } from '../util';

interface SettingsProps {
  data: AppData;
  version: string;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  onTitleSaved: (title: string) => void;
  onLogout: () => void;
  onOpenWallpaper: () => void;
  onWeatherLocationChanged: (location: WeatherLocation) => void;
}

const THEMES: Array<{ value: ThemeMode; label: string; hint: string; icon: typeof IconSun }> = [
  { value: 'light', label: '浅色', hint: '暖白纸感', icon: IconSun },
  { value: 'dark', label: '深色', hint: '夜间护眼', icon: IconMoon },
  { value: 'system', label: '跟随系统', hint: '自动切换', icon: IconSettings },
];

export function Settings({
  data,
  version,
  theme,
  onThemeChange,
  onTitleSaved,
  onLogout,
  onOpenWallpaper,
  onWeatherLocationChanged,
}: SettingsProps) {
  const toast = useToast();

  const [title, setTitle] = useState(data.siteTitle);
  const [savingTitle, setSavingTitle] = useState(false);

  const location = data.preferences.weatherLocation;
  const [city, setCity] = useState(location?.name ?? '');
  const [savingCity, setSavingCity] = useState(false);
  const [cityError, setCityError] = useState('');

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  async function saveTitle(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setSavingTitle(true);
    try {
      const result = await api.updateSettings({ siteTitle: title.trim() });
      onTitleSaved(result.siteTitle);
      toast('站点名称已更新', 'success');
    } catch (caught) {
      toast(caught instanceof ApiError ? caught.message : '保存失败', 'error');
    } finally {
      setSavingTitle(false);
    }
  }

  async function saveCity(event: FormEvent) {
    event.preventDefault();
    const name = city.trim();
    if (!name) return;
    setSavingCity(true);
    setCityError('');
    try {
      const result = await api.setWeatherCity(name);
      onWeatherLocationChanged(result.location);
      setCity(result.location.name);
      toast(`天气城市已更新为 ${result.location.name}`, 'success');
    } catch (caught) {
      setCityError(caught instanceof ApiError ? caught.message : '城市保存失败');
    } finally {
      setSavingCity(false);
    }
  }

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    setPasswordError('');
    if (newPassword.length < 6) {
      setPasswordError('新密码至少需要 6 位');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('两次输入的新密码不一致');
      return;
    }

    setSavingPassword(true);
    try {
      await api.changePassword(oldPassword, newPassword);
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast('密码已更新，其他设备上的登录状态已失效', 'success');
    } catch (caught) {
      setPasswordError(caught instanceof ApiError ? caught.message : '修改失败，请稍后重试');
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="page settings-page">
      <header className="page-head">
        <div>
          <h1>设置</h1>
          <p>站点名称、登录密码、外观与数据信息。</p>
        </div>
      </header>

      <div className="settings-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>站点</h2>
          </div>
          <form className="form-stack" onSubmit={saveTitle}>
            <label className="field">
              <span>站点名称</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={40}
                placeholder="导航坞"
              />
            </label>
            <p className="field-hint">显示在侧边栏顶部，也会出现在导出的书签文件标题里。</p>
            <div className="panel-actions">
              <button type="submit" className="btn btn-primary" disabled={savingTitle || !title.trim()}>
                {savingTitle ? '保存中…' : '保存'}
              </button>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>外观</h2>
          </div>
          <div className="theme-options" role="radiogroup" aria-label="主题">
            {THEMES.map((option) => {
              const Icon = option.icon;
              return (
                <button
                  type="button"
                  key={option.value}
                  className={classNames('theme-option', theme === option.value && 'is-active')}
                  onClick={() => onThemeChange(option.value)}
                  role="radio"
                  aria-checked={theme === option.value}
                >
                  <Icon size={18} />
                  <span>
                    <strong>{option.label}</strong>
                    <small>{option.hint}</small>
                  </span>
                  {theme === option.value ? <IconCheck size={16} className="theme-check" /> : null}
                </button>
              );
            })}
          </div>
          <p className="field-hint">主题保存在当前浏览器中，不同设备可以各自设置。</p>
          <div className="panel-actions">
            <button type="button" className="btn btn-ghost" onClick={onOpenWallpaper}>
              <IconImage size={16} />
              更换桌面壁纸
            </button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>天气</h2>
          </div>
          <p className="field-hint">
            当前城市：
            {location ? `${location.name}${location.region ? ` · ${location.region}` : ''}` : '未设置，首次打开天气会尝试按公网 IP 自动识别'}
          </p>
          <form className="form-stack" onSubmit={saveCity}>
            <label className="field">
              <span>城市名称</span>
              <input
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder="例如：苏州"
                maxLength={40}
              />
            </label>
            {cityError ? (
              <p className="form-error">
                <IconAlert size={15} />
                {cityError}
              </p>
            ) : null}
            <div className="panel-actions">
              <button type="submit" className="btn btn-primary" disabled={savingCity || !city.trim()}>
                {savingCity ? '保存中…' : '保存城市'}
              </button>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>修改密码</h2>
          </div>
          <form className="form-stack" onSubmit={savePassword}>
            <label className="field">
              <span>当前密码</span>
              <input
                type="password"
                value={oldPassword}
                onChange={(event) => setOldPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </label>
            <div className="field-row">
              <label className="field">
                <span>新密码</span>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  autoComplete="new-password"
                  placeholder="至少 6 位"
                />
              </label>
              <label className="field">
                <span>确认新密码</span>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                />
              </label>
            </div>
            {passwordError ? (
              <p className="form-error">
                <IconAlert size={15} />
                {passwordError}
              </p>
            ) : null}
            <div className="panel-actions">
              <button type="submit" className="btn btn-primary" disabled={savingPassword}>
                {savingPassword ? '更新中…' : '更新密码'}
              </button>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>
              <IconHardDrive size={18} />
              数据与关于
            </h2>
          </div>
          <dl className="info-list">
            <div>
              <dt>版本</dt>
              <dd>NavHub v{version}</dd>
            </div>
            <div>
              <dt>书签</dt>
              <dd>
                {data.stats.bookmarks} 个 · {data.stats.folders} 个分组 · 累计打开 {data.stats.clicks} 次
              </dd>
            </div>
            <div>
              <dt>数据位置</dt>
              <dd>Docker 容器内 /data（宿主机挂载目录）</dd>
            </div>
            <div>
              <dt>数据库</dt>
              <dd>SQLite · navhub.db，快照在 snapshots/ 目录</dd>
            </div>
          </dl>
          <div className="panel-actions">
            <button type="button" className="btn btn-ghost danger-text" onClick={onLogout}>
              <IconLogout size={16} />
              退出登录
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
