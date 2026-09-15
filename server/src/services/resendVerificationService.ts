import { randomBytes } from 'node:crypto';
import { auth } from 'firebase-admin';
import {
  ensureFirebaseAdminApp,
  getCanteenFirestore,
} from '../config/firebase';

export type ResendVerificationOutcome =
  | { kind: 'userNotFound' }
  | { kind: 'alreadyRegistered' }
  | { kind: 'rotated'; tempPassword: string };

export async function requestResendVerification(
  email: string,
): Promise<ResendVerificationOutcome> {
  ensureFirebaseAdminApp();

  let user;
  try {
    user = await auth().getUserByEmail(email);
  } catch (error) {
    if ((error as { code?: string })?.code === 'auth/user-not-found') {
      return { kind: 'userNotFound' };
    }
    throw error;
  }

  if (user.emailVerified) {
    return { kind: 'alreadyRegistered' };
  }

  const profile = await getCanteenFirestore().doc(`users/${user.uid}`).get();
  if (profile.exists && profile.get('profileComplete') === true) {
    return { kind: 'alreadyRegistered' };
  }

  const tempPassword = randomBytes(24).toString('base64url');
  await auth().updateUser(user.uid, { password: tempPassword });
  return { kind: 'rotated', tempPassword };
}
