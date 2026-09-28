import { getFirestore } from 'firebase-admin/firestore';
import { ensureFirebaseAdminApp } from '../config/firebase';

const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID ?? 'canteen';

export async function userDocumentExists(email: string): Promise<boolean> {
  const snapshot = await getFirestore(
    ensureFirebaseAdminApp(),
    FIRESTORE_DATABASE_ID,
  )
    .collection('users')
    .where('email', '==', email)
    .limit(1)
    .get();

  return !snapshot.empty;
}
