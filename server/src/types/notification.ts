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

export interface SendNotificationResult {
  success: boolean;
  failureCount: number;
  retriedCount: number;
}
