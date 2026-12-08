import { useEffect, useState } from 'react';
import { hostOf, hueOf, iconUrl, initialOf } from '../util';

interface SiteIconProps {
  bookmark: { url: string; icon?: string; title: string };
  size?: number;
}

export function SiteIcon({ bookmark, size = 38 }: SiteIconProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [bookmark.url, bookmark.icon]);

  const host = hostOf(bookmark.url);
  const hue = hueOf(host);

  if (failed || !bookmark.url) {
    return (
      <span
        className="site-icon site-icon-fallback"
        style={{
          width: size,
          height: size,
          background: `hsl(${hue} 42% 92%)`,
          color: `hsl(${hue} 45% 32%)`,
          fontSize: Math.round(size * 0.42),
        }}
        aria-hidden="true"
      >
        {initialOf(bookmark.title, bookmark.url)}
      </span>
    );
  }

  return (
    <img
      className="site-icon"
      src={iconUrl(bookmark)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      referrerPolicy="no-referrer"
      style={{ width: size, height: size }}
      onError={() => setFailed(true)}
    />
  );
}
