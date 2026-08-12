import type { ReactNode } from 'react';

const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const ICONS: Record<string, ReactNode> = {
  'clear-day': (
    <>
      <circle cx="12" cy="12" r="4.5" {...STROKE} />
      <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M19.4 4.6l-1.8 1.8M6.4 17.6l-1.8 1.8" {...STROKE} />
    </>
  ),
  'clear-night': <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11Z" {...STROKE} />,
  'partly-cloudy-day': (
    <>
      <circle cx="8" cy="7" r="3.2" {...STROKE} />
      <path d="M8 1.5v1M3.5 4.5l.9.9M12.5 4.5l-.9.9" {...STROKE} />
      <path d="M7 13h6.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 13Z" {...STROKE} />
    </>
  ),
  'partly-cloudy-night': (
    <>
      <path d="M16.5 4a4.5 4.5 0 0 0 4.5 4.5A4.5 4.5 0 0 1 12.5 12a4.5 4.5 0 0 1-4.5-4.5A4.5 4.5 0 0 1 12 3c.2 0 .4.03.6.06a4.5 4.5 0 0 0 3.9 1Z" {...STROKE} />
      <path d="M7 13h6.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 13Z" {...STROKE} />
    </>
  ),
  cloudy: <path d="M7 12h9.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 12Z" {...STROKE} />,
  rain: (
    <>
      <path d="M7 10h9.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 10Z" {...STROKE} />
      <path d="M9 15.5l-1 3M13 15.5l-1 3M17 15.5l-1 3" {...STROKE} />
    </>
  ),
  'showers-day': (
    <>
      <circle cx="9" cy="8" r="3.2" {...STROKE} />
      <path d="M12.5 8h4.5a3 3 0 0 1 .6 5.9 4 4 0 0 1-7.8-.4A3 3 0 0 1 12.5 8Z" {...STROKE} />
      <path d="M11 14.5l-1 3M15 14.5l-1 3" {...STROKE} />
    </>
  ),
  'showers-night': (
    <>
      <path d="M17 3a3.5 3.5 0 0 0 3.5 3.5A3.5 3.5 0 0 1 14 10a3.5 3.5 0 0 1-3.5-3.5A3.5 3.5 0 0 1 14 3c.1 0 .3 0 .4.02A3.5 3.5 0 0 0 17 3Z" {...STROKE} />
      <path d="M7 13h6.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 13Z" {...STROKE} />
      <path d="M9 15.5l-1 3M13 15.5l-1 3" {...STROKE} />
    </>
  ),
  snow: (
    <>
      <path d="M7 10h9.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 10Z" {...STROKE} />
      <path d="M12 16v2.5M12 10.5V13M12 21v-1" {...STROKE} />
    </>
  ),
  'snow-showers-day': (
    <>
      <circle cx="9" cy="8" r="3.2" {...STROKE} />
      <path d="M12.5 8h4.5a3 3 0 0 1 .6 5.9 4 4 0 0 1-7.8-.4A3 3 0 0 1 12.5 8Z" {...STROKE} />
      <path d="M11 14.5v1.8M15 14.5v1.8" {...STROKE} />
    </>
  ),
  'snow-showers-night': (
    <>
      <path d="M17 3a3.5 3.5 0 0 0 3.5 3.5A3.5 3.5 0 0 1 14 10a3.5 3.5 0 0 1-3.5-3.5A3.5 3.5 0 0 1 14 3c.1 0 .3 0 .4.02A3.5 3.5 0 0 0 17 3Z" {...STROKE} />
      <path d="M7 13h6.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 13Z" {...STROKE} />
      <path d="M9 15.5v1.8M13 15.5v1.8" {...STROKE} />
    </>
  ),
  sleet: (
    <>
      <path d="M7 10h9.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 10Z" {...STROKE} />
      <path d="M10 15l-1.5 4M13 15l1.5 4" {...STROKE} />
    </>
  ),
  thunderstorm: (
    <>
      <path d="M7 10h9.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 10Z" {...STROKE} />
      <path d="M12 13l-2 3h3l-2 4" {...STROKE} />
    </>
  ),
  hail: (
    <>
      <path d="M7 10h9.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 10Z" {...STROKE} />
      <path d="M10 15.5h.01M14 15.5h.01M12 18.5h.01" {...STROKE} />
    </>
  ),
  'rain-snow': (
    <>
      <path d="M7 10h9.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 10Z" {...STROKE} />
      <path d="M10 15l-1 3M14 15l-1 3" {...STROKE} />
    </>
  ),
  wind: (
    <>
      <path d="M3 8h11a2.5 2.5 0 1 0-2.4-3.3M3 12h14a2.5 2.5 0 1 1-2.4 3.3M3 16h8a2 2 0 1 1-1.8 2.8" {...STROKE} />
    </>
  ),
  fog: (
    <>
      <path d="M5 9h14M5 13h14M5 17h14M5 5h9" {...STROKE} />
    </>
  ),
};

const FALLBACK_ICON = 'cloudy';

export interface WeatherIconProps {
  iconId: string;
  label: string;
}

export function WeatherIcon({ iconId, label }: WeatherIconProps) {
  const content = ICONS[iconId] ?? ICONS[FALLBACK_ICON];

  return (
    <svg
      className="weather-icon"
      viewBox="0 0 24 24"
      role="img"
      aria-hidden="false"
      focusable="false"
      width="100%"
      height="100%"
    >
      <title>{label}</title>
      {content}
    </svg>
  );
}
