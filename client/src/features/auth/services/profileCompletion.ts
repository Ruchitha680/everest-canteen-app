import { EmailAuthProvider, linkWithCredential } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import strings from '../../../constants/strings.json';
import {
  getFirebaseAuth,
  getFirebaseFirestore,
} from '../../../services/firebase/firebase';
import type { ProfileCompletionPayload } from '../types';
import { ProfileCompletionError } from '../types';

function toE164PhoneNumber(phoneNumber: string): string {
  return `+1${phoneNumber.trim()}`;
}

function messageForLinkErrorCode(code: string): string {
  if (code === 'auth/weak-password') {
    return strings.auth.registration.weakPassword;
  }
  if (
    code === 'auth/provider-already-linked' ||
    code === 'auth/credential-already-in-use'
  ) {
    return strings.auth.registration.passwordAlreadySet;
  }
  if (code === 'auth/requires-recent-login') {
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
    return (error as { code: string }).code;
  }
  return '';
}

export async function completeAccount(
  payload: ProfileCompletionPayload,
): Promise<void> {
  const auth = getFirebaseAuth();
  const currentUser = auth.currentUser;

  const email = payload.email.trim().toLowerCase();
  const authenticatedEmail = currentUser?.email?.trim().toLowerCase() ?? null;

  if (!currentUser || authenticatedEmail !== email) {
    throw new ProfileCompletionError(
      'link',
      strings.auth.registration.sessionExpired,
    );
  }

  try {
    await linkWithCredential(
      currentUser,
      EmailAuthProvider.credential(email, payload.password),
    );
  } catch (error) {
    throw new ProfileCompletionError(
      'link',
      messageForLinkErrorCode(firebaseErrorCode(error)),
    );
  }

  const uid = currentUser.uid;
  try {
    await setDoc(doc(getFirebaseFirestore(), 'users', uid), {
      uid,
      fullName: payload.fullName.trim(),
      email,
      phoneNumber: toE164PhoneNumber(payload.phoneNumber),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      profileComplete: true,
      role: 'user',
      status: 'active',
    });
  } catch (error) {
    void error;
    throw new ProfileCompletionError(
      'save',
      strings.auth.registration.profileSaveFailed,
    );
  }
}
