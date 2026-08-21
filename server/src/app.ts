import express, { type Express } from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createRouter } from './routes';

export function createApp(): Express {
  const app = express();

  app.use(express.json());
  app.use(createRouter());
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
