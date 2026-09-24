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

export async function getTokenRecordsByUid(
  uid: string,
): Promise<NotificationTokenRecord[]> {
  const db = getCanteenFirestore();
  const userDoc = await db.collection(USERS_COLLECTION).doc(uid).get();

  if (!userDoc.exists) {
    return [];
  }

  const userData = userDoc.data() as UserDocument;

  if (userData.notificationsEnabled === false) {
    return [];
  }

  return readTokenRecords(userData);
}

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

export async function removeTokenFromAllUsers(token: string): Promise<void> {
  const db = getCanteenFirestore();
  const usersSnapshot = await db.collection(USERS_COLLECTION).get();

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
