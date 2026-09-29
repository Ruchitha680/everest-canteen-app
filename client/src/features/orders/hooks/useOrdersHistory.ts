import { useCallback, useEffect, useState } from 'react';

import { useSession } from '../../auth/context/SessionContext';
import { listOrders } from '../services/ordersApi';
import {
  loadUserOrders,
  subscribeToUserOrders,
} from '../services/userOrdersStorage';
import type { OrderSummary, StatusTab } from '../types';

interface UseOrdersHistoryOptions {
  statusTab: StatusTab;
  onProcessingSettled?: () => void;
}

export function useOrdersHistory({
  statusTab,
  onProcessingSettled,
}: UseOrdersHistoryOptions): {
  orders: OrderSummary[];
  ordersLoaded: boolean;
  refreshOrders: () => void;
} {
  const session = useSession();
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [ordersRefresh, setOrdersRefresh] = useState(0);

  useEffect(() => {
    let mounted = true;

    const refresh = () => {
      void loadUserOrders().then((cached) => {
        if (mounted) {
          if (cached) {
            setOrders(cached);
          }
          setOrdersLoaded(true);
        }
      });
    };

    refresh();

    const unsubscribe = subscribeToUserOrders(refresh, () =>
      session.getIdToken(),
    );

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [session.user?.uid]);

  useEffect(() => {
    let cancelled = false;

    session
      .getIdToken()
      .then((token) => (token ? listOrders(token) : null))
      .then((response) => {
        if (!cancelled && response) {
          setOrders(response.orders);

          if (statusTab === 'ongoing' && response.orders.length > 0) {
            onProcessingSettled?.();
          }
        }
        if (!cancelled) {
          setOrdersLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          if (statusTab === 'ongoing') {
            onProcessingSettled?.();
          }
          setOrdersLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [statusTab, session.user?.uid, ordersRefresh, onProcessingSettled]);

  const refreshOrders = useCallback(
    () => setOrdersRefresh((count) => count + 1),
    [],
  );

  return { orders, ordersLoaded, refreshOrders };
}
