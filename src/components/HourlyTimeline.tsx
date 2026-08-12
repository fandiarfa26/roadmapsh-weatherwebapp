import { formatPercent, formatTemperature, formatWindSpeed } from '../lib/format';
import type { HourlyWeather } from '../lib/weatherTypes';
import { WeatherIcon } from './WeatherIcon';

export interface HourlyTimelineProps {
  hourly: HourlyWeather[];
}

export function HourlyTimeline({ hourly }: HourlyTimelineProps) {
  if (hourly.length === 0) return null;

  return (
    <section className="timeline" aria-labelledby="timeline-heading">
      <h2 id="timeline-heading" className="timeline__heading">
        Weather over the last and next 24 hours
      </h2>
      <ol className="timeline__list" aria-label="Hourly weather">
        {hourly.map((hour) => (
          <li
            key={hour.timeEpoch}
            className={`timeline__item${hour.isCurrent ? ' timeline__item--current' : ''}`}
            aria-current={hour.isCurrent ? 'time' : undefined}
          >
            <span className="timeline__day-label">{hour.isFirstHourOfDay ? hour.dayLabel : ''}</span>
            <time className="timeline__time" dateTime={new Date(hour.timeEpoch * 1000).toISOString()}>
              {hour.isCurrent ? 'Now' : hour.timeLabel}
            </time>
            <WeatherIcon iconId={hour.iconId} label={hour.conditions} />
            <span className="timeline__temp">{formatTemperature(hour.temperature)}</span>
            <span className="timeline__rain">{formatPercent(hour.precipProbability)} rain</span>
            <span className="timeline__wind">{formatWindSpeed(hour.windSpeed)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
