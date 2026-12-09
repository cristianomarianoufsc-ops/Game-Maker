import { Router, type IRouter } from "express";
import healthRouter from "./health";
import raceRunsRouter from "./race-runs";
import editorRouter from "./editor";

const router: IRouter = Router();

router.use(healthRouter);
router.use(raceRunsRouter);
router.use(editorRouter);

export default router;
