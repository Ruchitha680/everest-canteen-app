import { signInWithEmailLink } from 'firebase/auth';
import strings from '../../../constants/strings.json';
import { requestPasswordSet } from '../../../services/authApi';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { saveUserProfile } from '../../../services/registrationApi';
import type { ProfileCompletionPayload } from '../types';
import { ProfileCompletionError } from '../types';
import { encryptPassword } from '../utils/passwordEncryption';
import { consumePendingAuthLink } from './verifiedEmailSource';
import { establishRegistrationSession } from './verificationSession';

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

function messageForSetPasswordError(
  outcome:
    | 'weakPassword'
    | 'invalidEncryptedPassword'
    | 'unauthorized'
    | 'rateLimited'
    | 'networkError'
    | 'unexpectedResponse',
): string {
  switch (outcome) {
    case 'weakPassword':
      return strings.auth.registration.weakPassword;
    case 'unauthorized':
    case 'invalidEncryptedPassword':
      return strings.auth.registration.sessionExpired;
    default:
      return strings.auth.registration.genericError;
  }
}

export async function completeAccount(
  payload: ProfileCompletionPayload,
): Promise<void> {
  const auth = getFirebaseAuth();
  const email = payload.email.trim().toLowerCase();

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

  let idToken: string;
  try {
    idToken = await currentUser.getIdToken();
  } catch {
    throw new ProfileCompletionError(
      'link',
      strings.auth.registration.sessionExpired,
    );
  }

  const encrypted = encryptPassword(payload.password);
  if (!encrypted) {
    throw new ProfileCompletionError(
      'link',
      strings.auth.registration.genericError,
    );
  }

  const setPassword = await requestPasswordSet(idToken, encrypted);
  if (!setPassword.ok) {
    throw new ProfileCompletionError(
      'link',
      messageForSetPasswordError(setPassword.error),
    );
  }

  // Setting the password revokes every token issued before it, so the ID
  // token minted above can no longer pass requireAuth (which checks for
  // revocation). Re-establish the session with a fresh custom token so the
  // profile save uses a token issued AFTER the password change.
  const reestablished = await establishRegistrationSession(email);
  if (!reestablished.ok) {
    throw new ProfileCompletionError(
      'link',
      strings.auth.registration.sessionExpired,
    );
  }

  let freshToken: string;
  try {
    const currentUserAfterReauth = getFirebaseAuth().currentUser;
    if (!currentUserAfterReauth) {
      throw new Error('missing-current-user');
    }
    freshToken = await currentUserAfterReauth.getIdToken();
  } catch {
    throw new ProfileCompletionError(
      'link',
      strings.auth.registration.sessionExpired,
    );
  }

  let rejectedAsDuplicate = false;
  try {
    const outcome = await saveUserProfile({
      idToken: freshToken,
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
}
