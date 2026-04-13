import { Router, type IRouter } from "express";
import healthRouter from "./health";
import scoresRouter from "./scores";
import audioRouter from "./audio";
import quranRouter from "./quran";
import authRouter from "./auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(scoresRouter);
router.use(audioRouter);
router.use(quranRouter);
router.use(authRouter);

export default router;
