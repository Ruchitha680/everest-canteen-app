export interface NotificationPayload {
  title: string;
  body: string;
  data: Record<string, string>;
}

/**
 * Where a single push token should be delivered (unified per-user store):
 * - 'web' = FCM browser token (registered by the web client)
 * - 'fcm' = FCM device registration token (registered by the Android app)
 * - 'expo' = Expo-push-service token (legacy Android registrations)
 * 'web' and 'fcm' tokens are both delivered by Firebase Cloud Messaging
 * (`sendEach`); 'expo' tokens go to Expo's push service.
 */
export type NotificationTokenKind = 'web' | 'fcm' | 'expo';

/**
 * One registered push destination for a user. `web` entries are FCM browser
 * tokens, `fcm` entries are FCM device tokens from the Android app, and
 * `expo` entries are Expo-push-service tokens (legacy). All kinds live in the
 * same `users/{uid}.notificationTokens` array field so the backend has a
 * single per-user list to fan out to.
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

/**
 * FCM `data` map for the "ticket resolved" push sent to the ticket reporter
 * (spec 012-ticket-resolved-notification): lets the client distinguish this
 * push and surface the resolved ticket's identifying info.
 */
export interface TicketResolvedNotificationData {
  type: 'ticket-resolved';
  ticketId: string;
  ticketTitle: string;
  location: string;
  category: string;
}
