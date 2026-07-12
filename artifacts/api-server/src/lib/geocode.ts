import { logger } from "./logger";

/**
 * Geocoding via the public Nominatim (OpenStreetMap) API. Nominatim's usage
 * policy requires a descriptive User-Agent and a low request rate -- there is
 * no API key, this is a free public service.
 */

const NOMINATIM_BASE_URL = "https://nominatim.openstreetmap.org";
const USER_AGENT = "VoltRouteEVTripPlanner/1.0 (contact: support@voltroute.app)";

export interface GeocodePlace {
  label: string;
  lat: number;
  lng: number;
}

interface NominatimResult {
  display_name: string;
  lat: string;
  lon: string;
}

export class UpstreamGeocodeError extends Error {}

export async function searchPlaces(query: string): Promise<GeocodePlace[]> {
  const url = new URL(`${NOMINATIM_BASE_URL}/search`);
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "5");
  url.searchParams.set("addressdetails", "0");

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
  } catch (err) {
    logger.error({ err }, "Failed to reach geocoding service");
    throw new UpstreamGeocodeError("Failed to reach geocoding service");
  }

  if (!response.ok) {
    logger.error({ status: response.status }, "Geocoding service returned an error");
    throw new UpstreamGeocodeError(
      `Geocoding service returned status ${response.status}`,
    );
  }

  const results = (await response.json()) as NominatimResult[];
  return results.map((r) => ({
    label: r.display_name,
    lat: parseFloat(r.lat),
    lng: parseFloat(r.lon),
  }));
}

export async function reverseGeocodePlace(
  lat: number,
  lng: number,
): Promise<GeocodePlace> {
  const url = new URL(`${NOMINATIM_BASE_URL}/reverse`);
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));
  url.searchParams.set("format", "jsonv2");

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });
  } catch (err) {
    logger.error({ err }, "Failed to reach reverse geocoding service");
    throw new UpstreamGeocodeError("Failed to reach geocoding service");
  }

  if (!response.ok) {
    logger.error(
      { status: response.status },
      "Reverse geocoding service returned an error",
    );
    throw new UpstreamGeocodeError(
      `Reverse geocoding service returned status ${response.status}`,
    );
  }

  const result = (await response.json()) as NominatimResult;
  return {
    label: result.display_name,
    lat: parseFloat(result.lat),
    lng: parseFloat(result.lon),
  };
}
