import { FieldValue } from 'firebase-admin/firestore';
import { getCanteenFirestore } from '../config/firebase';

import type { SessionDocument } from '../types/session';

const COLLECTION = 'sessions';

function docRef(uid: string) {
  return getCanteenFirestore().collection(COLLECTION).doc(uid);
}

export async function getSession(uid: string): Promise<SessionDocument | null> {
  const snapshot = await docRef(uid).get();

  if (!snapshot.exists) {
    return null;
  }

  const data = snapshot.data() ?? {};

  return {
    uid: snapshot.id,
    sessionId: data.sessionId as string,
    createdAt: data.createdAt as string,
    lastActiveAt: data.lastActiveAt as string,
    invalidatedAt: (data.invalidatedAt as string | null) ?? null,
    deviceInfo: (data.deviceInfo as SessionDocument['deviceInfo']) ?? null,
    email: data.email as string,
    activeFcmToken:
      typeof data.activeFcmToken === 'string' ? data.activeFcmToken : undefined,
  };
}

export async function invalidateSession(
  uid: string,
): Promise<{ invalidatedAt: string } | null> {
  const snapshot = await docRef(uid).get();

  if (!snapshot.exists) {
    return null;
  }

  const data = snapshot.data() ?? {};
  if (data.invalidatedAt) {
    return { invalidatedAt: data.invalidatedAt as string };
  }

  const invalidatedAt = new Date().toISOString();
  await docRef(uid).update({
    invalidatedAt,
    lastActiveAt: FieldValue.delete(),
  });

  return { invalidatedAt };
}

export async function deleteSession(uid: string): Promise<boolean> {
  const snapshot = await docRef(uid).get();

  if (!snapshot.exists) {
    return false;
  }

  await docRef(uid).delete();
  return true;
}

export async function updateHeartbeat(
  uid: string,
  sessionId?: string,
): Promise<{ lastActiveAt: string } | null> {
  const snapshot = await docRef(uid).get();

  if (!snapshot.exists) {
    return null;
  }

  const data = snapshot.data() ?? {};
  if (data.invalidatedAt) {
    return null;
  }

  if (data.sessionId && sessionId !== data.sessionId) {
    return null;
  }

  const lastActiveAt = new Date().toISOString();
  await docRef(uid).update({ lastActiveAt });

  return { lastActiveAt };
}

export async function updateSessionFcmToken(
  uid: string,
  fcmToken: string,
): Promise<boolean> {
  const snapshot = await docRef(uid).get();

  if (!snapshot.exists) {
    return false;
  }

  await docRef(uid).update({ activeFcmToken: fcmToken });
  return true;
}
