import { useCallback, useRef, useState } from 'react';
import type { DetectionState, VerificationLandingParameters } from '../types';
import { checkRegistrationStatus } from '../../../services/registrationApi';
import {
  confirmVerificationCode,
  establishRegistrationSession,
} from '../services/verificationSession';
import {
  clearPendingRegistrationEmail,
  clearVerifiedEmail,
  consumePendingRegistrationEmail,
  peekPendingRegistrationEmail,
  setVerifiedEmail,
} from '../services/verifiedEmailSource';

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

  const handleLandingParameters = useCallback(
    (parameters: VerificationLandingParameters): void => {
      if (settledRef.current || inFlightRef.current) {
        return;
      }
      const oobCode = parameters.oobCode?.trim() ?? '';
      if (parameters.mode !== 'verifyEmail' || oobCode.length === 0) {
        return;
      }
      inFlightRef.current = true;
      void runLanding(oobCode).finally(() => {
        inFlightRef.current = false;
      });
    },
    [runLanding],
  );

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
    void active;
    inFlightRef.current = true;
    void resolveStatusFlow(remembered).finally(() => {
      inFlightRef.current = false;
    });
  }, [active, resolveStatusFlow]);

  return { state, handleLandingParameters, reCheck };
}
