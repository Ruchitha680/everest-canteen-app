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
  
  
  
  
  const [conflictActive, setConflictActive] = useState(false);

  
  
  
  
  const surfacedRef = useRef(false);

  
  
  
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

  
  
  
  
  
  if (isLoading && !conflictActive) {
    return <SceneLoader />;
  }
  if (isAuthenticated && role && !conflictActive) {
    return <Redirect href={`/menu?role=${role}`} />;
  }

  return (
    <>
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
    </>
  );
}
