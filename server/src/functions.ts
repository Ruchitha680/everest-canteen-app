import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret } from 'firebase-functions/params';
import type { Express } from 'express';
import { createApp } from './app';
import { cleanupDoneOrders } from './services/cleanupService';
import { purgeResolvedTickets } from './services/ticketService';

const chefEmail = defineSecret('CHEF_EMAIL');
const razorpayKeyId = defineSecret('RAZORPAY_KEY_ID');
const razorpayKeySecret = defineSecret('RAZORPAY_KEY_SECRET');

const API_FUNCTION_ID = 'api';

// The app is created lazily: `firebase deploy` imports this module locally
// to analyse the codebase, where runtime environment variables are absent.
let cachedApp: Express | undefined;

export const api = onRequest(
  {
    secrets: [chefEmail, razorpayKeyId, razorpayKeySecret],
    labels: { id: API_FUNCTION_ID },
  },
  (req, res) => {
    cachedApp ??= createApp();
    cachedApp(req, res);
  },
);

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

/**
 * Spec 010 — daily 10:00 PM IST sweep of resolved tickets. The service
 * re-checks each ticket's status inside its delete transaction, so only
 * documents still marked Resolved are ever removed; open reports survive.
 */
export const cleanupResolvedTickets = onSchedule(
  {
    schedule: '0 22 * * *',
    timeZone: 'Asia/Kolkata',
  },
  async () => {
    const startTime = new Date().toISOString();
    console.log(`cleanupResolvedTickets: started at ${startTime}`);
    const deleted = await purgeResolvedTickets();
    console.log(
      `cleanupResolvedTickets: finished at ${new Date().toISOString()}, removed ${deleted} resolved ticket(s)`,
    );
  },
);
