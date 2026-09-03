import { getMessaging } from 'firebase-admin/messaging';

import { ensureFirebaseAdminApp } from '../config/firebase';
import {
  getChefNotificationTokens,
  getTokenRecordsByUid,
  getTokensByUid,
  getWebTokensByUid,
  isFcmDeliverable,
  removeTokenFromAllUsers,
} from './fcmTokenService';
import { getActiveSessionFcmToken } from './sessionService';
import type { OrderDocument } from '../types/order';
import type { TicketDocument } from '../types/ticket';
import type { UserDocument } from '../types/user';
import type {
  NotificationPayload,
  TicketResolvedNotificationData,
} from '../types/notification';

const MAX_RETRIES = 3;
const RETRY_DELAYS = [1000, 2000, 4000];

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));
const RETRYABLE_ERRORS = [
  'messaging/unavailable',
  'messaging/internal-error',
  'messaging/sender-id-mismatch',
];

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

const TICKET_CHANNEL_ID = 'tickets';

function getItemNames(order: OrderDocument): string {
  return order.items.map((item) => item.name).join(', ');
}

function getTotalRupees(order: OrderDocument): string {
  return `₹${(order.amountPaise / 100).toFixed(2)}`;
}

function uniqueTokens(tokens: string[]): string[] {
  return Array.from(new Set(tokens));
}

/**
 * Filters FCM/Expo token records to only the active session's token.
 *
 * This is intentionally FAIL-CLOSED: notifications must reach only the single
 * latest logged-in device. The active token is authoritatively stored on the
 * session at login/takeover, so when it is set we target exactly that one
 * token — even if it has rotated out of the accumulated pool. When no active
 * session token exists we notify nothing rather than broadcasting to every
 * device that ever registered (which is what caused duplicate notifications
 * across sessions).
 */
async function filterToActiveSessionToken(
  uid: string,
  tokens: string[],
): Promise<string[]> {
  let activeToken: string | null;
  try {
    activeToken = await getActiveSessionFcmToken(uid);
  } catch {
    activeToken = null;
  }
  if (!activeToken || tokens.length === 0) {
    return [];
  }
  return [activeToken];
}

/**
 * The raw Firestore `users/{uid}` document stores the display name as
 * `fullName` (the registration flow) while the `UserDocument` type and older
 * order snapshots use `username`/`userName`. Resolve whichever is present and
 * never return a non-string so the FCM `data` payload stays valid.
 */
function resolveDisplayName(user: UserDocument): string {
  const record = user as UserDocument & {
    fullName?: unknown;
    userName?: unknown;
  };
  const candidate =
    typeof record.fullName === 'string'
      ? record.fullName
      : typeof user.username === 'string'
        ? user.username
        : typeof record.userName === 'string'
          ? record.userName
          : '';
  return candidate.trim() || 'Customer';
}

function buildUserNotificationPayload(
  order: OrderDocument,
): NotificationPayload {
  const itemNames = getItemNames(order);
  return {
    title: 'Order is Confirmed',
    body: `Your order is confirmed · ${itemNames} (${getTotalRupees(order)})`,
    data: {
      items: JSON.stringify(order.items),
      total: String(order.amountPaise),
    },
  };
}

function buildChefNotificationPayload(
  order: OrderDocument,
  username: string,
): NotificationPayload {
  const itemNames = getItemNames(order);
  const safeUsername = String(username ?? '').trim() || 'Customer';
  const safePhone = String(order.userPhone ?? '').trim();
  const phonePart = safePhone ? ` | Phone: ${safePhone}` : '';
  return {
    title: 'New order placed',
    body: `${safeUsername}${phonePart} ordered: ${itemNames} (${getTotalRupees(order)})`,
    data: {
      items: JSON.stringify(order.items),
      total: String(order.amountPaise),
      username: safeUsername,
      phone: safePhone,
    },
  };
}

function buildOrderCompletedNotificationPayload(
  order: OrderDocument,
): NotificationPayload {
  return {
    title: 'Order Ready',
    body: 'Your order is ready. Please come and collect your order.',
    data: {
      orderId: order.orderId,
      items: JSON.stringify(order.items),
      total: String(order.amountPaise),
    },
  };
}

function buildTicketRaisedPayload(ticket: TicketDocument): NotificationPayload {
  return {
    title: 'New ticket raised',
    body: `${ticket.title} · ${ticket.location}`,
    data: {
      ticketId: ticket.ticketId,
      title: ticket.title,
      category: ticket.category,
      location: ticket.location,
      raisedByName: ticket.raisedByName,
      createdAt: ticket.createdAt,
    },
  };
}

function buildTicketResolvedPayload(
  ticket: TicketDocument,
): NotificationPayload {
  const data: TicketResolvedNotificationData = {
    type: 'ticket-resolved',
    ticketId: ticket.ticketId,
    title: ticket.title,
    location: ticket.location,
    category: ticket.category,
  };
  return {
    title: 'Ticket Resolved',
    body: `Your ticket ${ticket.title} has been resolved.`,
    data: { ...data },
  };
}

async function sendWithRetry(
  messages: Array<{ token: string; payload: NotificationPayload }>,
): Promise<{ successCount: number; failureCount: number }> {
  ensureFirebaseAdminApp();
  const messaging = getMessaging();

  // One push per destination token: stale/multiple registrations for the same
  // browser must never result in stacked duplicate notifications.
  let currentMessages = messages.filter(
    (msg, index, all) =>
      all.findIndex((candidate) => candidate.token === msg.token) === index,
  );
  let totalSuccess = 0;
  let totalFailures = 0;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (currentMessages.length === 0) {
      break;
    }

    const responses = await messaging.sendEach(
      currentMessages.map((msg) => ({
        token: msg.token,
        notification: {
          title: msg.payload.title,
          body: msg.payload.body,
        },
        data: msg.payload.data,
      })),
    );

    const failedMessages: typeof currentMessages = [];

    for (let i = 0; i < responses.responses.length; i++) {
      const response = responses.responses[i];
      const originalMessage = currentMessages[i];

      if (!response || !originalMessage) {
        continue;
      }

      if (response.success) {
        totalSuccess++;
      } else {
        const errorCode = response.error?.code ?? '';

        if (RETRYABLE_ERRORS.includes(errorCode) && attempt < MAX_RETRIES) {
          failedMessages.push(originalMessage);
        } else {
          totalFailures++;

          if (errorCode === 'messaging/registration-token-not-registered') {
            await removeTokenFromAllUsers(originalMessage.token).catch(
              (cleanupErr) => {
                console.error(
                  '[Notification] Failed to remove stale token:',
                  cleanupErr,
                );
              },
            );
          }
        }
      }
    }

    currentMessages = failedMessages;

    if (currentMessages.length > 0 && attempt < MAX_RETRIES) {
      await sleep(RETRY_DELAYS[attempt] ?? 1000);
    }
  }

  return { successCount: totalSuccess, failureCount: totalFailures };
}

interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  channelId: string;
}

/**
 * Sends messages to Expo's push service for Android (expo-notifications →
 * Expo push). Best-effort: per-token failures are pruned (DeviceNotRegistered)
 * and counted, never thrown, so a delivery hiccup never affects the ticket or
 * order that triggered the notification. Shares the same failure-isolation
 * philosophy as the FCM sendWithRetry above.
 */
async function sendExpoPush(
  messages: ExpoPushMessage[],
): Promise<{ successCount: number; failureCount: number }> {
  if (messages.length === 0) {
    return { successCount: 0, failureCount: 0 };
  }

  let pending = messages;
  let totalSuccess = 0;
  let totalFailures = 0;

  try {
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      if (pending.length === 0) {
        break;
      }

      const response = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pending),
      });
      const body = (await response.json().catch(() => null)) as {
        data?: Array<Record<string, unknown>>;
      } | null;

      if (!body || !Array.isArray(body.data)) {
        totalFailures += pending.length;
        break;
      }

      const failed: ExpoPushMessage[] = [];
      for (let i = 0; i < body.data.length; i++) {
        const receipt = body.data[i];
        const original = pending[i];
        if (!receipt || !original) {
          continue;
        }

        if (receipt.status === 'ok') {
          totalSuccess++;
          continue;
        }

        const details = receipt.details as { error?: string } | undefined;
        const errorCode =
          details?.error ??
          (typeof receipt.message === 'string' ? receipt.message : 'unknown');

        if (errorCode === 'DeviceNotRegistered') {
          await removeTokenFromAllUsers(original.to).catch(() => undefined);
          totalFailures++;
        } else if (attempt < MAX_RETRIES) {
          failed.push(original);
        } else {
          totalFailures++;
        }
      }

      pending = failed;
      if (pending.length > 0 && attempt < MAX_RETRIES) {
        await sleep(RETRY_DELAYS[attempt] ?? 1000);
      }
    }
  } catch (err) {
    console.error('[Notification] Expo push error:', err);
    totalFailures += pending.length;
  }

  return { successCount: totalSuccess, failureCount: totalFailures };
}

export async function sendOrderPlacedNotification(
  order: OrderDocument,
  user: UserDocument,
  deviceToken?: string,
): Promise<void> {
  try {
    const rawUserTokens = await getWebTokensByUid(order.uid);
    const userTokens = uniqueTokens(rawUserTokens);
    // Prefer the exact device token that placed the order: the ordering
    // customer must be notified only on the device they are actively using,
    // never broadcast to every device/session that ever registered. When no
    // device token was captured, fall back to the fail-closed active-session
    // filter so only the latest logged-in device is notified (never the full
    // accumulation of all registered tokens).
    const userTarget = deviceToken
      ? uniqueTokens([deviceToken])
      : await filterToActiveSessionToken(order.uid, userTokens);

    const chefRecords = await getChefNotificationTokens();
    const chefTokens = chefRecords
      .filter(isFcmDeliverable)
      .map((entry) => entry.token);

    const messages: Array<{ token: string; payload: NotificationPayload }> = [];

    for (const token of userTarget) {
      messages.push({
        token,
        payload: buildUserNotificationPayload(order),
      });
    }

    for (const token of chefTokens) {
      messages.push({
        token,
        payload: buildChefNotificationPayload(order, resolveDisplayName(user)),
      });
    }

    if (messages.length > 0) {
      await sendWithRetry(messages);
    }
  } catch (err) {
    console.error('[Notification] Error sending notification:', err);
  }
}

export async function sendOrderCompletedNotification(
  order: OrderDocument,
): Promise<void> {
  try {
    const rawTokens = await getTokensByUid(order.uid);
    const userTokens = await filterToActiveSessionToken(order.uid, rawTokens);

    const messages: Array<{ token: string; payload: NotificationPayload }> = [];

    for (const token of userTokens) {
      messages.push({
        token,
        payload: buildOrderCompletedNotificationPayload(order),
      });
    }

    if (messages.length > 0) {
      await sendWithRetry(messages);
    }
  } catch (err) {
    console.error('[Notification] Error sending completion notification:', err);
  }
}

/**
 * Chef ticket-notification (spec 012): fans out to EVERY Chef profile's
 * registered tokens — web FCM browser tokens and Android FCM device tokens
 * via Firebase Cloud Messaging, and legacy Expo-push tokens via Expo's send
 * endpoint - reusing the same token store and failure-isolated send style as
 * order notifications. Idempotency is the caller's concern
 * (claimTicketNotification before this runs).
 */
export async function sendTicketRaisedNotification(
  ticket: TicketDocument,
): Promise<void> {
  try {
    const chefTokens = await getChefNotificationTokens();
    const payload = buildTicketRaisedPayload(ticket);

    const fcmMessages = chefTokens
      .filter(isFcmDeliverable)
      .map((entry) => ({ token: entry.token, payload }));
    const expoMessages: ExpoPushMessage[] = chefTokens
      .filter((entry) => entry.kind === 'expo')
      .map((entry) => ({
        to: entry.token,
        title: payload.title,
        body: payload.body,
        data: payload.data as Record<string, string>,
        channelId: TICKET_CHANNEL_ID,
      }));

    if (fcmMessages.length > 0) {
      await sendWithRetry(fcmMessages);
    }

    if (expoMessages.length > 0) {
      await sendExpoPush(expoMessages);
    }
  } catch (err) {
    console.error('[Notification] Error sending ticket notification:', err);
  }
}

export async function sendTicketResolvedNotification(
  ticket: TicketDocument,
): Promise<void> {
  try {
    const reporterTokens = await getTokenRecordsByUid(ticket.uid);
    const payload = buildTicketResolvedPayload(ticket);

    const rawFcmTokens = reporterTokens
      .filter(isFcmDeliverable)
      .map((entry) => entry.token);
    const fcmTokens = await filterToActiveSessionToken(
      ticket.uid,
      rawFcmTokens,
    );
    const fcmMessages = fcmTokens.map((token) => ({ token, payload }));
    const expoMessages: ExpoPushMessage[] = reporterTokens
      .filter((entry) => entry.kind === 'expo')
      .map((entry) => ({
        to: entry.token,
        title: payload.title,
        body: payload.body,
        data: payload.data as Record<string, string>,
        channelId: TICKET_CHANNEL_ID,
      }));

    if (fcmMessages.length > 0) {
      await sendWithRetry(fcmMessages);
    }

    if (expoMessages.length > 0) {
      await sendExpoPush(expoMessages);
    }
  } catch (err) {
    console.error(
      '[Notification] Error sending ticket resolved notification:',
      err,
    );
  }
}
