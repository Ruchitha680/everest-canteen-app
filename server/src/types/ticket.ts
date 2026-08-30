export type TicketStatus = 'Open' | 'Resolved';

export type TicketCategoryId = 'electrician' | 'plumber' | 'cleaner' | 'other';

export type TicketRole = 'user' | 'chef';

/**
 * One maintenance report (spec 010). Field naming follows the existing
 * documents (`uid`, ISO string timestamps) and stores everything the
 * details view renders; "Raised by" visibility stays a UI concern.
 */
export interface TicketDocument {
  ticketId: string;
  uid: string;
  raisedByRole: TicketRole;
  raisedByName: string;
  title: string;
  location: string;
  category: TicketCategoryId;
  description: string;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
  /**
   * Idempotency guard for the Chef "ticket raised" push notification (spec 012):
   * set atomically by the onCreate Cloud Function before sending, and re-checked
   * so duplicate at-least-once trigger invocations never re-notify.
   */
  notificationSent?: boolean;
  /** ISO timestamp of when the Chef notification was sent (spec 012). */
  notifiedAt?: string;
}

export interface TicketResponse {
  ticket: TicketDocument;
}

export interface TicketsListResponse {
  tickets: TicketDocument[];
}
