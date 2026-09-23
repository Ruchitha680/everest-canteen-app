export interface NotificationPayload {
  title: string;
  body: string;
  data: Record<string, string>;
}

export type NotificationTokenKind = 'web' | 'fcm' | 'expo';

export interface NotificationTokenRecord {
  kind: NotificationTokenKind;
  token: string;
  registeredAt: string;
}

export interface TicketResolvedNotificationData {
  type: 'ticket-resolved';
  ticketId: string;
  ticketTitle: string;
  location: string;
  category: string;
}
