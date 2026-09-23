import { apiDelete, apiGet, apiPatch } from '../../../services/api/apiClient';
import { stripPhonePrefix } from '../../../utils/validation';
import {
  getAuthenticatedEmail,
  getAuthenticatedIdToken,
} from '../../../services/firebase/firebase';
import { peekPendingRegistrationEmail } from '../../auth/services/verifiedEmailSource';
import type { Role } from '../../auth/types';
import type { ProfileView } from '../types';

/**
 * Native and web both return relative paths — apiClient.buildUrl() already
 * prepends EXPO_PUBLIC_API_BASE_URL. Returning the full URL on native caused
 * a double prefix (e.g. http://localhost:3000http://localhost:3000/api/...).
 */
function profileApiBaseUrl(): string {
  return '';
}

interface UserProfileApiResponse {
  user?: {
    uid?: string;
    fullName?: string;
    email?: string;
    phoneNumber?: string | null;
  } | null;
}

function chefIdentityEmail(): string {
  return (process.env.EXPO_PUBLIC_CHEF_EMAIL ?? '').trim().toLowerCase();
}

/**
 * Resolves whose profile to show without touching session/auth state:
 * chefs use the configured chef identity; users prefer the authenticated
 * Firebase email, then the pending-registration email, then (dev-only)
 * EXPO_PUBLIC_DEV_PROFILE_EMAIL so local runs without a real session can
 * still render a seeded account.
 */
export function resolveIdentityEmail(role: Role): string | null {
  if (role === 'chef') {
    const chefEmail = chefIdentityEmail();
    return chefEmail.length > 0 ? chefEmail : null;
  }
  const authenticated = getAuthenticatedEmail();
  if (authenticated && authenticated.trim().length > 0) {
    return authenticated.trim().toLowerCase();
  }
  const pending = peekPendingRegistrationEmail();
  if (pending && pending.trim().length > 0) {
    return pending.trim().toLowerCase();
  }
  const devProfileEmail = process.env.EXPO_PUBLIC_DEV_PROFILE_EMAIL;
  if (__DEV__ && devProfileEmail && devProfileEmail.trim().length > 0) {
    return devProfileEmail.trim().toLowerCase();
  }
  return null;
}

export function deriveDisplayName(
  fullName: string,
  email: string,
  role: Role,
): string {
  const trimmedName = fullName.trim();
  if (trimmedName.length > 0) {
    return trimmedName;
  }
  const localPart = email.split('@')[0]?.trim() ?? '';
  if (localPart.length > 0) {
    return localPart;
  }
  return role === 'chef' ? 'Chef' : 'User';
}

export function deriveInitial(displayName: string, role: Role): string {
  const letterMatch = displayName.match(/[a-zA-Z]/);
  if (letterMatch) {
    return letterMatch[0].toUpperCase();
  }
  return role === 'chef' ? 'C' : 'U';
}

function toProfileView(
  role: Role,
  email: string,
  record: Record<string, unknown> | undefined | null,
): ProfileView {
  const fullName = typeof record?.fullName === 'string' ? record.fullName : '';
  const phoneNumber =
    typeof record?.phoneNumber === 'string' ? record.phoneNumber.trim() : '';
  const displayName = deriveDisplayName(fullName, email, role);
  const uid = typeof record?.uid === 'string' ? record.uid : null;
  return {
    role,
    uid,
    initial: deriveInitial(displayName, role),
    displayName,
    email,
    phoneNumber: phoneNumber.length > 0 ? phoneNumber : null,
  };
}

/**
 * Placeholder view used when no identity email can be resolved (e.g. the
 * stub sign-in creates no Firebase session). Degrades gracefully per spec
 * US2/FR-010 instead of surfacing an error.
 */
export function buildPlaceholderProfile(role: Role): ProfileView {
  const displayName = role === 'chef' ? 'Chef' : 'User';
  return {
    role,
    initial: deriveInitial(displayName, role),
    displayName,
    email: null,
    phoneNumber: null,
  };
}

export interface SaveProfileEditsInput {
  uid: string;
  fullName: string;
  phoneNumber: string;
}

/**
 * Persists profile edits through the server API (Admin SDK — Firestore
 * rules deny direct client writes to `users`). Resolves once saved; callers
 * refetch afterwards so the screen reflects stored truth.
 */
export async function saveProfileEdits(
  input: SaveProfileEditsInput,
): Promise<void> {
  const idToken = await getAuthenticatedIdToken();
  await apiPatch(
    `${profileApiBaseUrl()}/api/v1/users/profile`,
    {
      fullName: input.fullName.trim(),
      phoneNumber: stripPhonePrefix(input.phoneNumber),
    },
    { authToken: idToken ?? undefined },
  );
}

const inflightFetches = new Map<string, Promise<ProfileView>>();

/**
 * Fetches the member account via the server API (Admin SDK — Firestore
 * rules deny direct client reads of `users`). A missing account is not an
 * error — the view degrades to whatever the identity provides (spec
 * FR-010). API failures propagate so callers can surface the error/retry
 * state (spec FR-011).
 *
 * Concurrent callers for the same email+role share a single in-flight
 * request instead of each issuing their own identical GET.
 */
export async function fetchProfileByEmail(
  email: string,
  role: Role,
): Promise<ProfileView> {
  const key = `${email.trim().toLowerCase()}::${role}`;
  const inflight = inflightFetches.get(key);
  if (inflight) {
    return inflight;
  }
  const request = fetchProfileByEmailUncached(email, role);
  inflightFetches.set(key, request);
  request.then(
    () => {
      if (inflightFetches.get(key) === request) {
        inflightFetches.delete(key);
      }
    },
    () => {
      if (inflightFetches.get(key) === request) {
        inflightFetches.delete(key);
      }
    },
  );
  return request;
}

async function fetchProfileByEmailUncached(
  email: string,
  role: Role,
): Promise<ProfileView> {
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail.length === 0) {
    throw new Error('Profile email is required');
  }

  const idToken = await getAuthenticatedIdToken();
  const body = await apiGet<UserProfileApiResponse>(
    `${profileApiBaseUrl()}/api/v1/users/profile?email=${encodeURIComponent(
      normalizedEmail,
    )}`,
    { authToken: idToken ?? undefined },
  );
  return toProfileView(role, normalizedEmail, body.user);
}

export async function deleteAccount(authToken: string): Promise<void> {
  await apiDelete(`${profileApiBaseUrl()}/api/v1/users/profile`, {
    authToken,
  });
}

/**
 * Persists the user's notification toggle server-side so the backend stops
 * sending pushes when disabled (gates delivery in every app state, not just
 * the foreground). Uses the server's Admin SDK since Firestore rules deny
 * direct client writes to `users`.
 */
export async function setNotificationsEnabled(
  enabled: boolean,
  authToken: string,
): Promise<void> {
  await apiPatch(
    `${profileApiBaseUrl()}/api/v1/users/notification-preference`,
    { enabled },
    { authToken },
  );
}
