import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HourlyTimeline } from './HourlyTimeline';
import type { HourlyWeather } from '../lib/weatherTypes';

function makeHour(overrides: Partial<HourlyWeather> = {}): HourlyWeather {
  return {
    timeEpoch: 1_786_536_000,
    timeLabel: '14:00',
    dayLabel: 'Wed, 12 Aug',
    isFirstHourOfDay: false,
    isCurrent: false,
    temperature: 18,
    conditions: 'Clear',
    iconId: 'clear-day',
    precipProbability: 10,
    windSpeed: 11,
    ...overrides,
  };
}

const hourly = [
  makeHour({ timeEpoch: 1, timeLabel: '13:00', temperature: 17, isCurrent: false }),
  makeHour({ timeEpoch: 2, timeLabel: '14:00', temperature: 18, isCurrent: true, dayLabel: 'Thu, 13 Aug', isFirstHourOfDay: true }),
  makeHour({ timeEpoch: 3, timeLabel: '15:00', temperature: 19, isCurrent: false }),
];

describe('HourlyTimeline', () => {
  it('renders an entry for each hour with its time, temperature, rain, and wind', () => {
    render(<HourlyTimeline hourly={hourly} />);

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByText('13:00')).toBeInTheDocument();
    expect(within(items[0]).getByText('17°')).toBeInTheDocument();
    expect(within(items[0]).getByText('10% rain')).toBeInTheDocument();
    expect(within(items[0]).getByText('11 km/h')).toBeInTheDocument();
  });

  it('labels the current hour as "Now" with aria-current', () => {
    render(<HourlyTimeline hourly={hourly} />);
    const current = screen.getByText('Now');
    expect(current.closest('li')).toHaveAttribute('aria-current', 'time');
  });

  it('renders a day divider for the first hour of a new day', () => {
    render(<HourlyTimeline hourly={hourly} />);
    expect(screen.getAllByText('Thu, 13 Aug')).not.toHaveLength(0);
  });

  it('renders nothing when there is no hourly data', () => {
    const { container } = render(<HourlyTimeline hourly={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
