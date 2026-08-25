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

export interface FCMTokenResponse {
  ok: boolean;
  message: string;
}

export interface FCMTokenRequest {
  token: string;
}
