import { getMessaging } from 'firebase-admin/messaging';
import { getAuth } from 'firebase-admin/auth';

import {
  ensureFirebaseAdminApp,
  getCanteenFirestore,
} from '../config/firebase';
import { getChefEmail } from '../config/env';
import { getTokensByUid, removeTokenFromAllUsers } from './fcmTokenService';
import type { OrderDocument } from '../types/order';
import type { TicketDocument } from '../types/ticket';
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

function getTotalRupees(order: OrderDocument): string {
  return `₹${(order.amountPaise / 100).toFixed(2)}`;
}

function uniqueTokens(tokens: string[]): string[] {
  return Array.from(new Set(tokens));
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

/**
 * Resolves the chef's FCM tokens robustly. The chef identity is a real Firebase
 * Auth account (`CHEF_EMAIL`); its `users/<uid>` profile may not exist yet (the
 * chef never completes the customer profile flow) and stale/legacy `users` docs
 * can share the same email. So we read tokens from the chef's real auth UID and
 * merge in any token found on a `users` doc carrying that email, de-duplicated.
 */
async function getChefTokens(): Promise<string[]> {
  const db = getCanteenFirestore();
  const chefEmail = getChefEmail();
  const tokens = new Set<string>();
  console.log(`[Notification] Looking up chef: ${chefEmail}`);

  let chefUid: string | null = null;
  try {
    const authUser = await getAuth().getUserByEmail(chefEmail);
    chefUid = authUser.uid;
  } catch {
    chefUid = null;
  }

  if (chefUid) {
    const doc = await db.collection('users').doc(chefUid).get();
    if (doc.exists) {
      for (const t of (doc.data() as UserDocument).fcmTokens ?? []) {
        tokens.add(t);
      }
    }
  }

  try {
    const byEmail = await db
      .collection('users')
      .where('email', '==', chefEmail)
      .get();
    for (const doc of byEmail.docs) {
      for (const t of (doc.data() as UserDocument).fcmTokens ?? []) {
        tokens.add(t);
      }
    }
  } catch (err) {
    console.error('[Notification] Chef lookup by email failed:', err);
  }

  console.log(
    `[Notification] Chef tokens: ${tokens.size} (uid=${chefUid ?? 'none'})`,
  );
  return Array.from(tokens);
}

function buildUserNotificationPayload(
  order: OrderDocument,
): NotificationPayload {
  const itemNames = getItemNames(order);
  return {
    title: 'Order is Confirmed',
    body: `${itemNames} (${getTotalRupees(order)})`,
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
    title: 'Order is placed',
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

const TICKET_CATEGORY_LABELS: Record<TicketDocument['category'], string> = {
  electrician: 'Electrician',
  plumber: 'Plumber',
  cleaner: 'Cleaner',
  other: 'Other',
};

function buildTicketRaisedPayload(ticket: TicketDocument): NotificationPayload {
  const category = TICKET_CATEGORY_LABELS[ticket.category] ?? ticket.category;
  return {
    title: 'New ticket raised',
    body: `${ticket.title} · ${category} · ${ticket.location} · raised by ${ticket.raisedByName}`,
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
        console.warn(
          `[Notification] Send failed (attempt ${attempt}): token ${originalMessage.token.slice(0, 30)}... code=${errorCode || 'unknown'} msg=${response.error?.message ?? ''}`,
        );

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
  deviceToken?: string,
): Promise<void> {
  try {
    const rawUserTokens = await getTokensByUid(order.uid);
    const userTokens = uniqueTokens(rawUserTokens);
    // Prefer the exact device token that placed the order: the ordering
    // customer must be notified only on the device they are actively using,
    // never broadcast to every device/session that ever registered. Fall back
    // to all the ordering user's distinct tokens when no device token was
    // captured (e.g. the request predates this field).
    const userTarget = deviceToken ? uniqueTokens([deviceToken]) : userTokens;
    console.log(
      `[Notification] User ${order.uid}: ${rawUserTokens.length} raw tokens, ${userTokens.length} unique, delivering ${userTarget.length} (deviceToken=${deviceToken ? deviceToken.slice(0, 20) + '...' : 'none'})`,
    );
    for (const t of userTarget) {
      console.log(`[Notification]   -> user token: ${t.slice(0, 25)}...`);
    }

    let chefTokens: string[] = [];
    try {
      chefTokens = await getChefTokens();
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
        payload: buildChefNotificationPayload(order, resolveDisplayName(user)),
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

/**
 * Notifies the single Chef that a User raised a maintenance ticket (spec 012).
 * Best-effort: failures are logged and swallowed so they never affect the
 * already-created ticket. Reuses the same FCM send path as orders.
 */
export async function sendTicketRaisedNotification(
  ticket: TicketDocument,
): Promise<void> {
  try {
    const chefTokens = await getChefTokens();

    const messages: Array<{ token: string; payload: NotificationPayload }> =
      chefTokens.map((token) => ({
        token,
        payload: buildTicketRaisedPayload(ticket),
      }));

    if (messages.length > 0) {
      console.log(
        `[Notification] Sending ${messages.length} ticket notifications`,
      );
      const result = await sendWithRetry(messages);
      console.log(
        `[Notification] Ticket result: ${result.successCount} success, ${result.failureCount} failures`,
      );
    } else {
      console.warn(
        `[Notification] No Chef tokens to notify for ticket ${ticket.ticketId}`,
      );
    }
  } catch (err) {
    console.error('[Notification] Error sending ticket notification:', err);
  }
}
