import { getApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { ensureFirebaseAdminApp } from '../config/firebase';

const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID ?? 'canteen';

/**
 * Answers whether the `users` collection holds a profile document for the
 * given email. Profiles are written by the server (see userProfileService)
 * with a lowercased `email` field, so callers must pass an already
 * lowercased address for the equality match to hit.
 */
export async function userDocumentExists(email: string): Promise<boolean> {
  ensureFirebaseAdminApp();

  const snapshot = await getFirestore(getApp(), FIRESTORE_DATABASE_ID)
    .collection('users')
    .where('email', '==', email)
    .limit(1)
    .get();

  return !snapshot.empty;
}
