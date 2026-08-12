// @vitest-environment node
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from './index.js';

const PREV_NODE_ENV = process.env.NODE_ENV;

describe('createApp (production middleware order)', () => {
  beforeAll(() => {
    process.env.NODE_ENV = 'production';
  });

  afterAll(() => {
    process.env.NODE_ENV = PREV_NODE_ENV;
    vi.unstubAllGlobals();
  });

  it('routes /api/weather through the proxy instead of the SPA fallback', async () => {
    const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
    if (!existsSync(path.join(distDir, 'index.html'))) return;

    // Stub the upstream call so the test does not depend on the presence of a
    // real VC_API_KEY in .env: a 502 proves the proxy (not the SPA fallback)
    // handled the /api/weather route.
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('socket hang up')));

    const app = await createApp();

    const res = await request(app).get('/api/weather?location=London');
    expect(res.status).toBe(502);
    expect(res.body).toEqual({ error: 'unable to reach the weather service' });
    expect(res.type).toBe('application/json');
  });
});
