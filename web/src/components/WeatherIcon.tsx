interface WeatherIconProps {
  code: number;
  size?: number;
  isDay?: boolean;
}

function category(code: number): 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'thunder' {
  if (code === 0) return 'clear';
  if (code === 1 || code === 2) return 'partly';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if (code >= 71 && code <= 77) return 'snow';
  if (code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'thunder';
  return 'cloudy';
}

const CLOUD = 'M19 45h25a8.5 8.5 0 0 0 1-16.9 12.5 12.5 0 0 0-23.7-3.2A9.5 9.5 0 0 0 19 45Z';

export function WeatherIcon({ code, size = 44, isDay = true }: WeatherIconProps) {
  const kind = category(code);

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" className="weather-icon">
      {kind === 'clear' ? (
        isDay ? (
          <>
            <circle cx="32" cy="32" r="11" fill="#d7a445" />
            <g stroke="#d7a445" strokeWidth="3" strokeLinecap="round">
              <path d="M32 10v5M32 49v5M10 32h5M49 32h5M16.5 16.5l3.5 3.5M44 44l3.5 3.5M47.5 16.5 44 20M20 44l-3.5 3.5" />
            </g>
          </>
        ) : (
          <path d="M42 20a17 17 0 1 0 3 25 15 15 0 0 1-3-25Z" fill="#cfc9bc" />
        )
      ) : null}

      {(kind === 'partly' || kind === 'cloudy' || kind === 'fog' || kind === 'drizzle' || kind === 'rain' || kind === 'snow' || kind === 'thunder') && (
        <>
          {kind === 'partly' ? <circle cx="22" cy="22" r="9" fill="#d7a445" /> : null}
          <path d={CLOUD} fill={kind === 'cloudy' || kind === 'fog' ? '#b9b3a7' : '#d6d0c5'} />
        </>
      )}

      {kind === 'fog' ? (
        <g stroke="#a39d92" strokeWidth="2.6" strokeLinecap="round">
          <path d="M16 49h32M20 54h24" />
        </g>
      ) : null}

      {kind === 'drizzle' ? (
        <g stroke="#7d9aae" strokeWidth="2.8" strokeLinecap="round">
          <path d="M24 49v4M32 51v4M40 49v4" />
        </g>
      ) : null}

      {kind === 'rain' ? (
        <g stroke="#7d9aae" strokeWidth="3" strokeLinecap="round">
          <path d="M23 49l-2 7M32 49l-2 7M41 49l-2 7" />
        </g>
      ) : null}

      {kind === 'snow' ? (
        <g fill="#a9bfcc">
          <circle cx="24" cy="52" r="2.4" />
          <circle cx="33" cy="55" r="2.4" />
          <circle cx="41" cy="51" r="2.4" />
        </g>
      ) : null}

      {kind === 'thunder' ? (
        <path d="m33 44-7 12h6l-2 8 10-13h-6l3-7Z" fill="#d7a445" />
      ) : null}
    </svg>
  );
}
