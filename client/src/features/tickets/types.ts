import strings from '../../constants/strings.json';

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
  { id: OPEN_TAB_ID, label: strings.tickets.statusOpen, emoji: '🕒' },
  { id: RESOLVED_TAB_ID, label: strings.tickets.statusResolved, emoji: '✅' },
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
  { id: ALL_CATEGORY_ID, label: strings.tickets.categoryAll, emoji: '📋' },
  {
    id: 'electrician',
    label: strings.tickets.categoryElectrician,
    emoji: '⚡',
  },
  { id: 'plumber', label: strings.tickets.categoryPlumber, emoji: '🔧' },
  { id: 'cleaner', label: strings.tickets.categoryCleaner, emoji: '🧹' },
  { id: 'other', label: strings.tickets.categoryOther, emoji: '📦' },
];

export const SELECTABLE_TICKET_CATEGORIES: TicketCategory[] =
  TICKET_CATEGORIES.filter((category) => category.id !== ALL_CATEGORY_ID);
