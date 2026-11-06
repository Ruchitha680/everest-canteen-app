import { getMessaging } from 'firebase-admin/messaging';

import { ensureFirebaseAdminApp } from '../config/firebase';
import {
  getChefUserRecords,
  getTokenRecordsByUid,
  isFcmDeliverable,
  removeTokenFromAllUsers,
} from './fcmTokenService';
import { getActiveSessionFcmToken } from './sessionService';
import type { ChefCancellationReason, OrderDocument } from '../types/order';
import type { TicketDocument } from '../types/ticket';
import type { UserDocument } from '../types/user';
import type { NotificationTokenRecord } from '../types/notification';
import type {
  NotificationPayload,
  TicketResolvedNotificationData,
} from '../types/notification';
import { notificationCopy } from '../constants/notificationCopy';
import { logger } from '../utils/logger';
import { formatRupees } from '../utils/currency';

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

function getItemSummary(order: OrderDocument): string {
  const summary = order.items
    .map((item) => `${item.quantity} × ${item.name}`)
    .join(', ');
  return summary || 'your items';
}

function getTotalRupees(order: OrderDocument): string {
  return formatRupees(order.amountPaise);
}

function uniqueTokens(tokens: string[]): string[] {
  return Array.from(new Set(tokens));
}

async function resolveSingleTarget(
  uid: string,
  records: NotificationTokenRecord[],
): Promise<NotificationTokenRecord | null> {
  let activeToken: string | null;

  try {
    activeToken = await getActiveSessionFcmToken(uid);
  } catch {
    activeToken = null;
  }

  if (activeToken && activeToken.length > 0) {
    return (
      records.find((entry) => entry.token === activeToken) ?? {
        kind: 'web' as const,
        token: activeToken,
        registeredAt: '',
      }
    );
  }

  const newest = records
    .filter(isFcmDeliverable)
    .sort((a, b) => (b.registeredAt ?? '').localeCompare(a.registeredAt ?? ''));

  return newest[0] ?? null;
}

const CHEF_TARGET_BATCH_SIZE = 10;

async function resolveChefTargets(
  chefUsers: Array<{ uid: string; records: NotificationTokenRecord[] }>,
): Promise<NotificationTokenRecord[]> {
  const targets: NotificationTokenRecord[] = [];

  for (
    let index = 0;
    index < chefUsers.length;
    index += CHEF_TARGET_BATCH_SIZE
  ) {
    const batch = chefUsers.slice(index, index + CHEF_TARGET_BATCH_SIZE);
    const resolved = await Promise.all(
      batch.map((chef) => resolveSingleTarget(chef.uid, chef.records)),
    );
    targets.push(
      ...resolved.filter(
        (target): target is NotificationTokenRecord => target !== null,
      ),
    );
  }

  return targets;
}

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
  return {
    title: notificationCopy.orderRequested.title,
    body: notificationCopy.orderRequested.body(
      order.orderId,
      getItemSummary(order),
    ),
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

function buildOrderAcceptedNotificationPayload(
  order: OrderDocument,
): NotificationPayload {
  return {
    title: notificationCopy.orderAccepted.title,
    body: notificationCopy.orderAccepted.body(
      order.orderId,
      getItemSummary(order),
    ),
    data: {
      orderId: order.orderId,
      items: JSON.stringify(order.items),
      total: String(order.amountPaise),
    },
  };
}

function buildOrderCompletedNotificationPayload(
  order: OrderDocument,
): NotificationPayload {
  return {
    title: notificationCopy.orderDelivered.title,
    body: notificationCopy.orderDelivered.body(
      order.orderId,
      getItemSummary(order),
    ),
    data: {
      orderId: order.orderId,
      items: JSON.stringify(order.items),
      total: String(order.amountPaise),
    },
  };
}

function buildChefOrderCancelledNotificationPayload(
  order: OrderDocument,
): NotificationPayload {
  const safeUsername = String(order.userName ?? '').trim() || 'Customer';

  return {
    title: 'Order cancelled',
    body: `${safeUsername} cancelled the order: ${getItemNames(order)} (${getTotalRupees(order)})`,
    data: {
      orderId: order.orderId,
      cancelledBy: order.cancelledBy ?? 'user',
      items: JSON.stringify(order.items),
      total: String(order.amountPaise),
      username: safeUsername,
    },
  };
}

function buildUserOrderCancelledNotificationPayload(
  order: OrderDocument,
  cancellationReason?: ChefCancellationReason,
): NotificationPayload {
  const refundAmount = order.refundAmountPaise ?? order.amountPaise;
  const reasonLabels: Record<ChefCancellationReason, string> = {
    out_of_stock: 'Out of stock for today',
    closing_early: 'Kitchen closing early',
    other_issue: 'Other issue with this order',
  };
  const reasonCopy = cancellationReason
    ? ` Reason: ${reasonLabels[cancellationReason]}.`
    : '';

  return {
    title: notificationCopy.orderCancelled.title,
    body: `${notificationCopy.orderCancelled.body(
      order.orderId,
      formatRupees(refundAmount),
    )}${reasonCopy}`,
    data: {
      orderId: order.orderId,
      cancelledBy: order.cancelledBy ?? 'chef',
      items: JSON.stringify(order.items),
      total: String(order.amountPaise),
    },
  };
}

function buildUserOrderAutoCancelledNotificationPayload(
  order: OrderDocument,
): NotificationPayload {
  const refundAmount = order.refundAmountPaise ?? order.amountPaise;

  return {
    title: notificationCopy.orderAutoCancelled.title,
    body: notificationCopy.orderAutoCancelled.body(
      order.orderId,
      formatRupees(refundAmount),
    ),
    data: {
      orderId: order.orderId,
      cancelledBy: 'system',
      items: JSON.stringify(order.items),
      total: String(order.amountPaise),
    },
  };
}

function buildTicketRaisedPayload(ticket: TicketDocument): NotificationPayload {
  return {
    title: 'New ticket raised',
    body: `New ticket: ${ticket.title} · ${ticket.location}`,
    data: {
      ticketId: ticket.ticketId,
      ticketTitle: ticket.title,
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
    ticketTitle: ticket.title,
    location: ticket.location,
    category: ticket.category,
  };

  return {
    title: notificationCopy.ticketResolved.title,
    body: notificationCopy.ticketResolved.body(ticket.title),
    data: { ...data },
  };
}

interface FcmPushMessage {
  token: string;
  payload: NotificationPayload;
  tag: string;
}

function buildFcmMessage(
  token: string,
  payload: NotificationPayload,
  tag: string,
): FcmPushMessage {
  return { token, payload, tag };
}

type NotificationAudience = 'customer' | 'chefs';

async function sendWithRetry(
  messages: FcmPushMessage[],
  audience: NotificationAudience,
): Promise<{ successCount: number; failureCount: number }> {
  const app = ensureFirebaseAdminApp();
  const messaging = getMessaging(app);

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
        data: {
          ...msg.payload.data,
          title: msg.payload.title,
          body: msg.payload.body,
          tag: msg.tag,
        },
        android: {
          priority: 'high',
        },
        webpush: {
          headers: {
            Priority: 'high',
            Urgency: 'high',
          },
          notification: {
            title: msg.payload.title,
            body: msg.payload.body,
            icon: '/app-icon-192.png?v=3',
          },
        },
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
                logger.error(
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

  const tag = messages[0]?.tag ?? 'unknown';
  logger.info(
    `[Notification] push tag=${tag} audience=${audience} delivered=${totalSuccess} failed=${totalFailures}`,
  );

  return {
    successCount: totalSuccess,
    failureCount: totalFailures,
  };
}

interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  channelId: string;
}

async function sendExpoPush(
  messages: ExpoPushMessage[],
): Promise<{ successCount: number; failureCount: number }> {
  if (messages.length === 0) {
    return {
      successCount: 0,
      failureCount: 0,
    };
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
        headers: {
          'Content-Type': 'application/json',
        },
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
    logger.error('[Notification] Expo push error:', err);
    totalFailures += pending.length;
  }

  return {
    successCount: totalSuccess,
    failureCount: totalFailures,
  };
}

export async function sendOrderPlacedUserNotification(
  order: OrderDocument,
  deviceToken?: string,
): Promise<void> {
  try {
    const userRecords = await getTokenRecordsByUid(order.uid);

    const userTarget = deviceToken
      ? uniqueTokens([deviceToken])
      : (async () => {
          const target = await resolveSingleTarget(order.uid, userRecords);

          return target ? [target.token] : [];
        })();

    const fcmMessages: FcmPushMessage[] = [];
    const tag = `order-${order.orderId}`;

    for (const token of await userTarget) {
      fcmMessages.push(
        buildFcmMessage(token, buildUserNotificationPayload(order), tag),
      );
    }

    if (fcmMessages.length > 0) {
      await sendWithRetry(fcmMessages, 'customer');
    }
  } catch (err) {
    logger.error(
      '[Notification] Error sending order-placed notification:',
      err,
    );
  }
}

export async function sendNewOrderToChefs(
  order: OrderDocument,
  user: UserDocument,
): Promise<void> {
  try {
    const chefUsers = await getChefUserRecords();

    const chefPayload = buildChefNotificationPayload(
      order,
      resolveDisplayName(user),
    );

    const tag = `order-${order.orderId}`;
    const fcmMessages: FcmPushMessage[] = [];

    for (const target of await resolveChefTargets(chefUsers)) {
      if (isFcmDeliverable(target)) {
        fcmMessages.push(buildFcmMessage(target.token, chefPayload, tag));
      }
    }

    if (fcmMessages.length > 0) {
      await sendWithRetry(fcmMessages, 'chefs');
    }
  } catch (err) {
    logger.error('[Notification] Error sending notification:', err);
  }
}

export async function sendOrderAcceptanceReminderToChefs(
  order: OrderDocument,
): Promise<void> {
  try {
    const chefUsers = await getChefUserRecords();
    const username = String(order.userName ?? '').trim() || 'Customer';
    const payload: NotificationPayload = {
      title: 'Order awaiting acceptance',
      body: `${username}'s order ${order.orderId} has been waiting for 10 minutes: ${getItemNames(order)} (${getTotalRupees(order)}). Please accept or cancel it.`,
      data: {
        orderId: order.orderId,
        items: JSON.stringify(order.items),
        total: String(order.amountPaise),
        username,
      },
    };
    const tag = `order-${order.orderId}-acceptance-reminder`;
    const fcmMessages: FcmPushMessage[] = [];

    for (const target of await resolveChefTargets(chefUsers)) {
      if (isFcmDeliverable(target)) {
        fcmMessages.push(buildFcmMessage(target.token, payload, tag));
      }
    }

    if (fcmMessages.length > 0) {
      await sendWithRetry(fcmMessages, 'chefs');
    }
  } catch (err) {
    logger.error(
      '[Notification] Error sending order acceptance reminder:',
      err,
    );
  }
}

export async function sendOrderAcceptedNotification(
  order: OrderDocument,
): Promise<void> {
  try {
    const records = await getTokenRecordsByUid(order.uid);
    const target = await resolveSingleTarget(order.uid, records);

    if (!target || !isFcmDeliverable(target)) {
      return;
    }

    await sendWithRetry(
      [
        buildFcmMessage(
          target.token,
          buildOrderAcceptedNotificationPayload(order),
          `order-${order.orderId}-accepted`,
        ),
      ],
      'customer',
    );
  } catch (err) {
    logger.error('[Notification] Error sending accept notification:', err);
  }
}

export async function sendOrderCompletedNotification(
  order: OrderDocument,
): Promise<void> {
  try {
    const records = await getTokenRecordsByUid(order.uid);
    const target = await resolveSingleTarget(order.uid, records);

    if (!target || !isFcmDeliverable(target)) {
      return;
    }

    await sendWithRetry(
      [
        buildFcmMessage(
          target.token,
          buildOrderCompletedNotificationPayload(order),
          `order-${order.orderId}-done`,
        ),
      ],
      'customer',
    );
  } catch (err) {
    logger.error('[Notification] Error sending completion notification:', err);
  }
}

export async function sendOrderCancelledNotification(
  order: OrderDocument,
  cancellationReason?: ChefCancellationReason,
): Promise<void> {
  try {
    const toChef = order.cancelledBy !== 'chef';

    const payload = toChef
      ? buildChefOrderCancelledNotificationPayload(order)
      : buildUserOrderCancelledNotificationPayload(order, cancellationReason);

    const tag = `order-${order.orderId}-cancelled`;

    if (toChef) {
      const chefRecords = await getChefUserRecords();
      const fcmMessages: FcmPushMessage[] = [];

      for (const target of await resolveChefTargets(chefRecords)) {
        if (isFcmDeliverable(target)) {
          fcmMessages.push(buildFcmMessage(target.token, payload, tag));
        }
      }

      if (fcmMessages.length === 0) {
        logger.warn(
          `[Notification] cancellation SKIPPED tag=${tag} audience=chefs: ` +
            `${chefRecords.length} Chef profile(s), 0 deliverable token(s)`,
        );

        return;
      }

      await sendWithRetry(fcmMessages, 'chefs');

      return;
    }

    const records = await getTokenRecordsByUid(order.uid);
    const target = await resolveSingleTarget(order.uid, records);

    if (!target || !isFcmDeliverable(target)) {
      logger.warn(
        `[Notification] cancellation SKIPPED tag=${tag} audience=customer: ` +
          `no deliverable token for uid ${order.uid}`,
      );

      return;
    }

    await sendWithRetry(
      [buildFcmMessage(target.token, payload, tag)],
      'customer',
    );
  } catch (err) {
    logger.error(
      '[Notification] Error sending cancellation notification:',
      err,
    );
  }
}

export async function sendOrderAutoCancelledNotification(
  order: OrderDocument,
): Promise<void> {
  try {
    const records = await getTokenRecordsByUid(order.uid);
    const target = await resolveSingleTarget(order.uid, records);
    const tag = `order-${order.orderId}-cancelled`;

    if (!target || !isFcmDeliverable(target)) {
      logger.warn(
        `[Notification] cancellation SKIPPED tag=${tag} audience=customer: ` +
          `no deliverable token for uid ${order.uid}`,
      );
      return;
    }

    await sendWithRetry(
      [
        buildFcmMessage(
          target.token,
          buildUserOrderAutoCancelledNotificationPayload(order),
          tag,
        ),
      ],
      'customer',
    );
  } catch (err) {
    logger.error(
      '[Notification] Error sending auto-cancellation notification:',
      err,
    );
  }
}

export async function sendTicketRaisedNotification(
  ticket: TicketDocument,
): Promise<void> {
  try {
    const payload = buildTicketRaisedPayload(ticket);
    const tag = `ticket-${ticket.ticketId}`;

    const fcmMessages: FcmPushMessage[] = [];
    const expoMessages: ExpoPushMessage[] = [];
    const chefRecords = await getChefUserRecords();

    for (const target of await resolveChefTargets(chefRecords)) {
      if (isFcmDeliverable(target)) {
        fcmMessages.push(buildFcmMessage(target.token, payload, tag));
      } else if (target.kind === 'expo') {
        expoMessages.push({
          to: target.token,
          title: payload.title,
          body: payload.body,
          data: payload.data as Record<string, string>,
          channelId: TICKET_CHANNEL_ID,
        });
      }
    }

    if (fcmMessages.length > 0) {
      await sendWithRetry(fcmMessages, 'chefs');
    }

    if (expoMessages.length > 0) {
      await sendExpoPush(expoMessages);
    }
  } catch (err) {
    logger.error('[Notification] Error sending ticket notification:', err);
  }
}

export async function sendTicketResolvedNotification(
  ticket: TicketDocument,
): Promise<void> {
  try {
    const reporterRecords = await getTokenRecordsByUid(ticket.uid);

    const payload = buildTicketResolvedPayload(ticket);

    const target = await resolveSingleTarget(ticket.uid, reporterRecords);

    if (!target) {
      return;
    }

    const tag = `ticket-${ticket.ticketId}-resolved`;

    if (isFcmDeliverable(target)) {
      await sendWithRetry(
        [buildFcmMessage(target.token, payload, tag)],
        'customer',
      );
    } else if (target.kind === 'expo') {
      await sendExpoPush([
        {
          to: target.token,
          title: payload.title,
          body: payload.body,
          data: payload.data as Record<string, string>,
          channelId: TICKET_CHANNEL_ID,
        },
      ]);
    }
  } catch (err) {
    logger.error(
      '[Notification] Error sending ticket resolved notification:',
      err,
    );
  }
}
