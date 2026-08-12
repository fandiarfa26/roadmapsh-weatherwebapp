# LEARN.md

What this project is, how its code flows, and what you can learn from it.
A weather web app: search any location, see current conditions plus an hourly
outlook for the previous and next 24 hours.

Stack: Vite 6 · React 18 · TypeScript 5.8 · Express 5 · Vitest + React Testing
Library + Supertest · ESLint 9 · plain CSS · `lucide-react`.

---

## 1. High-level architecture

```
Browser (React SPA)
  │  fetch("/api/weather?location=London")
  ▼
Express server (server/index.ts)
  │  createWeatherRouter()  ← API key lives here, never in the browser
  ▼
Visual Crossing Timeline API  →  raw JSON
  ▼
weatherClient.ts  (fetch + validate HTTP)
  ▼
transform.ts      (raw JSON → clean domain model, pure function)
  ▼
useWeather.ts     (state machine: idle → loading → success | error)
  ▼
App.tsx → presentational components → DOM
```

Key idea: the **browser never talks to Visual Crossing directly**. A tiny
Express server proxies the request, holds the API key in `.env`, and normalizes
error status codes. The client code never sees the key.

---

## 2. Flow, step by step

1. **Boot** — `main.tsx` mounts `<App />` inside `<StrictMode>` and imports the
   global stylesheet. `index.html` is a bare shell with a single `#root` div.

2. **Idle** — `useWeather()` starts with `status: 'idle'`. `App` renders the
   `EmptyState` ("Search for a location…") and no weather UI.

3. **Geolocation** — `useGeolocation` runs only while `enabled` (status is
   `idle`) and only **once** (`startedRef` guard). If the browser permits it,
   it calls `search(lat,lon)` with coordinates, which Visual Crossing resolves
   to a place. Denied/unavailable is silent — the user can just type a city.

4. **Search / load** — `useWeather.load()`:
   - trims the input; does nothing on empty (prevents useless requests),
   - bumps a `requestId` and **aborts any in-flight request**,
   - flips state to `loading`,
   - calls `fetchWeather()` then `transformWeatherResponse()`,
   - only commits the result if `requestIdRef.current === requestId`
     (protects against a stale slow response overwriting a newer search).

5. **Fetch** — `weatherClient.fetchWeather()` builds
   `/api/weather?location=...`, maps HTTP statuses to typed
   `WeatherRequestError`s (`not_found`, `unconfigured`, `unavailable`, …), and
   does a shape check (`isRawWeatherResponse`) before returning.

6. **Proxy** — the Express router builds the upstream Visual Crossing URL
   (`unitGroup=metric&include=hours,current&iconSet=icons2`, a ±24h window in
   epoch seconds, **no `timezone` param** — see §5) and translates upstream
   failures: missing location → 400, no key → 503, unknown place → 404,
   unreachable/5xx → 502, otherwise passes the JSON straight through.

7. **Transform** — `transformWeatherResponse()` (pure, deterministic) flattens
   `days[].hours[]` into one sorted `hourly` array, keeps only the ±24h window,
   picks the "current" hour (latest at-or-before now), and maps
   `currentConditions` (falling back to the current hour). Out comes a clean
   `LocationWeather` the UI can trust.

8. **Render** — `App` switches on `state.status`:
   `idle → EmptyState`, `loading → LoadingState`, `error → ErrorState`,
   `success → CurrentWeather + HourlyTimeline`. A successful page also shows a
   `RefreshButton`; refresh re-runs the last search **without** blanking the
   screen (`refreshing: true` instead of `loading`).

9. **Errors** — three layers of message mapping: the server's HTTP codes, then
   `weatherClient`'s typed errors, then `useWeather.toUserMessage()` which maps
   known error classes to human text and anything else to a generic network
   message. Two classes are checked specially:
   `WeatherRequestError.userMessage` and `InvalidWeatherResponseError.message`.

---

## 3. Code tour — what each file teaches

### `src/lib/weatherTypes.ts`
Two type families that never mix:
- `Raw*` types (`RawHour`, `RawDay`, `RawWeatherResponse`) model the **API
  payload as-is**, all fields optional — because the API can drop fields.
- `CurrentWeather`, `HourlyWeather`, `LocationWeather` are the **clean domain
  model** the UI consumes (required fields, no nulls).
Learn: define a boundary between "external, untrusted shape" and "internal,
guaranteed shape". Transform only between the two.

### `src/lib/transform.ts`
A **pure function**: `(raw, nowEpoch = Date.now()/1000) => LocationWeather`.
- `nowEpoch` is injectable → tests pass a fixed "now" and stay deterministic.
- Throws `InvalidWeatherResponseError` for structurally bad data instead of
  returning garbage.
- `pickNumber(...values)` grabs the first usable number — a nice pattern for
  "try these fallbacks in order".
- `resolvePrecipProbability`: `precipprob` is forecast-only; for past hours it
  infers 0% / 100% from `precip`. Handles API quirks instead of trusting them.
- Day boundaries are computed in the **location's** timezone (see §5).

### `src/lib/format.ts`
Pure display helpers: temperature "21°", wind "14 km/h", percent "65%".
- `formatTimeLabel` / `formatDayLabel` use `Intl.DateTimeFormat` with a
  specific IANA `timeZone`, so a 12:00 UTC hour renders "08:00" in New York.
- `resolveTimeZone` validates the timezone string and falls back to `UTC` —
  added because the API once returned `"Z"`, which `Intl` rejects (see §5).

### `src/api/weatherClient.ts`
The only place that talks to the network from the browser.
- A `WeatherRequestError` **class with a `userMessage` getter**: errors carry a
  machine `code` *and* render-ready copy. UI logic never switches on strings.
- `fetch` is wrapped so network throws become `WeatherRequestError('network')`
  instead of raw `TypeError`s; `AbortError` is re-thrown untouched so callers
  can distinguish "cancelled" from "failed".
- `isRawWeatherResponse` is a TypeScript **type guard** (`value is RawWeatherResponse`).

### `src/hooks/useWeather.ts`
The heart of the UI. Learn these React patterns:
- **State machine over booleans** — one `status` field
  (`idle|loading|success|error`) instead of `isLoading && isError && ...`.
- **Stale-response guard** — `requestIdRef` increments per request; async
  results are discarded if their id is no longer current.
- **Cancellation** — `AbortController` aborts the previous request when a new
  one starts; `AbortError` is swallowed silently.
- **`useCallback` with `[]` deps** — `load` is stable; `search`/`refresh`/
  `retry` derive from it, so `SearchForm`/`RefreshButton` don't re-render.
- **`lastLocationRef`** — `refresh`/`retry` reuse the last searched location
  without adding it to state.
- **Refresh vs load** — refresh keeps old data on screen and sets
  `refreshing`, errors during refresh show a status line instead of nuking the page.

### `src/hooks/useGeolocation.ts`
- **Once-only effect** — `startedRef` ensures the browser permission prompt
  fires exactly once, even if `enabled` flaps.
- **Ref mirror for callbacks** — `onCoordinatesRef` is kept in sync via an
  effect, so the long-lived effect always calls the latest handler without
  re-running itself.

### `src/components/*`
All **presentational**: they receive data via props and never fetch.
- `App.tsx` renders different components per status — the "switch on state"
  pattern.
- `CurrentWeather` uses a `<dl>` for the wind/rain/feels-like/humidity pairs
  (semantic definition list).
- `HourlyTimeline` uses an `<ol>` with `aria-current="time"` on the "Now" item;
  `isFirstHourOfDay` inserts a day label at midnight transitions.
- `SearchForm` is a **controlled form** (`value` + `onChange`), validates on
  submit, uses `aria-invalid`/`aria-describedby`/`role="alert"`, and disables
  the button while loading. `noValidate` + manual validation avoids relying on
  native browser bubbles.
- `LoadingState`/`EmptyState` use `role="status"`; `ErrorState` uses
  `role="alert"` with a retry button.
- `WeatherIcon` maps the API's `icon` id → a `lucide-react` component
  (tree-shakable SVG). Accessibility comes free-ish: passing `role="img"` +
  `aria-label` stops Lucide from adding `aria-hidden`. Unknown ids fall back
  to `cloudy`.

### `server/index.ts` + `server/weatherRouter.ts`
- **Dev vs prod** — in dev, Vite's middleware serves the SPA with HMR; in
  prod, static `dist/` plus an SPA fallback to `index.html`. The API router is
  mounted **before** the SPA middleware so `/api/*` never falls through to
  `index.html`.
- **API key hygiene** — key read from `process.env` *inside the router via a
  getter* (`apiKey: () => process.env.VC_API_KEY`). Tests inject a fake getter
  → no key needed in CI.
- **Dependency injection** — `createWeatherRouter(deps)` takes its only
  dependency as an argument, making the router trivially testable with
  Supertest + a stubbed global `fetch`.
- Error mapping keeps the upstream's statuses out of the browser.

### `src/styles.css`
- **CSS custom properties** as a design-token layer (`--color-*`,
  `--space-*`, `--radius-*`, `--shadow`).
- **BEM-ish class names** (`current-weather__icon`, `timeline__item--current`).
- Responsive via media queries; `color-scheme: light` hints the native UI.

---

## 4. Learning points (condensed)

**React / state**
1. Model UI state as a state machine (`status`) — not a pile of booleans.
2. Guard stale async results with a monotonically increasing request id.
3. Cancel in-flight requests with `AbortController`; swallow `AbortError`.
4. Keep long-lived effects / callbacks fresh with refs (callback mirror,
   once-only guards). Be deliberate about StrictMode double-effects.
5. Split "load", "refresh", and "retry" so refresh never blanks existing data.

**Architecture**
6. Separate layers: `api` (transport) → `transform` (purify) → `hook`
   (state) → `component` (render). Each is independently testable.
7. Model the external API shape with optional-field `Raw*` types; produce a
   strict internal domain model. Transform only between the two.
8. Keep transform/format **pure** and inject "now" for deterministic tests.
9. Type errors as classes with a `code` and a `userMessage`; map unknown
   errors to a generic message at one choke point, not in every component.
10. Hide third-party API keys behind your own server proxy; normalize status
    codes and validate responses at the edge, not in components.

**Timezones / dates**
11. Render instants in the **location's** IANA timezone via
    `Intl.DateTimeFormat`, never the user's or server's zone.
12. Validate timezone strings (`resolveTimeZone`). Lesson from a real bug:
    Visual Crossing echoes `timezone=Z` back, and `Intl` throws
    `RangeError: Invalid time zone specified: Z` — which surfaced as a
    confusing "check your connection" message because an untyped exception
    fell through to the generic handler.

**External API contracts**
13. Verify your vocabulary against the provider's docs. The app drew
    "thunderstorm" icons the API never returns (real ids: `thunder-rain`,
    `thunder-showers-day|night`) and never asked for them (`iconSet=icons2`).
    Fix: request the right param + a coverage test asserting every possible
    id maps to a real (non-fallback) icon.
14. Use a tree-shakable icon library (`lucide-react`) instead of hand-drawn
    SVGs: less code, consistent stroke, `currentColor` theming, and
    accessibility handled via `role="img"` + `aria-label`.

**Accessibility / semantics**
15. `role="status"` for live non-critical updates, `role="alert"` for errors,
    `aria-current` for "now", `<dl>` for key/value pairs, controlled form
    errors wired with `aria-invalid` + `aria-describedby`.

**Tooling / tests**
16. Test in layers: pure functions (Vitest), API layer (stubbed `fetch`),
    components (RTL: render → query by role → interact via user-event),
    server routes (Supertest against an Express app with the network stubbed).
17. Stub external boundaries (`fetch`) so tests pass with or without a real
    `.env` — a test asserting "no API key ⇒ 503" broke the moment `.env`
    gained a key (fix: stub the network and assert the proxy response
    regardless).
18. Scripts: `npm run dev` (Vite + Express), `test`, `test:watch`,
    `typecheck` (two tsconfigs), `lint`, `build`, `start` (prod).

---

## 5. Two real bugs worth remembering

**Bug 1 — "Unable to load weather data" on every search.**
The proxy sent `timezone=Z` upstream; Visual Crossing echoed `"timezone":"Z"`,
and `Intl.DateTimeFormat({ timeZone: 'Z' })` throws a `RangeError`. The
transform threw an *untyped* error, so `useWeather` fell through to the generic
network message even though the API was healthy.
Fixes: (a) stop sending `timezone=Z` so the API returns the location's real
IANA timezone (labels now render in local time), (b) `resolveTimeZone()`
validates and falls back to `UTC`, (c) regression tests for `"Z"`, missing,
and bogus timezones.

**Bug 2 — icons were "wrong" / generic.**
The hand-drawn map had keys the API never returns (`thunderstorm`, `sleet`,
`hail`, `rain-snow`) and missed the real `thunder-*` ids; on top of that the
app never requested the expanded icon set, so showers/thunder were collapsed
into the 9 broad `icons1` values anyway.
Fixes: request `iconSet=icons2`, map all 16 possible ids to `lucide-react`
components, delete dead keys, and add a coverage test that fails if any
possible id stops resolving.

Lesson: **the API response is the contract — verify it empirically (a smoke
script that hits the real endpoint) and encode it in tests.**

---

## 6. Suggested next exercises

- Add a 7-day forecast section (the API already returns `days[]` with
  `tempmax`/`tempmin`).
- Cache responses in `localStorage` (TTL) to respect free-tier query limits.
- Debounce the search input to prevent redundant requests.
- Add a dark theme by swapping the CSS custom-property values.
- Add an "as of HH:mm" note plus an automatic refresh interval.
