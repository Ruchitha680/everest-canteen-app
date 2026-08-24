import { onRequest } from 'firebase-functions/v2/https';
import type { Express } from 'express';
import { createApp } from './app';

// The app is created lazily: `firebase deploy` imports this module locally
// to analyse the codebase, where runtime environment variables are absent.
let cachedApp: Express | undefined;

export const api = onRequest({}, (req, res) => {
  cachedApp ??= createApp();
  cachedApp(req, res);
});
