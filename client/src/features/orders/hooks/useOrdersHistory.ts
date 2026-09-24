import { useCallback, useEffect, useState } from 'react';
import { LayoutAnimation, Platform } from 'react-native';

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
            if (Platform.OS === 'android') {
              LayoutAnimation.configureNext(
                LayoutAnimation.Presets.easeInEaseOut,
              );
            }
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
    if (statusTab !== 'ongoing') {
      return;
    }

    let cancelled = false;

    session
      .getIdToken()
      .then((token) => (token ? listOrders(token) : null))
      .then((response) => {
        if (!cancelled && response) {
          setOrders(response.orders);

          if (response.orders.length > 0) {
            onProcessingSettled?.();
          }
        }
        if (!cancelled) {
          setOrdersLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          onProcessingSettled?.();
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
