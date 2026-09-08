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

  useEffect(() => {
    if (sessionEndedReason === 'expired') {
      setShowExpiredNotice(true);
      dismissSessionEndedNotice();
    } else if (sessionEndedReason === 'invalidated') {
      setShowInvalidatedOverlay(true);
      dismissSessionEndedNotice();
    }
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
