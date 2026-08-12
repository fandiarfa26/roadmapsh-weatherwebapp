import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGeolocation } from './useGeolocation';

function stubGeolocation(getCurrentPosition?: ReturnType<typeof vi.fn>) {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: getCurrentPosition ?? vi.fn() },
  });
}

beforeEach(() => stubGeolocation());
afterEach(() => vi.restoreAllMocks());

describe('useGeolocation', () => {
  it('does nothing when disabled', () => {
    stubGeolocation();
    renderHook(() => useGeolocation({ enabled: false, onCoordinates: vi.fn() }));
    const geo = navigator.geolocation as unknown as { getCurrentPosition: ReturnType<typeof vi.fn> };
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();
  });

  it('requests the position once when enabled', () => {
    const getCurrentPosition = vi.fn();
    stubGeolocation(getCurrentPosition);
    const { result } = renderHook(() => useGeolocation({ enabled: true, onCoordinates: vi.fn() }));
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('resolving');
  });

  it('reports located and forwards coordinates on success', () => {
    const getCurrentPosition = vi.fn((onSuccess: PositionCallback) =>
      onSuccess({
        coords: { latitude: 51.5, longitude: -0.12 },
      } as GeolocationPosition),
    );
    stubGeolocation(getCurrentPosition);
    const onCoordinates = vi.fn();
    const { result } = renderHook(() => useGeolocation({ enabled: true, onCoordinates }));

    expect(result.current.status).toBe('located');
    expect(onCoordinates).toHaveBeenCalledWith(51.5, -0.12);
  });

  it('reports denied on permission denial or error', () => {
    const getCurrentPosition = vi.fn((_onSuccess: PositionCallback, onError: PositionErrorCallback) =>
      onError({ code: 1, message: 'denied' } as GeolocationPositionError),
    );
    stubGeolocation(getCurrentPosition);
    const { result } = renderHook(() => useGeolocation({ enabled: true, onCoordinates: vi.fn() }));
    expect(result.current.status).toBe('denied');
  });

  it('does not request again after it has started', () => {
    const getCurrentPosition = vi.fn();
    stubGeolocation(getCurrentPosition);
    const { rerender } = renderHook(({ enabled }) => useGeolocation({ enabled, onCoordinates: vi.fn() }), {
      initialProps: { enabled: true },
    });
    rerender({ enabled: false });
    rerender({ enabled: true });
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
  });

  it('reports unavailable when geolocation is not supported', () => {
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: undefined });
    const { result } = renderHook(() => useGeolocation({ enabled: true, onCoordinates: vi.fn() }));
    expect(result.current.status).toBe('unavailable');
  });
});
