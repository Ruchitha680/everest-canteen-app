export interface MenuCategory {
  id: string;
  label: string;
  emoji: string;
  isDefault?: boolean;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  minQuantity: number | null;
  maxQuantity?: number | null;
}

export type ServiceStatus = 'open' | 'paused';

export type MenuTab = 'menu' | 'orders' | 'tickets';
