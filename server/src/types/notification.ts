export interface NotificationPayload {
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
