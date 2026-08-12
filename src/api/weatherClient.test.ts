import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchWeather, WeatherRequestError } from './weatherClient';

const VALID_PAYLOAD = { resolvedAddress: 'London, England', days: [] };

beforeEach(() => vi.unstubAllGlobals());

describe('fetchWeather', () => {
  it('requests the server proxy with the trimmed location', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(VALID_PAYLOAD), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await fetchWeather('  London  ');
    const url = fetchMock.mock.calls[0][0] as string;
    expect(url).toBe('/api/weather?location=London');
  });

  it('returns the raw payload on success', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(VALID_PAYLOAD), { status: 200 })));
    await expect(fetchWeather('London')).resolves.toEqual(VALID_PAYLOAD);
  });

  it('maps 404 to a not-found error with a friendly message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('no results', { status: 404 })));
    const error = await fetchWeather('Nowhere').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(WeatherRequestError);
    expect((error as WeatherRequestError).code).toBe('not_found');
    expect((error as WeatherRequestError).userMessage).toBe("Couldn't find weather data for this location.");
  });

  it('maps 503 to an unconfigured error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('no key', { status: 503 })));
    await expect(fetchWeather('London')).rejects.toMatchObject({ code: 'unconfigured' });
  });

  it('maps other non-ok statuses to an unavailable error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('boom', { status: 502 })));
    await expect(fetchWeather('London')).rejects.toMatchObject({ code: 'unavailable' });
  });

  it('maps network failures to a network error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const error = await fetchWeather('London').catch((e: unknown) => e);
    expect((error as WeatherRequestError).code).toBe('network');
    expect((error as WeatherRequestError).userMessage).toBe(
      'Unable to load weather data. Check your connection and try again.',
    );
  });

  it('maps invalid JSON to an invalid-response error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>not json</html>', { status: 200 })));
    await expect(fetchWeather('London')).rejects.toMatchObject({ code: 'invalid_response' });
  });

  it('maps a body without days to an invalid-response error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"foo":1}', { status: 200 })));
    await expect(fetchWeather('London')).rejects.toMatchObject({ code: 'invalid_response' });
  });

  it('re-throws abort errors unchanged', async () => {
    const controller = new AbortController();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new DOMException('The operation was aborted.', 'AbortError')),
    );
    await expect(fetchWeather('London', { signal: controller.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});
