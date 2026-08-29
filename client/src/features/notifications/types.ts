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

/** Where a push token is delivered: web browser (FCM) or Android (Expo). */
export type NotificationTokenKind = 'web' | 'expo';

export interface NotificationTokenRequest {
  token: string;
  kind: NotificationTokenKind;
}

export interface NotificationTokenResponse {
  ok: boolean;
  message: string;
}
