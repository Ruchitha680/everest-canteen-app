import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { useSession } from '../../context/SessionContext';

interface SignedInRedirectProps {
  children: ReactNode;
}

export function SignedInRedirect({ children }: SignedInRedirectProps) {
  const { isAuthenticated, role } = useSession();

  if (isAuthenticated && role) {
    return <Redirect href={`/menu?role=${role}`} />;
  }
  // Children are kept mounted while the session settles instead of swapping in
  // a loader. Unmounting a child mid-flight (e.g. while a freshly registered
  // member submits their profile and the in-flight sign-in briefly flips
  // isLoading) would remount it empty and reset any in-progress state.
  return <>{children}</>;
}
