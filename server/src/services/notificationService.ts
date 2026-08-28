import { getMessaging } from 'firebase-admin/messaging';

import {
  ensureFirebaseAdminApp,
  getCanteenFirestore,
} from '../config/firebase';
import { getChefEmail } from '../config/env';
import { getTokensByUid, removeTokenFromAllUsers } from './fcmTokenService';
import type { OrderDocument } from '../types/order';
import type { UserDocument } from '../types/user';
import type { NotificationPayload } from '../types/notification';

const MAX_RETRIES = 3;
const RETRY_DELAYS = [1000, 2000, 4000];
const RETRYABLE_ERRORS = [
  'messaging/unavailable',
  'messaging/internal-error',
  'messaging/sender-id-mismatch',
];

function getItemNames(order: OrderDocument): string {
  return order.items.map((item) => item.name).join(', ');
}

function uniqueTokens(tokens: string[]): string[] {
  return Array.from(new Set(tokens));
}

function buildUserNotificationPayload(
  order: OrderDocument,
): NotificationPayload {
  const itemNames = getItemNames(order);
  return {
    title: 'Order is Preparing',
    body: `Order #${order.orderId}: ${itemNames}`,
    data: {
      orderId: order.orderId,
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
  return {
    title: 'Order is Confirmed',
    body: `Order #${order.orderId} from ${username}: ${itemNames}`,
    data: {
      orderId: order.orderId,
      items: JSON.stringify(order.items),
      total: String(order.amountPaise),
      username,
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

async function sendWithRetry(
  messages: Array<{ token: string; payload: NotificationPayload }>,
): Promise<{ successCount: number; failureCount: number }> {
  ensureFirebaseAdminApp();
  const messaging = getMessaging();

  let currentMessages = messages;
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
      await new Promise((resolve) =>
        setTimeout(resolve, RETRY_DELAYS[attempt]),
      );
    }
  }

  return { successCount: totalSuccess, failureCount: totalFailures };
}

export async function sendOrderPlacedNotification(
  order: OrderDocument,
  user: UserDocument,
): Promise<void> {
  try {
    const rawUserTokens = await getTokensByUid(order.uid);
    const userTokens = uniqueTokens(rawUserTokens);
    // Send at most one notification per user so the same device (which may hold
    // several distinct FCM tokens from different sessions/origins) is not
    // notified multiple times. Prefer the most recently registered token.
    const userTarget =
      userTokens.length > 0 ? [userTokens[userTokens.length - 1]!] : [];
    console.log(
      `[Notification] User ${order.uid}: ${rawUserTokens.length} raw tokens, ${userTokens.length} unique, delivering ${userTarget.length}`,
    );

    let chefTokens: string[] = [];
    try {
      const db = getCanteenFirestore();
      const chefEmail = getChefEmail();
      console.log(`[Notification] Looking up chef: ${chefEmail}`);
      const usersRef = db.collection('users');
      const chefSnapshot = await usersRef
        .where('email', '==', chefEmail)
        .limit(1)
        .get();

      if (!chefSnapshot.empty) {
        const chefDoc = chefSnapshot.docs[0];
        if (chefDoc) {
          const chefData = chefDoc.data() as UserDocument;
          chefTokens = uniqueTokens(chefData.fcmTokens ?? []);
          console.log(`[Notification] Chef tokens: ${chefTokens.length}`);
        }
      } else {
        console.warn(`[Notification] No chef found with email: ${chefEmail}`);
      }
    } catch (err) {
      console.error('[Notification] Chef lookup failed:', err);
    }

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
        payload: buildChefNotificationPayload(order, user.username),
      });
    }

    if (messages.length > 0) {
      console.log(`[Notification] Sending ${messages.length} notifications`);
      const result = await sendWithRetry(messages);
      console.log(
        `[Notification] Result: ${result.successCount} success, ${result.failureCount} failures`,
      );
    } else {
      console.warn(
        `[Notification] No tokens to send to for order ${order.orderId}`,
      );
    }
  } catch (err) {
    console.error('[Notification] Error sending notification:', err);
  }
}

export async function sendOrderCompletedNotification(
  order: OrderDocument,
): Promise<void> {
  try {
    const userTokens = await getTokensByUid(order.uid);
    console.log(
      `[Notification] Completed: user ${order.uid}: ${userTokens.length} tokens`,
    );

    const messages: Array<{ token: string; payload: NotificationPayload }> = [];

    for (const token of userTokens) {
      messages.push({
        token,
        payload: buildOrderCompletedNotificationPayload(order),
      });
    }

    if (messages.length > 0) {
      console.log(
        `[Notification] Sending ${messages.length} completion notifications`,
      );
      const result = await sendWithRetry(messages);
      console.log(
        `[Notification] Completed result: ${result.successCount} success, ${result.failureCount} failures`,
      );
    } else {
      console.warn(
        `[Notification] No tokens to send to for completed order ${order.orderId}`,
      );
    }
  } catch (err) {
    console.error('[Notification] Error sending completion notification:', err);
  }
}
