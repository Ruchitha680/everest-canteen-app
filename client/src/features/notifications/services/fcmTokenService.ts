import { apiDelete, apiPost } from '../../../services/api/apiClient';
import type {
  NotificationTokenKind,
  NotificationTokenResponse,
} from '../types';

/**
 * Push-token client for the signed-in user's profile (also used by the order
 * notification flow). One endpoint stores both kinds of token:
 * - web = FCM token (browser, or Android via native Firebase Messaging)
 * - expo = legacy Expo push service token from older Android builds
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
 * - 'expo': removes the stored token from the database.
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
        // The web messaging SDK throws `messaging/unsupported-browser`
        // without Service Worker support, so only use it in a real browser.
        const canUseWebMessaging =
          typeof window !== 'undefined' &&
          typeof navigator !== 'undefined' &&
          'serviceWorker' in navigator;
        if (canUseWebMessaging) {
          const { getMessaging, deleteToken } =
            await import('firebase/messaging');
          const { getApp, getApps } = await import('firebase/app');
          const app = getApps().length > 0 ? getApp() : undefined;
          if (app) {
            await deleteToken(getMessaging(app));
          }
        }
      } catch {
        // Best-effort: the stored copy is still removed below, so a failed
        // deleteToken() never blocks sign-out.
      }
    }

    if (idToken) {
      await removeFCMToken(token, idToken).catch(() => {
        // Best-effort: sign-out proceeds even if the server copy lingers.
      });
    }
  }

  activeSessionTokens.clear();
}

export type { NotificationTokenKind, NotificationTokenResponse };
