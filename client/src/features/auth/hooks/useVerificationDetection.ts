import { useCallback, useEffect, useRef, useState } from 'react';
import type { DetectionState, VerificationLandingParameters } from '../types';
import { checkRegistrationStatus } from '../../../services/registrationApi';
import {
  completeSignInFromEmailLink,
  confirmVerificationCode,
  establishRegistrationSession,
} from '../services/verificationSession';
import {
  clearPendingRegistrationEmail,
  clearVerifiedEmail,
  consumePendingRegistrationEmail,
  hasObservedUnverified,
  markUnverifiedObservation,
  peekPendingRegistrationEmail,
  setVerifiedEmail,
} from '../services/verifiedEmailSource';

export const VERIFICATION_POLL_INTERVAL_MS = 4000;

interface UseVerificationDetectionOptions {
  pendingEmail: string | null;
  active: boolean;
  onVerified: () => void;
  onUnrecoverable: () => void;
}

function isRecoveryActionCodeError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes('auth/invalid-action-code');
}

export function useVerificationDetection({
  pendingEmail,
  active,
  onVerified,
  onUnrecoverable,
}: UseVerificationDetectionOptions): {
  state: DetectionState;
  handleLandingParameters: (parameters: VerificationLandingParameters) => void;
  reCheck: () => void;
} {
  const [state, setState] = useState<DetectionState>('idle');
  const optionsRef = useRef({
    pendingEmail,
    active,
    onVerified,
    onUnrecoverable,
  });
  optionsRef.current = { pendingEmail, active, onVerified, onUnrecoverable };
  const settledRef = useRef(false);
  const inFlightRef = useRef(false);

  const settleUnrecoverable = useCallback((): void => {
    if (settledRef.current) {
      return;
    }
    settledRef.current = true;
    clearVerifiedEmail();
    clearPendingRegistrationEmail();
    setState('unrecoverable');
    optionsRef.current.onUnrecoverable();
  }, []);

  const settleVerified = useCallback((identity: string): void => {
    if (settledRef.current) {
      return;
    }
    settledRef.current = true;
    clearPendingRegistrationEmail();
    setVerifiedEmail(identity);
    setState('verified');
    optionsRef.current.onVerified();
  }, []);

  const resolveStatusFlow = useCallback(
    async (email: string): Promise<void> => {
      const status = await checkRegistrationStatus(email);
      if (settledRef.current) {
        return;
      }
      if (status === 'unverified') {
        return;
      }
      if (status !== 'verified') {
        setState('transientError');
        return;
      }
      try {
        const outcome = await establishRegistrationSession(email);
        if (outcome.ok) {
          settleVerified(email);
        } else if (outcome.kind === 'transient') {
          setState('transientError');
        } else {
          settleUnrecoverable();
        }
      } catch {
        setState('transientError');
      }
    },
    [settleUnrecoverable, settleVerified],
  );

  const runLanding = useCallback(
    async (oobCode: string): Promise<void> => {
      let identity: string | null = null;
      try {
        identity = await confirmVerificationCode(oobCode);
      } catch (error) {
        if (!isRecoveryActionCodeError(error)) {
          setState('transientError');
          return;
        }
        // The code may already have been applied by the hosted email
        // handler. Fall back to resolving through the status endpoint.
        const remembered = peekPendingRegistrationEmail()?.trim() ?? '';
        if (remembered) {
          await resolveStatusFlow(remembered);
          return;
        }
        settleUnrecoverable();
        return;
      }

      const recovered = identity?.trim() ?? '';
      const resolved =
        recovered.length > 0 ? recovered : consumePendingRegistrationEmail();

      if (!resolved) {
        settleUnrecoverable();
        return;
      }

      try {
        const outcome = await establishRegistrationSession(resolved);
        if (outcome.ok) {
          settleVerified(resolved);
        } else if (outcome.kind === 'transient') {
          setState('transientError');
        } else {
          settleUnrecoverable();
        }
      } catch {
        setState('transientError');
      }
    },
    [resolveStatusFlow, settleUnrecoverable, settleVerified],
  );

  // The emailed SIGN-IN link lands directly on the app (Firebase forwards
  // signIn-mode links without its hosted page). Completing it authenticates
  // the user and marks the email verified in one step — no server hop.
  const runSignInLanding = useCallback(async (): Promise<void> => {
    const resolved =
      optionsRef.current.pendingEmail?.trim() ||
      peekPendingRegistrationEmail()?.trim() ||
      '';
    if (!resolved) {
      settleUnrecoverable();
      return;
    }
    try {
      await completeSignInFromEmailLink(resolved);
      if (!settledRef.current) {
        settleVerified(resolved);
      }
    } catch (error) {
      if (!isRecoveryActionCodeError(error)) {
        setState('transientError');
        return;
      }
      settleUnrecoverable();
    }
  }, [settleUnrecoverable, settleVerified]);

  const handleLandingParameters = useCallback(
    (parameters: VerificationLandingParameters): void => {
      if (settledRef.current || inFlightRef.current) {
        return;
      }
      const oobCode = parameters.oobCode?.trim() ?? '';
      if (oobCode.length === 0) {
        return;
      }
      if (parameters.mode === 'signIn') {
        inFlightRef.current = true;
        void runSignInLanding().finally(() => {
          inFlightRef.current = false;
        });
        return;
      }
      if (parameters.mode !== 'verifyEmail') {
        return;
      }
      inFlightRef.current = true;
      void runLanding(oobCode).finally(() => {
        inFlightRef.current = false;
      });
    },
    [runLanding, runSignInLanding],
  );

  // Background polling while the user waits after Send Link. Auto-navigation
  // requires a WITNESSED transition: the first poll must see the account
  // unverified and a later one verified — proof the emailed link was just
  // clicked in some tab/window. Accounts already verified on first sight are
  // left untouched: the form stays usable and Send Link remains freely
  // repeatable.
  const seenVerifiedRef = useRef(false);
  const awaitVerifiedTransition = useCallback(async (): Promise<void> => {
    if (settledRef.current || inFlightRef.current || seenVerifiedRef.current) {
      return;
    }
    const email = optionsRef.current.pendingEmail?.trim() ?? '';
    if (!email || !optionsRef.current.active) {
      return;
    }
    inFlightRef.current = true;
    try {
      const status = await checkRegistrationStatus(email);
      if (settledRef.current) {
        return;
      }
      if (status === 'unverified') {
        markUnverifiedObservation();
        return;
      }
      if (status !== 'verified') {
        return;
      }
      if (!hasObservedUnverified()) {
        seenVerifiedRef.current = true;
        return;
      }
      const outcome = await establishRegistrationSession(email);
      if (outcome.ok) {
        settleVerified(email);
      } else if (outcome.kind === 'transient') {
        setState('transientError');
      } else {
        settleUnrecoverable();
      }
    } catch {
      // Transient failure — keep waiting for the next poll.
    } finally {
      inFlightRef.current = false;
    }
  }, [settleUnrecoverable, settleVerified]);

  useEffect(() => {
    if (!active || state !== 'idle') {
      return undefined;
    }
    const timer = setInterval(() => {
      void awaitVerifiedTransition();
    }, VERIFICATION_POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [active, state, awaitVerifiedTransition]);

  const reCheck = useCallback((): void => {
    if (settledRef.current || inFlightRef.current) {
      return;
    }
    const remembered =
      optionsRef.current.pendingEmail?.trim() ||
      peekPendingRegistrationEmail()?.trim() ||
      '';
    if (!remembered) {
      return;
    }
    inFlightRef.current = true;
    void resolveStatusFlow(remembered).finally(() => {
      inFlightRef.current = false;
    });
  }, [resolveStatusFlow]);

  return { state, handleLandingParameters, reCheck };
}
