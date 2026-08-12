# Weather Web App

A weather web app that lets you search any location and view its current
conditions along with an hourly outlook for the previous and next 24 hours,
backed by the [Visual Crossing Weather API](https://www.visualcrossing.com/weather-api).

This project is an implementation of the
[Weather App](https://roadmap.sh/projects/weather-app) project from
[roadmap.sh](https://roadmap.sh).

## Features

- Search any location (city name, coordinates, airport codes, ...)
- Current weather: temperature, feels-like, wind, humidity, precipitation and
  condition icon
- Hourly timeline covering the previous and next 24 hours, with day-boundary
  labels rendered in the location's local time
- Browser geolocation as a one-click shortcut (silently skips if denied)
- Loading, error and empty states; retry and refresh without losing data
- Responsive layout, keyboard accessible, follows ARIA conventions
- API key kept server-side behind a small Express proxy — never exposed to the
  browser

## Getting started

### Prerequisites

- Node.js 20+
- A free [Visual Crossing API key](https://www.visualcrossing.com/weather-api)

### Installation

```bash
# 1. Clone and install dependencies
git clone <repo-url>
cd roadmapsh-weatherwebapp
npm install

# 2. Configure the environment
cp .env.example .env
# Set VC_API_KEY=<your visual crossing key>
```

### Run

```bash
npm run dev     # start the dev server (Vite + Express) at http://localhost:5173
npm run start   # production server (serves static dist/)
```

> [!NOTE]
> No API key? The app still runs — you'll get a clear "weather service is not
> configured" message instead of weather data. The test suite is stubbed and
> runs without a key.

## Scripts

| Command             | Description                                  |
| ------------------- | -------------------------------------------- |
| `npm run dev`       | Start the dev server with hot reload         |
| `npm run build`     | Build the production bundle into `dist/`     |
| `npm run start`     | Serve the production build (Express)         |
| `npm run test`      | Run the test suite once (Vitest)             |
| `npm run test:watch`| Run tests in watch mode                      |
| `npm run lint`      | Lint the codebase (ESLint)                   |
| `npm run typecheck` | Type-check client and server projects        |

## Project structure

```
├── server/          # Express server: weather proxy router, SPA serving
├── src/
│   ├── api/         # Fetch wrapper, typed errors, response validation
│   ├── components/  # Presentational UI components (BEM + a11y)
│   ├── hooks/       # useWeather state machine, useGeolocation
│   ├── lib/         # Raw/domain types, pure transform + format helpers
│   └── main.tsx     # App entry point
└── index.html       # SPA shell
```

## How it works

```
Browser → /api/weather?location=… → Express proxy → Visual Crossing
               ↑
              key lives here, never in the browser

raw JSON → weatherClient (fetch + validate) → transform (raw → domain model)
         → useWeather (status state machine) → presentational components
```

The proxy hides the API key, normalizes upstream error codes, and requests a
±24h window (`unitGroup=metric&include=hours,current&iconSet=icons2`). On the
client, a pure transform flattens the API's `days[].hours[]` structure into a
clean hourly timeline and picks the current conditions. UI state is modeled as
a small state machine (`idle → loading → success | error`) with stale-response
guards and request cancellation via `AbortController`.

See [`LEARN.md`](./LEARN.md) for a detailed code walkthrough and the lessons
learned (including two real bugs: an invalid `timezone=Z` echoed by the API,
and an icon-vocabulary mismatch with the Visual Crossing `icons1`/`icons2`
sets).

## Tech stack

- **Frontend:** React 18, TypeScript, Vite 6, plain CSS custom properties
- **Backend:** Express 5, `tsx`, `dotenv`
- **Icons:** `lucide-react` (tree-shakable)
- **Testing:** Vitest, React Testing Library, Supertest, jsdom
- **Linting:** ESLint 9 + typescript-eslint

## Project

Built as part of the [roadmap.sh backend/frontend projects](https://roadmap.sh):
[Weather App](https://roadmap.sh/projects/weather-app).
