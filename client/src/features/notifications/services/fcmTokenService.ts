import { apiDelete, apiPost } from '../../../services/api/apiClient';
import { logger } from '../../../utils/logger';
import type {
  NotificationTokenKind,
  NotificationTokenResponse,
} from '../types';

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
      } catch (error) {
        logger.warn(
          'Could not delete the previous web push token on this device',
          error,
        );
      }
    }

    if (idToken) {
      await removeFCMToken(token, idToken).catch(() => {});
    }
  }

  activeSessionTokens.clear();
}

export type { NotificationTokenKind, NotificationTokenResponse };
