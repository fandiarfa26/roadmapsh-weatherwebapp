import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchWeather } from '../api/weatherClient';
import type { RawWeatherResponse } from '../lib/weatherTypes';
import { useWeather } from './useWeather';

vi.mock('../api/weatherClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/weatherClient')>();
  return { ...actual, fetchWeather: vi.fn() };
});

const fetchWeatherMock = vi.mocked(fetchWeather);

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function rawPayload(locationName = 'London, England'): RawWeatherResponse {
  const now = Math.floor(Date.now() / 1000);
  return {
    resolvedAddress: locationName,
    timezone: 'Europe/London',
    days: [
      {
        datetime: new Date((now - 3600) * 1000).toISOString(),
        datetimeEpoch: now - 3600,
        hours: [
          {
            datetime: new Date(now * 1000).toISOString(),
            datetimeEpoch: now,
            temp: 15,
            precipprob: 10,
            precip: 0,
            windspeed: 5,
            conditions: 'Clear',
            icon: 'clear-day',
          },
        ],
      },
    ],
    currentConditions: {
      datetimeEpoch: now,
      temp: 15,
      precipprob: 10,
      precip: 0,
      windspeed: 5,
      conditions: 'Clear',
      icon: 'clear-day',
    },
  };
}

beforeEach(() => {
  fetchWeatherMock.mockReset();
});

describe('useWeather', () => {
  it('starts idle with no data', () => {
    const { result } = renderHook(() => useWeather());
    expect(result.current.state.status).toBe('idle');
    expect(result.current.state.data).toBeNull();
  });

  it('ignores whitespace-only searches', async () => {
    const { result } = renderHook(() => useWeather());
    act(() => result.current.search('   '));
    await waitFor(() => expect(fetchWeatherMock).not.toHaveBeenCalled());
    expect(result.current.state.status).toBe('idle');
  });

  it('loads weather for a location', async () => {
    fetchWeatherMock.mockResolvedValue(rawPayload());
    const { result } = renderHook(() => useWeather());

    act(() => result.current.search('London'));
    expect(result.current.state.status).toBe('loading');

    await waitFor(() => expect(result.current.state.status).toBe('success'));
    expect(result.current.state.data?.locationName).toBe('London, England');
    expect(fetchWeatherMock).toHaveBeenCalledWith('London', expect.anything());
  });

  it('surfaces a friendly message on error', async () => {
    const { WeatherRequestError } = await import('../api/weatherClient');
    fetchWeatherMock.mockRejectedValue(new WeatherRequestError('not_found', ''));
    const { result } = renderHook(() => useWeather());

    act(() => result.current.search('Nowhere'));

    await waitFor(() => expect(result.current.state.status).toBe('error'));
    expect(result.current.state.errorMessage).toBe("Couldn't find weather data for this location.");
    expect(result.current.state.data).toBeNull();
  });

  it('ignores stale responses from superseded searches', async () => {
    const first = deferred<RawWeatherResponse>();
    const second = deferred<RawWeatherResponse>();
    fetchWeatherMock.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useWeather());

    act(() => result.current.search('London'));
    act(() => result.current.search('Paris'));

    await act(async () => {
      second.resolve(rawPayload('Paris, France'));
      await second.promise;
    });
    await act(async () => {
      first.resolve(rawPayload('London, England'));
      await first.promise;
    });

    expect(result.current.state.status).toBe('success');
    expect(result.current.state.data?.locationName).toBe('Paris, France');
  });

  it('keeps data visible and marks refreshing during a refresh', async () => {
    fetchWeatherMock.mockResolvedValueOnce(rawPayload());
    const { result } = renderHook(() => useWeather());

    act(() => result.current.search('London'));
    await waitFor(() => expect(result.current.state.status).toBe('success'));

    const d = deferred<RawWeatherResponse>();
    fetchWeatherMock.mockReturnValueOnce(d.promise);
    act(() => result.current.refresh());

    expect(result.current.state.refreshing).toBe(true);
    expect(result.current.state.data?.locationName).toBe('London, England');

    await act(async () => {
      d.resolve(rawPayload());
      await d.promise;
    });
    expect(result.current.state.refreshing).toBe(false);
    expect(result.current.state.status).toBe('success');
  });

  it('does not start a second refresh while one is running', async () => {
    fetchWeatherMock.mockResolvedValueOnce(rawPayload());
    const { result } = renderHook(() => useWeather());

    act(() => result.current.search('London'));
    await waitFor(() => expect(result.current.state.status).toBe('success'));

    const d = deferred<RawWeatherResponse>();
    fetchWeatherMock.mockReturnValueOnce(d.promise);
    act(() => result.current.refresh());
    act(() => result.current.refresh());

    expect(fetchWeatherMock).toHaveBeenCalledTimes(2);
    await act(async () => {
      d.resolve(rawPayload());
      await d.promise;
    });
  });

  it('refresh is a no-op when there is no successful data yet', async () => {
    const { result } = renderHook(() => useWeather());
    act(() => result.current.refresh());
    expect(fetchWeatherMock).not.toHaveBeenCalled();
  });

  it('keeps existing data and shows an error message when a refresh fails', async () => {
    const { WeatherRequestError } = await import('../api/weatherClient');
    fetchWeatherMock.mockResolvedValueOnce(rawPayload());
    const { result } = renderHook(() => useWeather());

    act(() => result.current.search('London'));
    await waitFor(() => expect(result.current.state.status).toBe('success'));

    fetchWeatherMock.mockRejectedValueOnce(new WeatherRequestError('network', ''));
    act(() => result.current.refresh());

    await waitFor(() => expect(result.current.state.refreshing).toBe(false));
    expect(result.current.state.status).toBe('success');
    expect(result.current.state.data).not.toBeNull();
    expect(result.current.state.errorMessage).toBe(
      'Unable to load weather data. Check your connection and try again.',
    );
  });

  it('retry re-runs the last attempted search', async () => {
    const { WeatherRequestError } = await import('../api/weatherClient');
    fetchWeatherMock.mockRejectedValueOnce(new WeatherRequestError('not_found', ''));
    fetchWeatherMock.mockResolvedValueOnce(rawPayload());
    const { result } = renderHook(() => useWeather());

    act(() => result.current.search('London'));
    await waitFor(() => expect(result.current.state.status).toBe('error'));

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.state.status).toBe('success'));
    expect(result.current.state.data?.locationName).toBe('London, England');
  });
});
