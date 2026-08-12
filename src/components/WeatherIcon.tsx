import {
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudMoonRain,
  CloudRain,
  CloudSnow,
  CloudSun,
  CloudSunRain,
  Cloudy,
  Moon,
  Sun,
  Wind,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  'clear-day': Sun,
  'clear-night': Moon,
  'partly-cloudy-day': CloudSun,
  'partly-cloudy-night': CloudMoon,
  cloudy: Cloudy,
  rain: CloudRain,
  'showers-day': CloudSunRain,
  'showers-night': CloudMoonRain,
  snow: CloudSnow,
  'snow-showers-day': CloudSnow,
  'snow-showers-night': CloudSnow,
  'thunder-rain': CloudLightning,
  'thunder-showers-day': CloudLightning,
  'thunder-showers-night': CloudLightning,
  fog: CloudFog,
  wind: Wind,
};

const FALLBACK_ICON = 'cloudy';

export interface WeatherIconProps {
  iconId: string;
  label: string;
}

export function WeatherIcon({ iconId, label }: WeatherIconProps) {
  const Icon = ICONS[iconId] ?? ICONS[FALLBACK_ICON];
  return <Icon className="weather-icon" role="img" aria-label={label} strokeWidth={1.8} />;
}
