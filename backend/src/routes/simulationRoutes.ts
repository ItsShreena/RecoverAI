import { Router } from 'express';
import { z } from 'zod';
import { runSimulationHandler } from '../controllers/simulationController.js';
import { validateRequest } from '../utils/validateRequest.js';

export const simulationRouter = Router();

const runSimulationBodySchema = z.object({
  limit: z.coerce.number().int().min(1).max(2000).optional().default(500),
  merchantId: z.string().min(1).optional(),
});

simulationRouter.post('/simulation/run', validateRequest({ body: runSimulationBodySchema }), runSimulationHandler);
