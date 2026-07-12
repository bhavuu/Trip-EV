import { logger } from "./logger";

/**
 * Driving directions via the public OSRM demo routing server. This is a free
 * public instance with no API key -- suitable for a first build, but it has
 * no uptime SLA.
 */

const OSRM_BASE_URL = "https://router.project-osrm.org";

export interface RoutePoint {
  lat: number;
  lng: number;
}

export interface RouteSamplePoint extends RoutePoint {
  /** Cumulative driving distance from the route start, in km. */
  distanceFromStartKm: number;
}

export interface DrivingRoute {
  distanceKm: number;
  durationMinutes: number;
  polyline: RoutePoint[];
  /** Points sampled at roughly even distance intervals along the route, with cumulative distance. */
  samples: RouteSamplePoint[];
}

export class UpstreamRoutingError extends Error {}

interface OsrmResponse {
  code: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry: { coordinates: [number, number][] };
  }>;
}

function haversineKm(a: RoutePoint, b: RoutePoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Resample a polyline into points spaced roughly `stepKm` apart, tracking cumulative distance. */
function resample(polyline: RoutePoint[], stepKm: number): RouteSamplePoint[] {
  if (polyline.length === 0) return [];

  const samples: RouteSamplePoint[] = [
    { ...polyline[0]!, distanceFromStartKm: 0 },
  ];
  let cumulative = 0;
  let distanceSinceLastSample = 0;

  for (let i = 1; i < polyline.length; i++) {
    const prev = polyline[i - 1]!;
    const curr = polyline[i]!;
    const segmentKm = haversineKm(prev, curr);
    cumulative += segmentKm;
    distanceSinceLastSample += segmentKm;

    if (distanceSinceLastSample >= stepKm || i === polyline.length - 1) {
      samples.push({ ...curr, distanceFromStartKm: cumulative });
      distanceSinceLastSample = 0;
    }
  }

  return samples;
}

export async function getDrivingRoute(
  start: RoutePoint,
  destination: RoutePoint,
): Promise<DrivingRoute> {
  const coords = `${start.lng},${start.lat};${destination.lng},${destination.lat}`;
  const url = new URL(`${OSRM_BASE_URL}/route/v1/driving/${coords}`);
  url.searchParams.set("overview", "full");
  url.searchParams.set("geometries", "geojson");

  let response: Response;
  try {
    response = await fetch(url);
  } catch (err) {
    logger.error({ err }, "Failed to reach routing service");
    throw new UpstreamRoutingError("Failed to reach routing service");
  }

  if (!response.ok) {
    logger.error({ status: response.status }, "Routing service returned an error");
    throw new UpstreamRoutingError(
      `Routing service returned status ${response.status}`,
    );
  }

  const data = (await response.json()) as OsrmResponse;
  const route = data.routes?.[0];
  if (data.code !== "Ok" || !route) {
    throw new UpstreamRoutingError(
      `Routing service could not find a route (code: ${data.code})`,
    );
  }

  const polyline: RoutePoint[] = route.geometry.coordinates.map(([lng, lat]) => ({
    lat,
    lng,
  }));

  return {
    distanceKm: route.distance / 1000,
    durationMinutes: route.duration / 60,
    polyline,
    samples: resample(polyline, 5),
  };
}
