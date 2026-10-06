import { useEffect, useRef, useState } from 'react';

import { Redirect } from 'expo-router';

import { LoginScreen } from '../src/features/auth/components/LoginScreen/LoginScreen';
import { SessionInvalidatedNotice } from '../src/features/auth/components/SessionInvalidatedNotice/SessionInvalidatedNotice';
import { useSession } from '../src/features/auth/context/SessionContext';
import { ScreenTransition } from '../src/components/ScreenTransition/ScreenTransition';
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
  // While TRUE, suppress redirects to /menu (and keep LoginScreen mounted even
  // if the session briefly reports loading). Armed by LoginScreen the moment a
  // sign-in attempt starts and kept armed while a session-conflict popup is up,
  // so the auto-redirect never unmounts the popup before the user can act.
  const [conflictActive, setConflictActive] = useState(false);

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

  // While a sign-in attempt is armed (conflictActive), keep LoginScreen mounted
  // even if the session briefly reports isLoading — Firebase's auth-state
  // reactor flips isLoading true while its role fetch settles, and switching to
  // the SceneLoader here would unmount LoginScreen (and its conflict popup's
  // state) mid-attempt. Only show the loader before the first determination.
  if (isLoading && !conflictActive) {
    return (
      <ScreenTransition>
        <SceneLoader />
      </ScreenTransition>
    );
  }
  if (isAuthenticated && role && !conflictActive) {
    return <Redirect href={`/menu?role=${role}`} />;
  }

  return (
    <ScreenTransition>
      <LoginScreen
        onSignIn={setRole}
        sessionExpired={showExpiredNotice}
        onConflictChange={setConflictActive}
      />
      {showInvalidatedOverlay ? (
        <SessionInvalidatedNotice
          onDismiss={() => setShowInvalidatedOverlay(false)}
        />
      ) : null}
    </ScreenTransition>
  );
}
