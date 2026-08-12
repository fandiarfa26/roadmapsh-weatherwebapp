import { Router } from 'express';
import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';

const VC_BASE = 'https://weather.visualcrossing.com/VisualCrossingWebServices/rest/services/timeline';
const HOUR_SECONDS = 3600;
const WINDOW_SECONDS = 24 * HOUR_SECONDS;

export interface WeatherRouterDeps {
  apiKey: () => string | undefined;
}

export function createWeatherRouter(deps: WeatherRouterDeps): Router {
  const router = Router();

  router.get('/', async (req: ExpressRequest, res: ExpressResponse) => {
    const location = typeof req.query.location === 'string' ? req.query.location.trim() : '';

    if (!location) {
      res.status(400).json({ error: 'location is required' });
      return;
    }

    const apiKey = deps.apiKey();
    if (!apiKey) {
      res.status(503).json({ error: 'weather service is not configured' });
      return;
    }

    const now = Math.floor(Date.now() / 1000);
    const start = now - WINDOW_SECONDS;
    const end = now + WINDOW_SECONDS;

    const url =
      `${VC_BASE}/${encodeURIComponent(location)}/${start}/${end}` +
      `?unitGroup=metric&include=hours,current&iconSet=icons2&contentType=json&key=${encodeURIComponent(apiKey)}`;

    let upstream: Response;
    try {
      upstream = await fetch(url);
    } catch {
      res.status(502).json({ error: 'unable to reach the weather service' });
      return;
    }

    if (upstream.status === 400 || upstream.status === 404) {
      res.status(404).json({ error: 'location not found' });
      return;
    }
    if (!upstream.ok) {
      res.status(502).json({ error: 'weather service unavailable' });
      return;
    }

    const body = await upstream.json();
    res.json(body);
  });

  return router;
}
