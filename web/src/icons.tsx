import type { ReactNode, SVGProps } from 'react';

export interface IconProps {
  size?: number;
  className?: string;
  strokeWidth?: number;
}

function Base({
  size = 18,
  className,
  strokeWidth = 1.8,
  children,
  ...rest
}: IconProps & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconHome = (props: IconProps) => (
  <Base {...props}>
    <path d="M3 10.8 12 3l9 7.8" />
    <path d="M5.5 9.6V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.6" />
    <path d="M9.8 21v-6h4.4v6" />
  </Base>
);

export const IconBookmark = (props: IconProps) => (
  <Base {...props}>
    <path d="M6.5 3h11A1.5 1.5 0 0 1 19 4.5V21l-7-4.2L5 21V4.5A1.5 1.5 0 0 1 6.5 3Z" />
  </Base>
);

export const IconArchive = (props: IconProps) => (
  <Base {...props}>
    <rect x="3" y="4" width="18" height="4.5" rx="1.2" />
    <path d="M5 8.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8.5" />
    <path d="M10 12.5h4" />
  </Base>
);

export const IconSettings = (props: IconProps) => (
  <Base {...props}>
    <path d="M4 6h9M19 6h1" />
    <path d="M4 12h1M11 12h9" />
    <path d="M4 18h7M17 18h3" />
    <circle cx="15.5" cy="6" r="2.1" />
    <circle cx="8" cy="12" r="2.1" />
    <circle cx="13.5" cy="18" r="2.1" />
  </Base>
);

export const IconPlus = (props: IconProps) => (
  <Base {...props}>
    <path d="M12 5v14M5 12h14" />
  </Base>
);

export const IconSearch = (props: IconProps) => (
  <Base {...props}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.6-3.6" />
  </Base>
);

export const IconPencil = (props: IconProps) => (
  <Base {...props}>
    <path d="M4 20h4l10.6-10.6a2.1 2.1 0 0 0-3-3L5 17v3Z" />
    <path d="m13.4 6.6 3 3" />
  </Base>
);

export const IconTrash = (props: IconProps) => (
  <Base {...props}>
    <path d="M4 7h16M9.5 7V4h5v3" />
    <path d="M6.5 7 7.6 20h8.8L17.5 7" />
    <path d="M10 11v5M14 11v5" />
  </Base>
);

export const IconExternal = (props: IconProps) => (
  <Base {...props}>
    <path d="M14 4h6v6M20 4l-8.5 8.5" />
    <path d="M19 14v5a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 19V7a1.5 1.5 0 0 1 1.5-1.5H10" />
  </Base>
);

export const IconPin = (props: IconProps) => (
  <Base {...props}>
    <path d="M9 3h6l-1 5.4 3.2 3.2v2.1H6.8v-2.1L10 8.4 9 3Z" />
    <path d="M12 13.7V21" />
  </Base>
);

export const IconDownload = (props: IconProps) => (
  <Base {...props}>
    <path d="M12 4v11" />
    <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
    <path d="M4.5 20h15" />
  </Base>
);

export const IconUpload = (props: IconProps) => (
  <Base {...props}>
    <path d="M12 20V9" />
    <path d="m7.5 13.5 4.5-4.5 4.5 4.5" />
    <path d="M4.5 4h15" />
  </Base>
);

export const IconX = (props: IconProps) => (
  <Base {...props}>
    <path d="m6 6 12 12M18 6 6 18" />
  </Base>
);

export const IconCheck = (props: IconProps) => (
  <Base {...props}>
    <path d="m4 12.5 5 5L20 6.5" />
  </Base>
);

export const IconChevronRight = (props: IconProps) => (
  <Base {...props}>
    <path d="m9 5 7 7-7 7" />
  </Base>
);

export const IconSun = (props: IconProps) => (
  <Base {...props}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Base>
);

export const IconMoon = (props: IconProps) => (
  <Base {...props}>
    <path d="M20.5 14.6A8.6 8.6 0 1 1 9.4 3.5a6.9 6.9 0 0 0 11.1 11.1Z" />
  </Base>
);

export const IconLogout = (props: IconProps) => (
  <Base {...props}>
    <path d="M10 4.5H6.5A1.5 1.5 0 0 0 5 6v12a1.5 1.5 0 0 0 1.5 1.5H10" />
    <path d="M15 8l4 4-4 4M9 12h10" />
  </Base>
);

export const IconFolder = (props: IconProps) => (
  <Base {...props}>
    <path d="M3 7.2A1.7 1.7 0 0 1 4.7 5.5H9l2 2.4h8.3A1.7 1.7 0 0 1 21 9.6v8.2a1.7 1.7 0 0 1-1.7 1.7H4.7A1.7 1.7 0 0 1 3 17.8V7.2Z" />
  </Base>
);

export const IconFolderPlus = (props: IconProps) => (
  <Base {...props}>
    <path d="M3 7.2A1.7 1.7 0 0 1 4.7 5.5H9l2 2.4h8.3A1.7 1.7 0 0 1 21 9.6v8.2a1.7 1.7 0 0 1-1.7 1.7H4.7A1.7 1.7 0 0 1 3 17.8V7.2Z" />
    <path d="M12 10.5v5M9.5 13h5" />
  </Base>
);

export const IconRefresh = (props: IconProps) => (
  <Base {...props}>
    <path d="M20 11.5A8 8 0 1 0 18 17" />
    <path d="M20 4v7h-7" />
  </Base>
);

export const IconAlert = (props: IconProps) => (
  <Base {...props}>
    <path d="M10.3 4.2 2.8 17.4A1.7 1.7 0 0 0 4.3 20h15.4a1.7 1.7 0 0 0 1.5-2.6L13.7 4.2a1.9 1.9 0 0 0-3.4 0Z" />
    <path d="M12 9v4.5M12 17h.01" />
  </Base>
);

export const IconHardDrive = (props: IconProps) => (
  <Base {...props}>
    <rect x="3" y="4.5" width="18" height="6" rx="2" />
    <rect x="3" y="13.5" width="18" height="6" rx="2" />
    <path d="M7 7.5h.01M7 16.5h.01" />
  </Base>
);

export const IconGlobe = (props: IconProps) => (
  <Base {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18" />
    <path d="M12 3c2.4 2.4 3.6 5.4 3.6 9S14.4 18.6 12 21c-2.4-2.4-3.6-5.4-3.6-9S9.6 5.4 12 3Z" />
  </Base>
);

export const IconSparkles = (props: IconProps) => (
  <Base {...props}>
    <path d="m12 3 1.7 4.8L18.5 9.5l-4.8 1.7L12 16l-1.7-4.8L5.5 9.5l4.8-1.7L12 3Z" />
    <path d="M19 15.5 19.8 18l2.2.8-2.2.8-.8 2.4-.8-2.4-2.2-.8 2.2-.8.8-2.5Z" />
  </Base>
);

export const IconStar = ({ filled = false, ...props }: IconProps & { filled?: boolean }) => (
  <Base {...props} fill={filled ? 'currentColor' : 'none'}>
    <path d="m12 3.6 2.6 5.3 5.8.9-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.6 9.8l5.8-.9L12 3.6Z" />
  </Base>
);

export const IconImage = (props: IconProps) => (
  <Base {...props}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
    <circle cx="9" cy="10" r="1.6" />
    <path d="m4 17 5-5 4 4 2.5-2.5L20 18" />
  </Base>
);

export const IconMore = (props: IconProps) => (
  <Base {...props}>
    <circle cx="5" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="19" cy="12" r="1.2" fill="currentColor" stroke="none" />
  </Base>
);

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="brand-mark">
      <defs>
        <linearGradient id="brand-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#14b8a6" />
          <stop offset="1" stopColor="#0f766e" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="17" fill="url(#brand-gradient)" />
      <path
        d="M32 11 38.6 27.4 55 34 38.6 40.6 32 57 25.4 40.6 9 34 25.4 27.4Z"
        fill="#fffdf8"
        opacity=".95"
      />
      <circle cx="32" cy="34" r="4.4" fill="#0f766e" />
    </svg>
  );
}

export function IconWrap({ children }: { children: ReactNode }) {
  return <span className="icon-wrap">{children}</span>;
}
