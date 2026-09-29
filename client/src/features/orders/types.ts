export type StatusTab = 'ongoing' | 'delivered';

export interface CartLine {
  id: string;
  name: string;
  price: number;
  imageUrl: string | null;
  qty: number;
  minQuantity: number | null;
  maxQuantity: number | null;
  isUnavailable: boolean;
  isBelowMinimum: boolean;
  requiredMinimum: number | null;
}

export interface CartTotals {
  totalItems: number;
  formattedTotal: string;
  countLabel: string;
}

export interface OrderLineItem {
  itemId: string;
  name: string;
  unitPriceRupees: number;
  quantity: number;
  lineAmountPaise: number;
}

export type OrderStatus = 'Confirmed' | 'Accepted' | 'Done' | 'Cancelled';

export interface OrderSummary {
  orderId: string;
  uid: string;
  userName?: string;
  userPhone?: string;
  status: OrderStatus;
  createdAt: string;
  completedAt?: string;
  razorpayOrderId?: string;
  items: OrderLineItem[];
  amountPaise: number;
  currency: 'INR';
}

export type PaymentPopupVariant = 'success' | 'error';

export interface PaymentPopup {
  variant: PaymentPopupVariant;
  title: string;
  message: string;
}
