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

export const cleanupResolvedTickets = onSchedule(
  {
    schedule: '0 22 * * *',
    timeZone: 'Asia/Kolkata',
  },
  async () => {
    await purgeResolvedTickets();
  },
);

export const cleanupExpiredDoneOrders = onSchedule(
  {
    schedule: '0 22 * * *',
    timeZone: 'Asia/Kolkata',
  },
  async () => {
    await purgeExpiredDoneOrders();
  },
);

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
