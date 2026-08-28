import { getCanteenFirestore } from '../config/firebase';
import type { UserDocument } from '../types/user';

const USERS_COLLECTION = 'users';
const MAX_FCM_TOKENS = 5;

export async function registerToken(
  uid: string,
  email: string,
  token: string,
): Promise<void> {
  const db = getCanteenFirestore();
  const userRef = db.collection(USERS_COLLECTION).doc(uid);
  const userDoc = await userRef.get();

  const userData = userDoc.exists
    ? (userDoc.data() as UserDocument)
    : ({ email: email.toLowerCase() } as UserDocument);
  const existingTokens = userData.fcmTokens ?? [];

  if (existingTokens.includes(token)) {
    console.log(
      `[FCM] registerToken: ${uid} already has token ${token.slice(0, 20)}...`,
    );
    return;
  }

  console.log(
    `[FCM] registerToken: ${uid} (${email}) adding new token ${token.slice(0, 20)}...`,
  );

  const updatedTokens = [...existingTokens, token];
  if (updatedTokens.length > MAX_FCM_TOKENS) {
    updatedTokens.splice(0, updatedTokens.length - MAX_FCM_TOKENS);
  }

  // Upsert so any authenticated account (e.g. a chef who never completes the
  // customer profile flow) can register a device token even before a full
  // profile document exists.
  await userRef.set(
    {
      uid,
      email: userData.email ?? email.toLowerCase(),
      fcmTokens: updatedTokens,
      updatedAt: new Date(),
    },
    { merge: true },
  );
}

export async function removeToken(uid: string, token: string): Promise<void> {
  const db = getCanteenFirestore();
  const userRef = db.collection(USERS_COLLECTION).doc(uid);
  const userDoc = await userRef.get();

  if (!userDoc.exists) {
    return;
  }

  const userData = userDoc.data() as UserDocument;
  const existingTokens = userData.fcmTokens ?? [];
  const updatedTokens = existingTokens.filter((t) => t !== token);

  await userRef.update({ fcmTokens: updatedTokens });
}

export async function getTokensByUid(uid: string): Promise<string[]> {
  const db = getCanteenFirestore();
  const userDoc = await db.collection(USERS_COLLECTION).doc(uid).get();

  if (!userDoc.exists) {
    return [];
  }

  const userData = userDoc.data() as UserDocument;
  return userData.fcmTokens ?? [];
}

export async function removeTokenFromAllUsers(token: string): Promise<void> {
  const db = getCanteenFirestore();
  const usersSnapshot = await db
    .collection(USERS_COLLECTION)
    .where('fcmTokens', 'array-contains', token)
    .get();

  const batch = db.batch();
  for (const doc of usersSnapshot.docs) {
    const userData = doc.data() as UserDocument;
    const updatedTokens = (userData.fcmTokens ?? []).filter((t) => t !== token);
    batch.update(doc.ref, { fcmTokens: updatedTokens });
  }

  await batch.commit();
}
