// @vitest-environment node
import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createWeatherRouter } from './weatherRouter.js';

function makeApp(key?: string) {
  const app = express();
  app.use('/api/weather', createWeatherRouter({ apiKey: () => key }));
  return app;
}

const VALID_PAYLOAD = { resolvedAddress: 'London, England', timezone: 'Europe/London', days: [] };

beforeEach(() => vi.unstubAllGlobals());

describe('GET /api/weather', () => {
  it('rejects a missing location with 400', async () => {
    const res = await request(makeApp('secret')).get('/api/weather');
    expect(res.status).toBe(400);
  });

  it('rejects a blank location with 400', async () => {
    const res = await request(makeApp('secret')).get('/api/weather?location=%20%20');
    expect(res.status).toBe(400);
  });

  it('returns 503 when no API key is configured', async () => {
    const res = await request(makeApp()).get('/api/weather?location=London');
    expect(res.status).toBe(503);
  });

  it('proxies a successful upstream response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(VALID_PAYLOAD), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await request(makeApp('secret')).get('/api/weather?location=London');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(VALID_PAYLOAD);

    const url = fetchMock.mock.calls[0][0] as string;
    expect(url).toContain('/timeline/London/');
    expect(url).toContain('key=secret');
    expect(url).toContain('unitGroup=metric');
    expect(url).toContain('include=hours,current');
    expect(url).toContain('iconSet=icons2');
    expect(url).not.toMatch(/[?&]timezone=/);
  });

  it('maps upstream 400 to 404', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('no results', { status: 400 })));
    const res = await request(makeApp('secret')).get('/api/weather?location=Nope');
    expect(res.status).toBe(404);
  });

  it('maps upstream 5xx to 502', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('boom', { status: 500 })));
    const res = await request(makeApp('secret')).get('/api/weather?location=London');
    expect(res.status).toBe(502);
  });

  it('maps network failure to 502', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('socket hang up')));
    const res = await request(makeApp('secret')).get('/api/weather?location=London');
    expect(res.status).toBe(502);
  });
});
