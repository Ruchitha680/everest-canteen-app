import { getAuth } from 'firebase-admin/auth';

import {
  ensureFirebaseAdminApp,
  getCanteenFirestore,
} from '../config/firebase';
import {
  getSession,
  invalidateSession,
  deleteSession,
} from '../models/sessionModel';

export class SessionNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SessionNotFoundError';
  }
}

export class SessionInvalidatedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SessionInvalidatedError';
  }
}

export class SessionConflictError extends Error {
  existingSession: {
    sessionId: string;
    createdAt: string;
    lastActiveAt: string;
  };

  constructor(
    message: string,
    existingSession: {
      sessionId: string;
      createdAt: string;
      lastActiveAt: string;
    },
  ) {
    super(message);
    this.name = 'SessionConflictError';
    this.existingSession = existingSession;
  }
}

interface CheckSessionParams {
  uid: string;
  email: string;
  sessionId: string;
  takeover?: boolean;
  deviceInfo?: {
    userAgent?: string;
    platform?: 'web' | 'android';
  };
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
  const { uid, email, sessionId, takeover, deviceInfo } = params;

  // A takeover ("Continue here") atomically claims this device as the active
  // session regardless of any prior active session. The previously-active
  // device detects the replacement by comparing its own stored sessionId with
  // the current one, so no prior exact-match is required. Run in a transaction
  // so concurrent takeovers never corrupt the session document.
  if (takeover) {
    const db = getCanteenFirestore();
    const ref = db.doc(`sessions/${uid}`);
    const now = new Date().toISOString();

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.exists ? (snap.data() ?? {}) : {};
      const priorSessionId =
        typeof data.sessionId === 'string' ? data.sessionId : null;

      tx.set(ref, {
        sessionId,
        createdAt: now,
        lastActiveAt: now,
        invalidatedAt: null,
        replacedSessionId: priorSessionId,
        deviceInfo: deviceInfo ?? null,
        email,
      });
    });

    return { status: 'registered', sessionId, createdAt: now };
  }

  const db = getCanteenFirestore();
  const ref = db.doc(`sessions/${uid}`);
  const now = new Date().toISOString();

  // Read + write in one transaction so two concurrent first-time logins can
  // never both claim to be the single active session (the same atomicity the
  // takeover path uses). Returning the prior session's identity lets this
  // device detect being replaced without a separate read afterwards.
  const outcome = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? (snap.data() ?? {}) : {};
    const priorActive = snap.exists && typeof data.invalidatedAt !== 'string';

    if (priorActive) {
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
      deviceInfo: deviceInfo ?? null,
      email,
    });
    return { conflict: false as const };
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

  return { invalidatedAt: result.invalidatedAt };
}

export async function logoutSession(
  uid: string,
): Promise<{ sessionId: string; invalidatedAt: string }> {
  const existing = await getSession(uid);

  if (!existing) {
    throw new SessionNotFoundError('No active session');
  }

  await deleteSession(uid);

  return {
    sessionId: existing.sessionId,
    invalidatedAt: new Date().toISOString(),
  };
}

export interface PasswordResetInvalidationResult {
  invalidated: boolean;
}

/**
 * Password-reset flow: once a reset is requested every previously-issued
 * credential is suspect, so the account's active session is invalidated and
 * its refresh token revoked. The session record goes `invalidatedAt` (the
 * active device's status poll signs it out) while `revokeRefreshTokens`
 * makes any token issued before the reset fail `requireAuth` immediately.
 * Unknown accounts resolve silently to `{ invalidated: false }` so callers
 * cannot enumerate registered emails.
 */
export async function invalidateOnPasswordReset(
  email: string,
): Promise<PasswordResetInvalidationResult> {
  ensureFirebaseAdminApp();

  let uid: string;
  try {
    uid = (await getAuth().getUserByEmail(email.trim().toLowerCase())).uid;
  } catch {
    return { invalidated: false };
  }

  try {
    await getAuth().revokeRefreshTokens(uid);
  } catch {
    // Refresh-token revocation is best-effort: the session record below is
    // still invalidated, which is what the active device polls on.
  }

  const existing = await getSession(uid);
  if (existing && !existing.invalidatedAt) {
    await invalidateSession(uid);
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
