import { describe, expect, it } from 'vitest';
import { InvalidWeatherResponseError, transformWeatherResponse } from './transform';
import type { RawHour, RawWeatherResponse } from './weatherTypes';

const HOUR = 3600;
const NOW = 1_786_536_000; // 2026-08-12T12:00:00Z (verified with Intl), arbitrary fixed reference
const NYC = 'America/New_York'; // UTC-4 (EDT) on this date

function makeHour(epoch: number, overrides: Partial<RawHour> = {}): RawHour {
  return {
    datetime: new Date(epoch * 1000).toISOString(),
    datetimeEpoch: epoch,
    temp: 20,
    precipprob: 10,
    precip: 0,
    windspeed: 12,
    conditions: 'Clear',
    icon: 'clear-day',
    ...overrides,
  };
}

function makeRaw(overrides: Partial<RawWeatherResponse> = {}): RawWeatherResponse {
  const hours = Array.from({ length: 48 }, (_, i) => makeHour(NOW - 24 * HOUR + i * HOUR));
  return {
    resolvedAddress: 'New York, NY, United States',
    address: 'NYC',
    timezone: NYC,
    days: [{ datetime: '2026-08-11', datetimeEpoch: NOW - 24 * HOUR, hours }],
    currentConditions: {
      datetimeEpoch: NOW,
      temp: 22,
      feelslike: 21,
      humidity: 65,
      precipprob: 20,
      precip: 0,
      windspeed: 14,
      conditions: 'Partly cloudy',
      icon: 'partly-cloudy-day',
    },
    ...overrides,
  };
}

describe('transformWeatherResponse', () => {
  it('builds current weather from currentConditions', () => {
    const result = transformWeatherResponse(makeRaw(), NOW);
    expect(result.current).toMatchObject({
      temperature: 22,
      feelsLike: 21,
      humidity: 65,
      precipProbability: 20,
      windSpeed: 14,
      conditions: 'Partly cloudy',
      iconId: 'partly-cloudy-day',
    });
    expect(result.locationName).toBe('New York, NY, United States');
  });

  it('falls back to the current hour when currentConditions is missing', () => {
    const raw = makeRaw();
    raw.currentConditions = undefined;
    const result = transformWeatherResponse(raw, NOW);
    expect(result.current?.temperature).toBe(20);
    expect(result.current?.iconId).toBe('clear-day');
  });

  it('returns current null when no data is available at all', () => {
    const raw = makeRaw();
    raw.days = [{ datetime: '2026-08-11', datetimeEpoch: NOW - 24 * HOUR, hours: [] }];
    const result = transformWeatherResponse(raw, NOW);
    expect(result.current).toBeNull();
    expect(result.hourly).toEqual([]);
  });

  it('throws when the response has no days', () => {
    const raw = makeRaw();
    raw.days = [];
    expect(() => transformWeatherResponse(raw, NOW)).toThrow(InvalidWeatherResponseError);
  });

  it('includes only the previous and next 24 hours, sorted ascending', () => {
    const result = transformWeatherResponse(makeRaw(), NOW);
    expect(result.hourly).toHaveLength(48);
    expect(result.hourly[0].timeEpoch).toBe(NOW - 24 * HOUR);
    expect(result.hourly[47].timeEpoch).toBe(NOW + 24 * HOUR - HOUR);
    const epochs = result.hourly.map((h) => h.timeEpoch);
    expect([...epochs].sort((a, b) => a - b)).toEqual(epochs);
  });

  it('marks exactly one hour as current (the latest hour at or before now)', () => {
    const result = transformWeatherResponse(makeRaw(), NOW);
    const current = result.hourly.filter((h) => h.isCurrent);
    expect(current).toHaveLength(1);
    expect(current[0].timeEpoch).toBe(NOW);
  });

  it('falls back the current marker to the first hour when all hours are in the future', () => {
    const raw = makeRaw();
    raw.days = [{ datetime: '2026-08-13', datetimeEpoch: NOW + 24 * HOUR, hours: Array.from({ length: 48 }, (_, i) => makeHour(NOW + i * HOUR)) }];
    const result = transformWeatherResponse(raw, NOW);
    expect(result.hourly.filter((h) => h.isCurrent)).toHaveLength(1);
    expect(result.hourly[0].isCurrent).toBe(true);
  });

  it('marks day boundaries in the location timezone', () => {
    // 2026-08-12T03:00:00Z == 2026-08-11T23:00:00 EDT (last hour of the day)
    // 2026-08-12T04:00:00Z == 2026-08-12T00:00:00 EDT (first hour of the next day)
    const raw = makeRaw();
    raw.days = [
      { datetime: '2026-08-11', datetimeEpoch: NOW - 9 * HOUR, hours: [makeHour(NOW - 9 * HOUR)] },
      { datetime: '2026-08-12', datetimeEpoch: NOW - 8 * HOUR, hours: [makeHour(NOW - 8 * HOUR)] },
    ];
    const result = transformWeatherResponse(raw, NOW);
    expect(result.hourly).toHaveLength(2);
    expect(result.hourly[0].isFirstHourOfDay).toBe(false);
    expect(result.hourly[1].isFirstHourOfDay).toBe(true);
  });

  it('renders time labels in the location timezone, not the user timezone', () => {
    const raw = makeRaw();
    // 2026-08-12T12:00:00Z is 08:00 in America/New_York (EDT, UTC-4)
    raw.currentConditions = { datetimeEpoch: NOW, temp: 22, conditions: 'Clear', icon: 'clear-day' };
    const result = transformWeatherResponse(raw, NOW);
    expect(result.hourly[24].timeLabel).toBe('08:00');
  });

  it('uses precipprob when present', () => {
    const raw = makeRaw();
    raw.days = [{ datetime: '2026-08-11', datetimeEpoch: NOW - HOUR, hours: [makeHour(NOW, { precipprob: 35 })] }];
    expect(transformWeatherResponse(raw, NOW).hourly[0].precipProbability).toBe(35);
  });

  it('infers 100% for past hours with precip but no precipprob', () => {
    const raw = makeRaw();
    raw.days = [{ datetime: '2026-08-11', datetimeEpoch: NOW - HOUR, hours: [makeHour(NOW, { precipprob: undefined, precip: 2.1 })] }];
    expect(transformWeatherResponse(raw, NOW).hourly[0].precipProbability).toBe(100);
  });

  it('infers 0% for past hours without precip and without precipprob', () => {
    const raw = makeRaw();
    raw.days = [{ datetime: '2026-08-11', datetimeEpoch: NOW - HOUR, hours: [makeHour(NOW, { precipprob: undefined, precip: 0 })] }];
    expect(transformWeatherResponse(raw, NOW).hourly[0].precipProbability).toBe(0);
  });

  it('falls back locationName to address when resolvedAddress is missing', () => {
    const raw = makeRaw();
    raw.resolvedAddress = undefined;
    expect(transformWeatherResponse(raw, NOW).locationName).toBe('NYC');
  });

  it('treats a "Z" timezone from the API as UTC instead of throwing', () => {
    // Regression: the upstream API used to return timezone "Z"; Intl rejects
    // "Z" with a RangeError, which previously surfaced as a generic network error.
    const raw = makeRaw();
    raw.timezone = 'Z';
    const result = transformWeatherResponse(raw, NOW);
    expect(result.timezone).toBe('UTC');
    expect(result.hourly[24].timeLabel).toBe('12:00');
  });

  it('falls back to UTC when the timezone is missing or invalid', () => {
    const missing = makeRaw();
    missing.timezone = undefined;
    expect(transformWeatherResponse(missing, NOW).timezone).toBe('UTC');

    const invalid = makeRaw();
    invalid.timezone = 'Mars/Olympus';
    expect(() => transformWeatherResponse(invalid, NOW)).not.toThrow();
    expect(transformWeatherResponse(invalid, NOW).timezone).toBe('UTC');
  });
});
