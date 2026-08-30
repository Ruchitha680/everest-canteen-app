export interface NotificationPayload {
  title: string;
  body: string;
  data: Record<string, string>;
}

export interface OrderPlacedNotificationData {
  orderId: string;
  items: string;
  total: string;
  username?: string;
}

/**
 * Where a push token is delivered: 'web' = FCM browser token, 'fcm' = FCM
 * device token (Android app), 'expo' = Expo push token (legacy Android).
 */
export type NotificationTokenKind = 'web' | 'fcm' | 'expo';

export interface NotificationTokenRequest {
  token: string;
  kind: NotificationTokenKind;
}

export interface NotificationTokenResponse {
  ok: boolean;
  message: string;
}
