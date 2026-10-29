import cors from 'cors';
import express from 'express';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { requestLogger } from './middleware/requestLogger.js';
import { apiRouter } from './routes/index.js';

export function createApp() {
  const app = express();

  // Request logging first, so every request is logged regardless of
  // what happens to it downstream.
  app.use(requestLogger);

  app.use(cors());
  app.use(express.json());

  app.use('/api', apiRouter);

  // Unmatched routes.
  app.use(notFound);

  // Centralized error handler — must be last. Express identifies it as
  // an error handler by its four-parameter signature (see errorHandler.ts).
  app.use(errorHandler);

  return app;
}
