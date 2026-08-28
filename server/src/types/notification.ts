export interface NotificationPayload {
  title: string;
  body: string;
  data: Record<string, string>;
}

/** Where a single push token should be delivered (unified per-user store). */
export type NotificationTokenKind = 'web' | 'expo';

/**
 * One registered push destination for a user. Web entries are FCM browser
 * tokens; `expo` entries are Expo-push-service tokens from the Android app.
 * All kinds live in the same `users/{uid}.notificationTokens` array field so
 * the backend has a single per-user list to fan out to.
 */
export interface NotificationTokenRecord {
  kind: NotificationTokenKind;
  token: string;
  registeredAt: string;
}

/** A normalized push message ready for either delivery backend. */
export interface NotificationMessage {
  token: string;
  title: string;
  body: string;
  data: Record<string, string>;
}

export interface OrderPlacedNotificationData {
  items: string;
  total: string;
  username?: string;
  phone?: string;
}

export interface SendNotificationResult {
  success: boolean;
  failureCount: number;
  retriedCount: number;
}
