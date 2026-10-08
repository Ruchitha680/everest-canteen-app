import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { useSession } from '../../auth/context/SessionContext';
import { useNotificationPreference } from '../../profile/hooks/useNotificationPreference';
import { logger } from '../../../utils/logger';

export const MIN_NOTIFICATION_ENABLE_MS = 2000;

interface UseNotificationBannerOptions {
  active: boolean;
  cartHasItems: boolean;
  ongoingOrderIds: string[];
}

export function useNotificationBanner({
  active,
  cartHasItems,
  ongoingOrderIds,
}: UseNotificationBannerOptions): {
  showNotificationBanner: boolean;
  enablingNotifications: boolean;
  notificationPopupVisible: boolean;
  setNotificationPopupVisible: (visible: boolean) => void;
  handleEnableNotifications: () => void;
  handleDismissNotificationBanner: () => void;
} {
  const session = useSession();

  const {
    enabled: notificationsEnabled,
    optedOut: notificationsOptedOut,
    setEnabled: setNotificationEnabled,
  } = useNotificationPreference(session.getIdToken);
  const [suppressedOrderIds, setSuppressedOrderIds] = useState<string[] | null>(
    null,
  );
  const [notificationPopupVisible, setNotificationPopupVisible] =
    useState(false);
  const [enablingNotifications, setEnablingNotifications] = useState(false);

  useEffect(() => {
    if (suppressedOrderIds === null) {
      return;
    }

    const newOrderConfirmed = ongoingOrderIds.some(
      (id) => !suppressedOrderIds.includes(id),
    );
    if (newOrderConfirmed) {
      setSuppressedOrderIds(null);
    }
  }, [ongoingOrderIds, suppressedOrderIds]);

  const showNotificationBanner =
    active &&
    cartHasItems &&
    !notificationsEnabled &&
    !notificationsOptedOut &&
    suppressedOrderIds === null;

  const gateKey = [
    active,
    cartHasItems,
    notificationsEnabled,
    notificationsOptedOut,
    suppressedOrderIds === null,
  ].join('|');
  const lastGateKeyRef = useRef<string | null>(null);
  if (lastGateKeyRef.current !== gateKey) {
    lastGateKeyRef.current = gateKey;
    logger.info('[useNotificationBanner] gates', {
      active,
      cartHasItems,
      notificationsEnabled,
      notificationsOptedOut,
      suppressedForOrders: suppressedOrderIds,
      showNotificationBanner,
    });
  }

  const handleDismissNotificationBanner = useCallback(() => {
    setSuppressedOrderIds([...ongoingOrderIds]);
  }, [ongoingOrderIds]);

  const handleEnableNotifications = useCallback(() => {
    if (Platform.OS === 'web') {
      setNotificationPopupVisible(true);
      return;
    }
    if (enablingNotifications) {
      return;
    }

    setEnablingNotifications(true);
    const minLoader = new Promise<void>((resolve) =>
      setTimeout(() => resolve(), MIN_NOTIFICATION_ENABLE_MS),
    );
    void Promise.all([setNotificationEnabled(true), minLoader]).finally(() => {
      setEnablingNotifications(false);
      handleDismissNotificationBanner();
    });
  }, [
    enablingNotifications,
    handleDismissNotificationBanner,
    setNotificationEnabled,
  ]);

  return {
    showNotificationBanner,
    enablingNotifications,
    notificationPopupVisible,
    setNotificationPopupVisible,
    handleEnableNotifications,
    handleDismissNotificationBanner,
  };
}
