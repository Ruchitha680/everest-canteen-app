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
  /** Optional free-form detail captured at raise time; never edited later. */
  description: string;
  /**
   * Relative display label (e.g. "Just now"); offline seeds keep their static
   * labels while synced tickets derive it from `createdAt`.
   */
  time: string;
  /** ISO timestamp from the server; null for local-only/offline tickets. */
  createdAt: string | null;
  /** Firebase Auth uid of the raiser; '' for anonymous offline seeds. */
  raisedByUid: string;
  /** Display name shown in the chef-only "Raised by" details row. */
  raisedByName: string;
  status: TicketStatus;
}

/** Draft payload accepted from the Report an Issue form. */
export interface TicketDraft {
  title: string;
  location: string;
  category: TicketCategoryId;
  description?: string;
}

/** Fields the edit form may change (spec 010 US1). */
export type TicketEditDraft = Pick<
  TicketDraft,
  'title' | 'location' | 'category'
>;

export const TICKET_CATEGORIES: TicketCategory[] = [
  { id: 'electrician', label: 'Electrician', emoji: '⚡' },
  { id: 'plumber', label: 'Plumber', emoji: '🔧' },
  { id: 'cleaner', label: 'Cleaner', emoji: '🧹' },
  { id: 'other', label: 'Other', emoji: '📋' },
];
