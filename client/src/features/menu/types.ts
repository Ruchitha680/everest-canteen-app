export interface MenuCategory {
  id: string;
  label: string;
  emoji: string;
  /** True for the built-in categories (Breakfast, Lunch, ...) that the chef
   *  cannot delete. Undefined for the "All" pseudo-category. */
  isDefault?: boolean;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  /** Always null in this feature — cards render a skeleton placeholder. */
  imageUrl: string | null;
  isAvailable: boolean;
  minQuantity: number | null;
  /** Hard ceiling for the quantity stepper / cart. Optional for legacy
   *  persisted data; when absent, services default to a standard ceiling. */
  maxQuantity?: number | null;
}

export type ServiceStatus = 'open' | 'paused';

export type MenuTab = 'menu' | 'orders' | 'tickets';
