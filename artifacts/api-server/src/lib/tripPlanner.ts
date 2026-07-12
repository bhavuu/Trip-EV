import { logger } from "./logger";
import type { VehicleSpec } from "./vehicles";
import { estimatedRangeKm } from "./vehicles";
import { getDrivingRoute, type RoutePoint } from "./routing";
import { findStationsNear, type ChargingStation } from "./chargingStations";

export interface TripChargingStop {
  sequenceNumber: number;
  stationName: string;
  address: string;
  lat: number;
  lng: number;
  distanceFromStartKm: number;
  distanceFromRouteKm: number;
  arrivalBatteryPercent: number;
  departBatteryPercent: number;
  chargeDurationMinutes: number;
  powerKw: number;
  connectorTypes: string[];
  numberOfConnectors: number;
  operationalStatus: string;
  source: string;
}

export interface TripPlanResult {
  totalDistanceKm: number;
  totalDrivingMinutes: number;
  totalChargingMinutes: number;
  totalTripMinutes: number;
  numberOfChargingStops: number;
  startBatteryPercent: number;
  arrivalBatteryPercent: number;
  routePolyline: RoutePoint[];
  chargingStops: TripChargingStop[];
  warnings: string[];
}

export interface TripPlanRequest {
  vehicle: VehicleSpec;
  start: RoutePoint;
  destination: RoutePoint;
  startBatteryPercent: number;
  reserveBufferPercent: number;
  targetChargePercent: number;
}

const STATION_SEARCH_RADIUS_KM = 15;
// Cannot compatibly serve a leg longer than this even fully charged +
// vehicle can't accept charge below this floor safely on the road; used to
// bail out with a warning instead of looping forever.
const MIN_USEFUL_LEG_KM = 5;

/**
 * Very small model of DC fast-charge power tapering with state of charge.
 * Below 50% batteries generally accept close to peak power; the rate falls
 * off from 50-80%, and drops sharply above 80%. This is intentionally simple
 * -- a real vehicle's charging curve depends on temperature and battery
 * chemistry -- but it captures the well-known "fast to 80%, slow past that"
 * shape so charge time estimates are realistic rather than linear.
 */
function averageChargeRateKw(
  fromPercent: number,
  toPercent: number,
  peakKw: number,
): number {
  const segments: Array<{ from: number; to: number; fraction: number }> = [
    { from: 0, to: 50, fraction: 1.0 },
    { from: 50, to: 80, fraction: 0.7 },
    { from: 80, to: 100, fraction: 0.35 },
  ];

  let weightedKwSum = 0;
  let totalPercent = 0;

  for (const seg of segments) {
    const overlapFrom = Math.max(fromPercent, seg.from);
    const overlapTo = Math.min(toPercent, seg.to);
    const overlapPercent = overlapTo - overlapFrom;
    if (overlapPercent > 0) {
      weightedKwSum += overlapPercent * peakKw * seg.fraction;
      totalPercent += overlapPercent;
    }
  }

  if (totalPercent <= 0) return peakKw * 0.5;
  return weightedKwSum / totalPercent;
}

function chargeDurationMinutes(
  fromPercent: number,
  toPercent: number,
  vehicle: VehicleSpec,
  stationMaxKw: number,
): number {
  if (toPercent <= fromPercent) return 0;
  const peakKw = Math.min(vehicle.maxDcChargeKw, stationMaxKw);
  const avgKw = averageChargeRateKw(fromPercent, toPercent, peakKw);
  const energyNeededKwh =
    ((toPercent - fromPercent) / 100) * vehicle.usableBatteryCapacityKwh;
  const hours = energyNeededKwh / avgKw;
  return hours * 60;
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

async function pickBestStationNear(
  point: RoutePoint,
): Promise<{ station: ChargingStation; detourKm: number } | undefined> {
  let stations: ChargingStation[] = [];
  try {
    stations = await findStationsNear(point, STATION_SEARCH_RADIUS_KM);
  } catch (err) {
    logger.warn({ err }, "Charging station lookup failed for a route point");
    return undefined;
  }

  if (stations.length === 0) return undefined;

  const scored = stations
    .map((station) => ({
      station,
      detourKm: haversineKm(point, { lat: station.lat, lng: station.lng }),
    }))
    // Prefer stations with real fast-charge power and short detours -- power
    // matters more than a marginally shorter detour since it dominates trip time.
    .sort((a, b) => {
      const powerScore = b.station.maxPowerKw - a.station.maxPowerKw;
      if (Math.abs(powerScore) > 20) return powerScore;
      return a.detourKm - b.detourKm;
    });

  return scored[0];
}

export async function planTrip(
  request: TripPlanRequest,
): Promise<TripPlanResult> {
  const { vehicle, start, destination, reserveBufferPercent, targetChargePercent } =
    request;
  const warnings: string[] = [];

  const route = await getDrivingRoute(start, destination);
  const fullRangeKm = estimatedRangeKm(vehicle);

  let batteryPercent = request.startBatteryPercent;
  let lastStopDistanceKm = 0;
  let totalChargingMinutes = 0;
  const chargingStops: TripChargingStop[] = [];

  const samples = route.samples;
  const totalDistanceKm = route.distanceKm;

  let i = 0;
  while (i < samples.length) {
    const sample = samples[i]!;
    const legDistanceKm = sample.distanceFromStartKm - lastStopDistanceKm;
    const legEnergyPercent = (legDistanceKm / fullRangeKm) * 100;
    const projectedBattery = batteryPercent - legEnergyPercent;

    const isFinalPoint = i === samples.length - 1;

    if (isFinalPoint && projectedBattery >= reserveBufferPercent) {
      // We can make it the rest of the way without another stop.
      batteryPercent = projectedBattery;
      lastStopDistanceKm = sample.distanceFromStartKm;
      break;
    }

    if (projectedBattery < reserveBufferPercent) {
      // Need to charge before this point. Walk back to find the furthest
      // sample we can still reach while staying at/above the reserve buffer.
      let chargeAtIndex = i;
      for (let j = i; j > 0; j--) {
        const candidate = samples[j]!;
        const candidateLegKm = candidate.distanceFromStartKm - lastStopDistanceKm;
        const candidateBattery =
          batteryPercent - (candidateLegKm / fullRangeKm) * 100;
        if (candidateBattery >= reserveBufferPercent) {
          chargeAtIndex = j;
          break;
        }
        if (j === 1) chargeAtIndex = 0;
      }

      const chargePoint = samples[chargeAtIndex]!;
      const legKmToChargePoint =
        chargePoint.distanceFromStartKm - lastStopDistanceKm;

      if (legKmToChargePoint < MIN_USEFUL_LEG_KM && chargingStops.length > 0) {
        // Avoid pointless back-to-back stops; push forward instead.
        i++;
        continue;
      }

      const arrivalBattery =
        batteryPercent - (legKmToChargePoint / fullRangeKm) * 100;

      const best = await pickBestStationNear(chargePoint);
      if (!best) {
        warnings.push(
          `No charging station found within ${STATION_SEARCH_RADIUS_KM} km of the route near ${Math.round(
            chargePoint.distanceFromStartKm,
          )} km from the start. The plan may not be reachable as charted -- consider a longer detour or an earlier partial charge.`,
        );
        // Keep going with the projection so the rest of the plan still renders,
        // but do not silently invent a station.
        batteryPercent = Math.max(arrivalBattery, 0);
        lastStopDistanceKm = chargePoint.distanceFromStartKm;
        i = chargeAtIndex + 1;
        if (i <= chargeAtIndex) i = chargeAtIndex + 1;
        continue;
      }

      const remainingDistanceKm = totalDistanceKm - chargePoint.distanceFromStartKm;
      const remainingRangeNeededPercent = Math.min(
        targetChargePercent,
        Math.max(
          reserveBufferPercent,
          (remainingDistanceKm / fullRangeKm) * 100 + reserveBufferPercent,
        ),
      );
      const departBattery = Math.min(100, remainingRangeNeededPercent);

      const durationMinutes = chargeDurationMinutes(
        Math.max(arrivalBattery, 0),
        departBattery,
        vehicle,
        best.station.maxPowerKw,
      );

      chargingStops.push({
        sequenceNumber: chargingStops.length + 1,
        stationName: best.station.name,
        address: best.station.address,
        lat: best.station.lat,
        lng: best.station.lng,
        distanceFromStartKm: Math.round(chargePoint.distanceFromStartKm * 10) / 10,
        distanceFromRouteKm: Math.round(best.detourKm * 10) / 10,
        arrivalBatteryPercent: Math.round(Math.max(arrivalBattery, 0)),
        departBatteryPercent: Math.round(departBattery),
        chargeDurationMinutes: Math.round(durationMinutes),
        powerKw: Math.min(vehicle.maxDcChargeKw, best.station.maxPowerKw),
        connectorTypes: best.station.connectorTypes,
        numberOfConnectors: best.station.numberOfConnectors,
        operationalStatus: best.station.operationalStatus,
        source: "Open Charge Map",
      });

      totalChargingMinutes += durationMinutes;
      batteryPercent = departBattery;
      lastStopDistanceKm = chargePoint.distanceFromStartKm;
      i = chargeAtIndex + 1;
      continue;
    }

    batteryPercent = projectedBattery;
    lastStopDistanceKm = sample.distanceFromStartKm;
    i++;
  }

  return {
    totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
    totalDrivingMinutes: Math.round(route.durationMinutes),
    totalChargingMinutes: Math.round(totalChargingMinutes),
    totalTripMinutes: Math.round(route.durationMinutes + totalChargingMinutes),
    numberOfChargingStops: chargingStops.length,
    startBatteryPercent: request.startBatteryPercent,
    arrivalBatteryPercent: Math.round(Math.max(batteryPercent, 0)),
    routePolyline: route.polyline,
    chargingStops,
    warnings,
  };
}
