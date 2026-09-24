import type { Request, Response } from 'express';

import {
  registerToken,
  removeToken,
  setNotificationsEnabled,
} from '../services/fcmTokenService';
import type { AuthenticatedRequest } from '../types/http';
import type { NotificationTokenKind } from '../types/notification';
import { failure, ok } from '../utils/responses';
import { logger } from '../utils/logger';

const TOKEN_KINDS: ReadonlyArray<NotificationTokenKind> = [
  'web',
  'fcm',
  'expo',
];

function isTokenKind(value: unknown): value is NotificationTokenKind {
  return (
    typeof value === 'string' &&
    TOKEN_KINDS.includes(value as NotificationTokenKind)
  );
}

function requireUid(req: Request, res: Response): string | null {
  const { uid } = req as AuthenticatedRequest;
  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return null;
  }
  return uid;
}

/**
 * Opens a push destination against the signed-in user. The unified store uses
 * one `users/{uid}.notificationTokens` list for web FCM browser tokens,
 * Android FCM device tokens, and legacy Expo-push tokens, so the
 * order-notification flow, the chef ticket-notification flow, and the client
 * share the exact same endpoint.
 */
export async function registerFCMTokenHandler(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    const uid = requireUid(req, res);
    if (!uid) {
      return;
    }
    const body = (req.body ?? {}) as { token?: unknown; kind?: unknown };
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    const kind: NotificationTokenKind = isTokenKind(body.kind)
      ? body.kind
      : 'web';

    if (!token) {
      failure(res, 400, 'VALIDATION', 'A push token is required');
      return;
    }

    await registerToken(uid, token, kind);
    ok(res, {
      ok: true,
      message: `Registered ${kind} push token`,
    });
  } catch (err) {
    logger.error('[Notification] Token registration failed:', err);
    failure(res, 500, 'INTERNAL', 'Failed to register push token');
  }
}

export async function removeFCMTokenHandler(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    const uid = requireUid(req, res);
    if (!uid) {
      return;
    }
    const token =
      typeof req.query.token === 'string' ? req.query.token.trim() : '';

    if (!token) {
      failure(res, 400, 'VALIDATION', 'A push token is required');
      return;
    }

    await removeToken(uid, token);
    ok(res, { ok: true, message: 'Push token removed' });
  } catch (err) {
    logger.error('[Notification] Token removal failed:', err);
    failure(res, 500, 'INTERNAL', 'Failed to remove push token');
  }
}

export async function setNotificationsEnabledHandler(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    const uid = requireUid(req, res);
    if (!uid) {
      return;
    }
    const body = (req.body ?? {}) as { enabled?: unknown };
    if (typeof body.enabled !== 'boolean') {
      failure(res, 400, 'VALIDATION', 'A boolean enabled value is required');
      return;
    }

    await setNotificationsEnabled(uid, body.enabled);
    ok(res, {
      ok: true,
      notificationsEnabled: body.enabled,
      message: 'Notification preference updated',
    });
  } catch (err) {
    logger.error('[Notification] Preference update failed:', err);
    failure(res, 500, 'INTERNAL', 'Failed to update notification preference');
  }
}
