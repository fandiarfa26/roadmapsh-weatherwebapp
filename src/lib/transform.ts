import { formatDayLabel, formatTimeLabel, resolveTimeZone } from './format';
import type {
  CurrentWeather,
  HourlyWeather,
  LocationWeather,
  RawHour,
  RawWeatherResponse,
} from './weatherTypes';

export const HOUR_SECONDS = 3600;
export const WINDOW_SECONDS = 24 * HOUR_SECONDS;

const FALLBACK_CONDITIONS = 'Weather data unavailable';
const FALLBACK_ICON = 'cloudy';

export class InvalidWeatherResponseError extends Error {
  constructor(message = 'Weather service returned an unexpected response.') {
    super(message);
    this.name = 'InvalidWeatherResponseError';
  }
}

function pickNumber(...values: Array<number | null | undefined>): number | null {
  for (const value of values) {
    if (typeof value === 'number' && !Number.isNaN(value)) return value;
  }
  return null;
}

export function resolvePrecipProbability(
  precipprob: number | null | undefined,
  precip: number | null | undefined,
): number {
  const prob = pickNumber(precipprob);
  if (prob !== null) return Math.max(0, Math.min(100, prob));
  const amount = pickNumber(precip);
  return amount !== null && amount > 0 ? 100 : 0;
}

function mapHour(raw: RawHour, isCurrent: boolean, timeZone: string): HourlyWeather {
  return {
    timeEpoch: raw.datetimeEpoch,
    timeLabel: formatTimeLabel(raw.datetimeEpoch, timeZone),
    dayLabel: formatDayLabel(raw.datetimeEpoch, timeZone),
    isFirstHourOfDay: false,
    isCurrent,
    temperature: pickNumber(raw.temp) ?? 0,
    conditions: raw.conditions?.trim() || FALLBACK_CONDITIONS,
    iconId: raw.icon?.trim() || FALLBACK_ICON,
    precipProbability: resolvePrecipProbability(raw.precipprob, raw.precip),
    windSpeed: pickNumber(raw.windspeed) ?? 0,
  };
}

export function transformWeatherResponse(
  raw: RawWeatherResponse,
  nowEpoch = Math.floor(Date.now() / 1000),
): LocationWeather {
  if (!raw.days || raw.days.length === 0) {
    throw new InvalidWeatherResponseError('Weather service returned no data for this location.');
  }

  const timeZone = resolveTimeZone(raw.timezone);
  const locationName = raw.resolvedAddress?.trim() || raw.address?.trim() || 'Unknown location';

  const hours = raw.days
    .flatMap((day) => day.hours ?? [])
    .filter((hour) => typeof hour.datetimeEpoch === 'number')
    .filter(
      (hour) => hour.datetimeEpoch >= nowEpoch - WINDOW_SECONDS && hour.datetimeEpoch <= nowEpoch + WINDOW_SECONDS,
    )
    .sort((a, b) => a.datetimeEpoch - b.datetimeEpoch);

  if (hours.length === 0) {
    return {
      locationName,
      timezone: timeZone,
      nowEpoch,
      current: null,
      hourly: [],
    };
  }

  const latestAtOrBeforeNow = hours.reduce<number>(
    (current, hour, index) => (hour.datetimeEpoch <= nowEpoch ? index : current),
    -1,
  );
  const currentIndex = latestAtOrBeforeNow >= 0 ? latestAtOrBeforeNow : Math.min(hours.length - 1, 0);

  let previousDayLabel: string | null = null;
  const hourly = hours.map((hour, index) => {
    const mapped = mapHour(hour, index === currentIndex, timeZone);
    mapped.isFirstHourOfDay = previousDayLabel !== null && mapped.dayLabel !== previousDayLabel;
    previousDayLabel = mapped.dayLabel;
    return mapped;
  });

  const currentHour = hours[currentIndex];
  const currentConditions = raw.currentConditions;
  let current: CurrentWeather | null = null;

  if (currentConditions && typeof currentConditions.temp === 'number') {
    current = {
      temperature: currentConditions.temp,
      feelsLike: pickNumber(currentConditions.feelslike),
      conditions: currentConditions.conditions?.trim() || FALLBACK_CONDITIONS,
      iconId: currentConditions.icon?.trim() || FALLBACK_ICON,
      precipProbability: pickNumber(currentConditions.precipprob),
      humidity: pickNumber(currentConditions.humidity),
      windSpeed: pickNumber(currentConditions.windspeed),
      observedEpoch: currentConditions.datetimeEpoch,
    };
  } else if (currentHour) {
    current = {
      temperature: pickNumber(currentHour.temp) ?? 0,
      feelsLike: pickNumber(currentHour.feelslike),
      conditions: currentHour.conditions?.trim() || FALLBACK_CONDITIONS,
      iconId: currentHour.icon?.trim() || FALLBACK_ICON,
      precipProbability: null,
      humidity: null,
      windSpeed: pickNumber(currentHour.windspeed),
      observedEpoch: currentHour.datetimeEpoch,
    };
  }

  return {
    locationName,
    timezone: timeZone,
    nowEpoch,
    current,
    hourly,
  };
}
