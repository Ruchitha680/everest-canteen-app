import { getAuth } from 'firebase-admin/auth';

import {
  ensureFirebaseAdminApp,
  getCanteenFirestore,
} from '../config/firebase';
import {
  getSession,
  invalidateSession,
  deleteSession,
  updateSessionFcmToken,
} from '../models/sessionModel';
import { removeToken } from './fcmTokenService';

export class SessionNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SessionNotFoundError';
  }
}

export const SESSION_STALE_MS = 5 * 60 * 1000;

interface CheckSessionParams {
  uid: string;
  email: string;
  sessionId: string;
  takeover?: boolean;
  deviceInfo?: {
    userAgent?: string;
    platform?: 'web' | 'android';
    deviceId?: string;
  };
  fcmToken?: string;
}

export async function checkSession(params: CheckSessionParams): Promise<{
  status: 'registered' | 'conflict';
  sessionId: string;
  createdAt: string;
  existingSession?: {
    sessionId: string;
    createdAt: string;
    lastActiveAt: string;
  };
}> {
  const { uid, email, sessionId, takeover, deviceInfo, fcmToken } = params;

  if (takeover) {
    const db = getCanteenFirestore();
    const ref = db.doc(`sessions/${uid}`);
    const now = new Date().toISOString();

    const priorFcmToken = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.exists ? (snap.data() ?? {}) : {};
      const priorSessionId =
        typeof data.sessionId === 'string' ? data.sessionId : null;
      const priorActiveFcmToken =
        typeof data.activeFcmToken === 'string' ? data.activeFcmToken : null;

      tx.set(ref, {
        sessionId,
        createdAt: now,
        lastActiveAt: now,
        invalidatedAt: null,
        replacedSessionId: priorSessionId,
        deviceInfo: deviceInfo ?? null,
        email,
        ...(fcmToken ? { activeFcmToken: fcmToken } : {}),
      });

      return priorActiveFcmToken;
    });

    if (priorFcmToken && priorFcmToken !== fcmToken) {
      await removeToken(uid, priorFcmToken).catch(() => undefined);
    }

    return { status: 'registered', sessionId, createdAt: now };
  }

  const db = getCanteenFirestore();
  const ref = db.doc(`sessions/${uid}`);
  const now = new Date().toISOString();

  const outcome = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? (snap.data() ?? {}) : {};
    const isInvalidated = typeof data.invalidatedAt === 'string';
    const lastActiveAt =
      typeof data.lastActiveAt === 'string' ? data.lastActiveAt : null;
    const lastActiveMs =
      lastActiveAt === null ? Number.NaN : Date.parse(lastActiveAt);
    const isStale =
      !Number.isFinite(lastActiveMs) ||
      Date.now() - lastActiveMs >= SESSION_STALE_MS;
    const priorActive = snap.exists && !isInvalidated && !isStale;
    const incomingDeviceId = deviceInfo?.deviceId ?? null;
    const sameDevice =
      incomingDeviceId !== null &&
      typeof data.deviceInfo?.deviceId === 'string' &&
      incomingDeviceId === data.deviceInfo.deviceId;
    const priorActiveFcmToken =
      typeof data.activeFcmToken === 'string' ? data.activeFcmToken : null;

    if (priorActive && !sameDevice) {
      return {
        conflict: true as const,
        sessionId: typeof data.sessionId === 'string' ? data.sessionId : '',
        createdAt: typeof data.createdAt === 'string' ? data.createdAt : now,
        lastActiveAt:
          typeof data.lastActiveAt === 'string' ? data.lastActiveAt : now,
      };
    }


    tx.set(ref, {
      sessionId,
      createdAt: now,
      lastActiveAt: now,
      invalidatedAt: null,
      replacedSessionId:
        typeof data.sessionId === 'string' ? data.sessionId : null,
      deviceInfo: deviceInfo ?? null,
      email,
      ...(fcmToken ? { activeFcmToken: fcmToken } : {}),
    });
    return { conflict: false as const, priorActiveFcmToken };
  });

  if (outcome.conflict) {
    return {
      status: 'conflict',
      sessionId,
      createdAt: now,
      existingSession: {
        sessionId: outcome.sessionId,
        createdAt: outcome.createdAt,
        lastActiveAt: outcome.lastActiveAt,
      },
    };
  }

  if (outcome.priorActiveFcmToken && outcome.priorActiveFcmToken !== fcmToken) {
    await removeToken(uid, outcome.priorActiveFcmToken).catch(() => undefined);
  }

  return { status: 'registered', sessionId, createdAt: now };
}

export async function invalidateExistingSession(
  uid: string,
  sessionId: string,
): Promise<{ invalidatedAt: string }> {
  const existing = await getSession(uid);

  if (!existing) {
    throw new SessionNotFoundError('Session not found');
  }

  if (existing.invalidatedAt) {
    return { invalidatedAt: existing.invalidatedAt };
  }

  if (existing.sessionId !== sessionId) {
    throw new SessionNotFoundError('Session not found');
  }

  const result = await invalidateSession(uid);
  if (!result) {
    throw new SessionNotFoundError('Session not found');
  }

  if (existing.activeFcmToken) {
    await removeToken(uid, existing.activeFcmToken).catch(() => undefined);
  }

  return { invalidatedAt: result.invalidatedAt };
}

export async function logoutSession(
  uid: string,
  sessionId?: string,
): Promise<{ sessionId: string; invalidatedAt: string }> {
  const existing = await getSession(uid);

  if (!existing) {
    throw new SessionNotFoundError('No active session');
  }

  if (existing.sessionId !== sessionId) {
    throw new SessionNotFoundError('No active session');
  }

  await deleteSession(uid);

  if (existing.activeFcmToken) {
    await removeToken(uid, existing.activeFcmToken).catch(() => undefined);
  }

  return {
    sessionId: existing.sessionId,
    invalidatedAt: new Date().toISOString(),
  };
}

export interface PasswordResetInvalidationResult {
  invalidated: boolean;
}

export async function invalidateOnPasswordReset(
  email: string,
): Promise<PasswordResetInvalidationResult> {
  const app = ensureFirebaseAdminApp();

  let uid: string;
  try {
    uid = (await getAuth(app).getUserByEmail(email.trim().toLowerCase())).uid;
  } catch {
    return { invalidated: false };
  }

  try {
    await getAuth(app).revokeRefreshTokens(uid);
  } catch {
  }

  const existing = await getSession(uid);
  if (existing && !existing.invalidatedAt) {
    await invalidateSession(uid);

    if (existing.activeFcmToken) {
      await removeToken(uid, existing.activeFcmToken).catch(() => undefined);
    }
  }

  return { invalidated: true };
}

export async function getSessionStatus(uid: string): Promise<{
  status: 'active' | 'invalidated' | 'none';
  sessionId?: string;
  createdAt?: string;
  lastActiveAt?: string;
  invalidatedAt?: string;
}> {
  const existing = await getSession(uid);

  if (!existing) {
    return { status: 'none' };
  }

  if (existing.invalidatedAt) {
    return {
      status: 'invalidated',
      sessionId: existing.sessionId,
      invalidatedAt: existing.invalidatedAt,
    };
  }

  return {
    status: 'active',
    sessionId: existing.sessionId,
    createdAt: existing.createdAt,
    lastActiveAt: existing.lastActiveAt,
  };
}

export async function updateActiveFcmToken(
  uid: string,
  fcmToken: string,
): Promise<boolean> {
  return updateSessionFcmToken(uid, fcmToken);
}

export async function getActiveSessionFcmToken(
  uid: string,
): Promise<string | null> {
  const session = await getSession(uid);
  if (!session || session.invalidatedAt) {
    return null;
  }
  return session.activeFcmToken ?? null;
}
