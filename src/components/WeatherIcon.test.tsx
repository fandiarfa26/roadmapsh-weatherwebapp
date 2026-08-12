import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WeatherIcon } from './WeatherIcon';

describe('WeatherIcon', () => {
  it('renders an accessible image for a known icon id', () => {
    render(<WeatherIcon iconId="rain" label="Rain" />);
    expect(screen.getByRole('img', { name: 'Rain' })).toBeInTheDocument();
  });

  it('renders an accessible fallback icon for unknown ids', () => {
    render(<WeatherIcon iconId="not-a-real-icon" label="Partly cloudy" />);
    expect(screen.getByRole('img', { name: 'Partly cloudy' })).toBeInTheDocument();
  });
});
