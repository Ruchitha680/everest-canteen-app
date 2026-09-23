import { apiBaseUrl } from '../../../services/registrationApi';
import {
  getFirebaseAuth,
  getAuthenticatedIdToken,
} from '../../../services/firebase/firebase';
import { isRole, type Role } from '../types';

export type UserRoleResult =
  { ok: true; role: Role } | { ok: false; reason: RoleFailureReason };

export type RoleFailureReason = 'network' | 'none';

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
    const response = await fetch(
      `${apiBaseUrl()}/api/v1/users/profile?email=${encodeURIComponent(normalized)}`,
      { headers: { Authorization: `Bearer ${idToken}` } },
    );
    if (!response.ok) {
      return { ok: false, reason: 'network' };
    }
    const body = (await response.json()) as {
      user?: { role?: unknown };
    };
    const role = body.user?.role;
    return isRole(role) ? { ok: true, role } : { ok: false, reason: 'none' };
  } catch {
    return { ok: false, reason: 'network' };
  }
}
