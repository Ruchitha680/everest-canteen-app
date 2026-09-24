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
  return <>{children}</>;
}
