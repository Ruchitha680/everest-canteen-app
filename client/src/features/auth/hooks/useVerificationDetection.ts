import { useCallback, useEffect, useRef, useState } from 'react';
import type { DetectionState, VerificationLandingParameters } from '../types';
import {
  checkEmailAvailability,
  checkRegistrationStatus,
} from '../../../services/registrationApi';
import {
  clearPendingRegistrationEmail,
  clearVerifiedEmail,
  consumePendingRegistrationEmail,
  hasObservedUnverified,
  markUnverifiedObservation,
  peekPendingRegistrationEmail,
  setVerifiedEmail,
} from '../services/verifiedEmailSource';
import {
  confirmVerificationCode,
  establishRegistrationSession,
  stashEmailLinkForDeferredAuthentication,
} from '../services/verificationSession';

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

  // Duplicate registration guard: a completed account already owns this
  // email, so the flow stops right here with the clear duplicate message —
  // no handoff to Create Account and never a navigation to Sign In.
  const settleAlreadyRegistered = useCallback((): void => {
    if (settledRef.current) {
      return;
    }
    settledRef.current = true;
    setState('alreadyRegistered');
  }, []);

  const resolveRegistrationSessionOutcome = useCallback(
    async (email: string): Promise<void> => {
      const outcome = await establishRegistrationSession(email);
      if (outcome.ok) {
        settleVerified(email);
        return;
      }
      if (outcome.kind === 'transient') {
        setState('transientError');
        return;
      }
      if (outcome.kind === 'alreadyCompleted') {
        settleAlreadyRegistered();
        return;
      }
      settleUnrecoverable();
    },
    [settleAlreadyRegistered, settleUnrecoverable, settleVerified],
  );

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
        await resolveRegistrationSessionOutcome(email);
      } catch {
        setState('transientError');
      }
    },
    [resolveRegistrationSessionOutcome],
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
        await resolveRegistrationSessionOutcome(resolved);
      } catch {
        setState('transientError');
      }
    },
    [resolveRegistrationSessionOutcome, resolveStatusFlow, settleUnrecoverable],
  );

  // The emailed SIGN-IN link landing directly on the app proves inbox
  // ownership without provisioning anything: the raw link is stashed for the
  // deferred Create Account step, and the claimed email carries over to the
  // registration screen. A completed account reusing this landing is a
  // duplicate registration attempt — blocked before any handoff happens.
  const pendingOobCodeRef = useRef<string | undefined>(undefined);

  const runSignInLanding = useCallback(async (): Promise<void> => {
    const resolved =
      optionsRef.current.pendingEmail?.trim() ||
      peekPendingRegistrationEmail()?.trim() ||
      '';
    if (!resolved) {
      settleUnrecoverable();
      return;
    }
    const availability = await checkEmailAvailability(resolved.toLowerCase());
    if (settledRef.current) {
      return;
    }
    if (availability.status === 'alreadyRegistered') {
      settleAlreadyRegistered();
      return;
    }
    await stashEmailLinkForDeferredAuthentication(pendingOobCodeRef.current);
    if (!settledRef.current) {
      settleVerified(resolved);
    }
  }, [settleAlreadyRegistered, settleUnrecoverable, settleVerified]);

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
        pendingOobCodeRef.current = oobCode;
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

  // Background polling while the user waits after Send Verification Link.
  // Auto-navigation requires a WITNESSED transition: the first poll must see
  // the account unverified and a later one verified — proof the emailed link
  // was just clicked in some tab/window. Accounts already verified on first
  // sight are left untouched: the form stays usable and Send Verification
  // Link remains freely repeatable.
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
      console.log('[reg-debug] A poll', email, '->', status);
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
        if (optionsRef.current.active) {
          // This tab sent the link and is actively waiting on it, so finding
          // the account already verified on first sight means the link was
          // consumed elsewhere (different browser/device). Advance instead of
          // waiting for a witnessed transition, mirroring the same-browser
          // outcome reachable through the broadcast handoff.
          try {
            await resolveRegistrationSessionOutcome(email);
          } catch {
            // Transient failure — keep waiting for the next poll.
          }
        } else {
          seenVerifiedRef.current = true;
        }
        return;
      }
      try {
        await resolveRegistrationSessionOutcome(email);
      } catch {
        // Transient failure — keep waiting for the next poll.
      }
    } finally {
      inFlightRef.current = false;
    }
  }, [resolveRegistrationSessionOutcome]);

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
