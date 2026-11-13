import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { SceneLoader } from '../../../../components/SceneLoader/SceneLoader';
import { useSession } from '../../context/SessionContext';

interface AuthGuardProps {
  children: ReactNode;
}

export function AuthGuard({ children }: AuthGuardProps) {
  const { isLoading, isAuthenticated } = useSession();

  if (isLoading) {
    return <SceneLoader />;
  }
  if (!isAuthenticated) {
    return <Redirect href="/sign-in" />;
  }
  return <>{children}</>;
}
