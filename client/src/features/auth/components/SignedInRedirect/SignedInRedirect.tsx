import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { SceneLoader } from '../../../../components/SceneLoader/SceneLoader';
import { useSession } from '../../context/SessionContext';

interface SignedInRedirectProps {
  children: ReactNode;
}

/**
 * Guest-only route wrapper: withholds content while the session status is still
 * loading, then bounces a member who is already signed in (has a role) to their
 * role home. A typed /screen/verify or /complete-profile URL must never strand
 * an authenticated member on a registration screen. Role-less users (fresh
 * email-link verification, pre-profile account) fall through to the children.
 */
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
