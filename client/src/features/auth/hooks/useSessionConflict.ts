import { useCallback, useRef, useState } from 'react';
import { Platform } from 'react-native';

import strings from '../../../constants/strings.json';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { getDeviceFCMToken } from '../../notifications/hooks/useFCMToken';
import { generateSessionId } from '../services/authService';
import { checkSession } from '../services/sessionService';
import {
  clearOwnSession,
  storeOwnSession,
  markSessionInvalidated,
} from '../services/sessionTracker';
import type {
  SessionCheckResult,
  SessionConflictInfo,
  SessionInvalidationResult,
} from '../types';

interface UseSessionConflictReturn {
  isChecking: boolean;
  isInvalidating: boolean;
  conflictInfo: SessionConflictInfo | null;
  error: string | null;
  checkForConflict: (sessionId: string) => Promise<SessionCheckResult>;
  setConflictInfo: (info: SessionConflictInfo | null) => void;
  continueHere: () => Promise<SessionInvalidationResult>;
  goBack: () => Promise<void>;
  reset: () => void;
}

export function useSessionConflict(): UseSessionConflictReturn {
  const [isChecking, setIsChecking] = useState(false);
  const [isInvalidating, setIsInvalidating] = useState(false);
  const [conflictInfo, setConflictInfoState] =
    useState<SessionConflictInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pendingSessionIdRef = useRef<string | null>(null);

  const setConflictInfo = useCallback((info: SessionConflictInfo | null) => {
    setConflictInfoState(info);
  }, []);

  const checkForConflict = useCallback(
    async (sessionId: string): Promise<SessionCheckResult> => {
      setIsChecking(true);
      setError(null);
      pendingSessionIdRef.current = sessionId;

      try {
        const fcmToken = await getDeviceFCMToken();
        const result = await checkSession({
          sessionId,
          fcmToken: fcmToken ?? undefined,
        });

        if (result.ok && result.status === 'conflict') {
          setConflictInfoState(result.existingSession);
          pendingSessionIdRef.current = sessionId;
          const uid = getFirebaseAuth().currentUser?.uid;
          if (uid) {
            clearOwnSession(uid);
          }
        } else if (!result.ok) {
          setError(strings.auth.session.checkFailed);
        }

        return result;
      } catch {
        setError(strings.auth.session.checkFailed);
        return { ok: false, error: 'unexpectedError' };
      } finally {
        setIsChecking(false);
      }
    },
    [],
  );

  const continueHere =
    useCallback(async (): Promise<SessionInvalidationResult> => {
      if (!conflictInfo) {
        return { ok: false, error: 'unexpectedError' };
      }

      setIsInvalidating(true);
      setError(null);

      try {
        // The device's Firebase auth has already succeeded during the initial
        // sign-in, so a takeover is an atomic claim of the active session
        // rather than a full re-sign-in. Running as `takeover` on the server
        // makes it idempotent: it succeeds no matter what prior session state
        // exists (no exact `sessionId` match required).
        const sessionId = generateSessionId();
        const fcmToken = await getDeviceFCMToken();
        const result = await checkSession({
          sessionId,
          takeover: true,
          deviceInfo: {
            platform:
              typeof Platform !== 'undefined' && Platform.OS === 'web'
                ? 'web'
                : 'android',
          },
          fcmToken: fcmToken ?? undefined,
        });

        if (result.ok && result.status === 'registered') {
          const auth = getFirebaseAuth();
          const uid = auth.currentUser?.uid;
          if (uid) {
            storeOwnSession(uid, sessionId);
          }
          // Notify any other tab of this same browser that its session ended.
          markSessionInvalidated();
          setConflictInfoState(null);
          return { ok: true, sessionId };
        }

        setError(strings.auth.session.invalidationFailed);
        return { ok: false, error: 'unexpectedError' };
      } catch {
        setError(strings.auth.session.invalidationFailed);
        return { ok: false, error: 'unexpectedError' };
      } finally {
        setIsInvalidating(false);
      }
    }, [conflictInfo]);

  const goBack = useCallback(async (): Promise<void> => {
    setError(null);
    setConflictInfoState(null);
    const uid = getFirebaseAuth().currentUser?.uid;
    if (uid) {
      clearOwnSession(uid);
    }
  }, []);

  const reset = useCallback(() => {
    setConflictInfoState(null);
    setError(null);
    pendingSessionIdRef.current = null;
  }, []);

  return {
    isChecking,
    isInvalidating,
    conflictInfo,
    error,
    checkForConflict,
    setConflictInfo,
    continueHere,
    goBack,
    reset,
  };
}
