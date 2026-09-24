import { useEffect } from 'react';

import { usePaymentLock } from '../../orders/context/PaymentLockContext';
import type { PaymentPopup } from '../../orders/types';

interface UsePaymentLockEffectOptions {
  placing: boolean;
  processingOrder: boolean;
  paymentPopup: PaymentPopup | null;
}

export function usePaymentLockEffect({
  placing,
  processingOrder,
  paymentPopup,
}: UsePaymentLockEffectOptions): void {
  const { lock, unlock } = usePaymentLock();

  useEffect(() => {
    if (placing || processingOrder || paymentPopup !== null) {
      lock();
    } else {
      unlock();
    }
  }, [placing, processingOrder, paymentPopup, lock, unlock]);

  useEffect(() => () => unlock(), [unlock]);
}
