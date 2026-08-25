import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import type { Express } from 'express';
import { createApp } from './app';

const chefEmail = defineSecret('CHEF_EMAIL');

// The app is created lazily: `firebase deploy` imports this module locally
// to analyse the codebase, where runtime environment variables are absent.
let cachedApp: Express | undefined;

export const api = onRequest({ secrets: [chefEmail] }, (req, res) => {
  cachedApp ??= createApp();
  cachedApp(req, res);
});
