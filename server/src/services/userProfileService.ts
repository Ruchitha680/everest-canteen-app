import { auth } from 'firebase-admin';
import {
  ensureFirebaseAdminApp,
  getCanteenFirestore,
} from '../config/firebase';
import { hasOngoingOrders } from '../models/orderModel';
import { deleteCart } from '../models/cartModel';
import { deleteSession } from '../models/sessionModel';
import { assertValidProfileEdits } from '../utils/validators';
import { logger } from '../utils/logger';
import { toCanonicalIndianPhone } from '../utils/phone';

export interface SaveUserProfileInput {
  uid: string;
  email: string;
  fullName: string;
  phoneNumber: string;
}

export interface SavedUserProfile {
  uid: string;
  email: string;
  fullName: string;
  phoneNumber: string;
}

export interface UserProfileRecord {
  uid: string;
  email: string;
  fullName: string;
  phoneNumber: string | null;
  role?: 'user' | 'chef';
}

export async function getProfileByEmail(
  email: string,
): Promise<UserProfileRecord | null> {
  ensureFirebaseAdminApp();
  const normalized = email.trim().toLowerCase();
  const snapshot = await getCanteenFirestore()
    .collection('users')
    .where('email', '==', normalized)
    .limit(1)
    .get();
  const doc = snapshot.docs[0];
  if (!doc) {
    return null;
  }
  const data = doc.data() as Record<string, unknown>;
  const profile: UserProfileRecord = {
    uid: typeof data.uid === 'string' ? data.uid : doc.id,
    email: typeof data.email === 'string' ? data.email : normalized,
    fullName: typeof data.fullName === 'string' ? data.fullName : '',
    phoneNumber: typeof data.phoneNumber === 'string' ? data.phoneNumber : null,
  };
  if (data.role === 'user' || data.role === 'chef') {
    profile.role = data.role;
  }
  return profile;
}

export interface UpdateProfileFieldsInput {
  uid: string;
  fullName: string;
  phoneNumber: string;
}

export class ProfileNotFoundError extends Error {
  constructor(message = 'Profile account not found') {
    super(message);
    this.name = 'ProfileNotFoundError';
  }
}

export async function updateProfileFields(
  input: UpdateProfileFieldsInput,
): Promise<UserProfileRecord> {
  ensureFirebaseAdminApp();

  const uid = input.uid.trim();
  const fullName = input.fullName.trim();
  const rawPhoneNumber = input.phoneNumber.trim();

  if (!uid) {
    throw new ProfileValidationError('Account id is required');
  }

  assertValidProfileEdits(fullName, rawPhoneNumber);

  let storedPhone: string;
  try {
    storedPhone = toCanonicalIndianPhone(rawPhoneNumber);
  } catch {
    throw new ProfileValidationError(
      'Enter a valid 10-digit mobile number starting with 6-9.',
    );
  }

  const db = getCanteenFirestore();
  const docRef = db.doc(`users/${uid}`);
  const existing = await docRef.get();
  if (!existing.exists) {
    throw new ProfileNotFoundError();
  }

  const email =
    typeof existing.get('email') === 'string'
      ? String(existing.get('email')).trim().toLowerCase()
      : '';

  const now = new Date();
  await docRef.set(
    {
      uid,
      fullName,
      phoneNumber: storedPhone,
      email,
      updatedAt: now,
    },
    { merge: true },
  );

  return {
    uid,
    email,
    fullName,
    phoneNumber: storedPhone,
  };
}

export async function ensureChefProfile(
  uid: string,
  email: string,
): Promise<void> {
  ensureFirebaseAdminApp();
  const normalized = email.trim().toLowerCase();
  const now = new Date();
  const docRef = getCanteenFirestore().doc(`users/${uid}`);
  const existing = await docRef.get();
  await docRef.set(
    {
      uid,
      email: normalized,
      role: 'chef',
      status: 'active',
      profileComplete: true,
      updatedAt: now,
      ...(existing.exists
        ? { createdAt: existing.get('createdAt') }
        : { createdAt: now }),
    },
    { merge: true },
  );
}

export class ProfileValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProfileValidationError';
  }
}

export class DuplicateProfileEmailError extends Error {
  constructor(
    message = 'This email is already registered. You already have an account — try signing in instead.',
  ) {
    super(message);
    this.name = 'DuplicateProfileEmailError';
  }
}

export async function saveUserProfile(
  input: SaveUserProfileInput,
): Promise<SavedUserProfile> {
  ensureFirebaseAdminApp();

  const { uid } = input;
  const normalizedEmail = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  const rawPhoneNumber = input.phoneNumber.trim();
  if (!uid) {
    throw new ProfileValidationError('Account id is required');
  }
  if (!normalizedEmail) {
    throw new ProfileValidationError('A verified email is required');
  }
  if (!fullName) {
    throw new ProfileValidationError('Full name is required');
  }

  let storedPhone: string;
  try {
    storedPhone = toCanonicalIndianPhone(rawPhoneNumber);
  } catch {
    throw new ProfileValidationError(
      'Enter a valid 10-digit mobile number starting with 6-9.',
    );
  }

  const existingByEmail = await getProfileByEmail(normalizedEmail);
  if (existingByEmail && existingByEmail.uid !== uid) {
    throw new DuplicateProfileEmailError();
  }

  const docRef = getCanteenFirestore().doc(`users/${uid}`);
  const existing = await docRef.get();

  const now = new Date();
  await docRef.set({
    uid,
    fullName,
    email: normalizedEmail,
    phoneNumber: storedPhone,
    ...(existing.exists
      ? { createdAt: existing.get('createdAt') }
      : { createdAt: now }),
    updatedAt: now,
    profileComplete: true,
    role: 'user',
    status: 'active',
  });

  return { uid, email: normalizedEmail, fullName, phoneNumber: storedPhone };
}

export class OngoingOrdersError extends Error {
  constructor(
    message = 'Cannot delete account while you have ongoing orders. Please wait for your orders to complete.',
  ) {
    super(message);
    this.name = 'OngoingOrdersError';
  }
}

export async function deleteUserProfile(uid: string): Promise<void> {
  ensureFirebaseAdminApp();

  if (await hasOngoingOrders(uid)) {
    throw new OngoingOrdersError();
  }

  const db = getCanteenFirestore();

  const ordersSnapshot = await db
    .collection('orders')
    .where('uid', '==', uid)
    .get();
  const batch = db.batch();
  for (const doc of ordersSnapshot.docs) {
    batch.delete(doc.ref);
  }
  await batch.commit();

  await db.doc(`users/${uid}`).delete();

  await deleteSession(uid);
  await deleteCart(uid);

  try {
    await auth().deleteUser(uid);
  } catch (error) {
    // The profile, cart, session and orders are already gone, so the
    // Auth account is now orphaned and needs manual cleanup.
    logger.error('Profile deleted but the Auth account could not be removed', {
      uid,
      error,
    });
  }
}
