import { useCallback, useEffect, useRef, useState } from 'react';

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
  const loadedOnceRef = useRef(false);

  const markLoaded = useCallback(() => {
    loadedOnceRef.current = true;
    setOrdersLoaded(true);
  }, []);

  const beginLoading = useCallback(() => {
    if (!loadedOnceRef.current) {
      setOrdersLoaded(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    loadedOnceRef.current = false;
    setOrders([]);
    setOrdersLoaded(false);
    const shouldWaitForRemote = remoteSyncEnabled();

    const refresh = () => {
      void loadUserOrders().then((cached) => {
        if (!mounted) {
          return;
        }
        const next = cached ?? [];
        setOrders(next);
        if (!shouldWaitForRemote || next.length > 0) {
          markLoaded();
        }
      });
    };

    refresh();

    const unsubscribe = subscribeToUserOrders(refresh);

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [session.user?.uid, markLoaded]);

  useEffect(() => {
    if (remoteSyncEnabled()) {
      if (statusTab === undefined) {
        markLoaded();
        return undefined;
      }

      let cancelled = false;
      beginLoading();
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
            markLoaded();
          }
        });

      return () => {
        cancelled = true;
      };
    }

    let cancelled = false;
    beginLoading();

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
          markLoaded();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [statusTab, session.user?.uid, ordersRefresh, beginLoading, markLoaded]);

  const refreshOrders = useCallback(() => {
    beginLoading();
    void loadUserOrders().then((cached) => {
      const next = cached ?? [];
      setOrders(next);
      if (!remoteSyncEnabled() || next.length > 0) {
        markLoaded();
      }
    });
    setOrdersRefresh((count) => count + 1);
  }, [beginLoading, markLoaded]);

  return { orders, ordersLoaded, refreshOrders };
}
