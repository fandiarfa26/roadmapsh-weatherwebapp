import { useCallback, useRef, useState } from 'react';
import { fetchWeather, WeatherRequestError } from '../api/weatherClient';
import { InvalidWeatherResponseError, transformWeatherResponse } from '../lib/transform';
import type { LocationWeather } from '../lib/weatherTypes';

export type WeatherStatus = 'idle' | 'loading' | 'success' | 'error';

export interface WeatherState {
  status: WeatherStatus;
  data: LocationWeather | null;
  errorMessage: string | null;
  refreshing: boolean;
}

const INITIAL_STATE: WeatherState = {
  status: 'idle',
  data: null,
  errorMessage: null,
  refreshing: false,
};

const GENERIC_NETWORK_MESSAGE = 'Unable to load weather data. Check your connection and try again.';

function toUserMessage(error: unknown): string {
  if (error instanceof WeatherRequestError) return error.userMessage;
  if (error instanceof InvalidWeatherResponseError) return error.message;
  return GENERIC_NETWORK_MESSAGE;
}

export function useWeather() {
  const [state, setState] = useState<WeatherState>(INITIAL_STATE);
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const lastLocationRef = useRef<string | null>(null);

  const load = useCallback(async (location: string, isRefresh: boolean) => {
    const trimmed = location.trim();
    if (!trimmed) return;

    lastLocationRef.current = trimmed;
    const requestId = ++requestIdRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (isRefresh) {
      setState((prev) => (prev.status === 'success' ? { ...prev, refreshing: true } : prev));
    } else {
      setState((prev) => ({ ...prev, status: 'loading', errorMessage: null }));
    }

    try {
      const raw = await fetchWeather(trimmed, { signal: controller.signal });
      const data = transformWeatherResponse(raw);
      if (requestIdRef.current !== requestId) return;
      setState({ status: 'success', data, errorMessage: null, refreshing: false });
    } catch (error) {
      if (requestIdRef.current !== requestId) return;
      if (error instanceof DOMException && error.name === 'AbortError') return;
      const message = toUserMessage(error);
      if (isRefresh) {
        setState((prev) => ({ ...prev, refreshing: false, errorMessage: message }));
      } else {
        setState({ status: 'error', data: null, errorMessage: message, refreshing: false });
      }
    }
  }, []);

  const search = useCallback((location: string) => void load(location, false), [load]);

  const refresh = useCallback(() => {
    if (state.status !== 'success' || state.refreshing) return;
    const location = lastLocationRef.current;
    if (!location) return;
    void load(location, true);
  }, [load, state.status, state.refreshing]);

  const retry = useCallback(() => {
    const location = lastLocationRef.current;
    if (!location) return;
    void load(location, false);
  }, [load]);

  return { state, search, refresh, retry };
}
