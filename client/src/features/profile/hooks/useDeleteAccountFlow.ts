import { useCallback, useRef, useState } from 'react';

import strings from '../../../constants/strings.json';
import { ApiError } from '../../../services/api/apiClient';
import { useSession } from '../../auth/context/SessionContext';
import { signOutLocally } from '../../auth/services/authService';
import {
  clearOwnSession,
  markSessionInvalidated,
} from '../../auth/services/sessionTracker';
import { clearCartQuantities } from '../../cart/services/cartStorage';
import { useCart } from '../../cart/context/CartContext';
import { unregisterPushTokens } from '../../notifications/services/fcmTokenService';
import { clearUserOrders } from '../../orders/services/userOrdersStorage';
import { deleteAccount } from '../services/profileService';

export interface DeleteAccountFlow {
  deleteModalVisible: boolean;
  deleteLoading: boolean;
  deleteError: string | null;
  deleteBlocked: boolean;
  openDeleteFlow: () => void;
  resetDeleteFlow: () => void;
  confirmFirstStep: () => void;
}

export function useDeleteAccountFlow({
  profileUid,
  onDeleted,
}: {
  profileUid: string | null | undefined;
  onDeleted: () => void;
}): DeleteAccountFlow {
  const { getIdToken, clearSession, uid: sessionUid } = useSession();
  const { reset: resetCart } = useCart();
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteBlocked, setDeleteBlocked] = useState(false);
  const inFlightRef = useRef(false);

  const resetDeleteFlow = useCallback(() => {
    inFlightRef.current = false;
    setDeleteModalVisible(false);
    setDeleteLoading(false);
    setDeleteError(null);
    setDeleteBlocked(false);
  }, []);

  const openDeleteFlow = useCallback(() => {
    setDeleteError(null);
    setDeleteModalVisible(true);
  }, []);

  const confirmFinalStep = useCallback(async () => {
    if (inFlightRef.current) {
      return;
    }
    inFlightRef.current = true;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        setDeleteError(strings.profile.deleteError);
        return;
      }
      await deleteAccount(token);
      await unregisterPushTokens(getIdToken).catch(() => undefined);
      await signOutLocally().catch(() => undefined);
      const targetUid = sessionUid ?? profileUid;
      resetCart();
      if (targetUid) {
        clearOwnSession(targetUid);
        await clearCartQuantities(targetUid).catch(() => undefined);
      }
      await clearUserOrders().catch(() => undefined);
      markSessionInvalidated();
      resetDeleteFlow();
      clearSession();
      onDeleted();
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 409) {
        setDeleteBlocked(true);
        setDeleteError(strings.profile.deleteOngoingOrders);
      } else {
        setDeleteBlocked(false);
        setDeleteError(strings.profile.deleteError);
      }
    } finally {
      inFlightRef.current = false;
      setDeleteLoading(false);
    }
  }, [
    clearSession,
    getIdToken,
    onDeleted,
    profileUid,
    resetCart,
    resetDeleteFlow,
    sessionUid,
  ]);

  const confirmFirstStep = useCallback(() => {
    setDeleteError(null);
    void confirmFinalStep();
  }, [confirmFinalStep]);

  return {
    deleteModalVisible,
    deleteLoading,
    deleteError,
    deleteBlocked,
    openDeleteFlow,
    resetDeleteFlow,
    confirmFirstStep,
  };
}
