import { Router, type IRouter } from "express";
import { ListVehiclesResponse } from "@workspace/api-zod";
import { VEHICLES, estimatedRangeKm } from "../lib/vehicles";

const router: IRouter = Router();

router.get("/vehicles", (_req, res) => {
  const data = VEHICLES.map((v) => ({
    ...v,
    estimatedRangeKm: Math.round(estimatedRangeKm(v)),
  }));
  res.json(ListVehiclesResponse.parse(data));
});

export default router;
