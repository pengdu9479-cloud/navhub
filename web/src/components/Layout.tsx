import type { ReactNode } from 'react';
import {
  BrandMark,
  IconArchive,
  IconBookmark,
  IconHome,
  IconLogout,
  IconMoon,
  IconSettings,
  IconStar,
  IconSun,
} from '../icons';
import { classNames } from '../util';
import type { Stats } from '../types';

export type View = 'home' | 'favorites' | 'manage' | 'backup' | 'settings';

interface NavItem {
  key: View;
  label: string;
  hint: string;
  icon: (props: { size?: number }) => ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'home', label: '导航', hint: '常用网页', icon: IconHome },
  { key: 'favorites', label: '收藏', hint: '网页收藏', icon: IconStar },
  { key: 'manage', label: '书签', hint: '分组管理', icon: IconBookmark },
  { key: 'backup', label: '备份', hint: '导入导出', icon: IconArchive },
  { key: 'settings', label: '设置', hint: '站点与安全', icon: IconSettings },
];

interface LayoutProps {
  view: View;
  onNavigate: (view: View) => void;
  siteTitle: string;
  version: string;
  stats: Stats;
  resolvedTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLogout: () => void;
  children: ReactNode;
}

export function Layout({
  view,
  onNavigate,
  siteTitle,
  version,
  stats,
  resolvedTheme,
  onToggleTheme,
  onLogout,
  children,
}: LayoutProps) {
  const themeIcon = resolvedTheme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />;
  const themeLabel = resolvedTheme === 'dark' ? '切换到浅色模式' : '切换到深色模式';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <BrandMark size={36} />
          <div className="brand-text">
            <strong>{siteTitle}</strong>
            <span>NavHub · {stats.bookmarks} 个书签</span>
          </div>
        </div>

        <nav className="nav" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                key={item.key}
                className={classNames('nav-item', view === item.key && 'is-active')}
                onClick={() => onNavigate(item.key)}
                aria-current={view === item.key ? 'page' : undefined}
              >
                <span className="nav-icon">
                  <Icon size={19} />
                </span>
                <span className="nav-label">
                  {item.label}
                  <small>{item.hint}</small>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-foot">
          <div className="sidebar-stats">
            <span>{stats.folders} 个分组</span>
            <span>{stats.clicks} 次打开</span>
          </div>
          <div className="sidebar-actions">
            <button type="button" className="icon-btn" onClick={onToggleTheme} title={themeLabel} aria-label={themeLabel}>
              {themeIcon}
            </button>
            <button type="button" className="icon-btn" onClick={onLogout} title="退出登录" aria-label="退出登录">
              <IconLogout size={18} />
            </button>
            <span className="version">v{version}</span>
          </div>
        </div>
      </aside>

      <div className="mobile-topbar">
        <div className="brand compact">
          <BrandMark size={30} />
          <strong>{siteTitle}</strong>
        </div>
        <div className="mobile-actions">
          <button type="button" className="icon-btn" onClick={onToggleTheme} aria-label={themeLabel}>
            {themeIcon}
          </button>
          <button type="button" className="icon-btn" onClick={onLogout} aria-label="退出登录">
            <IconLogout size={18} />
          </button>
        </div>
      </div>

      <main className="content">{children}</main>

      <nav className="tabbar" aria-label="底部导航">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              type="button"
              key={item.key}
              className={classNames('tab-item', view === item.key && 'is-active')}
              onClick={() => onNavigate(item.key)}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
