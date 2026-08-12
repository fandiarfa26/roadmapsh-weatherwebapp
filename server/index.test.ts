// @vitest-environment node
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './index.js';

const PREV_NODE_ENV = process.env.NODE_ENV;

describe('createApp (production middleware order)', () => {
  beforeAll(() => {
    process.env.NODE_ENV = 'production';
  });

  afterAll(() => {
    process.env.NODE_ENV = PREV_NODE_ENV;
  });

  it('routes /api/weather through the proxy instead of the SPA fallback', async () => {
    const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
    if (!existsSync(path.join(distDir, 'index.html'))) return;

    const app = await createApp();

    const res = await request(app).get('/api/weather?location=London');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: 'weather service is not configured' });
    expect(res.type).toBe('application/json');
  });
});
