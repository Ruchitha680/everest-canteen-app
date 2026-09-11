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

export class SessionInvalidatedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SessionInvalidatedError';
  }
}

/**
 * A session is considered truly "active" (and thus a genuine single-session
 * conflict) only if this device has reported a heartbeat within this window.
 * Active devices ping every 60s, so a 5-minute cutoff cleanly separates a live
 * session from one that was abandoned without an explicit logout (crashed app,
 * force-closed tab, cleared browser). 2 minutes was too aggressive: mobile OSes
 * suspend the app's timers during backgrounding, so a genuinely live handset
 * could fall outside the window and be evicted (and then signed out) on return.
 * Without this, a dead-but-not-invalidated session would still trigger the
 * "Continue Here" popup on the next login.
 */
export const SESSION_STALE_MS = 5 * 60 * 1000;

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

  // A takeover ("Continue here") atomically claims this device as the active
  // session regardless of any prior active session. The previously-active
  // device detects the replacement by comparing its own stored sessionId with
  // the current one, so no prior exact-match is required. Run in a transaction
  // so concurrent takeovers never corrupt the session document.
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

    // The previously-active device no longer owns this session. Drop its FCM
    // token from the user's notification pool so it can never receive pushes
    // again, even if it is never gracefully signed out.
    if (priorFcmToken && priorFcmToken !== fcmToken) {
      await removeToken(uid, priorFcmToken).catch(() => undefined);
    }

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
    const isInvalidated = typeof data.invalidatedAt === 'string';
    const lastActiveAt =
      typeof data.lastActiveAt === 'string' ? data.lastActiveAt : null;
    const lastActiveMs =
      lastActiveAt === null ? Number.NaN : Date.parse(lastActiveAt);
    // A prior session counts as an active conflict only if it has not been
    // invalidated AND is still heartbeating. A stale session (no heartbeat for
    // longer than SESSION_STALE_MS) belonged to a device that was abandoned
    // without an explicit logout, so it is treated as expired and the new login
    // proceeds normally (no "Continue Here" popup). An unparseable/invalid
    // timestamp is also treated as stale so a corrupt record cannot resurrect
    // a phantom active session.
    const isStale =
      !Number.isFinite(lastActiveMs) ||
      Date.now() - lastActiveMs >= SESSION_STALE_MS;
    const priorActive = snap.exists && !isInvalidated && !isStale;
    const priorActiveFcmToken =
      typeof data.activeFcmToken === 'string' ? data.activeFcmToken : null;

    if (priorActive) {
      return {
        conflict: true as const,
        sessionId: typeof data.sessionId === 'string' ? data.sessionId : '',
        createdAt: typeof data.createdAt === 'string' ? data.createdAt : now,
        lastActiveAt:
          typeof data.lastActiveAt === 'string' ? data.lastActiveAt : now,
      };
    }

    // Whether the prior session was invalidated or merely stale, this device
    // claims the session document atomically with the current sessionId.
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

  // A new login has claimed the session: the superseded device's token must
  // leave the notification pool so it can never receive pushes again.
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

  // The invalidated device must stop receiving pushes: remove its active FCM
  // token from the user's notification pool.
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

  // The logging-out device must stop receiving pushes. Even though the client
  // also best-effort unregisters its token, doing this server-side guarantees
  // the token leaves the notification pool regardless of client state.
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
    // Refresh-token revocation is best-effort: the session record below is
    // still invalidated, which is what the active device polls on.
  }

  const existing = await getSession(uid);
  if (existing && !existing.invalidatedAt) {
    await invalidateSession(uid);
    // The invalidated device must stop receiving pushes after a password
    // reset drops the account's existing session.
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

/**
 * Returns the FCM token of the currently active device for a user, or null if
 * no active session exists or no token was registered. Used by the notification
 * service to target only the latest device instead of broadcasting to all
 * registered tokens.
 */
export async function getActiveSessionFcmToken(
  uid: string,
): Promise<string | null> {
  const session = await getSession(uid);
  if (!session || session.invalidatedAt) {
    return null;
  }
  return session.activeFcmToken ?? null;
}
