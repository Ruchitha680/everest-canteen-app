import { useCallback, useRef, useState } from 'react';
import { Platform } from 'react-native';

import strings from '../../../constants/strings.json';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { logger } from '../../../utils/logger';
import { getDeviceFCMToken } from '../../notifications/hooks/useFCMToken';
import { generateSessionId } from '../services/authService';
import { checkSession } from '../services/sessionService';
import { getDeviceId } from '../services/deviceIdentity';
import {
  storeOwnSession,
  markSessionInvalidated,
} from '../services/sessionTracker';
import type {
  SessionCheckResult,
  SessionConflictInfo,
  SessionInvalidationResult,
} from '../types';

const FCM_TOKEN_TIMEOUT_MS = 5_000;
const TAKEOVER_TIMEOUT_MS = 15_000;

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  fallback: T,
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

function getFcmTokenBounded(): Promise<string | null> {
  return withTimeout(
    getDeviceFCMToken().catch(() => null),
    FCM_TOKEN_TIMEOUT_MS,
    null,
  );
}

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
        const fcmToken = await getFcmTokenBounded();
        const result = await checkSession({
          sessionId,
          fcmToken: fcmToken ?? undefined,
        });

        if (result.ok && result.status === 'conflict') {
          setConflictInfoState(result.existingSession);
          pendingSessionIdRef.current = sessionId;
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
        const sessionId = generateSessionId();
        const platform: 'web' | 'android' =
          typeof Platform !== 'undefined' && Platform.OS === 'web'
            ? 'web'
            : 'android';
        const fcmTokenPromise = getFcmTokenBounded();
        const deviceId = await getDeviceId().catch(() => null);
        const deviceInfo: {
          platform?: 'web' | 'android';
          deviceId?: string;
        } = {
          platform,
          deviceId: deviceId ?? undefined,
        };

        // Best-effort: a token failure must never prevent a takeover attempt.
        const fcmToken = await fcmTokenPromise;
        const attempt = (): Promise<SessionCheckResult> =>
          withTimeout(
            checkSession({
              sessionId,
              takeover: true,
              deviceInfo,
              fcmToken: fcmToken ?? undefined,
            }),
            TAKEOVER_TIMEOUT_MS,
            { ok: false, error: 'networkError' },
          );
        let result = await attempt();

        if (!result.ok) {
          const auth = getFirebaseAuth();
          const uid = auth.currentUser?.uid;
          if (uid) {
            try {
              await auth.currentUser.getIdToken(true);
            } catch (error) {
              logger.warn(
                'Session takeover: id token refresh failed before retrying',
                error,
              );
            }
          }
          result = await attempt();
        }

        if (result.ok && result.status === 'registered') {
          const auth = getFirebaseAuth();
          const uid = auth.currentUser?.uid;
          if (uid) {
            storeOwnSession(uid, sessionId);
          }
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
