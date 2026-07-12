import { Router, type IRouter } from "express";
import { CreateTripPlanBody, CreateTripPlanResponse } from "@workspace/api-zod";
import { getVehicleById } from "../lib/vehicles";
import { planTrip } from "../lib/tripPlanner";
import { UpstreamRoutingError } from "../lib/routing";
import { estimatedRangeKm } from "../lib/vehicles";

const router: IRouter = Router();

router.post("/trip-plan", async (req, res): Promise<void> => {
  const parsed = CreateTripPlanBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const {
    vehicleId,
    startLat,
    startLng,
    destLat,
    destLng,
    startBatteryPercent,
    reserveBufferPercent,
    targetChargePercent,
  } = parsed.data;

  const vehicle = getVehicleById(vehicleId);
  if (!vehicle) {
    res.status(404).json({ error: `Unknown vehicleId: ${vehicleId}` });
    return;
  }

  try {
    const plan = await planTrip({
      vehicle,
      start: { lat: startLat, lng: startLng },
      destination: { lat: destLat, lng: destLng },
      startBatteryPercent,
      reserveBufferPercent: reserveBufferPercent ?? 15,
      targetChargePercent: targetChargePercent ?? 80,
    });

    res.json(
      CreateTripPlanResponse.parse({
        vehicle: {
          ...vehicle,
          estimatedRangeKm: Math.round(estimatedRangeKm(vehicle)),
        },
        ...plan,
      }),
    );
  } catch (err) {
    if (err instanceof UpstreamRoutingError) {
      req.log.error({ err }, "Trip planning failed due to a routing error");
      res
        .status(502)
        .json({ error: "Route planning is temporarily unavailable" });
      return;
    }
    throw err;
  }
});

export default router;
