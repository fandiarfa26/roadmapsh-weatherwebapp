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

  it('renders a real icon for every id the icons2 vocabulary can return', () => {
    // Every id the API may return (iconSet=icons2) must map to a non-fallback
    // icon. This guards against vocabulary drift when the map or API changes.
    const ICONS2 = [
      'clear-day',
      'clear-night',
      'partly-cloudy-day',
      'partly-cloudy-night',
      'cloudy',
      'rain',
      'snow',
      'fog',
      'wind',
      'showers-day',
      'showers-night',
      'snow-showers-day',
      'snow-showers-night',
      'thunder-rain',
      'thunder-showers-day',
      'thunder-showers-night',
    ];
    for (const iconId of ICONS2) {
      const { container } = render(<WeatherIcon iconId={iconId} label={iconId} />);
      const img = screen.getByRole('img', { name: iconId });
      expect(img).toBeInTheDocument();
      if (iconId !== 'cloudy') {
        expect(container.querySelector('svg.lucide-cloudy')).toBeNull();
      }
    }
  });
});
