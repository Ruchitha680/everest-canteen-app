import { useCallback, useEffect, useState } from 'react';

import type { Role } from '../../auth/types';
import { setCachedDisplayName } from '../services/profileDisplayCache';
import {
  buildPlaceholderProfile,
  fetchProfileByEmail,
  resolveIdentityEmail,
} from '../services/profileService';
import type { ProfileLoadState } from '../types';

interface UseProfileResult {
  state: ProfileLoadState;
  retry: () => void;
}

/**
 * Load-state machine for the Profile screen: idle → loading → ready | error.
 * `retry` re-runs the whole load after a failure (spec FR-011).
 *
 * When `identityEmail` is provided (e.g. from the session context), it is
 * used directly instead of resolving internally. This avoids a race where
 * the internal resolver runs before Firebase restores the session on a cold
 * load, gets no email, and never re-fetches.
 */
export function useProfile(
  role: Role,
  identityEmail?: string | null,
): UseProfileResult {
  const [state, setState] = useState<ProfileLoadState>({ status: 'idle' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      setState({ status: 'loading' });
      try {
        const email = identityEmail ?? resolveIdentityEmail(role);
        const profile = email
          ? await fetchProfileByEmail(email, role)
          : buildPlaceholderProfile(role);
        if (!cancelled) {
          // Only cache a real profile name for the header. A placeholder
          // ('User'/'Chef') must never be persisted, otherwise refreshing
          // would keep showing 'Hi, User' until the real identity resolves.
          if (email) {
            setCachedDisplayName(profile.displayName);
          }
          setState({ status: 'ready', profile });
        }
      } catch (error) {
        if (!cancelled) {
          setState({
            status: 'error',
            message: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [role, attempt, identityEmail]);

  const retry = useCallback(() => {
    setAttempt((current) => current + 1);
  }, []);

  return { state, retry };
}
