import { useEffect, useState } from 'react';

import { LoginScreen } from '../src/features/auth/components/LoginScreen/LoginScreen';
import { SessionInvalidatedNotice } from '../src/features/auth/components/SessionInvalidatedNotice/SessionInvalidatedNotice';
import { useSession } from '../src/features/auth/context/SessionContext';

export default function SignInRoute() {
  const { setRole, sessionEndedReason, dismissSessionEndedNotice } =
    useSession();
  const [showExpiredNotice, setShowExpiredNotice] = useState(false);
  const [showInvalidatedOverlay, setShowInvalidatedOverlay] = useState(false);

  // Spec 010 (clarification Q2): only involuntary revocations surface the
  // notice; the context reason is consumed once so later sign-outs stay
  // silent. A cross-device invalidation shows the dedicated overlay instead.
  useEffect(() => {
    if (sessionEndedReason === 'expired') {
      setShowExpiredNotice(true);
      dismissSessionEndedNotice();
    } else if (sessionEndedReason === 'invalidated') {
      setShowInvalidatedOverlay(true);
      dismissSessionEndedNotice();
    }
  }, [sessionEndedReason, dismissSessionEndedNotice]);

  // setRole is fallback-only now: LoginScreen invokes it solely for the
  // simulated-chef path; persisted sessions receive their role reactively
  // through SessionContext (spec 010).
  return (
    <>
      <LoginScreen onSignIn={setRole} sessionExpired={showExpiredNotice} />
      {showInvalidatedOverlay ? (
        <SessionInvalidatedNotice
          onDismiss={() => setShowInvalidatedOverlay(false)}
        />
      ) : null}
    </>
  );
}
