import { useCallback, useEffect, useState } from 'react';

import type { Role } from '../../auth/types';
import { peekCachedProfile, setCachedProfile } from '../services/profileCache';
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
 * Revisits paint a cached profile immediately (background revalidation in a
 * `refreshing` state) so the screen never flashes a loading spinner; `retry`
 * re-runs the load after a failure (spec FR-011).
 */
export function useProfile(
  role: Role,
  identityEmail?: string | null,
): UseProfileResult {
  const [state, setState] = useState<ProfileLoadState>(() => {
    const email = identityEmail ?? resolveIdentityEmail(role);
    const cached = email ? peekCachedProfile(email) : null;
    return cached
      ? { status: 'refreshing', profile: cached }
      : { status: 'idle' };
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      const email = identityEmail ?? resolveIdentityEmail(role);
      const cached = email ? peekCachedProfile(email) : null;
      setState((prev) => {
        if (cached) {
          return { status: 'refreshing', profile: cached };
        }
        if (prev.status === 'ready') {
          return { status: 'refreshing', profile: prev.profile };
        }
        return { status: 'loading' };
      });
      try {
        const profile = email
          ? await fetchProfileByEmail(email, role)
          : buildPlaceholderProfile(role);
        if (!cancelled) {
          // Only cache a real profile for the header. A placeholder
          // ('User'/'Chef') must never be persisted, otherwise refreshing
          // would keep showing 'Hi, User' until the real identity resolves.
          if (email) {
            setCachedDisplayName(profile.displayName);
            setCachedProfile(email, profile);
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
