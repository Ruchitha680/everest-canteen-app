import cors from 'cors';
import express, { type Express } from 'express';
import { loadEnv } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createRouter } from './routes';

export function createApp(): Express {
  const env = loadEnv();
  const app = express();

  app.use(cors({ origin: env.corsOrigins }));

  // Razorpay webhooks must be verified over the exact bytes Razorpay signed.
  // Upstream layers may parse application/json into req.body before we run, so
  // capture the raw stream opportunistically and let the controller fall back
  // to re-serialising the parsed object (Razorpay sends minified JSON).
  app.use('/api/v1/webhooks/razorpay', (req, _res, next) => {
    const reqWithRaw = req as {
      rawBodyBytes?: string;
      rawBodyChunks?: Buffer[];
      _body?: boolean;
    };
    if (req.body !== undefined) {
      reqWithRaw._body = true;
    }
    reqWithRaw.rawBodyChunks = [];
    req.on('data', (chunk: Buffer) => {
      reqWithRaw.rawBodyChunks?.push(chunk);
    });
    req.on('end', () => {
      if (reqWithRaw.rawBodyChunks && reqWithRaw.rawBodyChunks.length > 0) {
        reqWithRaw.rawBodyBytes = Buffer.concat(
          reqWithRaw.rawBodyChunks,
        ).toString('utf8');
      }
    });
    next();
  });
  app.use('/api/v1/webhooks/razorpay', express.raw({ type: '*/*' }));

  app.use(express.json());
  app.use(createRouter());
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
