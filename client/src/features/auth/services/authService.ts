import {
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { Platform } from 'react-native';

import { apiBaseUrl } from '../../../services/registrationApi';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { getDeviceFCMToken } from '../../notifications/hooks/useFCMToken';
import type { Role, SignInResult, ValidationError } from '../types';
import { checkSession, logoutSession } from './sessionService';
import { getOwnSession, storeOwnSession } from './sessionTracker';

export const SIGN_IN_LATENCY_MS = 500;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_USER_DOMAIN = '@everest.engineering';

function chefEmail(): string {
  return (process.env.EXPO_PUBLIC_CHEF_EMAIL ?? '').trim().toLowerCase();
}

function userDomain(): string {
  return (process.env.EXPO_PUBLIC_USER_DOMAIN ?? DEFAULT_USER_DOMAIN)
    .trim()
    .toLowerCase();
}

export function validateEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export function isUserEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(userDomain());
}

function delay(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Asks the server whether a `users` profile document exists for the email.
 * The Firestore rules deny direct client reads on `users`, so the lookup
 * runs server-side via the Admin SDK (GET /api/v1/users/exists).
 * Returns null when the check is inconclusive (network/API trouble) so
 * callers can fall back to plain sign-in instead of locking people out.
 */
async function userDocumentExists(
  normalizedEmail: string,
): Promise<boolean | null> {
  try {
    const response = await fetch(
      `${apiBaseUrl()}/api/v1/users/exists?email=${encodeURIComponent(normalizedEmail)}`,
    );
    if (!response.ok) {
      return null;
    }
    const body = (await response.json()) as { exists?: unknown };
    return typeof body.exists === 'boolean' ? body.exists : null;
  } catch {
    return null;
  }
}

function mapFirebaseAuthError(error: unknown): ValidationError {
  const code = (error as { code?: string } | null)?.code;
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'invalidCredentials';
    case 'auth/too-many-requests':
      return 'tooManyRequests';
    case 'auth/user-disabled':
      return 'userDisabled';
    case 'auth/network-request-failed':
    case 'auth/network-request-queued':
    case 'auth/timeout':
      return 'networkError';
    default:
      return 'unexpectedError';
  }
}

export function generateSessionId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
}

async function checkSessionConflict(role: Role): Promise<SignInResult> {
  const sessionId = generateSessionId();
  const fcmToken = await Promise.race([
    getDeviceFCMToken().catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
  ]);
  const result = await checkSession({
    sessionId,
    deviceInfo: {
      platform: Platform.OS === 'web' ? 'web' : 'android',
      userAgent:
        typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
    },
    fcmToken: fcmToken ?? undefined,
  });

  if (!result.ok) {
    console.error('[signIn][checkSession] failed:', result.error);
    return { ok: false, error: result.error };
  }

  if (result.status === 'conflict') {
    const auth = getFirebaseAuth();
    const uid = auth.currentUser?.uid;

    // A second sign-in while another tab of THIS SAME browser holds the live
    // session is not a takeover. The browser-wide localStorage record mirrors
    // the shared Firebase login, so when the conflicted session matches it the
    // member is just re-entering the session this browser already owns — enter
    // silently instead of showing the "Continue here" prompt or replacing (and
    // kicking) the sibling tab. Single-session semantics stay intact for
    // genuinely different devices, whose own record can never match.
    const ownSessionId = uid ? await getOwnSession(uid) : null;
    if (ownSessionId && result.existingSession?.sessionId === ownSessionId) {
      return {
        ok: true,
        role,
        sessionPersisted: true,
        sessionId: ownSessionId,
      };
    }

    return {
      ok: true,
      role,
      sessionPersisted: true,
      sessionConflict: true,
      conflictInfo: result.existingSession,
    };
  }

  const auth = getFirebaseAuth();
  const uid = auth.currentUser?.uid;
  if (uid) {
    try {
      storeOwnSession(uid, result.sessionId);
    } catch (error) {
      // Best-effort bookmarking of the own session id. A storage failure here
      // must never fail a successful server-side registration.
      console.error('[signIn][storeOwnSession] failed:', error);
    }
  }

  return {
    ok: true,
    role,
    sessionPersisted: true,
    sessionId: result.sessionId,
  };
}

export async function signIn(
  email: string,
  password: string,
): Promise<SignInResult> {
  const trimmedEmail = email.trim();
  const normalizedEmail = trimmedEmail.toLowerCase();

  if (normalizedEmail.length === 0) {
    return { ok: false, error: 'emailRequired' };
  }
  if (!validateEmail(trimmedEmail)) {
    return { ok: false, error: 'emailInvalid' };
  }

  await delay(SIGN_IN_LATENCY_MS);

  if (normalizedEmail === chefEmail()) {
    if (password.trim().length === 0) {
      return { ok: false, error: 'passwordRequired' };
    }
    // Chef credentials are validated by Firebase Auth directly (no client-side
    // password check), so password resets via Firebase work immediately.
    try {
      await signInWithEmailAndPassword(
        getFirebaseAuth(),
        normalizedEmail,
        password.trim(),
      );
      return await checkSessionConflict('chef');
    } catch {
      console.error('[signIn] Chef sign-in failed');
      return { ok: false, error: 'invalidCredentials' };
    }
  }

  if (isUserEmail(trimmedEmail)) {
    if (password.trim().length === 0) {
      return { ok: false, error: 'passwordRequired' };
    }
    // Firestore pre-check: without a registered profile there is nothing
    // to sign in to, so skip Firebase entirely and prompt for registration.
    const accountExists = await userDocumentExists(normalizedEmail);
    if (accountExists === false) {
      return { ok: false, error: 'accountNotFound' };
    }
    try {
      await signInWithEmailAndPassword(
        getFirebaseAuth(),
        normalizedEmail,
        password.trim(),
      );
      return await checkSessionConflict('user');
    } catch (error) {
      console.error('[signIn] Auth error:', error);
      const code = (error as { code?: string } | null)?.code;
      if (!code) {
        // Non-Firebase failure (e.g. local storage write or FCM token lookup
        // after a successful sign-in). Surfacing a network-style message is
        // more accurate than the generic catch-all when storage is blocked.
        console.error('[signIn] Non-Firebase error after sign-in:', error);
        return { ok: false, error: 'networkError' };
      }
      return { ok: false, error: mapFirebaseAuthError(error) };
    }
  }

  return { ok: false, error: 'organizationOnly' };
}

/**
 * Ends a persisted Firebase session (spec 010, US5). Best-effort by design:
 * the caller clears local state eagerly, so a failed revoke must never trap
 * the member on a screen they can no longer use.
 */
export async function signOut(): Promise<void> {
  try {
    const uid = getFirebaseAuth().currentUser?.uid;
    const sessionId = uid ? await getOwnSession(uid) : null;
    await logoutSession(sessionId ?? undefined);
  } catch {
    // Best-effort: session cleanup failed, proceed with Firebase sign-out.
  }
  try {
    await firebaseSignOut(getFirebaseAuth());
  } catch {
    // Already signed out, offline, or no Auth backing: nothing to recover.
  }
}

/**
 * Signs out of Firebase on this device only, without touching the server-side
 * `sessions/{uid}` document. Used by the session-conflict "Go back" action:
 * the other, active device keeps its session — this device merely abandons its
 * in-flight sign-in attempt.
 */
export async function signOutLocally(): Promise<void> {
  try {
    await firebaseSignOut(getFirebaseAuth());
  } catch {
    // Already signed out, offline, or no Auth backing: nothing to recover.
  }
}
