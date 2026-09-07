import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { SceneLoader } from '../../../../components/SceneLoader/SceneLoader';
import { useSession } from '../../context/SessionContext';

interface AuthGuardProps {
  children: ReactNode;
}

/**
 * Single reusable protected-route wrapper (spec 010, FR-008). Withholds
 * content while the session determination is loading (the root splash route
 * owns startup visibility) and redirects unauthenticated access to Sign-In.
 * The originally requested destination is intentionally not preserved:
 * post-sign-in members always land on their role's default home (Q4).
 */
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
