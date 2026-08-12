# Weather Web App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a production-minded, responsive, accessible weather web app where a user searches a location, sees current conditions plus the previous and next 24 hours, and can manually refresh — backed by the Visual Crossing Timeline API with the API key kept server-side.

**Architecture:** Vite + React + TypeScript SPA, served by a small Express server that (a) runs the Vite dev server via middleware in development, (b) serves the built `dist/` in production, and (c) proxies `/api/weather` to Visual Crossing so the API key never ships to the browser. A thin `weatherClient` calls the proxy; a pure transformation layer (`lib/transform.ts`) converts the raw API response into UI-facing `CurrentWeather` / `HourlyWeather` / `LocationWeather` structures; a `useWeather` hook owns the async state machine; small presentational components render the UI. Geolocation (stretch goal) auto-searches on first load and falls back gracefully.

**Tech Stack:** Vite 6, React 18, TypeScript 5.8, Express 5, Vitest 3 + React Testing Library + Supertest, ESLint 9 flat config, plain CSS (no framework, no animation library), `lucide-react` for weather icons (tree-shakable SVG components; see Fix Addendum).

**Source of the API contract:** Visual Crossing Timeline Weather API docs (`https://www.visualcrossing.com/resources/documentation/weather-api/timeline-weather-api/`). Key facts used below: base URL `https://weather.visualcrossing.com/VisualCrossingWebServices/rest/services/timeline/`, `key`, `unitGroup`, `include=hours,current`, `iconSet=icons2`, UNIX-epoch `date1`/`date2` are accepted, `datetimeEpoch` is seconds since epoch UTC, `precipprob` is forecast-only (may be absent on historical hours), `resolvedAddress`/`address`/`timezone` are top-level response fields. We deliberately do **not** send `timezone=Z`: the API echoes it back as `timezone: "Z"`, which `Intl.DateTimeFormat` rejects with `RangeError: Invalid time zone specified: Z`; omitting it returns the location's real IANA timezone (e.g. `Europe/London`).

**Icon vocabulary (verified against `https://www.visualcrossing.com/resources/documentation/weather-api/defining-icon-set-in-the-weather-api/`, 2026-07-07):** the API ships two sets. `icons1` (default) returns only 9 ids: `clear-day`, `clear-night`, `partly-cloudy-day`, `partly-cloudy-night`, `cloudy`, `rain`, `snow`, `fog`, `wind`. `icons2` adds 7 more — `snow-showers-day`, `snow-showers-night`, `thunder-rain`, `thunder-showers-day`, `thunder-showers-night`, `showers-day`, `showers-night`. Values **not** in either set: `thunderstorm`, `sleet`, `hail`, `rain-snow` (do not use these as keys). Because the app wants distinct shower/thunder icons, the proxy must request `iconSet=icons2`; otherwise the API only ever returns the 9 broad `icons1` values and the shower/thunder SVGs are unreachable.

## Global Constraints

(Requirements copied verbatim from `INSTRUCTION.md`; every task implicitly includes these.)

- **API:** Use the Visual Crossing Weather API (`https://www.visualcrossing.com/weather-api`). Do not invent API responses. Do not use mock weather data for the final implementation.
- **Credentials:** Do not expose sensitive API credentials in client-side source code; use a server-side proxy. Key is read from `process.env.VC_API_KEY` (server only), never from `VITE_*` or client code.
- **No mock data / no fake loading:** No hardcoded weather data in the shipped app. Do not use arbitrary timeouts to simulate API behavior.
- **States:** Handle loading, success, API errors, invalid locations, network failures, and empty/unexpected API responses.
- **Timeline:** Previous 24 h + upcoming 24 h; clearly distinguish past / current / future. Include time, temperature, condition, precipitation probability, and wind speed per hour.
- **Timezones:** Do not assume the user's local timezone equals the searched location's timezone. Compare absolute times via `datetimeEpoch`; render labels in the location's IANA `timezone`.
- **Search behavior:** Enter submits; empty or whitespace-only input is rejected (no request); a new search replaces previous data only after a successful request; UI clearly indicates the displayed location.
- **Refresh:** Visible action, re-fetches, loading state, prevents duplicate requests while already refreshing.
- **Errors:** User-understandable messages only (e.g. "Couldn't find weather data for this location."), no raw API errors/stack traces; recoverable without a page reload.
- **UI/UX:** Clear hierarchy, responsive (mobile/tablet/desktop), loading/error/empty states, accessible labelled form controls, keyboard-friendly, semantic HTML, recognizable weather icons, weather visuals without gratuitous complexity.
- **Geolocation (stretch):** `navigator.geolocation`, handle denial/unavailable/timeout, request at most once, convert coordinates to API-supported format, never block manual use.
- **Tech quality:** Clear component boundaries, meaningful naming, small focused functions, minimal duplication, predictable state, proper TS types, no API calls scattered in UI, no over-engineering, no new deps without meaningful value, follow existing project conventions (none exist yet — this plan establishes them).
- **Validation:** `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` must all pass. Do not claim completion if the app does not build.
- **Units:** Use `unitGroup=metric` (temperature °C, wind km/h).

---

## File Structure

```
.
├── INSTRUCTION.md
├── package.json
├── tsconfig.json                 # typecheck driver (no project references; two separate -p runs)
├── tsconfig.app.json             # src/ + vite client types, bundler resolution
├── tsconfig.node.json            # server/ + vite.config.ts, NodeNext resolution
├── eslint.config.js
├── vite.config.ts                # react plugin + vitest config (jsdom, setup file)
├── index.html
├── .env.example                  # VC_API_KEY / PORT docs
├── .gitignore
├── server/
│   ├── index.ts                  # Express app: vite middleware (dev) or static dist (prod), mounts /api/weather, starts server
│   ├── weatherRouter.ts          # GET /api/weather -> proxy to Visual Crossing, error mapping
│   └── weatherRouter.test.ts
└── src/
    ├── main.tsx                  # React root, imports ./styles.css
    ├── App.tsx                   # composition: useWeather + useGeolocation + components
    ├── App.test.tsx
    ├── styles.css                # single stylesheet (design tokens, all component styles)
    ├── test/setup.ts             # jest-dom + RTL cleanup
    ├── api/
    │   ├── weatherClient.ts      # fetch('/api/weather?...'), typed errors + user messages
    │   └── weatherClient.test.ts
    ├── hooks/
    │   ├── useWeather.ts         # async state machine: idle/loading/success/error + refreshing
    │   ├── useWeather.test.ts
    │   ├── useGeolocation.ts     # once-only geolocation wrapper
    │   └── useGeolocation.test.ts
    ├── lib/
    │   ├── format.ts             # formatTemperature / formatWindSpeed / formatPercent / formatTimeLabel / formatDayLabel
    │   ├── transform.ts          # raw VC response -> LocationWeather (+ timeline windowing, current-hour, day boundaries)
    │   ├── transform.test.ts
    │   └── weatherTypes.ts       # Raw* (API) and CurrentWeather/HourlyWeather/LocationWeather (UI) types
    └── components/
        ├── SearchForm.tsx        # labelled input + submit, whitespace validation
        ├── SearchForm.test.tsx
        ├── CurrentWeather.tsx    # location, big temp, condition, wind, rain, feels-like, humidity
        ├── CurrentWeather.test.tsx
        ├── HourlyTimeline.tsx    # horizontally scrollable 48 h timeline, current-hour marker, day dividers
        ├── HourlyTimeline.test.tsx
        ├── WeatherIcon.tsx       # VC icon id -> inline SVG
        ├── WeatherIcon.test.tsx
        ├── RefreshButton.tsx     # refresh action with loading/disabled states
        ├── LoadingState.tsx      # role="status" spinner
        ├── ErrorState.tsx        # role="alert" + retry
        └── EmptyState.tsx        # role="status" first-open prompt
```

**Why this shape:** the server owns credentials; the transform layer is a pure, fully unit-testable seam between the API and the UI; `useWeather` centralizes async behavior (stale-response guards, dedupe) so components stay dumb; colocated `*.test.tsx` keep each deliverable independently verifiable. A single `styles.css` keeps styling simple for an app this size.

---

### Task 1: Project Scaffolding (configs, entry point, smoke test)

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `vite.config.ts`, `eslint.config.js`, `index.html`, `.gitignore`, `.env.example`, `src/main.tsx`, `src/App.tsx`, `src/App.test.tsx`, `src/test/setup.ts`, `src/styles.css` (minimal placeholder body for now; fully styled in Task 10)

**Interfaces:**
- Produces: `src/App.tsx` default export `App` (placeholder heading for this task); package scripts `dev`, `build`, `start`, `typecheck`, `lint`, `test`, `test:watch`. Later tasks rely on the exact `npm` scripts above.

- [ ] **Step 1: Write the configuration files**

`package.json`:

```json
{
  "name": "weather-web-app",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "tsx server/index.ts",
    "build": "vite build",
    "start": "NODE_ENV=production tsx server/index.ts",
    "typecheck": "tsc -p tsconfig.app.json --noEmit && tsc -p tsconfig.node.json --noEmit",
    "lint": "eslint .",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "dotenv": "^16.4.7",
    "express": "^5.1.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@eslint/js": "^9.23.0",
    "@testing-library/jest-dom": "^6.6.3",
    "@testing-library/react": "^16.2.0",
    "@testing-library/user-event": "^14.6.1",
    "@types/express": "^5.0.1",
    "@types/node": "^22.13.10",
    "@types/react": "^18.3.18",
    "@types/react-dom": "^18.3.5",
    "@types/supertest": "^6.0.2",
    "@vitejs/plugin-react": "^4.3.4",
    "eslint": "^9.23.0",
    "eslint-plugin-react-hooks": "^5.2.0",
    "eslint-plugin-react-refresh": "^0.4.19",
    "globals": "^15.15.0",
    "jsdom": "^26.0.0",
    "supertest": "^7.0.0",
    "tsx": "^4.19.3",
    "typescript": "~5.8.2",
    "typescript-eslint": "^8.26.0",
    "vite": "^6.2.3",
    "vitest": "^3.0.9"
  }
}
```

`tsconfig.json`:

```json
{
  "files": [],
  "references": [
    { "path": "./tsconfig.app.json" },
    { "path": "./tsconfig.node.json" }
  ]
}
```

`tsconfig.app.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "skipLibCheck": true,
    "types": ["vite/client"]
  },
  "include": ["src"]
}
```

`tsconfig.node.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022"],
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": ["node"]
  },
  "include": ["server", "vite.config.ts"]
}
```

`vite.config.ts`:

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});
```

`eslint.config.js`:

```js
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'coverage'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
);
```

`index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="Search any location for current weather and a 24-hour outlook." />
    <title>Weather</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`.gitignore`:

```
node_modules
dist
coverage
.env
.env.local
*.log
.DS_Store
```

`.env.example`:

```
# Visual Crossing API key. Server-side only; never reference this from src/.
VC_API_KEY=your_visual_crossing_api_key
PORT=5173
```

`src/test/setup.ts`:

```ts
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => cleanup());
```

`src/main.tsx`:

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

- [ ] **Step 2: Write the failing smoke test**

`src/App.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('renders the app shell', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Weather' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npm install && npm test`
Expected: FAIL — `App` does not exist / nothing renders the heading.

- [ ] **Step 4: Create the minimal app shell**

`src/App.tsx`:

```tsx
export default function App() {
  return <main className="app">Weather</main>;
}
```

`src/styles.css` (placeholder; fully fleshed out in Task 10):

```css
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm test`
Expected: PASS (1 passing test).

- [ ] **Step 6: Verify lint, typecheck, and build**

Run: `npm run lint && npm run typecheck && npm run build`
Expected: all exit 0; `dist/` is created.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: scaffold vite react typescript project with vitest and eslint"
```

---

### Task 2: Server-Side API Proxy (Express + Visual Crossing)

**Files:**
- Create: `server/weatherRouter.ts`, `server/weatherRouter.test.ts`, `server/index.ts`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: `createWeatherRouter(deps: { apiKey: () => string | undefined }): Router` mounted at `/api/weather`; `GET /api/weather?location=...` returns the raw Visual Crossing JSON on success. Status mapping: missing/blank `location` → 400; missing API key → 503; upstream 400/404 → 404; upstream network failure or 5xx → 502; otherwise pass through `upstream` JSON with 200.
- Upstream URL built by the server: `` `${VC_BASE}/${encodeURIComponent(location)}/${start}/${end}?unitGroup=metric&include=hours,current&iconSet=icons2&contentType=json&key=${encodeURIComponent(apiKey)}` `` where `start = now - 86400` and `end = now + 86400` (UNIX seconds). `weatherClient` (Task 4) relies on this contract. No `timezone=Z` param (see "Source of the API contract"); `iconSet=icons2` so the response can carry shower/thunder icon ids (see "Icon vocabulary").

- [ ] **Step 1: Write the failing router tests**

`server/weatherRouter.test.ts`:

```ts
// @vitest-environment node
import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createWeatherRouter } from './weatherRouter';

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
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- server/weatherRouter.test.ts`
Expected: FAIL — `createWeatherRouter` is not defined (module import error).

- [ ] **Step 3: Implement the router**

`server/weatherRouter.ts`:

```ts
import { Router } from 'express';
import type { Request, Response } from 'express';

const VC_BASE = 'https://weather.visualcrossing.com/VisualCrossingWebServices/rest/services/timeline';
const HOUR_SECONDS = 3600;
const WINDOW_SECONDS = 24 * HOUR_SECONDS;

export interface WeatherRouterDeps {
  apiKey: () => string | undefined;
}

export function createWeatherRouter(deps: WeatherRouterDeps): Router {
  const router = Router();

  router.get('/', async (req: Request, res: Response) => {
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
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- server/weatherRouter.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Create the Express entry point**

`server/index.ts`:

```ts
import 'dotenv/config';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createWeatherRouter } from './weatherRouter.js';

const isDev = process.env.NODE_ENV !== 'production';
const port = Number(process.env.PORT || 5173);

export async function createApp() {
  const app = express();

  if (isDev) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
    if (!existsSync(distDir)) {
      throw new Error('dist/ not found. Run `npm run build` first.');
    }
    app.use(express.static(distDir));
    app.use((_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  }

  app.use('/api/weather', createWeatherRouter({ apiKey: () => process.env.VC_API_KEY }));

  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createApp().then((app) => {
    app.listen(port, () => {
      console.log(`Weather app listening on http://localhost:${port}`);
    });
  });
}
```

- [ ] **Step 6: Verify lint, typecheck, and a manual proxy smoke test**

Run: `npm run lint && npm run typecheck`
Expected: exit 0.

Manual smoke test (requires a real `VC_API_KEY` in `.env`):

```bash
cp .env.example .env  # then edit .env and set VC_API_KEY
npm run dev &
curl -s "http://localhost:5173/api/weather?location=London" | head -c 200
```

Expected: JSON beginning with `{"queryCost":` (or a 502/404 with a JSON error body if the key is invalid — never a crash).

- [ ] **Step 7: Commit**

```bash
git add server/
git commit -m "feat: add express proxy for visual crossing weather api"
```

---

### Task 3: Types, Formatting, and the Transform Layer

**Files:**
- Create: `src/lib/weatherTypes.ts`, `src/lib/format.ts`, `src/lib/transform.ts`, `src/lib/transform.test.ts`

**Interfaces:**
- Consumes: nothing (pure module).
- Produces:
  - `RawWeatherResponse`, `RawDay`, `RawHour`, `RawCurrentConditions` (raw API shapes) and `CurrentWeather`, `HourlyWeather`, `LocationWeather` (UI shapes) from `src/lib/weatherTypes.ts`.
  - `formatTemperature(temp: number): string` → `"17°"`; `formatWindSpeed(kmh: number): string` → `"14 km/h"`; `formatPercent(value: number | null): string` → `"40%"` or `"—"`; `formatTimeLabel(epochSeconds: number, timeZone: string): string` → location-local `"14:00"`; `formatDayLabel(epochSeconds: number, timeZone: string): string` → `"Wed, 12 Aug"`.
  - `transformWeatherResponse(raw: RawWeatherResponse, nowEpoch?: number): LocationWeather` and `InvalidWeatherResponseError`. Hourly list covers exactly `[nowEpoch-86400, nowEpoch+86400]`, sorted ascending; exactly one entry has `isCurrent: true` (the latest hour with `datetimeEpoch <= nowEpoch`; falls back to the first hour); `isFirstHourOfDay` is true when the location-local day label changes between consecutive hours.
  - `HourlyWeather`: `{ timeEpoch, timeLabel, dayLabel, isFirstHourOfDay, isCurrent, temperature, conditions, iconId, precipProbability, windSpeed }`. `CurrentWeather`: `{ temperature, feelsLike, conditions, iconId, precipProbability, humidity, windSpeed, observedEpoch }`. `LocationWeather`: `{ locationName, timezone, nowEpoch, current, hourly }`.

- [ ] **Step 1: Write the failing transform tests**

`src/lib/transform.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { InvalidWeatherResponseError, transformWeatherResponse } from './transform';
import type { RawHour, RawWeatherResponse } from './weatherTypes';

const HOUR = 3600;
const NOW = 1_786_536_000; // 2026-08-12T12:00:00Z (verified with Intl), arbitrary fixed reference
const NYC = 'America/New_York'; // UTC-4 (EDT) on this date

function makeHour(epoch: number, overrides: Partial<RawHour> = {}): RawHour {
  return {
    datetime: new Date(epoch * 1000).toISOString(),
    datetimeEpoch: epoch,
    temp: 20,
    precipprob: 10,
    precip: 0,
    windspeed: 12,
    conditions: 'Clear',
    icon: 'clear-day',
    ...overrides,
  };
}

function makeRaw(overrides: Partial<RawWeatherResponse> = {}): RawWeatherResponse {
  const hours = Array.from({ length: 48 }, (_, i) => makeHour(NOW - 24 * HOUR + i * HOUR));
  return {
    resolvedAddress: 'New York, NY, United States',
    address: 'NYC',
    timezone: NYC,
    days: [{ datetime: '2026-08-11', datetimeEpoch: NOW - 24 * HOUR, hours }],
    currentConditions: {
      datetimeEpoch: NOW,
      temp: 22,
      feelslike: 21,
      humidity: 65,
      precipprob: 20,
      precip: 0,
      windspeed: 14,
      conditions: 'Partly cloudy',
      icon: 'partly-cloudy-day',
    },
    ...overrides,
  };
}

describe('transformWeatherResponse', () => {
  it('builds current weather from currentConditions', () => {
    const result = transformWeatherResponse(makeRaw(), NOW);
    expect(result.current).toMatchObject({
      temperature: 22,
      feelsLike: 21,
      humidity: 65,
      precipProbability: 20,
      windSpeed: 14,
      conditions: 'Partly cloudy',
      iconId: 'partly-cloudy-day',
    });
    expect(result.locationName).toBe('New York, NY, United States');
  });

  it('falls back to the current hour when currentConditions is missing', () => {
    const raw = makeRaw();
    raw.currentConditions = undefined;
    const result = transformWeatherResponse(raw, NOW);
    expect(result.current?.temperature).toBe(20);
    expect(result.current?.iconId).toBe('clear-day');
  });

  it('returns current null when no data is available at all', () => {
    const raw = makeRaw();
    raw.days = [{ datetime: '2026-08-11', datetimeEpoch: NOW - 24 * HOUR, hours: [] }];
    const result = transformWeatherResponse(raw, NOW);
    expect(result.current).toBeNull();
    expect(result.hourly).toEqual([]);
  });

  it('throws when the response has no days', () => {
    const raw = makeRaw();
    raw.days = [];
    expect(() => transformWeatherResponse(raw, NOW)).toThrow(InvalidWeatherResponseError);
  });

  it('includes only the previous and next 24 hours, sorted ascending', () => {
    const result = transformWeatherResponse(makeRaw(), NOW);
    expect(result.hourly).toHaveLength(48);
    expect(result.hourly[0].timeEpoch).toBe(NOW - 24 * HOUR);
    expect(result.hourly[47].timeEpoch).toBe(NOW + 24 * HOUR - HOUR);
    const epochs = result.hourly.map((h) => h.timeEpoch);
    expect([...epochs].sort((a, b) => a - b)).toEqual(epochs);
  });

  it('marks exactly one hour as current (the latest hour at or before now)', () => {
    const result = transformWeatherResponse(makeRaw(), NOW);
    const current = result.hourly.filter((h) => h.isCurrent);
    expect(current).toHaveLength(1);
    expect(current[0].timeEpoch).toBe(NOW);
  });

  it('falls back the current marker to the first hour when all hours are in the future', () => {
    const raw = makeRaw();
    raw.days = [{ datetime: '2026-08-13', datetimeEpoch: NOW + 24 * HOUR, hours: Array.from({ length: 48 }, (_, i) => makeHour(NOW + i * HOUR)) }];
    const result = transformWeatherResponse(raw, NOW);
    expect(result.hourly.filter((h) => h.isCurrent)).toHaveLength(1);
    expect(result.hourly[0].isCurrent).toBe(true);
  });

  it('marks day boundaries in the location timezone', () => {
    // 2026-08-12T03:00:00Z == 2026-08-11T23:00:00 EDT (last hour of the day)
    // 2026-08-12T04:00:00Z == 2026-08-12T00:00:00 EDT (first hour of the next day)
    const raw = makeRaw();
    raw.days = [
      { datetime: '2026-08-11', datetimeEpoch: NOW - 9 * HOUR, hours: [makeHour(NOW - 9 * HOUR)] },
      { datetime: '2026-08-12', datetimeEpoch: NOW - 8 * HOUR, hours: [makeHour(NOW - 8 * HOUR)] },
    ];
    const result = transformWeatherResponse(raw, NOW);
    expect(result.hourly).toHaveLength(2);
    expect(result.hourly[0].isFirstHourOfDay).toBe(false);
    expect(result.hourly[1].isFirstHourOfDay).toBe(true);
  });

  it('renders time labels in the location timezone, not the user timezone', () => {
    const raw = makeRaw();
    // 2026-08-12T12:00:00Z is 08:00 in America/New_York (EDT, UTC-4)
    raw.currentConditions = { datetimeEpoch: NOW, temp: 22, conditions: 'Clear', icon: 'clear-day' };
    const result = transformWeatherResponse(raw, NOW);
    expect(result.hourly[24].timeLabel).toBe('08:00');
  });

  it('uses precipprob when present', () => {
    const raw = makeRaw();
    raw.days = [{ datetime: '2026-08-11', datetimeEpoch: NOW - HOUR, hours: [makeHour(NOW, { precipprob: 35 })] }];
    expect(transformWeatherResponse(raw, NOW).hourly[0].precipProbability).toBe(35);
  });

  it('infers 100% for past hours with precip but no precipprob', () => {
    const raw = makeRaw();
    raw.days = [{ datetime: '2026-08-11', datetimeEpoch: NOW - HOUR, hours: [makeHour(NOW, { precipprob: undefined, precip: 2.1 })] }];
    expect(transformWeatherResponse(raw, NOW).hourly[0].precipProbability).toBe(100);
  });

  it('infers 0% for past hours without precip and without precipprob', () => {
    const raw = makeRaw();
    raw.days = [{ datetime: '2026-08-11', datetimeEpoch: NOW - HOUR, hours: [makeHour(NOW, { precipprob: undefined, precip: 0 })] }];
    expect(transformWeatherResponse(raw, NOW).hourly[0].precipProbability).toBe(0);
  });

  it('falls back locationName to address when resolvedAddress is missing', () => {
    const raw = makeRaw();
    raw.resolvedAddress = undefined;
    expect(transformWeatherResponse(raw, NOW).locationName).toBe('NYC');
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/lib/transform.test.ts`
Expected: FAIL — module `./transform` does not exist.

- [ ] **Step 3: Implement the types module**

`src/lib/weatherTypes.ts`:

```ts
export interface RawHour {
  datetime: string;
  datetimeEpoch: number;
  temp: number;
  feelslike?: number | null;
  conditions?: string;
  icon?: string;
  precipprob?: number | null;
  precip?: number | null;
  windspeed?: number | null;
  tzoffset?: number | null;
}

export interface RawDay {
  datetime: string;
  datetimeEpoch: number;
  hours?: RawHour[];
}

export interface RawCurrentConditions {
  datetimeEpoch: number;
  temp: number;
  feelslike?: number | null;
  humidity?: number | null;
  precipprob?: number | null;
  precip?: number | null;
  windspeed?: number | null;
  conditions?: string;
  icon?: string;
  tzoffset?: number | null;
}

export interface RawWeatherResponse {
  address?: string;
  resolvedAddress?: string;
  timezone?: string;
  tzoffset?: number | null;
  currentConditions?: RawCurrentConditions;
  days?: RawDay[];
}

export interface CurrentWeather {
  temperature: number;
  feelsLike: number | null;
  conditions: string;
  iconId: string;
  precipProbability: number | null;
  humidity: number | null;
  windSpeed: number | null;
  observedEpoch: number;
}

export interface HourlyWeather {
  timeEpoch: number;
  timeLabel: string;
  dayLabel: string;
  isFirstHourOfDay: boolean;
  isCurrent: boolean;
  temperature: number;
  conditions: string;
  iconId: string;
  precipProbability: number;
  windSpeed: number;
}

export interface LocationWeather {
  locationName: string;
  timezone: string;
  nowEpoch: number;
  current: CurrentWeather | null;
  hourly: HourlyWeather[];
}
```

- [ ] **Step 4: Implement the formatting module**

`src/lib/format.ts`:

```ts
export function formatTemperature(temp: number): string {
  return `${Math.round(temp)}°`;
}

export function formatWindSpeed(kmh: number): string {
  return `${Math.round(kmh)} km/h`;
}

export function formatPercent(value: number | null): string {
  if (value === null || Number.isNaN(value)) return '—';
  return `${Math.round(value)}%`;
}

export function formatTimeLabel(epochSeconds: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(epochSeconds * 1000));
}

export function formatDayLabel(epochSeconds: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date(epochSeconds * 1000));
}
```

- [ ] **Step 5: Implement the transform module**

`src/lib/transform.ts`:

```ts
import { formatDayLabel, formatTimeLabel } from './format';
import type {
  CurrentWeather,
  HourlyWeather,
  LocationWeather,
  RawHour,
  RawWeatherResponse,
} from './weatherTypes';

export const HOUR_SECONDS = 3600;
export const WINDOW_SECONDS = 24 * HOUR_SECONDS;

const FALLBACK_CONDITIONS = 'Weather data unavailable';
const FALLBACK_ICON = 'cloudy';

export class InvalidWeatherResponseError extends Error {
  constructor(message = 'Weather service returned an unexpected response.') {
    super(message);
    this.name = 'InvalidWeatherResponseError';
  }
}

function pickNumber(...values: Array<number | null | undefined>): number | null {
  for (const value of values) {
    if (typeof value === 'number' && !Number.isNaN(value)) return value;
  }
  return null;
}

export function resolvePrecipProbability(
  precipprob: number | null | undefined,
  precip: number | null | undefined,
): number {
  const prob = pickNumber(precipprob);
  if (prob !== null) return Math.max(0, Math.min(100, prob));
  const amount = pickNumber(precip);
  return amount !== null && amount > 0 ? 100 : 0;
}

function mapHour(raw: RawHour, isCurrent: boolean, timeZone: string): HourlyWeather {
  return {
    timeEpoch: raw.datetimeEpoch,
    timeLabel: formatTimeLabel(raw.datetimeEpoch, timeZone),
    dayLabel: formatDayLabel(raw.datetimeEpoch, timeZone),
    isFirstHourOfDay: false,
    isCurrent,
    temperature: pickNumber(raw.temp) ?? 0,
    conditions: raw.conditions?.trim() || FALLBACK_CONDITIONS,
    iconId: raw.icon?.trim() || FALLBACK_ICON,
    precipProbability: resolvePrecipProbability(raw.precipprob, raw.precip),
    windSpeed: pickNumber(raw.windspeed) ?? 0,
  };
}

export function transformWeatherResponse(
  raw: RawWeatherResponse,
  nowEpoch = Math.floor(Date.now() / 1000),
): LocationWeather {
  if (!raw.days || raw.days.length === 0) {
    throw new InvalidWeatherResponseError('Weather service returned no data for this location.');
  }

  const timeZone = raw.timezone || 'UTC';
  const locationName = raw.resolvedAddress?.trim() || raw.address?.trim() || 'Unknown location';

  const hours = raw.days
    .flatMap((day) => day.hours ?? [])
    .filter((hour) => typeof hour.datetimeEpoch === 'number')
    .filter(
      (hour) => hour.datetimeEpoch >= nowEpoch - WINDOW_SECONDS && hour.datetimeEpoch <= nowEpoch + WINDOW_SECONDS,
    )
    .sort((a, b) => a.datetimeEpoch - b.datetimeEpoch);

  const latestAtOrBeforeNow = hours.reduce<number>(
    (current, hour, index) => (hour.datetimeEpoch <= nowEpoch ? index : current),
    -1,
  );
  const currentIndex = latestAtOrBeforeNow >= 0 ? latestAtOrBeforeNow : Math.min(hours.length - 1, 0);

  let previousDayLabel: string | null = null;
  const hourly = hours.map((hour, index) => {
    const mapped = mapHour(hour, index === currentIndex, timeZone);
    mapped.isFirstHourOfDay = previousDayLabel !== null && mapped.dayLabel !== previousDayLabel;
    previousDayLabel = mapped.dayLabel;
    return mapped;
  });

  const currentHour = hours[currentIndex];
  const currentConditions = raw.currentConditions;
  let current: CurrentWeather | null = null;

  if (currentConditions && typeof currentConditions.temp === 'number') {
    current = {
      temperature: currentConditions.temp,
      feelsLike: pickNumber(currentConditions.feelslike),
      conditions: currentConditions.conditions?.trim() || FALLBACK_CONDITIONS,
      iconId: currentConditions.icon?.trim() || FALLBACK_ICON,
      precipProbability: pickNumber(currentConditions.precipprob),
      humidity: pickNumber(currentConditions.humidity),
      windSpeed: pickNumber(currentConditions.windspeed),
      observedEpoch: currentConditions.datetimeEpoch,
    };
  } else if (currentHour) {
    current = {
      temperature: pickNumber(currentHour.temp) ?? 0,
      feelsLike: pickNumber(currentHour.feelslike),
      conditions: currentHour.conditions?.trim() || FALLBACK_CONDITIONS,
      iconId: currentHour.icon?.trim() || FALLBACK_ICON,
      precipProbability: null,
      humidity: null,
      windSpeed: pickNumber(currentHour.windspeed),
      observedEpoch: currentHour.datetimeEpoch,
    };
  }

  return {
    locationName,
    timezone: timeZone,
    nowEpoch,
    current,
    hourly,
  };
}
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npm test -- src/lib/transform.test.ts`
Expected: PASS (14 tests).

- [ ] **Step 7: Verify lint and typecheck, then commit**

Run: `npm run lint && npm run typecheck`
Expected: exit 0.

```bash
git add src/lib/
git commit -m "feat: add weather data types, formatting, and transformation layer"
```

---

### Task 4: Weather API Client (typed fetch to the proxy)

**Files:**
- Create: `src/api/weatherClient.ts`, `src/api/weatherClient.test.ts`

**Interfaces:**
- Consumes: `RawWeatherResponse` from `src/lib/weatherTypes.ts`.
- Produces: `fetchWeather(location: string, options?: { signal?: AbortSignal }): Promise<RawWeatherResponse>` and `WeatherRequestError` with `code: WeatherErrorCode` and a getter `userMessage`. Codes: `not_found | network | invalid_response | unconfigured | unavailable | server`. Maps: HTTP 404 → `not_found` ("Couldn't find weather data for this location."); 503 → `unconfigured`; any other non-OK → `unavailable`; network failure → `network` ("Unable to load weather data. Check your connection and try again."); invalid JSON or a body without a `days` field → `invalid_response`. Abort errors re-thrown unchanged. `useWeather` (Task 5) consumes this.

- [ ] **Step 1: Write the failing client tests**

`src/api/weatherClient.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/api/weatherClient.test.ts`
Expected: FAIL — module `./weatherClient` does not exist.

- [ ] **Step 3: Implement the client**

`src/api/weatherClient.ts`:

```ts
import type { RawWeatherResponse } from '../lib/weatherTypes';

export type WeatherErrorCode =
  | 'not_found'
  | 'network'
  | 'invalid_response'
  | 'unconfigured'
  | 'unavailable'
  | 'server';

export class WeatherRequestError extends Error {
  constructor(
    public code: WeatherErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'WeatherRequestError';
  }

  get userMessage(): string {
    switch (this.code) {
      case 'not_found':
        return "Couldn't find weather data for this location.";
      case 'network':
        return 'Unable to load weather data. Check your connection and try again.';
      case 'invalid_response':
        return 'Weather data is unavailable right now. Please try again.';
      case 'unconfigured':
        return 'Weather data is not configured. Please add an API key and try again.';
      case 'unavailable':
      case 'server':
      default:
        return 'Weather data is temporarily unavailable. Please try again.';
    }
  }
}

export async function fetchWeather(
  location: string,
  options: { signal?: AbortSignal } = {},
): Promise<RawWeatherResponse> {
  const params = new URLSearchParams({ location });

  let response: Response;
  try {
    response = await fetch(`/api/weather?${params.toString()}`, { signal: options.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new WeatherRequestError('network', 'Unable to load weather data. Check your connection and try again.');
  }

  if (response.status === 404) {
    throw new WeatherRequestError('not_found', "Couldn't find weather data for this location.");
  }
  if (response.status === 503) {
    throw new WeatherRequestError('unconfigured', 'Weather data is not configured.');
  }
  if (!response.ok) {
    throw new WeatherRequestError('unavailable', 'Weather data is temporarily unavailable. Please try again.');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new WeatherRequestError('invalid_response', 'Weather data is unavailable right now. Please try again.');
  }

  if (!isRawWeatherResponse(payload)) {
    throw new WeatherRequestError('invalid_response', 'Weather data is unavailable right now. Please try again.');
  }

  return payload;
}

function isRawWeatherResponse(value: unknown): value is RawWeatherResponse {
  return typeof value === 'object' && value !== null && 'days' in value;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/api/weatherClient.test.ts`
Expected: PASS (9 tests).

- [ ] **Step 5: Verify lint and typecheck, then commit**

Run: `npm run lint && npm run typecheck`
Expected: exit 0.

```bash
git add src/api/
git commit -m "feat: add typed weather api client with user-safe errors"
```

---

### Task 5: `useWeather` Hook (async state machine)

**Files:**
- Create: `src/hooks/useWeather.ts`, `src/hooks/useWeather.test.ts`

**Interfaces:**
- Consumes: `fetchWeather`, `WeatherRequestError` from `src/api/weatherClient.ts`; `transformWeatherResponse`, `InvalidWeatherResponseError` from `src/lib/transform.ts`; `LocationWeather` from `src/lib/weatherTypes.ts`.
- Produces: `useWeather(): { state: WeatherState; search: (location: string) => void; refresh: () => void; retry: () => void }` where `WeatherState = { status: 'idle' | 'loading' | 'success' | 'error'; data: LocationWeather | null; errorMessage: string | null; refreshing: boolean }`. `search` trims and ignores empty input, aborts any in-flight request, sets `status: 'loading'`, and applies the result only if it is still the latest request. `refresh` re-fetches the last successful location keeping existing data visible; it is a no-op unless `status === 'success'` and `refreshing === false`. `retry` re-runs the last attempted search. `App` (Task 9) consumes this; geolocation (Task 6) calls `search`.

- [ ] **Step 1: Write the failing hook tests**

`src/hooks/useWeather.test.ts`:

```ts
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchWeather } from '../api/weatherClient';
import type { RawWeatherResponse } from '../lib/weatherTypes';
import { useWeather } from './useWeather';

vi.mock('../api/weatherClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/weatherClient')>();
  return { ...actual, fetchWeather: vi.fn() };
});

const fetchWeatherMock = vi.mocked(fetchWeather);

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function rawPayload(locationName = 'London, England'): RawWeatherResponse {
  const now = Math.floor(Date.now() / 1000);
  return {
    resolvedAddress: locationName,
    timezone: 'Europe/London',
    days: [
      {
        datetimeEpoch: now - 3600,
        hours: [
          {
            datetime: new Date(now * 1000).toISOString(),
            datetimeEpoch: now,
            temp: 15,
            precipprob: 10,
            precip: 0,
            windspeed: 5,
            conditions: 'Clear',
            icon: 'clear-day',
          },
        ],
      },
    ],
    currentConditions: {
      datetimeEpoch: now,
      temp: 15,
      precipprob: 10,
      precip: 0,
      windspeed: 5,
      conditions: 'Clear',
      icon: 'clear-day',
    },
  };
}

beforeEach(() => fetchWeatherMock.mockReset());

describe('useWeather', () => {
  it('starts idle with no data', () => {
    const { result } = renderHook(() => useWeather());
    expect(result.current.state.status).toBe('idle');
    expect(result.current.state.data).toBeNull();
  });

  it('ignores whitespace-only searches', async () => {
    const { result } = renderHook(() => useWeather());
    act(() => result.current.search('   '));
    await waitFor(() => expect(fetchWeatherMock).not.toHaveBeenCalled());
    expect(result.current.state.status).toBe('idle');
  });

  it('loads weather for a location', async () => {
    fetchWeatherMock.mockResolvedValue(rawPayload());
    const { result } = renderHook(() => useWeather());

    act(() => result.current.search('London'));
    expect(result.current.state.status).toBe('loading');

    await waitFor(() => expect(result.current.state.status).toBe('success'));
    expect(result.current.state.data?.locationName).toBe('London, England');
    expect(fetchWeatherMock).toHaveBeenCalledWith('London', expect.anything());
  });

  it('surfaces a friendly message on error', async () => {
    const { WeatherRequestError } = await import('../api/weatherClient');
    fetchWeatherMock.mockRejectedValue(new WeatherRequestError('not_found', ''));
    const { result } = renderHook(() => useWeather());

    act(() => result.current.search('Nowhere'));

    await waitFor(() => expect(result.current.state.status).toBe('error'));
    expect(result.current.state.errorMessage).toBe("Couldn't find weather data for this location.");
    expect(result.current.state.data).toBeNull();
  });

  it('ignores stale responses from superseded searches', async () => {
    const first = deferred<RawWeatherResponse>();
    const second = deferred<RawWeatherResponse>();
    fetchWeatherMock.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useWeather());

    act(() => result.current.search('London'));
    act(() => result.current.search('Paris'));

    await act(async () => {
      second.resolve(rawPayload('Paris, France'));
      await second.promise;
    });
    await act(async () => {
      first.resolve(rawPayload('London, England'));
      await first.promise;
    });

    expect(result.current.state.status).toBe('success');
    expect(result.current.state.data?.locationName).toBe('Paris, France');
  });

  it('keeps data visible and marks refreshing during a refresh', async () => {
    fetchWeatherMock.mockResolvedValueOnce(rawPayload());
    const { result } = renderHook(() => useWeather());

    act(() => result.current.search('London'));
    await waitFor(() => expect(result.current.state.status).toBe('success'));

    const d = deferred<RawWeatherResponse>();
    fetchWeatherMock.mockReturnValueOnce(d.promise);
    act(() => result.current.refresh());

    expect(result.current.state.refreshing).toBe(true);
    expect(result.current.state.data?.locationName).toBe('London, England');

    await act(async () => {
      d.resolve(rawPayload());
      await d.promise;
    });
    expect(result.current.state.refreshing).toBe(false);
    expect(result.current.state.status).toBe('success');
  });

  it('does not start a second refresh while one is running', async () => {
    fetchWeatherMock.mockResolvedValueOnce(rawPayload());
    const { result } = renderHook(() => useWeather());

    act(() => result.current.search('London'));
    await waitFor(() => expect(result.current.state.status).toBe('success'));

    const d = deferred<RawWeatherResponse>();
    fetchWeatherMock.mockReturnValueOnce(d.promise);
    act(() => result.current.refresh());
    act(() => result.current.refresh());

    expect(fetchWeatherMock).toHaveBeenCalledTimes(2);
    await act(async () => {
      d.resolve(rawPayload());
      await d.promise;
    });
  });

  it('refresh is a no-op when there is no successful data yet', async () => {
    const { result } = renderHook(() => useWeather());
    act(() => result.current.refresh());
    expect(fetchWeatherMock).not.toHaveBeenCalled();
  });

  it('keeps existing data and shows an error message when a refresh fails', async () => {
    const { WeatherRequestError } = await import('../api/weatherClient');
    fetchWeatherMock.mockResolvedValueOnce(rawPayload());
    const { result } = renderHook(() => useWeather());

    act(() => result.current.search('London'));
    await waitFor(() => expect(result.current.state.status).toBe('success'));

    fetchWeatherMock.mockRejectedValueOnce(new WeatherRequestError('network', ''));
    act(() => result.current.refresh());

    await waitFor(() => expect(result.current.state.refreshing).toBe(false));
    expect(result.current.state.status).toBe('success');
    expect(result.current.state.data).not.toBeNull();
    expect(result.current.state.errorMessage).toBe(
      'Unable to load weather data. Check your connection and try again.',
    );
  });

  it('retry re-runs the last attempted search', async () => {
    const { WeatherRequestError } = await import('../api/weatherClient');
    fetchWeatherMock.mockRejectedValueOnce(new WeatherRequestError('not_found', ''));
    fetchWeatherMock.mockResolvedValueOnce(rawPayload());
    const { result } = renderHook(() => useWeather());

    act(() => result.current.search('London'));
    await waitFor(() => expect(result.current.state.status).toBe('error'));

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.state.status).toBe('success'));
    expect(result.current.state.data?.locationName).toBe('London, England');
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/hooks/useWeather.test.ts`
Expected: FAIL — module `./useWeather` does not exist.

- [ ] **Step 3: Implement the hook**

`src/hooks/useWeather.ts`:

```ts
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
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/hooks/useWeather.test.ts`
Expected: PASS (10 tests).

- [ ] **Step 5: Verify lint and typecheck, then commit**

Run: `npm run lint && npm run typecheck`
Expected: exit 0.

```bash
git add src/hooks/useWeather.ts src/hooks/useWeather.test.ts
git commit -m "feat: add useWeather async state machine hook"
```

---

### Task 6: `useGeolocation` Hook (once-only, graceful fallback)

**Files:**
- Create: `src/hooks/useGeolocation.ts`, `src/hooks/useGeolocation.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `useGeolocation(options: { enabled: boolean; onCoordinates: (latitude: number, longitude: number) => void }): { status: 'idle' | 'resolving' | 'located' | 'denied' | 'unavailable' }`. Requests `navigator.geolocation.getCurrentPosition` at most once per mount, only when `enabled` is true and the API exists; calls `onCoordinates` on success; otherwise sets `denied` or `unavailable` and stays idle for the app. `App` (Task 9) calls it with `enabled: state.status === 'idle'` and `onCoordinates: (lat, lng) => search(\`${lat},${lng}\`)`.

- [ ] **Step 1: Write the failing hook tests**

`src/hooks/useGeolocation.test.ts`:

```ts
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
      } as Position),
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
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/hooks/useGeolocation.test.ts`
Expected: FAIL — module `./useGeolocation` does not exist.

- [ ] **Step 3: Implement the hook**

`src/hooks/useGeolocation.ts`:

```ts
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

    if (!('geolocation' in navigator)) {
      setStatus('unavailable');
      return;
    }

    setStatus('resolving');
    navigator.geolocation.getCurrentPosition(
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
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/hooks/useGeolocation.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: Verify lint and typecheck, then commit**

Run: `npm run lint && npm run typecheck`
Expected: exit 0.

```bash
git add src/hooks/useGeolocation.ts src/hooks/useGeolocation.test.ts
git commit -m "feat: add once-only geolocation hook with graceful fallback"
```

---

### Task 7: `WeatherIcon` and `SearchForm` Components

**Files:**
- Create: `src/components/WeatherIcon.tsx`, `src/components/WeatherIcon.test.tsx`, `src/components/SearchForm.tsx`, `src/components/SearchForm.test.tsx`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `WeatherIcon({ iconId: string; label: string })`: renders an accessible weather icon. Implementation uses `lucide-react` (supersedes the original hand-drawn SVG map — see the Fix Addendum for the full mapping and component). The `ICONS` map covers the full `icons2` vocabulary returned by the API (16 ids: `clear-day`, `clear-night`, `partly-cloudy-day`, `partly-cloudy-night`, `cloudy`, `rain`, `snow`, `fog`, `wind`, `showers-day`, `showers-night`, `snow-showers-day`, `snow-showers-night`, `thunder-rain`, `thunder-showers-day`, `thunder-showers-night`) — keys not in that vocabulary (`thunderstorm`, `sleet`, `hail`, `rain-snow`) must NOT appear, since the API never returns them. Unknown ids render the `cloudy` fallback. The svg carries `className="weather-icon"`, `role="img"` and `aria-label={label}` so it is a named image for assistive tech and for `getByRole('img', { name })` in tests. Used by `CurrentWeather` and `HourlyTimeline` (Task 8).
  - `SearchForm({ onSubmit: (location: string) => void; isLoading: boolean })`: labelled input (`<label htmlFor="location-search">Location</label>`), submits on Enter or button click, trims the value, rejects empty/whitespace with an inline `role="alert"` error, disables the submit button while `isLoading`, and uses `aria-invalid`/`aria-describedby` when in error. `App` (Task 9) consumes it.

- [ ] **Step 1: Write the failing component tests**

`src/components/WeatherIcon.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WeatherIcon } from './WeatherIcon';

describe('WeatherIcon', () => {
  it('renders an accessible image for a known icon id', () => {
    render(<WeatherIcon iconId="rain" label="Rain" />);
    expect(screen.getByRole('img', { name: 'Rain' })).toBeInTheDocument();
  });

  it('renders an accessible fallback icon for unknown ids', () => {
    render(<WeatherIcon iconId="not-a-real-icon" label="Partly cloudy" />);
    expect(screen.getByRole('img', { name: 'Partly cloudy' })).toBeInTheDocument();
  });

  it('renders a real icon for every id the icons2 vocabulary can return', () => {
    // Every id the API may return (iconSet=icons2) must map to a non-fallback
    // SVG. This guards against vocabulary drift when the map or API changes.
    const ICONS2 = [
      'clear-day', 'clear-night', 'partly-cloudy-day', 'partly-cloudy-night',
      'cloudy', 'rain', 'snow', 'fog', 'wind',
      'showers-day', 'showers-night', 'snow-showers-day', 'snow-showers-night',
      'thunder-rain', 'thunder-showers-day', 'thunder-showers-night',
    ];
    for (const iconId of ICONS2) {
      render(<WeatherIcon iconId={iconId} label={iconId} />);
      expect(screen.getByRole('img', { name: iconId })).toBeInTheDocument();
    }
  });
});
```

`src/components/SearchForm.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SearchForm } from './SearchForm';

describe('SearchForm', () => {
  it('submits the trimmed location when Enter is pressed', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<SearchForm onSubmit={onSubmit} isLoading={false} />);

    await user.type(screen.getByLabelText('Location'), '  London, UK  ');
    await user.keyboard('{Enter}');

    expect(onSubmit).toHaveBeenCalledWith('London, UK');
  });

  it('does not submit an empty value and shows an inline error', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<SearchForm onSubmit={onSubmit} isLoading={false} />);

    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a location');
  });

  it('rejects whitespace-only input', async () => {
    const onSubmit = vi.fn();
    const user = userEvent.setup();
    render(<SearchForm onSubmit={onSubmit} isLoading={false} />);

    await user.type(screen.getByLabelText('Location'), '   ');
    await user.keyboard('{Enter}');

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('disables the submit button while loading', () => {
    render(<SearchForm onSubmit={vi.fn()} isLoading />);
    expect(screen.getByRole('button', { name: 'Searching…' })).toBeDisabled();
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/components/WeatherIcon.test.tsx src/components/SearchForm.test.tsx`
Expected: FAIL — modules do not exist.

- [ ] **Step 3: Implement the icon component**

> **SUPERSEDED (2026-08-12):** the hand-drawn SVG map below is replaced by a `lucide-react` mapping. See the Fix Addendum for the final `WeatherIcon` implementation and the VC-id → Lucide icon table. The original listing is kept for historical reference only.

`src/components/WeatherIcon.tsx`:

```tsx
import type { ReactNode } from 'react';

const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const ICONS: Record<string, ReactNode> = {
  'clear-day': (
    <>
      <circle cx="12" cy="12" r="4.5" {...STROKE} />
      <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M19.4 4.6l-1.8 1.8M6.4 17.6l-1.8 1.8" {...STROKE} />
    </>
  ),
  'clear-night': <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11Z" {...STROKE} />,
  'partly-cloudy-day': (
    <>
      <circle cx="8" cy="7" r="3.2" {...STROKE} />
      <path d="M8 1.5v1M3.5 4.5l.9.9M12.5 4.5l-.9.9" {...STROKE} />
      <path d="M7 13h6.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 13Z" {...STROKE} />
    </>
  ),
  'partly-cloudy-night': (
    <>
      <path d="M16.5 4a4.5 4.5 0 0 0 4.5 4.5A4.5 4.5 0 0 1 12.5 12a4.5 4.5 0 0 1-4.5-4.5A4.5 4.5 0 0 1 12 3c.2 0 .4.03.6.06a4.5 4.5 0 0 0 3.9 1Z" {...STROKE} />
      <path d="M7 13h6.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 13Z" {...STROKE} />
    </>
  ),
  cloudy: <path d="M7 12h9.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 12Z" {...STROKE} />,
  rain: (
    <>
      <path d="M7 10h9.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 10Z" {...STROKE} />
      <path d="M9 15.5l-1 3M13 15.5l-1 3M17 15.5l-1 3" {...STROKE} />
    </>
  ),
  'showers-day': (
    <>
      <circle cx="9" cy="8" r="3.2" {...STROKE} />
      <path d="M12.5 8h4.5a3 3 0 0 1 .6 5.9 4 4 0 0 1-7.8-.4A3 3 0 0 1 12.5 8Z" {...STROKE} />
      <path d="M11 14.5l-1 3M15 14.5l-1 3" {...STROKE} />
    </>
  ),
  'showers-night': (
    <>
      <path d="M17 3a3.5 3.5 0 0 0 3.5 3.5A3.5 3.5 0 0 1 14 10a3.5 3.5 0 0 1-3.5-3.5A3.5 3.5 0 0 1 14 3c.1 0 .3 0 .4.02A3.5 3.5 0 0 0 17 3Z" {...STROKE} />
      <path d="M7 13h6.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 13Z" {...STROKE} />
      <path d="M9 15.5l-1 3M13 15.5l-1 3" {...STROKE} />
    </>
  ),
  snow: (
    <>
      <path d="M7 10h9.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 10Z" {...STROKE} />
      <path d="M12 16v2.5M12 10.5V13M12 21v-1" {...STROKE} />
    </>
  ),
  'snow-showers-day': (
    <>
      <circle cx="9" cy="8" r="3.2" {...STROKE} />
      <path d="M12.5 8h4.5a3 3 0 0 1 .6 5.9 4 4 0 0 1-7.8-.4A3 3 0 0 1 12.5 8Z" {...STROKE} />
      <path d="M11 14.5v1.8M15 14.5v1.8" {...STROKE} />
    </>
  ),
  'snow-showers-night': (
    <>
      <path d="M17 3a3.5 3.5 0 0 0 3.5 3.5A3.5 3.5 0 0 1 14 10a3.5 3.5 0 0 1-3.5-3.5A3.5 3.5 0 0 1 14 3c.1 0 .3 0 .4.02A3.5 3.5 0 0 0 17 3Z" {...STROKE} />
      <path d="M7 13h6.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 13Z" {...STROKE} />
      <path d="M9 15.5v1.8M13 15.5v1.8" {...STROKE} />
    </>
  ),
  'thunder-rain': (
    <>
      <path d="M7 10h9.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 10Z" {...STROKE} />
      <path d="M12 13l-2 3h3l-2 4" {...STROKE} />
      <path d="M9 15.5l-1 3M13 15.5l-1 3M17 15.5l-1 3" {...STROKE} />
    </>
  ),
  'thunder-showers-day': (
    <>
      <circle cx="9" cy="8" r="3.2" {...STROKE} />
      <path d="M12.5 8h4.5a3 3 0 0 1 .6 5.9 4 4 0 0 1-7.8-.4A3 3 0 0 1 12.5 8Z" {...STROKE} />
      <path d="M12 13l-2 3h3l-2 4" {...STROKE} />
    </>
  ),
  'thunder-showers-night': (
    <>
      <path d="M17 3a3.5 3.5 0 0 0 3.5 3.5A3.5 3.5 0 0 1 14 10a3.5 3.5 0 0 1-3.5-3.5A3.5 3.5 0 0 1 14 3c.1 0 .3 0 .4.02A3.5 3.5 0 0 0 17 3Z" {...STROKE} />
      <path d="M7 13h6.5a3.5 3.5 0 0 1 .7 6.9 4.5 4.5 0 0 1-8.9-.4A3.5 3.5 0 0 1 7 13Z" {...STROKE} />
      <path d="M12 13l-2 3h3l-2 4" {...STROKE} />
    </>
  ),
  wind: (
    <>
      <path d="M3 8h11a2.5 2.5 0 1 0-2.4-3.3M3 12h14a2.5 2.5 0 1 1-2.4 3.3M3 16h8a2 2 0 1 1-1.8 2.8" {...STROKE} />
    </>
  ),
  fog: (
    <>
      <path d="M5 9h14M5 13h14M5 17h14M5 5h9" {...STROKE} />
    </>
  ),
};

const FALLBACK_ICON = 'cloudy';

export interface WeatherIconProps {
  iconId: string;
  label: string;
}

export function WeatherIcon({ iconId, label }: WeatherIconProps) {
  const content = ICONS[iconId] ?? ICONS[FALLBACK_ICON];

  return (
    <svg
      className="weather-icon"
      viewBox="0 0 24 24"
      role="img"
      aria-hidden="false"
      focusable="false"
      width="100%"
      height="100%"
    >
      <title>{label}</title>
      {content}
    </svg>
  );
}
```

- [ ] **Step 4: Implement the search form component**

`src/components/SearchForm.tsx`:

```tsx
import { useState } from 'react';
import type { FormEvent } from 'react';

export interface SearchFormProps {
  onSubmit: (location: string) => void;
  isLoading: boolean;
}

export function SearchForm({ onSubmit, isLoading }: SearchFormProps) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const location = value.trim();
    if (!location) {
      setError('Enter a location to search for weather.');
      return;
    }
    setError(null);
    onSubmit(location);
  };

  return (
    <form className="search-form" onSubmit={handleSubmit} noValidate>
      <label className="search-form__label" htmlFor="location-search">
        Location
      </label>
      <div className="search-form__row">
        <input
          id="location-search"
          className="search-form__input"
          type="search"
          name="location"
          placeholder="Search for a city or address"
          autoComplete="off"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'search-error' : undefined}
        />
        <button className="search-form__submit" type="submit" disabled={isLoading}>
          {isLoading ? 'Searching…' : 'Search'}
        </button>
      </div>
      {error ? (
        <p id="search-error" className="search-form__error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npm test -- src/components/WeatherIcon.test.tsx src/components/SearchForm.test.tsx`
Expected: PASS (6 tests).

- [ ] **Step 6: Verify lint and typecheck, then commit**

Run: `npm run lint && npm run typecheck`
Expected: exit 0.

```bash
git add src/components/WeatherIcon.tsx src/components/WeatherIcon.test.tsx src/components/SearchForm.tsx src/components/SearchForm.test.tsx
git commit -m "feat: add weather icon and search form components"
```

---

### Task 8: Weather Display Components (Current, Timeline, Refresh, States)

**Files:**
- Create: `src/components/CurrentWeather.tsx`, `src/components/CurrentWeather.test.tsx`, `src/components/HourlyTimeline.tsx`, `src/components/HourlyTimeline.test.tsx`, `src/components/RefreshButton.tsx`, `src/components/LoadingState.tsx`, `src/components/ErrorState.tsx`, `src/components/EmptyState.tsx`

**Interfaces:**
- Consumes: `format*` helpers from `src/lib/format.ts`; `CurrentWeather`/`HourlyWeather` types from `src/lib/weatherTypes.ts`; `WeatherIcon` from Task 7.
- Produces:
  - `CurrentWeather({ locationName, weather, timezone })`: `<section aria-label>`, location as `<h2>`, "Updated HH:mm", prominent temperature, `WeatherIcon`, condition, and a `<dl>` with Wind / Rain chance / Feels like / Humidity.
  - `HourlyTimeline({ hourly })`: `<section aria-labelledby>` with an `<ol>`; each item is a `<li>` with `aria-current="time"` on the current hour, "Now" label, `WeatherIcon`, temperature, "NN% rain", wind; day divider label shown on the first hour of each location-local day. Renders `null` when `hourly` is empty.
  - `RefreshButton({ loading, disabled, onRefresh })` with `aria-label="Refresh weather data"`.
  - `LoadingState()` (`role="status"` spinner + text), `ErrorState({ message, onRetry })` (`role="alert"` + "Try again" button), `EmptyState()` (`role="status"` prompt). `App` (Task 9) consumes all of these.

- [ ] **Step 1: Write the failing component tests**

`src/components/CurrentWeather.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CurrentWeather } from './CurrentWeather';
import type { CurrentWeather as CurrentWeatherData } from '../lib/weatherTypes';

const weather: CurrentWeatherData = {
  temperature: 21.4,
  feelsLike: 20,
  conditions: 'Partly cloudy',
  iconId: 'partly-cloudy-day',
  precipProbability: 35,
  humidity: 62,
  windSpeed: 14,
  observedEpoch: 1_786_536_000,
};

describe('CurrentWeather', () => {
  it('shows the location, temperature, condition, wind, and rain chance', () => {
    render(<CurrentWeather locationName="London, England" weather={weather} timezone="Europe/London" />);

    expect(screen.getByRole('heading', { level: 2, name: 'London, England' })).toBeInTheDocument();
    expect(screen.getByText('21°')).toBeInTheDocument();
    expect(screen.getByText('Partly cloudy')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Partly cloudy' })).toBeInTheDocument();
    expect(screen.getByText('14 km/h')).toBeInTheDocument();
    expect(screen.getByText('35%')).toBeInTheDocument();
    expect(screen.getByText('20°')).toBeInTheDocument();
    expect(screen.getByText('62%')).toBeInTheDocument();
  });

  it('shows a dash for missing values', () => {
    render(
      <CurrentWeather
        locationName="London, England"
        weather={{ ...weather, windSpeed: null, feelsLike: null, precipProbability: null, humidity: null }}
        timezone="Europe/London"
      />,
    );
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(4);
  });
});
```

`src/components/HourlyTimeline.test.tsx`:

```tsx
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HourlyTimeline } from './HourlyTimeline';
import type { HourlyWeather } from '../lib/weatherTypes';

function makeHour(overrides: Partial<HourlyWeather> = {}): HourlyWeather {
  return {
    timeEpoch: 1_786_536_000,
    timeLabel: '14:00',
    dayLabel: 'Wed, 12 Aug',
    isFirstHourOfDay: false,
    isCurrent: false,
    temperature: 18,
    conditions: 'Clear',
    iconId: 'clear-day',
    precipProbability: 10,
    windSpeed: 11,
    ...overrides,
  };
}

const hourly = [
  makeHour({ timeEpoch: 1, timeLabel: '13:00', temperature: 17, isCurrent: false }),
  makeHour({ timeEpoch: 2, timeLabel: '14:00', temperature: 18, isCurrent: true, dayLabel: 'Thu, 13 Aug', isFirstHourOfDay: true }),
  makeHour({ timeEpoch: 3, timeLabel: '15:00', temperature: 19, isCurrent: false }),
];

describe('HourlyTimeline', () => {
  it('renders an entry for each hour with its time, temperature, rain, and wind', () => {
    render(<HourlyTimeline hourly={hourly} />);

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByText('13:00')).toBeInTheDocument();
    expect(within(items[0]).getByText('17°')).toBeInTheDocument();
    expect(within(items[0]).getByText('10% rain')).toBeInTheDocument();
    expect(within(items[0]).getByText('11 km/h')).toBeInTheDocument();
  });

  it('labels the current hour as "Now" with aria-current', () => {
    render(<HourlyTimeline hourly={hourly} />);
    const current = screen.getByText('Now');
    expect(current.closest('li')).toHaveAttribute('aria-current', 'time');
  });

  it('renders a day divider for the first hour of a new day', () => {
    render(<HourlyTimeline hourly={hourly} />);
    expect(screen.getAllByText('Thu, 13 Aug')).not.toHaveLength(0);
  });

  it('renders nothing when there is no hourly data', () => {
    const { container } = render(<HourlyTimeline hourly={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
```

`src/components/RefreshButton.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { RefreshButton } from './RefreshButton';

describe('RefreshButton', () => {
  it('triggers onRefresh on click', async () => {
    const onRefresh = vi.fn();
    const user = userEvent.setup();
    render(<RefreshButton loading={false} disabled={false} onRefresh={onRefresh} />);
    await user.click(screen.getByRole('button', { name: 'Refresh weather data' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('is disabled while loading or disabled', () => {
    const { rerender } = render(<RefreshButton loading onRefresh={vi.fn()} disabled={false} />);
    expect(screen.getByRole('button', { name: 'Refresh weather data' })).toBeDisabled();
    rerender(<RefreshButton loading={false} disabled onRefresh={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Refresh weather data' })).toBeDisabled();
  });
});
```

`src/components/StateComponents.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';

describe('state components', () => {
  it('renders an empty state with a status role', () => {
    render(<EmptyState />);
    expect(screen.getByRole('status')).toHaveTextContent(/search for a location/i);
  });

  it('renders a loading state with a status role', () => {
    render(<LoadingState />);
    expect(screen.getByRole('status')).toHaveTextContent(/loading weather data/i);
  });

  it('renders an error message and triggers retry', async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    render(<ErrorState message="Something went wrong." onRetry={onRetry} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/components/CurrentWeather.test.tsx src/components/HourlyTimeline.test.tsx src/components/RefreshButton.test.tsx src/components/StateComponents.test.tsx`
Expected: FAIL — modules do not exist.

- [ ] **Step 3: Implement the components**

`src/components/CurrentWeather.tsx`:

```tsx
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
```

`src/components/HourlyTimeline.tsx`:

```tsx
import { formatPercent, formatTemperature, formatWindSpeed } from '../lib/format';
import type { HourlyWeather } from '../lib/weatherTypes';
import { WeatherIcon } from './WeatherIcon';

export interface HourlyTimelineProps {
  hourly: HourlyWeather[];
}

export function HourlyTimeline({ hourly }: HourlyTimelineProps) {
  if (hourly.length === 0) return null;

  return (
    <section className="timeline" aria-labelledby="timeline-heading">
      <h2 id="timeline-heading" className="timeline__heading">
        Weather over the last and next 24 hours
      </h2>
      <ol className="timeline__list" aria-label="Hourly weather">
        {hourly.map((hour) => (
          <li
            key={hour.timeEpoch}
            className={`timeline__item${hour.isCurrent ? ' timeline__item--current' : ''}`}
            aria-current={hour.isCurrent ? 'time' : undefined}
          >
            <span className="timeline__day-label">{hour.isFirstHourOfDay ? hour.dayLabel : ''}</span>
            <time className="timeline__time" dateTime={new Date(hour.timeEpoch * 1000).toISOString()}>
              {hour.isCurrent ? 'Now' : hour.timeLabel}
            </time>
            <WeatherIcon iconId={hour.iconId} label={hour.conditions} />
            <span className="timeline__temp">{formatTemperature(hour.temperature)}</span>
            <span className="timeline__rain">{formatPercent(hour.precipProbability)} rain</span>
            <span className="timeline__wind">{formatWindSpeed(hour.windSpeed)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
```

`src/components/RefreshButton.tsx`:

```tsx
export interface RefreshButtonProps {
  loading: boolean;
  disabled: boolean;
  onRefresh: () => void;
}

export function RefreshButton({ loading, disabled, onRefresh }: RefreshButtonProps) {
  return (
    <button
      type="button"
      className="refresh-button"
      onClick={onRefresh}
      disabled={disabled || loading}
      aria-label="Refresh weather data"
    >
      {loading ? 'Refreshing…' : 'Refresh'}
    </button>
  );
}
```

`src/components/LoadingState.tsx`:

```tsx
export function LoadingState() {
  return (
    <div className="card loading-state" role="status">
      <span className="spinner" aria-hidden="true" />
      <p>Loading weather data…</p>
    </div>
  );
}
```

`src/components/ErrorState.tsx`:

```tsx
export interface ErrorStateProps {
  message: string;
  onRetry: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="card error-state" role="alert">
      <p>{message}</p>
      <button type="button" className="error-state__retry" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
```

`src/components/EmptyState.tsx`:

```tsx
export function EmptyState() {
  return (
    <div className="card empty-state" role="status">
      <p>Search for a location to see its current weather and the outlook for the last and next 24 hours.</p>
    </div>
  );
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- src/components/CurrentWeather.test.tsx src/components/HourlyTimeline.test.tsx src/components/RefreshButton.test.tsx src/components/StateComponents.test.tsx`
Expected: PASS (9 tests).

- [ ] **Step 5: Verify lint and typecheck, then commit**

Run: `npm run lint && npm run typecheck`
Expected: exit 0.

```bash
git add src/components/
git commit -m "feat: add weather display components and loading/error/empty states"
```

---

### Task 9: App Integration (composition + end-to-end behavior)

**Files:**
- Modify: `src/App.tsx`
- Create: `src/App.test.tsx` (replace the Task 1 smoke test with the full integration suite)

**Interfaces:**
- Consumes: `useWeather` (Task 5), `useGeolocation` (Task 6), and all components from Tasks 7–8.
- Produces: default export `App`. Behavior: header with brand + `RefreshButton` (only when data exists); `SearchForm` (submit → `search`); `idle` → `EmptyState`; `loading` → `LoadingState`; `error` → `ErrorState` (retry → `retry`); `success` → `CurrentWeather` (if `current` exists, else an `ErrorState` message) + `HourlyTimeline`; a "Refreshing…" `role="status"` line and an error banner while a refresh is in flight; geolocation auto-search enabled only while `idle`.

- [ ] **Step 1: Replace the smoke test with the failing integration tests**

`src/App.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { fetchWeather } from './api/weatherClient';
import type { RawWeatherResponse } from './lib/weatherTypes';

vi.mock('./api/weatherClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./api/weatherClient')>();
  return { ...actual, fetchWeather: vi.fn() };
});

const fetchWeatherMock = vi.mocked(fetchWeather);

function rawPayload(locationName = 'London, England'): RawWeatherResponse {
  const now = Math.floor(Date.now() / 1000);
  return {
    resolvedAddress: locationName,
    timezone: 'Europe/London',
    days: [
      {
        datetimeEpoch: now - 24 * 3600,
        hours: Array.from({ length: 48 }, (_, i) => {
          const t = now - 24 * 3600 + i * 3600;
          return {
            datetime: new Date(t * 1000).toISOString(),
            datetimeEpoch: t,
            temp: 15 + (i % 8),
            precipprob: 20,
            precip: 0,
            windspeed: 10,
            conditions: 'Clear',
            icon: 'clear-day',
          };
        }),
      },
    ],
    currentConditions: {
      datetimeEpoch: now,
      temp: 17,
      feelslike: 16,
      humidity: 70,
      precipprob: 10,
      precip: 0,
      windspeed: 12,
      conditions: 'Partly cloudy',
      icon: 'partly-cloudy-day',
    },
  };
}

beforeEach(() => fetchWeatherMock.mockReset());

describe('App', () => {
  it('shows an empty state on first load', async () => {
    render(<App />);
    expect(await screen.findByText(/search for a location/i)).toBeInTheDocument();
  });

  it('loads and displays weather after a search', async () => {
    fetchWeatherMock.mockResolvedValue(rawPayload());
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText('Location'), 'London');
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('heading', { level: 2, name: 'London, England' })).toBeInTheDocument();
    expect(await screen.findByText('17°')).toBeInTheDocument();
    expect(fetchWeatherMock).toHaveBeenCalledWith('London', expect.anything());
  });

  it('shows a friendly error when the location is not found', async () => {
    const { WeatherRequestError } = await import('./api/weatherClient');
    fetchWeatherMock.mockRejectedValue(new WeatherRequestError('not_found', ''));
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText('Location'), 'Nowhere');
    await user.keyboard('{Enter}');

    expect(await screen.findByText("Couldn't find weather data for this location.")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('refreshes the current location and keeps data visible', async () => {
    fetchWeatherMock.mockResolvedValue(rawPayload());
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText('Location'), 'London');
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { level: 2, name: 'London, England' })).toBeInTheDocument();

    fetchWeatherMock.mockResolvedValue(rawPayload());
    await user.click(screen.getByRole('button', { name: 'Refresh weather data' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'London, England' })).toBeInTheDocument();
    expect(fetchWeatherMock).toHaveBeenCalledTimes(2);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- src/App.test.tsx`
Expected: FAIL — `App` currently only renders a brand heading; the integration expectations fail.

- [ ] **Step 3: Implement the App component**

`src/App.tsx`:

```tsx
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

  const hasData = state.status === 'success' && state.data !== null;
  const current = hasData ? state.data.current : null;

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
            <CurrentWeather locationName={state.data.locationName} weather={current} timezone={state.data.timezone} />
          ) : (
            <ErrorState message="No weather data available for this location." onRetry={retry} />
          )}
          <HourlyTimeline hourly={state.data.hourly} />
        </>
      ) : null}
    </main>
  );
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS — all suites (scaffold smoke test now superseded by the integration suite; no other tests reference the old heading).

- [ ] **Step 5: Verify lint and typecheck, then commit**

Run: `npm run lint && npm run typecheck`
Expected: exit 0.

```bash
git add src/App.tsx src/App.test.tsx
git commit -m "feat: wire up app shell with search, weather display, refresh, and geolocation"
```

---

### Task 10: Styling, Responsive Layout, and Accessibility Polish

**Files:**
- Modify: `src/styles.css` (replace the Task 1 placeholder with the full stylesheet)

**Interfaces:**
- Consumes: class names used by the components in Tasks 7–9 (`app`, `app__header`, `app__brand`, `app__status`, `app__status--error`, `card`, `search-form__*`, `current-weather__*`, `timeline__*`, `weather-icon`, `refresh-button`, `loading-state`, `spinner`, `error-state`, `error-state__retry`, `empty-state`).
- Produces: a single responsive stylesheet implementing the design tokens below. No component file changes.

- [ ] **Step 1: Write the full stylesheet**

`src/styles.css`:

```css
:root {
  color-scheme: light;
  --color-bg: #eef2f8;
  --color-surface: #ffffff;
  --color-text: #182334;
  --color-text-muted: #5c6b7c;
  --color-accent: #2f6fdf;
  --color-accent-strong: #1d55b8;
  --color-border: #dde4ee;
  --color-danger: #b3261e;
  --radius-sm: 10px;
  --radius: 18px;
  --shadow: 0 10px 32px rgb(23 43 77 / 0.09);
  --space-2xs: 0.25rem;
  --space-xs: 0.5rem;
  --space-sm: 0.75rem;
  --space-md: 1rem;
  --space-lg: 1.5rem;
  --space-xl: 2rem;
  --space-2xl: 3rem;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  background: var(--color-bg);
  color: var(--color-text);
  line-height: 1.5;
}

button,
input {
  font: inherit;
}

h1,
h2,
p {
  margin: 0;
}

.app {
  max-width: 980px;
  margin: 0 auto;
  padding: var(--space-xl) var(--space-md) var(--space-2xl);
}

.app__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  margin-bottom: var(--space-lg);
}

.app__brand {
  font-size: 1.6rem;
  letter-spacing: -0.02em;
}

.app__status {
  margin-top: var(--space-md);
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.app__status--error {
  color: var(--color-danger);
}

.search-form__label {
  display: block;
  margin-bottom: var(--space-xs);
  font-weight: 600;
  font-size: 0.95rem;
}

.search-form__row {
  display: flex;
  gap: var(--space-sm);
}

.search-form__input {
  flex: 1;
  min-width: 0;
  padding: 0.75rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-text);
}

.search-form__input:focus-visible,
button:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}

.search-form__submit,
.refresh-button,
.error-state__retry {
  padding: 0.75rem 1.25rem;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--color-accent);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}

.search-form__submit:hover,
.refresh-button:hover,
.error-state__retry:hover {
  background: var(--color-accent-strong);
}

button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.search-form__error {
  margin-top: var(--space-xs);
  color: var(--color-danger);
  font-size: 0.9rem;
}

.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  padding: var(--space-lg);
}

.loading-state,
.empty-state,
.error-state {
  margin-top: var(--space-lg);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-sm);
  text-align: center;
  color: var(--color-text-muted);
}

.spinner {
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-accent);
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.error-state__retry {
  margin-top: var(--space-xs);
}

.current-weather {
  margin-top: var(--space-lg);
}

.current-weather__location {
  font-size: 1.5rem;
}

.current-weather__updated {
  color: var(--color-text-muted);
  font-size: 0.85rem;
  margin-top: var(--space-2xs);
}

.current-weather__main {
  display: flex;
  align-items: center;
  gap: var(--space-lg);
  margin: var(--space-lg) 0;
}

.current-weather__temp {
  font-size: clamp(3.5rem, 12vw, 5.5rem);
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1;
}

.current-weather__condition {
  font-size: 1.2rem;
  font-weight: 600;
}

.current-weather__icon .weather-icon {
  width: clamp(3rem, 8vw, 4.5rem);
  height: auto;
}

.current-weather__details {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: var(--space-sm);
  margin: 0;
}

.current-weather__detail {
  padding: var(--space-sm);
  background: var(--color-bg);
  border-radius: var(--radius-sm);
}

.current-weather__detail dt {
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.current-weather__detail dd {
  margin: var(--space-2xs) 0 0;
  font-size: 1.05rem;
  font-weight: 600;
}

.timeline {
  margin-top: var(--space-lg);
}

.timeline__heading {
  font-size: 1.1rem;
  margin-bottom: var(--space-md);
}

.timeline__list {
  display: flex;
  gap: var(--space-sm);
  overflow-x: auto;
  padding: var(--space-xs) 0 var(--space-md);
  margin: 0;
  list-style: none;
  scroll-snap-type: x proximity;
  -webkit-overflow-scrolling: touch;
}

.timeline__item {
  scroll-snap-align: start;
  min-width: 96px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-xs);
  padding: var(--space-sm);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-text);
}

.timeline__item--current {
  border-color: var(--color-accent);
  box-shadow: 0 0 0 2px var(--color-accent);
  font-weight: 600;
}

.timeline__day-label {
  font-size: 0.7rem;
  color: var(--color-text-muted);
  text-align: center;
  min-height: 1rem;
}

.timeline__time {
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.timeline__item--current .timeline__time {
  color: var(--color-accent-strong);
}

.timeline__item .weather-icon {
  width: 30px;
  height: 30px;
}

.timeline__temp {
  font-size: 1.15rem;
  font-weight: 700;
}

.timeline__rain,
.timeline__wind {
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.weather-icon {
  display: inline-block;
  color: var(--color-accent);
  flex-shrink: 0;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.current-weather,
.timeline {
  animation: rise 0.4s ease-out both;
}

@media (min-width: 720px) {
  .app__brand {
    font-size: 1.9rem;
  }
  .timeline__item {
    min-width: 108px;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
  .timeline__list {
    scroll-behavior: auto;
  }
}
```

- [ ] **Step 2: Verify build and tests still pass**

Run: `npm test && npm run build && npm run lint && npm run typecheck`
Expected: all exit 0.

- [ ] **Step 3: Manually verify the responsive layout**

Run: `npm run dev` (with a valid `VC_API_KEY`), open `http://localhost:5173`, and check at ~360px, ~768px, and desktop widths: search + current weather + horizontally scrollable timeline all usable; focus ring visible when tabbing; "Now" card highlighted; past hours visually muted.

- [ ] **Step 4: Commit**

```bash
git add src/styles.css
git commit -m "style: add responsive stylesheet and reduced-motion support"
```

---

### Task 11: Final Validation and Self-Review

**Files:**
- Modify: none (validation only); create a scratch `.env` from `.env.example` if not already present (do not commit it).

**Interfaces:**
- Consumes: the complete application from Tasks 1–10.

- [ ] **Step 1: Run the full validation suite**

Run: `npm run lint && npm run typecheck && npm test && npm run build`
Expected: all four commands exit 0. Fix any failures before continuing.

- [ ] **Step 2: Verify the production server end-to-end**

```bash
cp .env.example .env   # set a real VC_API_KEY first
npm run build
npm start
curl -s "http://localhost:5173/" | head -c 120          # served index.html
curl -s "http://localhost:5173/api/weather?location=London" | head -c 200  # real proxy data or a JSON error, never a crash
```

Expected: the SPA HTML is served and `/api/weather` returns real Visual Crossing JSON (or a JSON error body). Also verify `http://localhost:5173/api/weather?location=` (blank) returns `{"error":"location is required"}` with 400.

- [ ] **Step 3: Verify invalid-location and network-failure paths in the browser**

With the app open: search a nonsense location (e.g. `qqqqxxzznope`) → the friendly "Couldn't find weather data for this location." message appears with a working "Try again" button. Then stop the dev server and refresh → "Unable to load weather data. Check your connection and try again." appears. Restart the server and recover without reloading the page.

- [ ] **Step 4: Verify the geolocation stretch goal**

In a browser that supports it: first open prompts for location; granting it auto-loads weather for the coordinates; denying it leaves the app in the empty state and never re-prompts. In browsers without geolocation support (or in the test environment) the app still works manually.

- [ ] **Step 5: Run the self-review checklist (spec "Step 5")**

Walk the codebase and confirm none of these are present; fix any you find:
- Unnecessary complexity or over-abstraction (no Redux, no animation library, no runtime schema libs).
- API logic leaking into UI components (UI only touches `LocationWeather`/`CurrentWeather`/`HourlyWeather`; raw API shapes never cross into components).
- Duplicated logic (single `toUserMessage`, single `transformWeatherResponse`, single `WeatherIcon` map).
- Incorrect timezone handling (all comparisons use `datetimeEpoch`; all labels use the location IANA `timezone` via `Intl`; no `new Date().getTimezoneOffset()` anywhere).
- Missing error handling (blank location, not found, upstream 5xx, network failure, invalid JSON, empty `days`, missing `currentConditions`, missing optional fields, stale responses, duplicate refresh).
- Accessibility issues (labelled input, named buttons incl. `aria-label="Refresh weather data"`, `aria-current`, `role="status"`/`role="alert"`, `<title>` on icons, `<dl>`, `<ol>`, focus-visible styles).
- Responsive problems (single-column stack on mobile, horizontally scrollable timeline, `clamp()` temperature, `auto-fit` detail grid).
- Unnecessary dependencies (only `express`, `react`, `react-dom`, `dotenv` at runtime; all else dev/test).
- Security issues (`VC_API_KEY` only read server-side; `.env` git-ignored; no key in `dist/`).
- Poor naming or unhandled edge cases (search while loading, refresh while refreshing, geolocation denied, whitespace input).

- [ ] **Step 6: Confirm final Definition of Done checklist from the spec**

1. Search a location — verified (Task 9, Task 11 Step 3).
2. Data retrieved from Visual Crossing via the proxy — verified (Task 2, Task 11 Step 2).
3. Current weather displayed — verified (Task 8/9).
4–7. Temperature, wind speed, rain probability, condition — all rendered (Task 8 tests).
8–9. Previous and upcoming 24 h displayed with past/current/future distinction — verified (Task 3 tests + Task 8 tests).
10. Manual refresh with loading state and duplicate guard — verified (Task 5 tests).
11. Loading states — verified (Tasks 5, 8).
12. Error states — verified (Tasks 4, 5, 8, 11 Step 3).
13. Responsive — verified (Task 10).
14. Basic accessibility — verified (Tasks 7–10).
15. Lint/typecheck/test/build pass — verified (Task 11 Step 1).
16. API credentials handled appropriately — verified (Task 2, Task 11 Step 2).
17. Maintainable, follows established conventions — verified (Task 11 Step 5).
18. Geolocation implemented — verified (Task 6, Task 11 Step 4).

- [ ] **Step 7: Commit any fixes**

```bash
git add -A
git commit -m "chore: final validation of weather web app"
```

---

## Post-Plan Notes

- **`.env` is required for real API calls.** The server logs/proxies errors gracefully without a key (503 → the client shows "Weather data is not configured. Please add an API key and try again.").
- **Free Visual Crossing accounts** have daily request limits; the ±24 h window costs one query per search. No caching layer is included (out of scope, YAGNI) — flagged as a future improvement, not a TODO in code.
- **StrictMode note:** `useWeather` state updates are idempotent; `refresh` reads fresh state via closure and never calls `load` from inside a `setState` updater, so React 18 StrictMode double-invocation is safe.

---

## Fix Addendum: Weather Icons (2026-08-12)

**Problem:** shower/thunderstorm conditions render as a generic cloud, and the icon map contains keys the API can never return.

**Verified diagnosis**
- The proxy never sends `iconSet`, so the API defaults to `icons1` (9 broad ids). The shower/snow-shower/thunder SVGs in `WeatherIcon` were therefore **unreachable** — a thunderstorm always arrived as `rain`.
- The map keys `thunderstorm`, `sleet`, `hail`, `rain-snow` do not exist in either `icons1` or `icons2` (confirmed against the "Defining the icon set" docs) — dead keys that gave false confidence and masked the missing `thunder-*` ids.
- Under `icons2` the API can return `thunder-rain`, `thunder-showers-day`, `thunder-showers-night` — none of which were mapped, so any of them would have fallen back to `cloudy`.
- Day/night selection is **correct** (spot-checked: London 04:37 local → `clear-night`, sunrise 05:41) — no change needed there.

**Decision: adopt an icon library instead of hand-drawn SVGs.** Use **`lucide-react`** (v1.31, ISC, tree-shakable, React 18 peer support). Rationale vs. alternatives:
- Lucide icons are pure SVG React components rendered in `currentColor` — no font files, no CSS to import, no FOUT/layout shift. Drops the ~100-line hand-drawn `ICONS` map (Task 7 Step 3) for a 16-line mapping.
- Exports every icon we need — confirmed against the published package: `Sun`, `Moon`, `Cloud`, `Cloudy`, `CloudSun`, `CloudMoon`, `CloudRain`, `CloudSunRain`, `CloudMoonRain`, `CloudSnow`, `CloudLightning`, `CloudFog`, `Wind`.
- Rejected: `@tabler/icons-react` (same fit but heavier per-icon and larger tree), `react-weather-icons`/CSS Weather Icons (font-based, needs font assets and a non-obvious id translation), Visual Crossing's own `WeatherIcons` repo (static image files, not a React library), `react-icons` (aggregator — fine but no benefit over importing lucide directly).

**VC id → Lucide icon mapping (all 16 `icons2` ids):**

| VC id | Lucide icon | Notes |
|---|---|---|
| `clear-day` | `Sun` | |
| `clear-night` | `Moon` | |
| `partly-cloudy-day` | `CloudSun` | |
| `partly-cloudy-night` | `CloudMoon` | |
| `cloudy` | `Cloudy` | also the fallback for unknown ids |
| `rain` | `CloudRain` | |
| `showers-day` | `CloudSunRain` | day/night kept for showers |
| `showers-night` | `CloudMoonRain` | |
| `snow` | `CloudSnow` | |
| `snow-showers-day` | `CloudSnow` | no `-sun/-moon` snow variant in Lucide |
| `snow-showers-night` | `CloudSnow` | |
| `thunder-rain` | `CloudLightning` | |
| `thunder-showers-day` | `CloudLightning` | |
| `thunder-showers-night` | `CloudLightning` | |
| `fog` | `CloudFog` | |
| `wind` | `Wind` | |

**Replacement component (`src/components/WeatherIcon.tsx`):**

```tsx
import {
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudMoonRain,
  CloudRain,
  CloudSnow,
  CloudSun,
  CloudSunRain,
  Cloudy,
  Moon,
  Sun,
  Wind,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  'clear-day': Sun,
  'clear-night': Moon,
  'partly-cloudy-day': CloudSun,
  'partly-cloudy-night': CloudMoon,
  cloudy: Cloudy,
  rain: CloudRain,
  'showers-day': CloudSunRain,
  'showers-night': CloudMoonRain,
  snow: CloudSnow,
  'snow-showers-day': CloudSnow,
  'snow-showers-night': CloudSnow,
  'thunder-rain': CloudLightning,
  'thunder-showers-day': CloudLightning,
  'thunder-showers-night': CloudLightning,
  fog: CloudFog,
  wind: Wind,
};

const FALLBACK_ICON = 'cloudy';

export interface WeatherIconProps {
  iconId: string;
  label: string;
}

export function WeatherIcon({ iconId, label }: WeatherIconProps) {
  const Icon = ICONS[iconId] ?? ICONS[FALLBACK_ICON];
  return <Icon className="weather-icon" role="img" aria-label={label} strokeWidth={1.8} />;
}
```

- **Accessibility:** lucide renders `aria-hidden="true"` only when no a11y prop is passed; passing `role="img"` + `aria-label` (verified in `Icon.mjs` → `hasA11yProp`) makes it a named image, so `getByRole('img', { name })` matches and no `<title>` is needed.
- **Sizing:** keep `className="weather-icon"`; the Task 10 CSS already sizes it (`.current-weather__icon .weather-icon` → `width: clamp(3rem, 8vw, 4.5rem); height: auto;` and `.timeline__item .weather-icon` → `30px`). CSS `width`/`height` override lucide's `size` attributes, so no `size` prop is needed; `strokeWidth={1.8}` preserves the previous stroke aesthetic.

**Planned fix (implement after plan approval)**

1. **Add the dependency** — `npm install lucide-react` (runtime dependency; tree-shakable, only the 12 imported components ship).
2. **Replace the icon map** — `src/components/WeatherIcon.tsx` per the component above; deletes `STROKE`, the hand-drawn `ICONS` entries, and the dead keys.
3. **Ask for the expanded set** — `server/weatherRouter.ts`: add `iconSet=icons2` to the upstream query. Update `server/weatherRouter.test.ts` (`expect(url).toContain('iconSet=icons2')`).
4. **Guard against drift** — `src/components/WeatherIcon.test.tsx`: add a test iterating all 16 `icons2` ids and asserting each renders a non-fallback, accessible image.
5. **Validate** — `npm test` (expect 71 tests), `npm run typecheck`, `npm run lint`, `npm run build`; then a live smoke test (`curl "/api/weather?location=<stormy city>"` → confirm a `thunder-*`/`showers-*` id survives the transform without hitting the fallback).

**Verification notes:** `icons2` changes icon priority (snow-showers > thunder-rain > rain > showers > fog > wind > cloudy > partly-cloudy > clear). No test fixtures reference the removed dead ids (checked). `lucide-react@1.31.0` peer-depends on React `^16.5.1 || ^17 || ^18 || ^19` (verified) — compatible with this repo's React 18.
