import { auth } from 'firebase-admin';
import { ensureFirebaseAdminApp } from '../config/firebase';

export type RegistrationStatus = 'unknown' | 'pending' | 'registered';

export async function getRegistrationStatus(
  email: string,
): Promise<RegistrationStatus> {
  ensureFirebaseAdminApp();
  try {
    const user = await auth().getUserByEmail(email);
    return user.emailVerified ? 'registered' : 'pending';
  } catch (error) {
    if ((error as { code?: string })?.code === 'auth/user-not-found') {
      return 'unknown';
    }
    throw error;
  }
}
