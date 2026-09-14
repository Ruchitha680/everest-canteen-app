import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { defineSecret } from 'firebase-functions/params';
import type { Express } from 'express';
import { createApp } from './app';
import { claimTicketNotification } from './models/ticketModel';
import { sendTicketRaisedNotification } from './services/notificationService';
import { purgeExpiredDoneOrders } from './services/cleanupService';
import { purgeResolvedTickets } from './services/ticketService';
import type { TicketDocument } from './types/ticket';

const chefEmail = defineSecret('CHEF_EMAIL');
const razorpayKeyId = defineSecret('RAZORPAY_KEY_ID');
const razorpayKeySecret = defineSecret('RAZORPAY_KEY_SECRET');
const razorpayWebhookSecret = defineSecret('RAZORPAY_WEBHOOK_SECRET');

const API_FUNCTION_ID = 'api';

// The app is created lazily: `firebase deploy` imports this module locally
// to analyse the codebase, where runtime environment variables are absent.
let cachedApp: Express | undefined;

export const api = onRequest(
  {
    secrets: [
      chefEmail,
      razorpayKeyId,
      razorpayKeySecret,
      razorpayWebhookSecret,
    ],
    labels: { id: API_FUNCTION_ID },
  },
  (req, res) => {
    cachedApp ??= createApp();
    cachedApp(req, res);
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
    await purgeResolvedTickets();
  },
);

/**
 * Spec 013 — nightly 10:00 PM IST purge of Done orders whose 72-hour
 * retention has elapsed. Acts as a deterministic safety net alongside
 * Firestore's native TTL: the record is hidden at exactly 72h by the server
 * and removed from the database on this scheduled run at the latest.
 */
export const cleanupExpiredDoneOrders = onSchedule(
  {
    schedule: '0 22 * * *',
    timeZone: 'Asia/Kolkata',
  },
  async () => {
    await purgeExpiredDoneOrders();
  },
);

/**
 * Spec 012 — notifies the Chef whenever a User successfully raises a ticket.
 * Fires once per created `tickets/{ticketId}` document; Chef-raised tickets are
 * skipped. An atomic claim (notificationSent/notifiedAt) makes duplicate
 * at-least-once invocations no-ops, and the send is failure-isolated so a
 * notification error never affects the already-created ticket.
 */
export const onTicketCreated = onDocumentCreated(
  { document: 'tickets/{ticketId}', database: 'canteen', secrets: [chefEmail] },
  async (event) => {
    const ticket = event.data?.data() as TicketDocument | undefined;
    if (!ticket || ticket.raisedByRole !== 'user') {
      return;
    }
    try {
      const claimed = await claimTicketNotification(ticket.ticketId);
      if (!claimed) {
        return;
      }
      await sendTicketRaisedNotification(ticket);
    } catch (error) {
      console.error(
        `onTicketCreated: failed to notify Chef for ${ticket.ticketId}`,
        error,
      );
    }
  },
);
