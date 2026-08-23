import { getApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { auth } from 'firebase-admin';
import { ensureFirebaseAdminApp } from '../config/firebase';

const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID ?? 'canteen';

export type RegistrationSessionOutcome =
  | { kind: 'created'; token: string }
  | { kind: 'userNotFound' }
  | { kind: 'emailNotVerified' }
  | { kind: 'alreadyCompleted' };

export async function requestRegistrationSessionToken(
  email: string,
): Promise<RegistrationSessionOutcome> {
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

  if (!user.emailVerified) {
    return { kind: 'emailNotVerified' };
  }

  const profile = await getFirestore(getApp(), FIRESTORE_DATABASE_ID)
    .doc(`users/${user.uid}`)
    .get();
  if (profile.exists && profile.get('profileComplete') === true) {
    return { kind: 'alreadyCompleted' };
  }

  const token = await auth().createCustomToken(user.uid);
  return { kind: 'created', token };
}
