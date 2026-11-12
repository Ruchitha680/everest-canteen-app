import strings from '../../../../constants/strings.json';
import type { CartTotals } from '../../types';
import { OrderInfoNotice } from '../OrderInfoNotice/OrderInfoNotice';

interface CartSalesFooterProps {
  totals: CartTotals;
  isCompact: boolean;
}

export function CartSalesFooter({ totals, isCompact }: CartSalesFooterProps) {
  return totals.totalItems > 0 ? (
    <OrderInfoNotice
      message={strings.orders.feeDisclaimer}
      isCompact={isCompact}
      testID="orders-fee-disclaimer"
    />
  ) : null;
}
