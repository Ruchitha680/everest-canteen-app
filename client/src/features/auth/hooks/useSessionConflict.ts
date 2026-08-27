import { useCallback, useRef, useState } from 'react';

import { signOut } from '../services/authService';
import {
  checkSession,
  invalidateSession,
} from '../services/sessionService';
import { markSessionInvalidated } from '../services/sessionTracker';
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

  const setConflictInfo = useCallback(
    (info: SessionConflictInfo | null) => {
      setConflictInfoState(info);
    },
    [],
  );

  const checkForConflict = useCallback(
    async (sessionId: string): Promise<SessionCheckResult> => {
      setIsChecking(true);
      setError(null);
      pendingSessionIdRef.current = sessionId;

      try {
        const result = await checkSession({ sessionId });

        if (result.ok && result.status === 'conflict') {
          setConflictInfoState(result.existingSession);
          pendingSessionIdRef.current = sessionId;
        } else if (!result.ok) {
          setError('Failed to check session. Please try again.');
        }

        return result;
      } catch {
        setError('Failed to check session. Please try again.');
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
        const result = await invalidateSession({
          sessionId: conflictInfo.sessionId,
        });

        if (result.ok) {
          markSessionInvalidated(conflictInfo.sessionId);
          setConflictInfoState(null);
          return result;
        }

        setError('Could not sign out the other device. Please try again.');
        return result;
      } catch {
        setError('Could not sign out the other device. Please try again.');
        return { ok: false, error: 'unexpectedError' };
      } finally {
        setIsInvalidating(false);
      }
    }, [conflictInfo]);

  const goBack = useCallback(async (): Promise<void> => {
    setIsInvalidating(true);
    setError(null);

    try {
      await signOut();
      setConflictInfoState(null);
    } catch {
      // Best effort - sign out catches errors internally
    } finally {
      setIsInvalidating(false);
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
