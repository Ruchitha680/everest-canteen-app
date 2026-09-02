import cors from 'cors';
import express, { type Express } from 'express';
import { loadEnv } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createRouter } from './routes';

export function createApp(): Express {
  const env = loadEnv();
  const app = express();

  app.use(cors({ origin: env.corsOrigins }));

  // Razorpay webhooks must be verified over the raw request body. Mounting the
  // raw parser BEFORE the global JSON body parser ensures this path receives
  // the exact bytes Razorpay signed; every other route keeps json parsing.
  app.use('/api/v1/webhooks/razorpay', express.raw({ type: '*/*' }));

  app.use(express.json());
  app.use(createRouter());
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
