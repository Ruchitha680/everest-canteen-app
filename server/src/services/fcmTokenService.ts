import { getCanteenFirestore } from '../config/firebase';
import { getChefEmail } from '../config/env';
import type {
  NotificationTokenKind,
  NotificationTokenRecord,
} from '../types/notification';
import type { UserDocument } from '../types/user';
import { logger } from '../utils/logger';

const USERS_COLLECTION = 'users';
const MAX_TOKENS = 8;

/**
 * Unified push-token store for the pushed-notification flows (order
 * notifications + chef ticket notifications).
 *
 * Each token carries a kind: 'web' = FCM browser token, 'fcm' = FCM device
 * token (Android app via expo-notifications' getDevicePushTokenAsync), and
 * 'expo' = Expo push token (legacy Android registrations). All live in one
 * per-user list (`users/{uid}.notificationTokens`). Legacy accounts still
 * holding flat strings under `fcmTokens` are read as web records, so tokens
 * registered before the change are never lost. The FCM order-notification
 * delivery uses the same web tokens as always.
 */
export function readTokenRecords(
  userData: Pick<UserDocument, 'fcmTokens' | 'notificationTokens'>,
): NotificationTokenRecord[] {
  const records = (userData.notificationTokens ?? []).filter(
    (entry): entry is NotificationTokenRecord =>
      entry !== null &&
      typeof entry === 'object' &&
      (entry.kind === 'web' || entry.kind === 'fcm' || entry.kind === 'expo') &&
      typeof entry.token === 'string' &&
      entry.token.length > 0,
  );
  const legacy = (userData.fcmTokens ?? [])
    .filter((token) => typeof token === 'string' && token.length > 0)
    .map((token) => ({
      kind: 'web' as const,
      token,
      registeredAt: '',
    }));
  return uniqueTokenRecords([...records, ...legacy]);
}

/**
 * Compacts a token list to one record per token string (web FCM and Expo
 * tokens can never collide — different formats), favoring the most recently
 * registered copy. Prevents the same browser/device from being notified more
 * than once per push.
 */
export function uniqueTokenRecords(
  records: NotificationTokenRecord[],
): NotificationTokenRecord[] {
  const seen = new Set<string>();
  const unique: NotificationTokenRecord[] = [];
  for (let i = records.length - 1; i >= 0; i--) {
    const record = records[i];
    if (!record || seen.has(record.token)) {
      continue;
    }
    seen.add(record.token);
    unique.push(record);
  }
  return unique.reverse();
}

export async function registerToken(
  uid: string,
  token: string,
  kind: NotificationTokenKind = 'web',
): Promise<void> {
  const db = getCanteenFirestore();
  const userRef = db.collection(USERS_COLLECTION).doc(uid);

  // The read-modify-write must be atomic. Login claims the session and prunes
  // the superseded device's token (`removeToken`) at the same moment this
  // device registers its fresh token — two non-transactional read-modify-writes
  // on the same list would drop whichever finished first (the new token would
  // silently vanish while the session doc kept it, so the browser looked
  // registered but no push could ever target it). A transaction serializes the
  // two writers so register and remove both observe the latest list.
  await db.runTransaction(async (tx) => {
    const userDoc = await tx.get(userRef);

    if (!userDoc.exists) {
      throw new Error(`User ${uid} not found`);
    }

    const userData = userDoc.data() as UserDocument;
    const existing = readTokenRecords(userData).filter(
      (entry) => entry.token !== token,
    );
    const updated = [
      ...existing,
      { kind, token, registeredAt: new Date().toISOString() },
    ].slice(-MAX_TOKENS);

    const legacySource = Array.isArray(userData.fcmTokens)
      ? userData.fcmTokens
      : [];
    const legacy = legacySource.filter(
      (entry) =>
        typeof entry === 'string' && entry.length > 0 && entry !== token,
    );

    tx.update(userRef, {
      notificationTokens: updated,
      ...(legacy.length !== legacySource.length ? { fcmTokens: legacy } : {}),
    });
  });
}

export async function removeToken(uid: string, token: string): Promise<void> {
  const db = getCanteenFirestore();
  const userRef = db.collection(USERS_COLLECTION).doc(uid);

  // Same atomicity requirement as registerToken: this must not clobber a
  // concurrent register of a newer token (see registerToken's note). Inside a
  // transaction the remove observes the freshest list, so a just-registered
  // token always survives a simultaneous stale-token cleanup.
  await db.runTransaction(async (tx) => {
    const userDoc = await tx.get(userRef);

    if (!userDoc.exists) {
      return;
    }

    const userData = userDoc.data() as UserDocument;
    const remaining = readTokenRecords(userData).filter(
      (entry) => entry.token !== token,
    );

    tx.update(userRef, { notificationTokens: remaining });
  });
}

/** Returns every registered token for a user (web + expo). */
export async function getTokenRecordsByUid(
  uid: string,
): Promise<NotificationTokenRecord[]> {
  const db = getCanteenFirestore();
  const userDoc = await db.collection(USERS_COLLECTION).doc(uid).get();

  if (!userDoc.exists) {
    return [];
  }

  const userData = userDoc.data() as UserDocument;

  // The user opted out of notifications (in-app preference toggled off), so
  // suppress every push to them regardless of state (foreground/background).
  if (userData.notificationsEnabled === false) {
    return [];
  }

  return readTokenRecords(userData);
}

/**
 * True when a token record is deliverable through Firebase Cloud Messaging
 * (web FCM browser tokens and Android FCM device tokens both go through
 * `sendEach`); 'expo' tokens use Expo's push service instead.
 */
export function isFcmDeliverable(record: NotificationTokenRecord): boolean {
  return record.kind === 'web' || record.kind === 'fcm';
}

export async function getChefUserRecords(): Promise<
  Array<{ uid: string; records: NotificationTokenRecord[] }>
> {
  try {
    const db = getCanteenFirestore();
    const usersRef = db.collection(USERS_COLLECTION);
    let snapshot = await usersRef.where('role', '==', 'chef').get();

    if (snapshot.empty) {
      const chefEmail = getChefEmail();
      snapshot = await usersRef.where('email', '==', chefEmail).limit(1).get();
    }

    if (snapshot.empty) {
      logger.warn('[Notification] No Chef profiles found to notify');
      return [];
    }

    return (
      snapshot.docs
        // Skip chefs who opted out of notifications (preference toggled off).
        .filter(
          (doc) => (doc.data() as UserDocument).notificationsEnabled !== false,
        )
        .map((doc) => ({
          uid: doc.id,
          records: readTokenRecords(doc.data() as UserDocument),
        }))
    );
  } catch (err) {
    logger.error('[Notification] Chef token lookup failed:', err);
    return [];
  }
}

export async function getChefNotificationTokens(): Promise<
  NotificationTokenRecord[]
> {
  const chefs = await getChefUserRecords();
  return uniqueTokenRecords(chefs.flatMap((chef) => chef.records));
}

/**
 * Persists the user's notification preference (in-app toggle). Intentionally
 * a no-op merge write: this is what the notification-send layer reads to
 * suppress pushes, so an "off" value stops delivery in every app state.
 */
export async function setNotificationsEnabled(
  uid: string,
  enabled: boolean,
): Promise<void> {
  const db = getCanteenFirestore();
  await db
    .collection(USERS_COLLECTION)
    .doc(uid)
    .set({ notificationsEnabled: enabled }, { merge: true });
}

/** Removes a (now-invalid) token from every user who holds it. */
export async function removeTokenFromAllUsers(token: string): Promise<void> {
  const db = getCanteenFirestore();
  const usersSnapshot = await db.collection(USERS_COLLECTION).get();

  // One transaction per affected user (not a batch): the batch would overwrite
  // each notificationTokens list with a value read *before* the commit, so a
  // concurrent registerToken of a fresh token on the same doc would be
  // clobbered. Serializing each removal keeps both writers observing the
  // latest list.
  for (const doc of usersSnapshot.docs) {
    const userData = doc.data() as UserDocument;
    const remaining = readTokenRecords(userData).filter(
      (entry) => entry.token !== token,
    );
    if (remaining.length === readTokenRecords(userData).length) {
      continue;
    }
    await db.runTransaction(async (tx) => {
      const fresh = await tx.get(doc.ref);
      if (!fresh.exists) {
        return;
      }
      const freshData = fresh.data() as UserDocument;
      const freshRemaining = readTokenRecords(freshData).filter(
        (entry) => entry.token !== token,
      );
      tx.update(doc.ref, { notificationTokens: freshRemaining });
    });
  }
}
