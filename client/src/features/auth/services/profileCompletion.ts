import { signInWithEmailLink, updatePassword } from 'firebase/auth';
import strings from '../../../constants/strings.json';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { saveUserProfile } from '../../../services/registrationApi';
import type { ProfileCompletionPayload } from '../types';
import { ProfileCompletionError } from '../types';
import { consumePendingAuthLink } from './verifiedEmailSource';

function messageForAuthErrorCode(code: string): string {
  if (code === 'auth/weak-password') {
    return strings.auth.registration.weakPassword;
  }
  if (
    code === 'auth/requires-recent-login' ||
    code === 'auth/invalid-action-code'
  ) {
    return strings.auth.registration.sessionExpired;
  }
  if (code === 'auth/user-mismatch' || code === 'auth/no-current-user') {
    return strings.auth.registration.sessionExpired;
  }
  return strings.auth.registration.genericError;
}

function firebaseErrorCode(error: unknown): string {
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string'
  ) {
    return (error as { code: unknown; [key: string]: unknown }).code as string;
  }
  return '';
}

export async function completeAccount(
  payload: ProfileCompletionPayload,
): Promise<void> {
  const auth = getFirebaseAuth();
  const email = payload.email.trim().toLowerCase();

  // Deferred registration: the stashed emailed link always wins over any
  // pre-existing session — signing in with it right here guarantees fresh
  // credentials for the sensitive password write below (and provisions the
  // account when this is the first time Create Account runs).
  const link = consumePendingAuthLink();
  if (link) {
    try {
      await signInWithEmailLink(auth, email, link);
    } catch (error) {
      throw new ProfileCompletionError(
        'link',
        messageForAuthErrorCode(firebaseErrorCode(error)),
      );
    }
  }

  let currentUser = auth.currentUser;
  const authenticatedEmail = currentUser?.email?.trim().toLowerCase() ?? null;
  if (
    !currentUser ||
    authenticatedEmail !== email ||
    currentUser.email?.trim().toLowerCase() !== email
  ) {
    throw new ProfileCompletionError(
      'link',
      strings.auth.registration.sessionExpired,
    );
  }

  try {
    await updatePassword(currentUser, payload.password);
  } catch (error) {
    throw new ProfileCompletionError(
      'link',
      messageForAuthErrorCode(firebaseErrorCode(error)),
    );
  }

  try {
    const idToken = await currentUser.getIdToken();
    const outcome = await saveUserProfile({
      idToken,
      fullName: payload.fullName.trim(),
      phoneNumber: payload.phoneNumber.trim(),
    });
    if (!outcome.ok) {
      throw new Error('profile-save-rejected');
    }
  } catch (error) {
    void error;
    throw new ProfileCompletionError(
      'save',
      strings.auth.registration.profileSaveFailed,
    );
  }
}
