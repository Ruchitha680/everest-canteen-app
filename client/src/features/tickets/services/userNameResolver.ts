import { apiPost } from '../../../services/api/apiClient';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { remoteSyncEnabled } from '../../menu/services/menuApi';

const UNKNOWN_MEMBER = 'Unknown member';

export interface UserContact {
  name?: string;
  phone?: string;
}

const cache = new Map<string, UserContact>();

/**
 * Resolves a user's display name and phone through the authenticated server
 * endpoint (`/api/v1/users/resolve-names`). The server reads profiles with the
 * Admin SDK, which bypasses Firestore client rules — so this works even when
 * the client's direct Firestore read of `users/{uid}` is blocked or not
 * governed by the deployed rules.
 */
async function resolveViaApi(uid: string): Promise<UserContact> {
  const currentUser = getFirebaseAuth().currentUser;
  const authToken = currentUser ? await currentUser.getIdToken() : null;

  if (!authToken) {
    return {};
  }

  const map = await resolveContactsViaApi([uid], authToken);
  return map.get(uid) ?? {};
}

/**
 * Resolves a user's display name and phone.
 *
 * When an auth token is supplied the lookup goes through the authenticated
 * server endpoint (`/api/v1/users/resolve-names`), which reads profiles with
 * the Admin SDK and therefore works even when the client's direct Firestore
 * read of `users/{uid}` is blocked by the deployed security rules.
 *
 * Without a token it falls back to the authenticated Firebase user token.
 */
export async function resolveUserContact(
  uid: string,
  token?: string,
): Promise<UserContact> {
  if (!uid) {
    return {};
  }

  const cached = cache.get(uid);

  if (cached) {
    return cached;
  }

  if (!remoteSyncEnabled()) {
    if (__DEV__) {
      console.warn(
        `[userNameResolver] remote sync disabled; cannot resolve contact for uid=${uid}`,
      );
    }

    return {};
  }

  try {
    const entry = token
      ? ((await resolveContactsViaApi([uid], token)).get(uid) ?? {})
      : await resolveViaApi(uid);

    cache.set(uid, entry);

    if (!entry.name && !entry.phone && __DEV__) {
      console.warn(
        `[userNameResolver] No profile contact found for uid=${uid} — chef/customer will show "Unknown member"/"No phone on file"`,
      );
    }

    return entry;
  } catch (error) {
    if (__DEV__) {
      console.error(
        `[userNameResolver] Firestore profile lookup failed for uid=${uid}`,
        error,
      );
    }

    // Lookup failed — keep graceful fallback.
    cache.set(uid, {});
    return {};
  }
}

export async function resolveUserName(uid: string): Promise<string> {
  if (!uid) {
    return UNKNOWN_MEMBER;
  }

  const contact = await resolveUserContact(uid);

  return contact.name && contact.name !== UNKNOWN_MEMBER
    ? contact.name
    : UNKNOWN_MEMBER;
}

export async function resolveNamesBatch(
  uids: string[],
  token?: string,
): Promise<Map<string, string>> {
  const uncached = uids.filter((uid) => uid && !cache.has(uid));

  if (uncached.length === 0) {
    const result = new Map<string, string>();

    for (const uid of uids) {
      const name = cache.get(uid)?.name;

      if (name) {
        result.set(uid, name);
      }
    }

    return result;
  }

  if (!remoteSyncEnabled()) {
    return new Map();
  }

  if (token) {
    try {
      const resolved = await resolveContactsViaApi(uncached, token);

      const result = new Map<string, string>();

      for (const uid of uids) {
        const name = (cache.get(uid) ?? resolved.get(uid))?.name;

        if (name) {
          result.set(uid, name);
        }
      }

      return result;
    } catch (error) {
      if (__DEV__) {
        console.error(
          `[userNameResolver] Server name resolution failed for ${uncached.length} uid(s)`,
          error,
        );
      }
    }

    return new Map();
  }

  // No caller-provided token. Resolve using the currently
  // authenticated Firebase user's ID token.
  try {
    const currentUser = getFirebaseAuth().currentUser;
    const authToken = currentUser ? await currentUser.getIdToken() : null;

    if (authToken) {
      await resolveContactsViaApi(uncached, authToken);
    }
  } catch (error) {
    if (__DEV__) {
      console.error(
        `[userNameResolver] Server name resolution failed for ${uncached.length} uid(s)`,
        error,
      );
    }
  }

  const result = new Map<string, string>();

  for (const uid of uids) {
    const name = cache.get(uid)?.name;

    if (name) {
      result.set(uid, name);
    }
  }

  return result;
}

export function clearNameCache(uid?: string): void {
  if (uid) {
    cache.delete(uid);
  } else {
    cache.clear();
  }
}

interface ResolveUserNamesResponse {
  names?: Record<string, string>;
  phones?: Record<string, string>;
}

/**
 * Resolves display names AND phones for a batch of uids by calling the
 * authenticated server endpoint (`/api/v1/users/resolve-names`). The server
 * reads profiles with the Admin SDK, which bypasses Firestore client rules —
 * so this works even when the client's direct Firestore read of `users/{uid}`
 * is blocked or not governed by the deployed rules.
 */
export async function resolveContactsViaApi(
  uids: string[],
  authToken: string,
): Promise<Map<string, UserContact>> {
  const unique = [...new Set(uids.filter((uid) => uid))];

  if (unique.length === 0) {
    return new Map();
  }

  const result = new Map<string, UserContact>();

  try {
    const response = await apiPost<ResolveUserNamesResponse>(
      '/api/v1/users/resolve-names',
      { uids: unique },
      { authToken },
    );

    for (const uid of unique) {
      const name = response.names?.[uid];
      const phone = response.phones?.[uid];

      const entry: UserContact = {};

      if (typeof name === 'string' && name.length > 0) {
        entry.name = name;
      }

      if (typeof phone === 'string' && phone.length > 0) {
        entry.phone = phone;
      }

      cache.set(uid, entry);
      result.set(uid, entry);
    }
  } catch (error) {
    if (__DEV__) {
      console.error(
        `[userNameResolver] Server name resolution failed for ${unique.length} uid(s)`,
        error,
      );
    }
  }

  return result;
}
