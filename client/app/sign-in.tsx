import { useEffect, useRef, useState } from 'react';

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

  // A single session end fires several auth events (the emergency sign-out
  // plus follow-up nulls). Only the FIRST reason should surface — once the
  // member dismissed it, a later event mis-labelled 'expired' must not raise
  // the yellow banner out of nowhere.
  const surfacedRef = useRef(false);

  // Spec 010 (clarification Q2): only involuntary revocations surface the
  // notice; the context reason is consumed once so later sign-outs stay
  // silent. A cross-device invalidation shows the dedicated overlay instead.
  useEffect(() => {
    if (!sessionEndedReason || surfacedRef.current) {
      return;
    }
    surfacedRef.current = true;
    if (sessionEndedReason === 'expired') {
      setShowExpiredNotice(true);
    } else if (sessionEndedReason === 'invalidated') {
      setShowInvalidatedOverlay(true);
    }
    dismissSessionEndedNotice();
  }, [sessionEndedReason, dismissSessionEndedNotice]);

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
