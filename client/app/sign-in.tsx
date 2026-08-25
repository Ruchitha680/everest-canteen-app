import { useEffect, useState } from 'react';

import { LoginScreen } from '../src/features/auth/components/LoginScreen/LoginScreen';
import { useSession } from '../src/features/auth/context/SessionContext';

export default function SignInRoute() {
  const { setRole, sessionEndedReason, dismissSessionEndedNotice } =
    useSession();
  const [showExpiredNotice, setShowExpiredNotice] = useState(false);

  // Spec 010 (clarification Q2): only involuntary revocations surface the
  // notice; the context reason is consumed once so later sign-outs stay
  // silent.
  useEffect(() => {
    if (sessionEndedReason === 'expired') {
      setShowExpiredNotice(true);
      dismissSessionEndedNotice();
    }
  }, [sessionEndedReason, dismissSessionEndedNotice]);

  // setRole is fallback-only now: LoginScreen invokes it solely for the
  // simulated-chef path; persisted sessions receive their role reactively
  // through SessionContext (spec 010).
  return <LoginScreen onSignIn={setRole} sessionExpired={showExpiredNotice} />;
}
