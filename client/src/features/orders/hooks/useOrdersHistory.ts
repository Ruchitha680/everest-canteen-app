import { useCallback, useEffect, useState } from 'react';

import { useSession } from '../../auth/context/SessionContext';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { listOrders } from '../services/ordersApi';
import {
  loadUserOrders,
  subscribeToUserOrders,
} from '../services/userOrdersStorage';
import type { OrderSummary, StatusTab } from '../types';

interface UseOrdersHistoryOptions {
  statusTab?: StatusTab;
}

export function useOrdersHistory({ statusTab }: UseOrdersHistoryOptions): {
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
    setOrders([]);
    setOrdersLoaded(false);
    const shouldWaitForRemote = remoteSyncEnabled();

    const refresh = () => {
      void loadUserOrders().then((cached) => {
        if (mounted) {
          setOrders(cached ?? []);
          if (!shouldWaitForRemote) {
            setOrdersLoaded(true);
          }
        }
      });
    };

    refresh();

    const unsubscribe = subscribeToUserOrders(refresh);

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [session.user?.uid]);

  useEffect(() => {
    if (remoteSyncEnabled()) {
      if (statusTab === undefined) {
        setOrdersLoaded(true);
        return undefined;
      }

      let cancelled = false;
      setOrdersLoaded(false);
      session
        .getIdToken()
        .then((token) => (token ? listOrders(token) : null))
        .then((response) => {
          if (!cancelled && response) {
            setOrders(response.orders);
          }
        })
        .catch(() => undefined)
        .finally(() => {
          if (!cancelled) {
            setOrdersLoaded(true);
          }
        });

      return () => {
        cancelled = true;
      };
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
  }, [statusTab, session.user?.uid, ordersRefresh]);

  const refreshOrders = useCallback(() => {
    void loadUserOrders().then((cached) => {
      setOrders(cached ?? []);
      if (!remoteSyncEnabled()) {
        setOrdersLoaded(true);
      }
    });
    setOrdersLoaded(false);
    setOrdersRefresh((count) => count + 1);
  }, []);

  return { orders, ordersLoaded, refreshOrders };
}
