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

export type NotificationTokenKind = 'web' | 'fcm' | 'expo';

export interface NotificationTokenRequest {
  token: string;
  kind: NotificationTokenKind;
}

export interface NotificationTokenResponse {
  ok: boolean;
  message: string;
}
