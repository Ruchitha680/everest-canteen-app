export type TicketStatus = 'Open' | 'Resolved';

export interface TicketFilters {
  status: TicketStatus;
  category: string;
}

export type TicketCategoryId = 'electrician' | 'plumber' | 'cleaner' | 'other';

export const ALL_CATEGORY_ID = 'all';

export interface TicketCategory {
  id: string;
  label: string;
  emoji: string;
}

export const OPEN_TAB_ID = 'open';
export const RESOLVED_TAB_ID = 'resolved';

export const STATUS_TABS: TicketCategory[] = [
  { id: OPEN_TAB_ID, label: 'Open', emoji: '🕒' },
  { id: RESOLVED_TAB_ID, label: 'Resolved', emoji: '✅' },
];

export interface Ticket {
  id: string;
  title: string;
  location: string;
  category: TicketCategoryId;
  description: string;
  time: string;
  createdAt: string | null;
  raisedByUid: string;
  raisedByRole: 'user' | 'chef';
  raisedByName: string;
  status: TicketStatus;
  notificationSent?: boolean;
  notifiedAt?: string;
}

export interface TicketDraft {
  title: string;
  location: string;
  category: TicketCategoryId;
  description?: string;
}

export type TicketEditDraft = Pick<
  TicketDraft,
  'title' | 'location' | 'category' | 'description'
>;

export const TICKET_CATEGORIES: TicketCategory[] = [
  { id: ALL_CATEGORY_ID, label: 'All', emoji: '📋' },
  { id: 'electrician', label: 'Electrician', emoji: '⚡' },
  { id: 'plumber', label: 'Plumber', emoji: '🔧' },
  { id: 'cleaner', label: 'Cleaner', emoji: '🧹' },
  { id: 'other', label: 'Other', emoji: '📦' },
];

export const SELECTABLE_TICKET_CATEGORIES: TicketCategory[] =
  TICKET_CATEGORIES.filter((category) => category.id !== ALL_CATEGORY_ID);
