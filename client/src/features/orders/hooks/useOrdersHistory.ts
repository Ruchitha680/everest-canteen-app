import { useCallback, useEffect, useState } from 'react';

import { useSession } from '../../auth/context/SessionContext';
import { listOrders } from '../services/ordersApi';
import {
  loadUserOrderCounts,
  loadUserOrders,
  subscribeToUserOrders,
} from '../services/userOrdersStorage';
import type { OrderCounts, OrderSummary, StatusTab } from '../types';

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
  counts: OrderCounts | null;
  refreshOrders: () => void;
} {
  const session = useSession();
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [counts, setCounts] = useState<OrderCounts | null>(null);
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [ordersRefresh, setOrdersRefresh] = useState(0);

  useEffect(() => {
    let mounted = true;

    const refresh = () => {
      void Promise.all([loadUserOrders(), loadUserOrderCounts()]).then(
        ([cached, cachedCounts]) => {
          if (mounted) {
            if (cached) {
              setOrders(cached);
              setCounts(cachedCounts);
            }
            setOrdersLoaded(true);
          }
        },
      );
    };

    refresh();

    const unsubscribe = subscribeToUserOrders(
      refresh,
      () => session.getIdToken(),
      statusTab,
    );

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [session.user?.uid, statusTab]);

  useEffect(() => {
    let cancelled = false;

    session
      .getIdToken()
      .then((token) => (token ? listOrders(token, statusTab) : null))
      .then((response) => {
        if (!cancelled && response) {
          setOrders(response.orders);
          setCounts(response.counts ?? null);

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

  return { orders, ordersLoaded, counts, refreshOrders };
}
