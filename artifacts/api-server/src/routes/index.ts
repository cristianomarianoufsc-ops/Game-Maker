import { Router, type IRouter } from "express";
import healthRouter from "./health";
import raceRunsRouter from "./race-runs";

const router: IRouter = Router();

router.use(healthRouter);
router.use(raceRunsRouter);

export default router;
