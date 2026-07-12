---
name: Free mapping/EV-charging API gotchas
description: Constraints for using Nominatim, OSRM public demo, and Open Charge Map without paid keys.
---

- **Open Charge Map** (`api.openchargemap.io`) requires an API key for every request as of mid-2026 — unauthenticated calls return `403` with body "You must specify an API key...". Registration is free at https://openchargemap.org/site/develop/api. There is no Replit integration/connector for it; request it via `requestSecrets` as `OPEN_CHARGE_MAP_API_KEY` and pass it as `key` query param or `x-api-key` header.
  **Why:** Previously allowed light anonymous usage; policy changed. A trip-planning-style algorithm that retries station lookup at every route sample point will spam this error very fast (dozens of calls per second) if not caught — treat a 403 here as "missing key," not "no stations found."
- **Nominatim** (OSM geocoding) has no key but requires a descriptive `User-Agent` header and expects ~1 req/sec; don't hammer it in a loop.
- **OSRM public demo server** (`router.project-osrm.org`) is free/keyless for driving routes but has no uptime SLA — fine for MVP, not for production-scale reliability.
