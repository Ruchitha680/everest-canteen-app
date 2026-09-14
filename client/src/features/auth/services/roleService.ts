import { apiBaseUrl } from '../../../services/registrationApi';
import { getAuthenticatedIdToken } from '../../../services/firebase/firebase';
import { isRole, type Role } from '../types';

export type UserRoleResult = { ok: true; role: Role } | { ok: false };

/**
 * Reads the stored registration role for a member through the server profile
 * endpoint. Firestore rules deny direct client reads on `users`, so the Admin
 * SDK lookup runs server-side (see specs/010 research R2). The verified
 * Firebase ID token authorizes the read and the server restricts it to the
 * caller's own account. Fails safe: any transport problem or missing/unknown
 * role yields `{ ok: false }` so callers never guess a role.
 */
export async function fetchUserRole(email: string): Promise<UserRoleResult> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) {
    return { ok: false };
  }
  try {
    const idToken = await getAuthenticatedIdToken();
    if (!idToken) {
      return { ok: false };
    }
    const response = await fetch(
      `${apiBaseUrl()}/api/v1/users/profile?email=${encodeURIComponent(normalized)}`,
      { headers: { Authorization: `Bearer ${idToken}` } },
    );
    if (!response.ok) {
      return { ok: false };
    }
    const body = (await response.json()) as {
      user?: { role?: unknown };
    };
    const role = body.user?.role;
    return isRole(role) ? { ok: true, role } : { ok: false };
  } catch {
    return { ok: false };
  }
}
