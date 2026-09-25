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
  deleteFinalVisible: boolean;
  deleteLoading: boolean;
  deleteError: string | null;
  deleteBlocked: boolean;
  openDeleteFlow: () => void;
  resetDeleteFlow: () => void;
  confirmFirstStep: () => void;
  confirmFinalStep: () => Promise<void>;
}

/**
 * Owns the two-step "delete account" flow of the Profile screen (spec 008):
 * step one asks for confirmation, step two performs the deletion and surfaces
 * either a generic failure or the blocked-on-ongoing-orders case (HTTP 409).
 * Duplicate confirms while a deletion is in flight are ignored, and a missing
 * ID token aborts before any destructive work.
 */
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
  const [deleteFinalVisible, setDeleteFinalVisible] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteBlocked, setDeleteBlocked] = useState(false);
  const inFlightRef = useRef(false);

  const resetDeleteFlow = useCallback(() => {
    inFlightRef.current = false;
    setDeleteModalVisible(false);
    setDeleteFinalVisible(false);
    setDeleteLoading(false);
    setDeleteError(null);
    setDeleteBlocked(false);
  }, []);

  const openDeleteFlow = useCallback(() => {
    setDeleteError(null);
    setDeleteModalVisible(true);
  }, []);

  const confirmFirstStep = useCallback(() => {
    setDeleteError(null);
    setDeleteModalVisible(false);
    setDeleteFinalVisible(true);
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
      // The server has already removed the Firestore session doc and the
      // Firebase Auth user, so only clear this device's persisted state:
      // the Firebase Auth session, registered push tokens, and the
      // session tracker's own-session record (alerting sibling tabs).
      await unregisterPushTokens(getIdToken).catch(() => undefined);
      await signOutLocally().catch(() => undefined);
      // The local cart is keyed by the session uid (CartContext uses
      // `sessionUid` for `cart:{uid}` and Firestore sync), so prefer it
      // over the profile-record uid, which can be null or stale when the
      // account is being removed.
      const targetUid = sessionUid ?? profileUid;
      // Clear the in-memory cart too, otherwise the current provider
      // keeps showing leftover items until it remounts.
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

  return {
    deleteModalVisible,
    deleteFinalVisible,
    deleteLoading,
    deleteError,
    deleteBlocked,
    openDeleteFlow,
    resetDeleteFlow,
    confirmFirstStep,
    confirmFinalStep,
  };
}
