import cors from 'cors';
import express, { type Express } from 'express';
import { loadEnv } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createRouter } from './routes';

export function createApp(): Express {
  const env = loadEnv();
  const app = express();

  app.use(cors({ origin: env.corsOrigins }));

  // TEMPORARY: request logging for the cross-browser registration debug.
  // Skipped in tests to keep jest output clean.
  if (process.env.NODE_ENV !== 'test') {
    app.use((req, res, next) => {
      const q = req.originalUrl;
      const isIdentity =
        q.includes('registration') || q.includes('users/exists');
      if (isIdentity) {
        const json = res.json.bind(res);
        res.json = function jsonWithLog(body) {
          console.log(`[dbg-body] ${req.method} ${q} -> ${res.statusCode}`, JSON.stringify(body));
          return json(body);
        };
      }
      res.on('finish', () => {
        if (q.startsWith('/api/') && !q.includes('/stream') && !isIdentity) {
          console.log(`[dbg] ${req.method} ${q} -> ${res.statusCode}`);
        }
      });
      next();
    });
  }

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
