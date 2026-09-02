import { useCallback, useEffect, useState } from 'react';

import type { Role } from '../../auth/types';
import { readNotificationsEnabled } from '../services/notificationPreference';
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
 */
export function useProfile(role: Role): UseProfileResult {
  const [state, setState] = useState<ProfileLoadState>({ status: 'idle' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      setState({ status: 'loading' });
      try {
        const email = resolveIdentityEmail(role);
        const [profile, notificationsEnabled] = await Promise.all([
          email
            ? fetchProfileByEmail(email, role)
            : Promise.resolve(buildPlaceholderProfile(role)),
          readNotificationsEnabled(),
        ]);
        if (!cancelled) {
          // Only cache a real profile name for the header. A placeholder
          // ('User'/'Chef') must never be persisted, otherwise refreshing
          // would keep showing 'Hi, User' until the real identity resolves.
          if (email) {
            setCachedDisplayName(profile.displayName);
          }
          setState({
            status: 'ready',
            profile: { ...profile, notificationsEnabled },
          });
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
  }, [role, attempt]);

  const retry = useCallback(() => {
    setAttempt((current) => current + 1);
  }, []);

  return { state, retry };
}
