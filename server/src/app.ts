import cors from 'cors';
import express, { type Express } from 'express';
import { loadEnv } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createRouter } from './routes';

export function createApp(): Express {
  const env = loadEnv();
  const app = express();

  app.use(cors({ origin: env.corsOrigins }));
  app.use(express.json());
  app.use(createRouter());
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
