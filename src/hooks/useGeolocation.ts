import { useEffect, useRef, useState } from 'react';

export type GeolocationStatus = 'idle' | 'resolving' | 'located' | 'denied' | 'unavailable';

export interface UseGeolocationOptions {
  enabled: boolean;
  onCoordinates: (latitude: number, longitude: number) => void;
}

export interface UseGeolocationResult {
  status: GeolocationStatus;
}

export function useGeolocation({ enabled, onCoordinates }: UseGeolocationOptions): UseGeolocationResult {
  const [status, setStatus] = useState<GeolocationStatus>('idle');
  const startedRef = useRef(false);
  const onCoordinatesRef = useRef(onCoordinates);

  useEffect(() => {
    onCoordinatesRef.current = onCoordinates;
  }, [onCoordinates]);

  useEffect(() => {
    if (!enabled || startedRef.current) return;
    startedRef.current = true;

    const geolocation = navigator.geolocation;
    if (!geolocation) {
      setStatus('unavailable');
      return;
    }

    setStatus('resolving');
    geolocation.getCurrentPosition(
      (position) => {
        setStatus('located');
        onCoordinatesRef.current(position.coords.latitude, position.coords.longitude);
      },
      () => setStatus('denied'),
      { timeout: 10000, maximumAge: 0 },
    );
  }, [enabled]);

  return { status };
}
