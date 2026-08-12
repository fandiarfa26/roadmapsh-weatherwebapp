import { formatPercent, formatTemperature, formatTimeLabel, formatWindSpeed } from '../lib/format';
import type { CurrentWeather as CurrentWeatherData } from '../lib/weatherTypes';
import { WeatherIcon } from './WeatherIcon';

export interface CurrentWeatherProps {
  locationName: string;
  weather: CurrentWeatherData;
  timezone: string;
}

export function CurrentWeather({ locationName, weather, timezone }: CurrentWeatherProps) {
  return (
    <section className="card current-weather" aria-label={`Current weather for ${locationName}`}>
      <h2 className="current-weather__location">{locationName}</h2>
      <p className="current-weather__updated">
        Updated {formatTimeLabel(weather.observedEpoch, timezone)}
      </p>

      <div className="current-weather__main">
        <span className="current-weather__temp">{formatTemperature(weather.temperature)}</span>
        <span className="current-weather__icon">
          <WeatherIcon iconId={weather.iconId} label={weather.conditions} />
        </span>
        <span className="current-weather__condition">{weather.conditions}</span>
      </div>

      <dl className="current-weather__details">
        <div className="current-weather__detail">
          <dt>Wind</dt>
          <dd>{weather.windSpeed !== null ? formatWindSpeed(weather.windSpeed) : '—'}</dd>
        </div>
        <div className="current-weather__detail">
          <dt>Rain chance</dt>
          <dd>{formatPercent(weather.precipProbability)}</dd>
        </div>
        <div className="current-weather__detail">
          <dt>Feels like</dt>
          <dd>{weather.feelsLike !== null ? formatTemperature(weather.feelsLike) : '—'}</dd>
        </div>
        <div className="current-weather__detail">
          <dt>Humidity</dt>
          <dd>{weather.humidity !== null ? formatPercent(weather.humidity) : '—'}</dd>
        </div>
      </dl>
    </section>
  );
}
