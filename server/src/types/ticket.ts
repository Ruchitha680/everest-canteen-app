export type TicketStatus = 'Open' | 'Resolved';

export type TicketCategoryId = 'electrician' | 'plumber' | 'cleaner' | 'other';

export type TicketRole = 'user' | 'chef';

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
  notificationSent?: boolean;
  notifiedAt?: string;
}

export interface TicketResponse {
  ticket: TicketDocument;
}

export interface TicketsListResponse {
  tickets: TicketDocument[];
}
