import { CurrentWeather } from './components/CurrentWeather';
import { EmptyState } from './components/EmptyState';
import { ErrorState } from './components/ErrorState';
import { HourlyTimeline } from './components/HourlyTimeline';
import { LoadingState } from './components/LoadingState';
import { RefreshButton } from './components/RefreshButton';
import { SearchForm } from './components/SearchForm';
import { useGeolocation } from './hooks/useGeolocation';
import { useWeather } from './hooks/useWeather';

export default function App() {
  const { state, search, refresh, retry } = useWeather();

  useGeolocation({
    enabled: state.status === 'idle',
    onCoordinates: (latitude, longitude) => search(`${latitude},${longitude}`),
  });

  const data = state.data;
  const hasData = state.status === 'success' && data !== null;
  const current = hasData ? data.current : null;

  return (
    <main className="app">
      <header className="app__header">
        <h1 className="app__brand">Weather</h1>
        {hasData ? (
          <RefreshButton loading={state.refreshing} disabled={false} onRefresh={refresh} />
        ) : null}
      </header>

      <SearchForm onSubmit={search} isLoading={state.status === 'loading'} />

      {state.refreshing ? (
        <p className="app__status" role="status">
          Refreshing…
        </p>
      ) : null}
      {state.errorMessage ? (
        <p className="app__status app__status--error" role="alert">
          {state.errorMessage}
        </p>
      ) : null}

      {state.status === 'idle' ? <EmptyState /> : null}
      {state.status === 'loading' ? <LoadingState /> : null}
      {state.status === 'error' ? <ErrorState message={state.errorMessage ?? 'Something went wrong.'} onRetry={retry} /> : null}

      {hasData ? (
        <>
          {current ? (
            <CurrentWeather locationName={data.locationName} weather={current} timezone={data.timezone} />
          ) : (
            <ErrorState message="No weather data available for this location." onRetry={retry} />
          )}
          <HourlyTimeline hourly={data.hourly} />
        </>
      ) : null}
    </main>
  );
}
