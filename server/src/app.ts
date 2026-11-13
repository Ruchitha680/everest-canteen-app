import cors from 'cors';
import express, { type Express } from 'express';
import { loadEnv, originToRegExp } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { createRouter } from './routes';

export function createApp(): Express {
  const env = loadEnv();
  const app = express();

  // Origins may be exact hosts or patterns with `*` wildcards (e.g.
  // `https://everest-canteen-71e5a--*.web.app`) so Firebase Hosting preview
  // channels can call the API from the browser.
  app.use(
    cors({
      origin: env.corsOrigins.map((pattern) => originToRegExp(pattern)),
    }),
  );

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
