import { logger } from "./logger";
import type { RoutePoint } from "./routing";

/**
 * EV charging station lookup via the public Open Charge Map API. This is a
 * free public dataset with no API key required for light usage. Note that it
 * exposes static station metadata (location, connectors, power, reported
 * operational status) -- it does NOT expose live queue length or real-time
 * stall availability, so we never fabricate those numbers.
 */

const OPEN_CHARGE_MAP_BASE_URL = "https://api.openchargemap.io/v3/poi";

export interface ChargingStation {
  id: number;
  name: string;
  address: string;
  lat: number;
  lng: number;
  /** Highest-power connection reported at this station, in kW. */
  maxPowerKw: number;
  connectorTypes: string[];
  numberOfConnectors: number;
  operationalStatus: string;
}

export class UpstreamChargingStationError extends Error {}

interface OcmConnection {
  PowerKW?: number | null;
  ConnectionType?: { Title?: string } | null;
  StatusType?: { IsOperational?: boolean | null; Title?: string } | null;
  Quantity?: number | null;
}

interface OcmPoi {
  ID: number;
  AddressInfo?: {
    Title?: string;
    AddressLine1?: string;
    Town?: string;
    StateOrProvince?: string;
    Latitude: number;
    Longitude: number;
  };
  Connections?: OcmConnection[];
  StatusType?: { IsOperational?: boolean | null; Title?: string } | null;
}

function normalizeStation(poi: OcmPoi): ChargingStation | undefined {
  const info = poi.AddressInfo;
  if (!info) return undefined;

  const connections = poi.Connections ?? [];
  const maxPowerKw = connections.reduce(
    (max, c) => Math.max(max, c.PowerKW ?? 0),
    0,
  );
  const connectorTypes = Array.from(
    new Set(
      connections
        .map((c) => c.ConnectionType?.Title)
        .filter((t): t is string => Boolean(t)),
    ),
  );
  const numberOfConnectors = connections.reduce(
    (sum, c) => sum + (c.Quantity ?? 1),
    0,
  );

  const stationLevelStatus = poi.StatusType?.Title;
  const anyConnectorOperational = connections.some(
    (c) => c.StatusType?.IsOperational !== false,
  );
  const operationalStatus =
    stationLevelStatus ??
    (connections.length === 0
      ? "Unknown"
      : anyConnectorOperational
        ? "Operational"
        : "Reported non-operational");

  const addressParts = [
    info.AddressLine1,
    info.Town,
    info.StateOrProvince,
  ].filter(Boolean);

  return {
    id: poi.ID,
    name: info.Title ?? "Charging station",
    address: addressParts.join(", ") || "Address unavailable",
    lat: info.Latitude,
    lng: info.Longitude,
    maxPowerKw: maxPowerKw > 0 ? maxPowerKw : 50,
    connectorTypes: connectorTypes.length > 0 ? connectorTypes : ["Unknown"],
    numberOfConnectors: numberOfConnectors > 0 ? numberOfConnectors : 1,
    operationalStatus,
  };
}

/** Find DC fast-charging stations within `radiusKm` of a point along the route. */
export async function findStationsNear(
  point: RoutePoint,
  radiusKm: number,
): Promise<ChargingStation[]> {
  const url = new URL(OPEN_CHARGE_MAP_BASE_URL);
  url.searchParams.set("output", "json");
  url.searchParams.set("latitude", String(point.lat));
  url.searchParams.set("longitude", String(point.lng));
  url.searchParams.set("distance", String(radiusKm));
  url.searchParams.set("distanceunit", "KM");
  url.searchParams.set("maxresults", "20");
  url.searchParams.set("compact", "true");
  url.searchParams.set("verbose", "false");
  // Level 3 = DC fast charging -- what a long-trip stop actually needs.
  url.searchParams.set("levelid", "3");
  if (process.env.OPEN_CHARGE_MAP_API_KEY) {
    url.searchParams.set("key", process.env.OPEN_CHARGE_MAP_API_KEY);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
    });
  } catch (err) {
    logger.error({ err }, "Failed to reach charging station service");
    throw new UpstreamChargingStationError(
      "Failed to reach charging station service",
    );
  }

  if (!response.ok) {
    logger.error(
      { status: response.status },
      "Charging station service returned an error",
    );
    throw new UpstreamChargingStationError(
      `Charging station service returned status ${response.status}`,
    );
  }

  const pois = (await response.json()) as OcmPoi[];
  const stations: ChargingStation[] = [];
  for (const poi of pois) {
    const station = normalizeStation(poi);
    if (station) stations.push(station);
  }
  return stations;
}
