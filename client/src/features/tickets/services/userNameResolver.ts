import { apiBaseUrl } from '../../../services/registrationApi';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { currentTokenOrNull } from './ticketApi';

const UNKNOWN_MEMBER = 'Unknown member';
const cache = new Map<string, string>();

async function fetchNamesFromServer(
  uids: string[],
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (uids.length === 0) {
    return result;
  }
  if (!remoteSyncEnabled()) {
    return result;
  }
  const token = await currentTokenOrNull();
  if (!token) {
    return result;
  }
  try {
    const base = apiBaseUrl();
    const response = await fetch(`${base}/api/v1/users/resolve-names`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ uids }),
    });
    if (!response.ok) {
      return result;
    }
    const body = (await response.json()) as { names?: Record<string, string> };
    if (body.names) {
      for (const [uid, name] of Object.entries(body.names)) {
        result.set(uid, name);
      }
    }
  } catch {
    // Network failure — keep empty map so names stay as "Unknown member".
  }
  return result;
}

export async function resolveUserName(uid: string): Promise<string> {
  if (!uid) {
    return UNKNOWN_MEMBER;
  }
  const cached = cache.get(uid);
  if (cached) {
    return cached;
  }
  try {
    const names = await fetchNamesFromServer([uid]);
    const name = names.get(uid);
    if (name && name !== UNKNOWN_MEMBER) {
      cache.set(uid, name);
      return name;
    }
  } catch {
    // Server lookup failed — keep fallback.
  }
  return UNKNOWN_MEMBER;
}

export async function resolveNamesBatch(
  uids: string[],
): Promise<Map<string, string>> {
  const uncached = uids.filter((uid) => uid && !cache.has(uid));
  const serverResults = await fetchNamesFromServer(uncached);
  for (const [uid, name] of serverResults) {
    cache.set(uid, name);
  }
  const result = new Map<string, string>();
  for (const uid of uids) {
    const name = cache.get(uid);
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
