import type { RawWeatherResponse } from '../lib/weatherTypes';

export type WeatherErrorCode =
  | 'not_found'
  | 'network'
  | 'invalid_response'
  | 'unconfigured'
  | 'unavailable'
  | 'server';

export class WeatherRequestError extends Error {
  constructor(
    public code: WeatherErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'WeatherRequestError';
  }

  get userMessage(): string {
    switch (this.code) {
      case 'not_found':
        return "Couldn't find weather data for this location.";
      case 'network':
        return 'Unable to load weather data. Check your connection and try again.';
      case 'invalid_response':
        return 'Weather data is unavailable right now. Please try again.';
      case 'unconfigured':
        return 'Weather data is not configured. Please add an API key and try again.';
      case 'unavailable':
      case 'server':
      default:
        return 'Weather data is temporarily unavailable. Please try again.';
    }
  }
}

export async function fetchWeather(
  location: string,
  options: { signal?: AbortSignal } = {},
): Promise<RawWeatherResponse> {
  const params = new URLSearchParams({ location: location.trim() });

  let response: Response;
  try {
    response = await fetch(`/api/weather?${params.toString()}`, { signal: options.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new WeatherRequestError('network', 'Unable to load weather data. Check your connection and try again.');
  }

  if (response.status === 404) {
    throw new WeatherRequestError('not_found', "Couldn't find weather data for this location.");
  }
  if (response.status === 503) {
    throw new WeatherRequestError('unconfigured', 'Weather data is not configured.');
  }
  if (!response.ok) {
    throw new WeatherRequestError('unavailable', 'Weather data is temporarily unavailable. Please try again.');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new WeatherRequestError('invalid_response', 'Weather data is unavailable right now. Please try again.');
  }

  if (!isRawWeatherResponse(payload)) {
    throw new WeatherRequestError('invalid_response', 'Weather data is unavailable right now. Please try again.');
  }

  return payload;
}

function isRawWeatherResponse(value: unknown): value is RawWeatherResponse {
  return typeof value === 'object' && value !== null && 'days' in value;
}
