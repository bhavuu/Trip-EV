import { Router, type IRouter } from "express";
import healthRouter from "./health";
import vehiclesRouter from "./vehicles";
import geocodeRouter from "./geocode";
import tripPlanRouter from "./tripPlan";

const router: IRouter = Router();

router.use(healthRouter);
router.use(vehiclesRouter);
router.use(geocodeRouter);
router.use(tripPlanRouter);

export default router;
