import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret } from 'firebase-functions/params';
import type { Express } from 'express';
import { createApp } from './app';
import { cleanupDoneOrders } from './services/cleanupService';

const chefEmail = defineSecret('CHEF_EMAIL');

// The app is created lazily: `firebase deploy` imports this module locally
// to analyse the codebase, where runtime environment variables are absent.
let cachedApp: Express | undefined;

export const api = onRequest({ secrets: [chefEmail] }, (req, res) => {
  cachedApp ??= createApp();
  cachedApp(req, res);
});

/**
 * Scheduled function that runs daily at 10:00 PM IST (16:30 UTC) to delete
 * all orders with status 'Done' from Firestore. Ongoing (Confirmed) orders
 * are never touched.
 */
export const scheduledCleanup = onSchedule(
  { schedule: '30 16 * * *', timeZone: 'Asia/Kolkata' },
  async () => {
    try {
      const result = await cleanupDoneOrders();
      console.log(
        `Cleanup complete: ${result.deleted} orders deleted at ${new Date().toISOString()}`,
      );
    } catch (error) {
      console.error('Cleanup failed:', error);
    }
  },
);
