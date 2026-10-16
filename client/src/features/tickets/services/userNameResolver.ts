import { apiPost } from '../../../services/api/apiClient';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { logger } from '../../../utils/logger';
import { remoteSyncEnabled } from '../../menu/services/menuApi';

export interface UserContact {
  name?: string;
  phone?: string;
}

const cache = new Map<string, UserContact>();

let warnedContactResolveFailed = false;
let warnedNamesBatchWithTokenFailed = false;
let warnedNamesBatchFailed = false;

async function resolveViaApi(uid: string): Promise<UserContact> {
  const currentUser = getFirebaseAuth().currentUser;
  const authToken = currentUser ? await currentUser.getIdToken() : null;

  if (!authToken) {
    return {};
  }

  const map = await resolveContactsViaApi([uid], authToken);
  return map.get(uid) ?? {};
}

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
    return {};
  }

  try {
    const entry = token
      ? ((await resolveContactsViaApi([uid], token)).get(uid) ?? {})
      : await resolveViaApi(uid);

    cache.set(uid, entry);

    return entry;
  } catch {
    cache.set(uid, {});
    return {};
  }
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
      if (!warnedNamesBatchWithTokenFailed) {
        warnedNamesBatchWithTokenFailed = true;
        logger.warn(
          'Ticket name batch lookup failed: showing only already-known names',
          error,
        );
      }
    }

    return new Map();
  }

  try {
    const currentUser = getFirebaseAuth().currentUser;
    const authToken = currentUser ? await currentUser.getIdToken() : null;

    if (authToken) {
      await resolveContactsViaApi(uncached, authToken);
    }
  } catch (error) {
    if (!warnedNamesBatchFailed) {
      warnedNamesBatchFailed = true;
      logger.warn(
        'Ticket name batch lookup failed: showing only already-known names',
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
    if (!warnedContactResolveFailed) {
      warnedContactResolveFailed = true;
      logger.warn(
        'Contact name lookup failed: tickets keep showing "Unknown member"',
        error,
      );
    }
  }

  return result;
}
