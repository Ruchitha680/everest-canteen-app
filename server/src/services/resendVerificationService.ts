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

/**
 * Serves the "resend verification email" flow for accounts that are still
 * mid-registration. A temporary password is issued ONLY when the account is
 * genuinely pending verification — never for a fully registered account.
 *
 * Security: every account is created with a password (createUserWithEmailAndPassword
 * on the client), so providerData cannot tell pending from registered. The real
 * distinguishers are `emailVerified` (verified accounts are never pending) and
 * the completed Firestore profile. Registered accounts must use Forgot Password
 * instead — issuing a temp password to anyone who knows the email would be a
 * silent account takeover.
 */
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
