import { Router } from 'express';
import { dashboardRouter } from './dashboardRoutes.js';
import { healthRouter } from './healthRoutes.js';
import { recoveryCaseRouter } from './recoveryCaseRoutes.js';
import { revenueAtRiskRouter } from './revenueAtRiskRoutes.js';
import { simulationRouter } from './simulationRoutes.js';

export const apiRouter = Router();

apiRouter.use(healthRouter);
apiRouter.use(dashboardRouter);
apiRouter.use(revenueAtRiskRouter);
apiRouter.use(recoveryCaseRouter);
apiRouter.use(simulationRouter);
