import {
  signInWithCustomToken,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { Platform } from 'react-native';

import { requestPasswordLogin } from '../../../services/authApi';
import { apiBaseUrl } from '../../../services/registrationApi';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { logger } from '../../../utils/logger';
import { getDeviceFCMToken } from '../../notifications/hooks/useFCMToken';
import type { Role, SignInResult, ValidationError } from '../types';
import {
  encryptPassword,
  LOGIN_PASSWORD_MAX_CHARS,
} from '../utils/passwordEncryption';
import { checkSession, logoutSession } from './sessionService';
import { getOwnSession, storeOwnSession } from './sessionTracker';
import { getDeviceId } from './deviceIdentity';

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

function mapPasswordLoginError(error: string): ValidationError {
  switch (error) {
    case 'invalidCredentials':
      return 'invalidCredentials';
    case 'userDisabled':
      return 'userDisabled';
    case 'rateLimited':
      return 'tooManyRequests';
    case 'networkError':
      return 'networkError';
    default:
      return 'unexpectedError';
  }
}

export function generateSessionId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
}

function isPastedCiphertext(password: string): boolean {
  const prefix = 'enc:';
  const trimmed = password.trim();
  if (trimmed.startsWith(prefix)) {
    const payload = trimmed.slice(prefix.length);
    if (payload.length >= 100 && /^[A-Za-z0-9+/=]+$/.test(payload)) {
      return true;
    }
  }
  return trimmed.length > LOGIN_PASSWORD_MAX_CHARS;
}

async function checkSessionConflict(role: Role): Promise<SignInResult> {
  const sessionId = generateSessionId();
  const fcmToken = await Promise.race([
    getDeviceFCMToken().catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
  ]);
  const deviceId = await getDeviceId().catch(() => null);
  const result = await checkSession({
    sessionId,
    deviceInfo: {
      platform: Platform.OS === 'web' ? 'web' : 'android',
      userAgent:
        typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
      deviceId: deviceId ?? undefined,
    },
    fcmToken: fcmToken ?? undefined,
  });

  if (!result.ok) {
    logger.error('[signIn][checkSession] failed:', result.error);
    return { ok: false, error: result.error };
  }

  if (result.status === 'conflict') {
    const auth = getFirebaseAuth();
    const uid = auth.currentUser?.uid;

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
      logger.error('[signIn][storeOwnSession] failed:', error);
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

  const isChef = normalizedEmail === chefEmail();
  if (!isChef && !isUserEmail(trimmedEmail)) {
    return { ok: false, error: 'organizationOnly' };
  }

  const trimmedPassword = password.trim();
  if (trimmedPassword.length === 0) {
    return { ok: false, error: 'passwordRequired' };
  }

  if (isPastedCiphertext(trimmedPassword)) {
    return { ok: false, error: 'invalidCredentials' };
  }

  if (!isChef) {
    const accountExists = await userDocumentExists(normalizedEmail);
    if (accountExists === false) {
      return { ok: false, error: 'accountNotFound' };
    }
  }

  const encrypted = encryptPassword(trimmedPassword);
  if (!encrypted) {
    logger.error(
      '[signIn] EXPO_PUBLIC_LOGIN_PUBLIC_KEY missing or encryption failed; refusing plaintext sign-in.',
    );
    return { ok: false, error: 'unexpectedError' };
  }

  const outcome = await requestPasswordLogin(normalizedEmail, encrypted);
  if (!outcome.ok) {
    return { ok: false, error: mapPasswordLoginError(outcome.error) };
  }

  try {
    await signInWithCustomToken(getFirebaseAuth(), outcome.token);
  } catch (error) {
    logger.error('[signIn] custom-token exchange failed:', error);
    return { ok: false, error: 'networkError' };
  }

  try {
    return await checkSessionConflict(isChef ? 'chef' : 'user');
  } catch (error) {
    logger.error('[signIn][checkSessionConflict] threw:', error);
    return { ok: false, error: 'networkError' };
  }
}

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

export async function signOutLocally(): Promise<void> {
  try {
    await firebaseSignOut(getFirebaseAuth());
  } catch {
    // Already signed out, offline, or no Auth backing: nothing to recover.
  }
}
