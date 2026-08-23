import { createContext, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import type { Role } from '../types';

interface SessionValue {
  role: Role | null;
  setRole: (role: Role) => void;
  clearRole: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role | null>(null);
  const value = useMemo<SessionValue>(
    () => ({
      role,
      setRole: (next) => {
        setRole(next);
      },
      clearRole: () => {
        setRole(null);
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
