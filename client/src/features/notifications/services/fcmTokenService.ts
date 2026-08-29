import { apiDelete, apiPost } from '../../../services/api/apiClient';
import type {
  NotificationTokenKind,
  NotificationTokenResponse,
} from '../types';

/**
 * Push-token client for the signed-in user's profile (also used by the order
 * notification flow). One endpoint stores both kinds of token:
 * - web = FCM browser token (this is how order notifications are delivered)
 * - fcm = FCM device token from the Android app
 * - expo = Expo push service token (legacy Android registrations)
 * `kind` is sent in the body so the unified server store
 * (`users/{uid}.notificationTokens`) can fan out to either backend.
 */
export function registerFCMToken(
  token: string,
  kind: NotificationTokenKind,
  authToken: string,
): Promise<NotificationTokenResponse> {
  return apiPost<NotificationTokenResponse>(
    '/api/v1/users/fcm-token',
    { token, kind },
    { authToken },
  );
}

export function removeFCMToken(
  token: string,
  authToken: string,
): Promise<NotificationTokenResponse> {
  return apiDelete<NotificationTokenResponse>(
    `/api/v1/users/fcm-token?token=${encodeURIComponent(token)}`,
    { authToken },
  );
}

/**
 * In-memory record of the push token(s) registered during the current sign-in,
 * kept so a later sign-out can unregister exactly those destinations (Bug 3:
 * a logged-out Chef must not keep receiving pushes).
 */
const activeSessionTokens = new Map<NotificationTokenKind, string>();

export function rememberPushToken(
  token: string,
  kind: NotificationTokenKind,
): void {
  const known = activeSessionTokens.get(kind);
  if (known === token) {
    return;
  }
  activeSessionTokens.set(kind, token);
}

/**
 * Unregisters every token registered during this session on sign-out:
 * - 'web': calls firebase deleteToken() so the subscription stops at Firebase
 *   too, then removes the stored token from the profile in the database.
 * - 'fcm'/'expo': removes the stored token from the database.
 * Best-effort and never throws; sign-out proceeds regardless.
 */
export async function unregisterPushTokens(
  getIdToken: () => Promise<string | null>,
): Promise<void> {
  if (activeSessionTokens.size === 0) {
    return;
  }

  const idToken = await getIdToken().catch(() => null);

  for (const [kind, token] of activeSessionTokens) {
    if (kind === 'web') {
      try {
        const { getMessaging, deleteToken } =
          await import('firebase/messaging');
        const { getApp, getApps } = await import('firebase/app');
        const app = getApps().length > 0 ? getApp() : undefined;
        if (app) {
          await deleteToken(getMessaging(app));
        }
      } catch (err) {
        console.warn('[Notification] deleteToken failed on logout:', err);
      }
    }

    if (idToken) {
      await removeFCMToken(token, idToken).catch((err) => {
        console.warn('[Notification] Token removal on logout failed:', err);
      });
    }
  }

  activeSessionTokens.clear();
}

export type { NotificationTokenKind, NotificationTokenResponse };
