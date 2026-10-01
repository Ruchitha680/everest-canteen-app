import { apiGet } from '../../../services/api/apiClient';
import {
  getFirebaseAuth,
  getAuthenticatedIdToken,
} from '../../../services/firebase/firebase';
import { isRole, type Role } from '../types';

export type UserRoleResult =
  { ok: true; role: Role } | { ok: false; reason: RoleFailureReason };

export type RoleFailureReason = 'network' | 'none';

export interface UserProfileRecord {
  uid?: string;
  fullName?: string;
  email?: string;
  phoneNumber?: string | null;
  role?: 'user' | 'chef';
}

interface UserProfileApiResponse {
  user?: UserProfileRecord | null;
}

/**
 * Single source of truth for `GET /api/v1/users/profile?email=`.
 *
 * Throws `ApiError` when the request fails so callers keep their own error
 * contracts: callers needing a non-throwing result must catch and map.
 * Returns `null` when the response carries no user record.
 */
export async function fetchUserProfileRecord(
  email: string,
  authToken: string | null,
): Promise<UserProfileRecord | null> {
  const normalized = email.trim().toLowerCase();
  const body = await apiGet<UserProfileApiResponse>(
    `/api/v1/users/profile?email=${encodeURIComponent(normalized)}`,
    { authToken: authToken ?? undefined },
  );
  return body?.user ?? null;
}

export async function fetchUserRole(email: string): Promise<UserRoleResult> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) {
    return { ok: false, reason: 'none' };
  }
  try {
    const idToken = await getAuthenticatedIdToken();
    if (!idToken) {
      const currentUser = getFirebaseAuth().currentUser;
      return currentUser
        ? { ok: false, reason: 'network' }
        : { ok: false, reason: 'none' };
    }
    const record = await fetchUserProfileRecord(normalized, idToken);
    const role = record?.role;
    return isRole(role) ? { ok: true, role } : { ok: false, reason: 'none' };
  } catch {
    return { ok: false, reason: 'network' };
  }
}
