export interface RawHour {
  datetime: string;
  datetimeEpoch: number;
  temp: number;
  feelslike?: number | null;
  conditions?: string;
  icon?: string;
  precipprob?: number | null;
  precip?: number | null;
  windspeed?: number | null;
  tzoffset?: number | null;
}

export interface RawDay {
  datetime: string;
  datetimeEpoch: number;
  hours?: RawHour[];
}

export interface RawCurrentConditions {
  datetimeEpoch: number;
  temp: number;
  feelslike?: number | null;
  humidity?: number | null;
  precipprob?: number | null;
  precip?: number | null;
  windspeed?: number | null;
  conditions?: string;
  icon?: string;
  tzoffset?: number | null;
}

export interface RawWeatherResponse {
  address?: string;
  resolvedAddress?: string;
  timezone?: string;
  tzoffset?: number | null;
  currentConditions?: RawCurrentConditions;
  days?: RawDay[];
}

export interface CurrentWeather {
  temperature: number;
  feelsLike: number | null;
  conditions: string;
  iconId: string;
  precipProbability: number | null;
  humidity: number | null;
  windSpeed: number | null;
  observedEpoch: number;
}

export interface HourlyWeather {
  timeEpoch: number;
  timeLabel: string;
  dayLabel: string;
  isFirstHourOfDay: boolean;
  isCurrent: boolean;
  temperature: number;
  conditions: string;
  iconId: string;
  precipProbability: number;
  windSpeed: number;
}

export interface LocationWeather {
  locationName: string;
  timezone: string;
  nowEpoch: number;
  current: CurrentWeather | null;
  hourly: HourlyWeather[];
}
