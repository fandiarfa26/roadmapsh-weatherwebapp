import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CurrentWeather } from './CurrentWeather';
import type { CurrentWeather as CurrentWeatherData } from '../lib/weatherTypes';

const weather: CurrentWeatherData = {
  temperature: 21.4,
  feelsLike: 20,
  conditions: 'Partly cloudy',
  iconId: 'partly-cloudy-day',
  precipProbability: 35,
  humidity: 62,
  windSpeed: 14,
  observedEpoch: 1_786_536_000,
};

describe('CurrentWeather', () => {
  it('shows the location, temperature, condition, wind, and rain chance', () => {
    render(<CurrentWeather locationName="London, England" weather={weather} timezone="Europe/London" />);

    expect(screen.getByRole('heading', { level: 2, name: 'London, England' })).toBeInTheDocument();
    expect(screen.getByText('21°')).toBeInTheDocument();
    expect(screen.getByText('Partly cloudy')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Partly cloudy' })).toBeInTheDocument();
    expect(screen.getByText('14 km/h')).toBeInTheDocument();
    expect(screen.getByText('35%')).toBeInTheDocument();
    expect(screen.getByText('20°')).toBeInTheDocument();
    expect(screen.getByText('62%')).toBeInTheDocument();
  });

  it('shows a dash for missing values', () => {
    render(
      <CurrentWeather
        locationName="London, England"
        weather={{ ...weather, windSpeed: null, feelsLike: null, precipProbability: null, humidity: null }}
        timezone="Europe/London"
      />,
    );
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(4);
  });
});
