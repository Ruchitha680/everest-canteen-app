export type TicketStatus = 'Open' | 'Resolved';

export type TicketCategoryId = 'electrician' | 'plumber' | 'cleaner' | 'other';

/**
 * Same `{ id, label, emoji }` shape as menu's MenuCategory so the existing
 * CategoryFilterBar/CategoryPill render ticket tabs unchanged.
 */
export interface TicketCategory {
  id: TicketCategoryId;
  label: string;
  emoji: string;
}

export interface Ticket {
  id: string;
  title: string;
  location: string;
  category: TicketCategoryId;
  /** Relative display label (e.g. "Just now"); static in this feature. */
  time: string;
  status: TicketStatus;
}

/** Draft payload accepted from the Report an Issue form. */
export interface TicketDraft {
  title: string;
  location: string;
  category: TicketCategoryId;
}

export const TICKET_CATEGORIES: TicketCategory[] = [
  { id: 'electrician', label: 'Electrician', emoji: '💡' },
  { id: 'plumber', label: 'Plumber', emoji: '🚰' },
  { id: 'cleaner', label: 'Cleaner', emoji: '🧹' },
  { id: 'other', label: 'Other', emoji: '🛠️' },
];
