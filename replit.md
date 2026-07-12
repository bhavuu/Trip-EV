# Volt Route

An EV road-trip planner: pick your car and destination, and it auto-detects your location and computes the fastest charging itinerary (which stations, how long to charge, arrival battery %) so you don't have to do the range math yourself.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/ev-trip-planner run dev` — run the frontend
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required secret: `OPEN_CHARGE_MAP_API_KEY` — free key from https://openchargemap.org/site/develop/api; the API returns 403 on every request without one (light/community usage is still free, but a key is now mandatory)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM (not currently used — no persisted trip data yet; vehicle catalog is static)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Frontend: React + Vite, `react-leaflet` + OpenStreetMap tiles for the route map

## Where things live

- `artifacts/api-server/src/lib/vehicles.ts` — static EV catalog (specs + estimated range)
- `artifacts/api-server/src/lib/geocode.ts` — Nominatim (OSM) geocoding/reverse-geocoding
- `artifacts/api-server/src/lib/routing.ts` — OSRM public demo server for driving routes
- `artifacts/api-server/src/lib/chargingStations.ts` — Open Charge Map station lookup
- `artifacts/api-server/src/lib/tripPlanner.ts` — core greedy charging-stop algorithm
- `artifacts/ev-trip-planner/` — frontend

## Architecture decisions

- Trip planning uses three free, keyless-or-low-key public APIs with no paid billing: Nominatim (geocoding), OSRM public demo server (routing), Open Charge Map (station data). None have an uptime SLA — acceptable for MVP, revisit if reliability becomes an issue.
- Live charger queue length is not available from any free API and is never fabricated. Only real fields are surfaced: connector count, operational status, and power rating. The UI discloses this limitation instead of inventing a queue number.
- Vehicle catalog is static reference data in code (not DB-backed) since it changes rarely and there's no user-editable vehicle data yet.
- Charging-stop algorithm: greedy — deplete battery to a reserve buffer (default 15%), find the best real station near that point on the route (weighted toward higher charge power over shortest detour), charge to a target % (default 80%, or more if needed to finish the trip), repeat. Charge time uses a simplified two-stage taper (full speed to 50%, slower 50-80%, slow above 80%) rather than a flat rate.

## Product

- Single-page flow: enter car + destination (current location auto-detected via browser geolocation), get back a full itinerary — route map, trip totals (distance/driving/charging time), and an ordered list of charging stops with real station data.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Open Charge Map requires an API key (`x-api-key` header or `key` query param) for all requests as of mid-2026 — unauthenticated calls return 403. Previously it allowed light anonymous usage.
- Nominatim requires a descriptive `User-Agent` header and respects a low request rate (~1/sec) per their usage policy — don't remove the header or hammer it in a tight loop.
- OSRM's public demo router (router.project-osrm.org) has no SLA; if routing becomes flaky, consider self-hosting OSRM or switching providers.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
