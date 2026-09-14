export interface OrderLineItem {
  itemId: string;
  name: string;
  unitPriceRupees: number;
  quantity: number;
  lineAmountPaise: number;
}

export type OrderStatus = 'Confirmed' | 'Done';

export interface OrderSummary {
  orderId: string;
  uid: string;
  userName?: string;
  userPhone?: string;
  status: OrderStatus;
  createdAt: string;
  completedAt?: string;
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
