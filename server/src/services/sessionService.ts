import {
  getSession,
  upsertSession,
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
  const { uid, email, sessionId, deviceInfo } = params;

  const existing = await getSession(uid);

  if (existing && !existing.invalidatedAt) {
    return {
      status: 'conflict',
      sessionId,
      createdAt: new Date().toISOString(),
      existingSession: {
        sessionId: existing.sessionId,
        createdAt: existing.createdAt,
        lastActiveAt: existing.lastActiveAt,
      },
    };
  }

  const now = new Date().toISOString();
  await upsertSession(uid, {
    sessionId,
    createdAt: now,
    lastActiveAt: now,
    invalidatedAt: null,
    deviceInfo: deviceInfo ?? null,
    email,
  });

  return {
    status: 'registered',
    sessionId,
    createdAt: now,
  };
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
