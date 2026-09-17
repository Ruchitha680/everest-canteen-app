import { auth } from 'firebase-admin';
import { ensureFirebaseAdminApp } from '../config/firebase';
import { getFirebaseWebApiKey } from '../config/env';

export type ServerSideSignInOutcome =
  | { kind: 'ok'; uid: string; email: string }
  | { kind: 'invalidCredentials' }
  | { kind: 'userDisabled' }
  | { kind: 'rateLimited' };

interface FirebaseAuthRestError {
  error?: { message?: string };
}

interface FirebaseSignInResponse {
  localId?: string;
  uid?: string;
  email?: string;
}

export async function signInWithPasswordServerSide(
  email: string,
  password: string,
): Promise<ServerSideSignInOutcome> {
  const apiKey = getFirebaseWebApiKey();
  const endpoint =
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword` +
    `?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });

  if (!response.ok) {
    const body = (await response
      .json()
      .catch(() => null)) as FirebaseAuthRestError | null;
    const message = body?.error?.message ?? '';
    if (message === 'USER_DISABLED') {
      return { kind: 'userDisabled' };
    }
    if (
      message === 'INVALID_LOGIN_CREDENTIALS' ||
      message === 'EMAIL_NOT_FOUND' ||
      message === 'INVALID_PASSWORD' ||
      message === 'EMAIL_EXISTS' ||
      message.startsWith('INVALID_EMAIL')
    ) {
      return { kind: 'invalidCredentials' };
    }
    if (message === 'TOO_MANY_ATTEMPTS_TRY_LATER') {
      return { kind: 'rateLimited' };
    }
    throw new Error(
      `Firebase Auth sign-in rejected (${response.status}): ${message || '(no message)'}`,
    );
  }

  const body = (await response.json()) as FirebaseSignInResponse;
  const uid = body.localId ?? body.uid;
  if (!uid || !body.email) {
    throw new Error('Firebase Auth sign-in returned no user identity.');
  }
  return { kind: 'ok', uid, email: body.email };
}

export async function createSignInCustomToken(uid: string): Promise<string> {
  ensureFirebaseAdminApp();
  return auth().createCustomToken(uid);
}

export async function setPasswordForUser(
  uid: string,
  password: string,
): Promise<void> {
  ensureFirebaseAdminApp();
  await auth().updateUser(uid, { password });
}
