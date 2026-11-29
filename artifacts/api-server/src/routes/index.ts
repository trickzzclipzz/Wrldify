import { Router, type IRouter } from "express";
import healthRouter from "./health";
import wrldifyMeRouter from "./wrldify-me";

const router: IRouter = Router();

router.use(healthRouter);
router.use(wrldifyMeRouter);

export default router;
