import { apiBaseUrl } from '../../../services/registrationApi';
import {
  getFirebaseAuth,
  getAuthenticatedIdToken,
} from '../../../services/firebase/firebase';
import { isRole, type Role } from '../types';

export type UserRoleResult =
  { ok: true; role: Role } | { ok: false; reason: RoleFailureReason };

/**
 * Distinguishes a transport problem from a definitive "no role": network
 * failures (fetch threw, or no signed-in identity could mint a token) keep a
 * valid Firebase session in the "restoring" state so a momentary outage is
 * never read as a sign-out; `none` is a genuine absence and degrades to the
 * Sign-In restore path (FR-014).
 */
export type RoleFailureReason = 'network' | 'none';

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
    return { ok: false, reason: 'none' };
  }
  try {
    const idToken = await getAuthenticatedIdToken();
    if (!idToken) {
      // No signed-in identity (safe degrade) or the token could not be minted
      // while offline despite a live currentUser (transport).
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
      // A rejected read is a transient auth or server problem (stale token,
      // momentarily unverifiable claim, 5xx) — never a definitive "this member
      // has no role". The server only answers "no profile" with a 200 carrying
      // user:null, so a non-2xx during an outage must keep the session
      // restoring instead of being read as a sign-out.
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
