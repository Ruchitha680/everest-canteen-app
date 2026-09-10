import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ProfileView } from '../types';

const PROFILE_STORAGE_KEY = 'profile.view.v1';

interface CacheEntry {
  email: string;
  profile: ProfileView;
}

let cachedEntry: CacheEntry | null = null;

// Hydrate from storage on module load so a revisit paints the last profile.
void AsyncStorage.getItem(PROFILE_STORAGE_KEY)
  .then((raw) => {
    if (!raw) {
      return;
    }
    try {
      const parsed = JSON.parse(raw) as CacheEntry;
      if (
        parsed &&
        parsed.profile &&
        typeof parsed.profile.displayName === 'string'
      ) {
        cachedEntry = parsed;
      }
    } catch {
      cachedEntry = null;
    }
  })
  .catch(() => {
    cachedEntry = null;
  });

export function peekCachedProfile(email: string): ProfileView | null {
  if (cachedEntry && cachedEntry.email === email) {
    return cachedEntry.profile;
  }
  return null;
}

export function setCachedProfile(email: string, profile: ProfileView): void {
  cachedEntry = { email, profile };
  void AsyncStorage.setItem(
    PROFILE_STORAGE_KEY,
    JSON.stringify(cachedEntry),
  ).catch(() => {});
}
