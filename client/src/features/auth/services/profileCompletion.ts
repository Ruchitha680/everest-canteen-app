import {
  EmailAuthProvider,
  linkWithCredential,
  signInWithEmailLink,
  signOut,
} from 'firebase/auth';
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
    code === 'auth/provider-already-linked' ||
    code === 'auth/credential-already-in-use'
  ) {
    return strings.auth.registration.passwordAlreadySet;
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

// Email-link accounts register under the password provider WITHOUT a
// password, so providerData cannot tell whether linking is needed. Always
// attempt the link; "already linked" outcomes are tolerated so retries after
// a failed profile save simply proceed to the save step.
function isAlreadyLinkedError(code: string): boolean {
  return (
    code === 'auth/provider-already-linked' ||
    code === 'auth/credential-already-in-use'
  );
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

  const currentUser = auth.currentUser;
  const authenticatedEmail = currentUser?.email?.trim().toLowerCase() ?? null;
  if (!currentUser || authenticatedEmail !== email) {
    throw new ProfileCompletionError(
      'link',
      strings.auth.registration.sessionExpired,
    );
  }

  // Attach the password to the email-link account.
  const credential = EmailAuthProvider.credential(email, payload.password);
  try {
    await linkWithCredential(currentUser, credential);
  } catch (error) {
    const code = firebaseErrorCode(error);
    if (!isAlreadyLinkedError(code)) {
      throw new ProfileCompletionError('link', messageForAuthErrorCode(code));
    }
  }

  try {
    const idToken = await currentUser.getIdToken();
    const outcome = await saveUserProfile({
      idToken,
      fullName: payload.fullName.trim(),
      phoneNumber: `+91${payload.phoneNumber.trim()}`,
    });
    if (!outcome.ok) {
      throw new Error('profile-save-rejected');
    }
  } catch (error) {
    void error;
    // Auth account + password are already in place; keep the user signed in
    // on this screen so they can simply retry the profile save.
    throw new ProfileCompletionError(
      'save',
      strings.auth.registration.profileSaveFailed,
    );
  }

  // Success lands the user on Login in a clean logged-out state — they must
  // sign back in with their new email + password.
  await signOut(auth);
}
