import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { fetchWeather } from './api/weatherClient';
import type { RawWeatherResponse } from './lib/weatherTypes';

vi.mock('./api/weatherClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api/weatherClient')>();
  return { ...actual, fetchWeather: vi.fn() };
});

const fetchWeatherMock = vi.mocked(fetchWeather);

function rawPayload(locationName = 'London, England'): RawWeatherResponse {
  const now = Math.floor(Date.now() / 1000);
  return {
    resolvedAddress: locationName,
    timezone: 'Europe/London',
    days: [
      {
        datetime: new Date((now - 24 * 3600) * 1000).toISOString(),
        datetimeEpoch: now - 24 * 3600,
        hours: Array.from({ length: 48 }, (_, i) => {
          const t = now - 24 * 3600 + i * 3600;
          return {
            datetime: new Date(t * 1000).toISOString(),
            datetimeEpoch: t,
            temp: 15 + (i % 8),
            precipprob: 20,
            precip: 0,
            windspeed: 10,
            conditions: 'Clear',
            icon: 'clear-day',
          };
        }),
      },
    ],
    currentConditions: {
      datetimeEpoch: now,
      temp: 17,
      feelslike: 16,
      humidity: 70,
      precipprob: 10,
      precip: 0,
      windspeed: 12,
      conditions: 'Partly cloudy',
      icon: 'partly-cloudy-day',
    },
  };
}

beforeEach(() => {
  fetchWeatherMock.mockReset();
});

describe('App', () => {
  it('shows an empty state on first load', async () => {
    render(<App />);
    expect(await screen.findByText(/search for a location/i)).toBeInTheDocument();
  });

  it('loads and displays weather after a search', async () => {
    fetchWeatherMock.mockResolvedValue(rawPayload());
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText('Location'), 'London');
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('heading', { level: 2, name: 'London, England' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: /current weather for/i })).getByText('17°'),
    ).toBeInTheDocument();
    expect(fetchWeatherMock).toHaveBeenCalledWith('London', expect.anything());
  });

  it('shows a friendly error when the location is not found', async () => {
    const { WeatherRequestError } = await import('./api/weatherClient');
    fetchWeatherMock.mockRejectedValue(new WeatherRequestError('not_found', ''));
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText('Location'), 'Nowhere');
    await user.keyboard('{Enter}');

    expect(await screen.findAllByText("Couldn't find weather data for this location.")).not.toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('refreshes the current location and keeps data visible', async () => {
    fetchWeatherMock.mockResolvedValue(rawPayload());
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText('Location'), 'London');
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { level: 2, name: 'London, England' })).toBeInTheDocument();

    fetchWeatherMock.mockResolvedValue(rawPayload());
    await user.click(screen.getByRole('button', { name: 'Refresh weather data' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'London, England' })).toBeInTheDocument();
    expect(fetchWeatherMock).toHaveBeenCalledTimes(2);
  });
});
