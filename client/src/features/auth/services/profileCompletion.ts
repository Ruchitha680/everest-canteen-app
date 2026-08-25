import { signInWithEmailLink, signOut, updatePassword } from 'firebase/auth';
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
    code === 'auth/invalid-action-code' ||
    code === 'auth/user-mismatch' ||
    code === 'auth/no-current-user'
  ) {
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
// password, so linkWithCredential is refused as provider-already-linked.
// updatePassword is the call that actually attaches a password to such an
// account; retries after a failed profile save simply re-run it idempotently.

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
  try {
    await updatePassword(currentUser, payload.password);
  } catch (error) {
    throw new ProfileCompletionError(
      'link',
      messageForAuthErrorCode(firebaseErrorCode(error)),
    );
  }

  // Server refused the write because a completed account already claims this
  // email: show why and stop here — never navigate on to Sign In.
  let rejectedAsDuplicate = false;
  try {
    const idToken = await currentUser.getIdToken();
    const outcome = await saveUserProfile({
      idToken,
      fullName: payload.fullName.trim(),
      phoneNumber: `+91${payload.phoneNumber.trim()}`,
    });
    if (!outcome.ok) {
      if (outcome.alreadyRegistered) {
        rejectedAsDuplicate = true;
        throw new Error('email-already-registered');
      }
      throw new Error('profile-save-rejected');
    }
  } catch (error) {
    void error;
    // Auth account + password are already in place; keep the user signed in
    // on this screen so they can simply retry the profile save.
    throw new ProfileCompletionError(
      'save',
      rejectedAsDuplicate
        ? strings.auth.registration.emailAlreadyRegistered
        : strings.auth.registration.profileSaveFailed,
    );
  }

  // Success lands the user on Login in a clean logged-out state — they must
  // sign back in with their new email + password.
  await signOut(auth);
}
