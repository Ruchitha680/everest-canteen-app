import { createContext, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { getFirebaseAuth } from '../../../services/firebase/firebase';
import type { Role } from '../types';

interface SessionValue {
  role: Role | null;
  uid: string | null;
  setRole: (role: Role) => void;
  clearRole: () => void;
  getIdToken: () => Promise<string | null>;
}

const SessionContext = createContext<SessionValue | null>(null);

function readCurrentUser(): {
  uid?: string;
  getIdToken?: () => Promise<string>;
} | null {
  try {
    return getFirebaseAuth().currentUser ?? null;
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role | null>(null);
  const value = useMemo<SessionValue>(
    () => ({
      role,
      get uid() {
        return readCurrentUser()?.uid ?? null;
      },
      setRole: (next) => {
        setRole(next);
      },
      clearRole: () => {
        setRole(null);
      },
      getIdToken: async () => {
        const user = readCurrentUser();
        if (!user?.getIdToken) {
          return null;
        }
        return user.getIdToken();
      },
    }),
    [role],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error('useSession must be used inside a SessionProvider');
  }
  return value;
}
