import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { SceneLoader } from '../../../../components/SceneLoader/SceneLoader';
import { useSession } from '../../context/SessionContext';

interface SignedInRedirectProps {
  children: ReactNode;
}

export function SignedInRedirect({ children }: SignedInRedirectProps) {
  const { isLoading, isAuthenticated, role } = useSession();

  if (isLoading) {
    return <SceneLoader />;
  }
  if (isAuthenticated && role) {
    return <Redirect href={`/menu?role=${role}`} />;
  }
  return <>{children}</>;
}
