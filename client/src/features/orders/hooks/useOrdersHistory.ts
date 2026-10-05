import { useCallback, useEffect, useState } from 'react';

import { useSession } from '../../auth/context/SessionContext';
import { listOrders } from '../services/ordersApi';
import {
  loadUserOrders,
  subscribeToUserOrders,
} from '../services/userOrdersStorage';
import type { OrderSummary } from '../types';

interface UseOrdersHistoryOptions {
  enableOngoingRefresh: boolean;
}

export function useOrdersHistory({
  enableOngoingRefresh,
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
    if (!enableOngoingRefresh) {
      return;
    }

    let cancelled = false;

    session
      .getIdToken()
      .then((token) => (token ? listOrders(token) : null))
      .then((response) => {
        if (!cancelled && response) {
          setOrders(response.orders);
        }

        if (!cancelled) {
          setOrdersLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setOrdersLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [enableOngoingRefresh, session.user?.uid, ordersRefresh]);

  const refreshOrders = useCallback(
    () => setOrdersRefresh((count) => count + 1),
    [],
  );

  return { orders, ordersLoaded, refreshOrders };
}
