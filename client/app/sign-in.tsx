import { useEffect, useState } from 'react';

import { Redirect } from 'expo-router';

import { LoginScreen } from '../src/features/auth/components/LoginScreen/LoginScreen';
import { SessionInvalidatedNotice } from '../src/features/auth/components/SessionInvalidatedNotice/SessionInvalidatedNotice';
import { useSession } from '../src/features/auth/context/SessionContext';
import { SceneLoader } from '../src/components/SceneLoader/SceneLoader';

export default function SignInRoute() {
  const {
    isLoading,
    isAuthenticated,
    role,
    setRole,
    sessionEndedReason,
    dismissSessionEndedNotice,
  } = useSession();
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

  // A signed-in member hammering /sign-in (typed URL, stale bookmark, back
  // button) must not be stranded on the blank login form while their session is
  // still intact. Bounce them to their role home, but only once the session is
  // confirmed restored (never while loading, and never over the involuntary-
  // revocation notice the next render is about to show).
  if (isLoading) {
    return <SceneLoader />;
  }
  if (isAuthenticated && role) {
    return <Redirect href={`/menu?role=${role}`} />;
  }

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
