import { apiBaseUrl } from '../../../services/registrationApi';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import type {
  SessionCheckResult,
  SessionInvalidationResult,
  SessionStatusResult,
  ValidationError,
} from '../types';

function mapError(code?: string): ValidationError {
  switch (code) {
    case 'UNAUTHORIZED':
      return 'invalidCredentials';
    case 'SESSION_NOT_FOUND':
      return 'unexpectedError';
    case 'SESSION_INVALIDATED':
      return 'unexpectedError';
    case 'NETWORK_ERROR':
      return 'networkError';
    default:
      return 'unexpectedError';
  }
}

async function getIdToken(): Promise<string | null> {
  const user = getFirebaseAuth().currentUser;
  if (!user) {
    return null;
  }
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
}

export async function checkSession(params: {
  sessionId: string;
  takeover?: boolean;
  deviceInfo?: {
    userAgent?: string;
    platform?: 'web' | 'android';
    deviceId?: string;
  };
  fcmToken?: string;
}): Promise<SessionCheckResult> {
  const token = await getIdToken();
  if (!token) {
    return { ok: false, error: 'invalidCredentials' };
  }

  const baseUrl = apiBaseUrl();

  try {
    const response = await fetch(`${baseUrl}/api/v1/sessions/check`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        error?: { code?: string };
      } | null;
      return { ok: false, error: mapError(body?.error?.code) };
    }

    const body = (await response.json()) as {
      status?: string;
      sessionId?: string;
      existingSession?: {
        sessionId: string;
        createdAt: string;
        lastActiveAt: string;
      };
    };

    if (body.status === 'conflict' && body.existingSession) {
      return {
        ok: true,
        status: 'conflict',
        sessionId: body.sessionId ?? params.sessionId,
        existingSession: body.existingSession,
      };
    }

    return {
      ok: true,
      status: 'registered',
      sessionId: body.sessionId ?? params.sessionId,
    };
  } catch {
    return { ok: false, error: 'networkError' };
  }
}

export async function invalidateSession(params: {
  sessionId: string;
}): Promise<SessionInvalidationResult> {
  const token = await getIdToken();
  if (!token) {
    return { ok: false, error: 'invalidCredentials' };
  }

  const baseUrl = apiBaseUrl();

  try {
    const response = await fetch(`${baseUrl}/api/v1/sessions/invalidate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        error?: { code?: string };
      } | null;
      return { ok: false, error: mapError(body?.error?.code) };
    }

    return { ok: true, sessionId: params.sessionId };
  } catch {
    return { ok: false, error: 'networkError' };
  }
}

export async function logoutSession(
  sessionId?: string,
): Promise<SessionInvalidationResult> {
  const token = await getIdToken();
  if (!token) {
    return { ok: false, error: 'invalidCredentials' };
  }

  const baseUrl = apiBaseUrl();

  try {
    const response = await fetch(`${baseUrl}/api/v1/sessions/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ sessionId }),
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        error?: { code?: string };
      } | null;
      return { ok: false, error: mapError(body?.error?.code) };
    }

    const result = (await response.json()) as { sessionId?: string };
    return { ok: true, sessionId: result.sessionId ?? '' };
  } catch {
    return { ok: false, error: 'networkError' };
  }
}

export async function getSessionStatus(): Promise<SessionStatusResult> {
  const token = await getIdToken();
  if (!token) {
    return { ok: false, error: 'invalidCredentials' };
  }

  const baseUrl = apiBaseUrl();

  try {
    const response = await fetch(`${baseUrl}/api/v1/sessions/status`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        error?: { code?: string };
      } | null;
      return { ok: false, error: mapError(body?.error?.code) };
    }

    const body = (await response.json()) as {
      status?: string;
      sessionId?: string;
    };

    return {
      ok: true,
      status: (body.status as 'active' | 'invalidated' | 'none') ?? 'none',
      sessionId: body.sessionId,
    };
  } catch {
    return { ok: false, error: 'networkError' };
  }
}

export async function sendHeartbeat(
  sessionId?: string,
): Promise<{ ok: boolean }> {
  const token = await getIdToken();
  if (!token) {
    return { ok: false };
  }

  const baseUrl = apiBaseUrl();

  try {
    const response = await fetch(`${baseUrl}/api/v1/sessions/heartbeat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ sessionId }),
    });
    return { ok: response.ok };
  } catch {
    return { ok: false };
  }
}

export function sendLogoutBeacon(sessionId?: string): void {
  const user = getFirebaseAuth().currentUser;
  if (!user) {
    return;
  }
  void user
    .getIdToken()
    .then((token) => {
      void fetch(`${apiBaseUrl()}/api/v1/sessions/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ sessionId }),
        keepalive: true,
      });
    })
    .catch(() => undefined);
}

export async function updateSessionFcmToken(
  fcmToken: string,
): Promise<{ ok: boolean }> {
  const token = await getIdToken();
  if (!token) {
    return { ok: false };
  }

  const baseUrl = apiBaseUrl();

  try {
    const response = await fetch(`${baseUrl}/api/v1/sessions/fcm-token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ fcmToken }),
    });
    return { ok: response.ok };
  } catch {
    return { ok: false };
  }
}
