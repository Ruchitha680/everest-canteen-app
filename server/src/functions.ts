import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { defineSecret } from 'firebase-functions/params';
import type { Express } from 'express';
import { createApp } from './app';
import { FIREBASE_WEB_API_KEY_VAR, LOGIN_PRIVATE_KEY_VAR } from './config/env';
import { claimTicketNotification } from './models/ticketModel';
import { sendTicketRaisedNotification } from './services/notificationService';
import { purgeExpiredDoneOrders } from './services/cleanupService';
import { retryPendingRefunds as retryRefunds } from './services/refundService';
import { purgeResolvedTickets } from './services/ticketService';
import {
  handleChefOrderReminderTask,
  handleAutoCancelTask,
  verifyTaskToken,
} from './services/orderAutoCancelTask';
import { logger } from './utils/logger';
import type { TicketDocument } from './types/ticket';

const chefEmail = defineSecret('CHEF_EMAIL');
const razorpayKeyId = defineSecret('RAZORPAY_KEY_ID');
const razorpayKeySecret = defineSecret('RAZORPAY_KEY_SECRET');
const razorpayWebhookSecret = defineSecret('RAZORPAY_WEBHOOK_SECRET');
const loginPrivateKey = defineSecret(LOGIN_PRIVATE_KEY_VAR);
const firebaseWebApiKey = defineSecret(FIREBASE_WEB_API_KEY_VAR);

export const API_SECRET_NAMES = [
  'CHEF_EMAIL',
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
  LOGIN_PRIVATE_KEY_VAR,
  FIREBASE_WEB_API_KEY_VAR,
] as const;

const API_FUNCTION_ID = 'api';

let cachedApp: Express | undefined;

export const api = onRequest(
  {
    secrets: [
      chefEmail,
      razorpayKeyId,
      razorpayKeySecret,
      razorpayWebhookSecret,
      loginPrivateKey,
      firebaseWebApiKey,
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

export const retryPendingRefunds = onSchedule(
  {
    schedule: 'every 15 minutes',
    timeZone: 'Asia/Kolkata',
    secrets: [razorpayKeyId, razorpayKeySecret],
  },
  async () => {
    await retryRefunds();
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
      logger.error(
        `onTicketCreated: failed to notify Chef for ${ticket.ticketId}`,
        error,
      );
    }
  },
);

export const autoCancelOrderTask = onRequest(
  { secrets: [razorpayKeyId, razorpayKeySecret] },
  async (req, res) => {
    const authorized = await verifyTaskToken(req.headers.authorization);
    if (!authorized) {
      logger.warn('[autoCancelOrderTask] Rejected unauthorized request');
      res.status(401).json({ error: 'unauthorized' });
      return;
    }

    try {
      if (
        typeof req.body === 'object' &&
        req.body !== null &&
        'taskType' in req.body &&
        req.body.taskType === 'chef-reminder'
      ) {
        await handleChefOrderReminderTask(req.body);
      } else {
        await handleAutoCancelTask(req.body);
      }
      res.json({ status: 'ok' });
    } catch (err) {
      logger.error('[autoCancelOrderTask] task failed:', err);
      res.status(500).json({ error: 'internal' });
    }
  },
);
