import { auth } from 'firebase-admin';
import {
  ensureFirebaseAdminApp,
  getCanteenFirestore,
} from '../config/firebase';
import { hasOngoingOrders } from '../models/orderModel';
import { deleteCart } from '../models/cartModel';
import { deleteSession } from '../models/sessionModel';
import {
  assertValidProfileEdits,
  INDIAN_MOBILE_PATTERN,
} from '../utils/validators';

export interface SaveUserProfileInput {
  /** Verified Firebase Auth uid (from `requireAuth`, never the request body). */
  uid: string;
  /** Verified email claim from the caller's ID token. */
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
  /** Stored registration role; omitted for legacy documents without one. */
  role?: 'user' | 'chef';
}

/**
 * Fetches the member account for an email via the Admin SDK (bypasses
 * Firestore rules). Returns null when no account document exists.
 */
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
  // Spec 010: pass the stored registration role through for session
  // restoration; legacy documents without it simply omit the field so
  // clients fail safe instead of guessing.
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

/**
 * Applies profile edits for an existing account via the Admin SDK
 * (bypasses Firestore rules). Email is preserved from the existing
 * Firestore document and is no longer accepted from the client.
 */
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
  // Edit flow enforces the stricter Indian mobile + letters-only rules
  // (registration keeps its legacy phone handling).
  assertValidProfileEdits(fullName, rawPhoneNumber);
  const storedPhone: string | null = INDIAN_MOBILE_PATTERN.test(rawPhoneNumber)
    ? rawPhoneNumber
    : null;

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
      ...(storedPhone !== null ? { phoneNumber: storedPhone } : {}),
      email,
      updatedAt: now,
    },
    { merge: true },
  );

  return {
    uid,
    email,
    fullName,
    phoneNumber: storedPhone ?? existing.get('phoneNumber') ?? null,
  };
}

/**
 * Ensures the chef's Firestore profile document exists with the cheffing role.
 * Runs idempotently on every chef session registration: a missing document is
 * created, an existing one is left intact via `{ merge: true }` (only missing
 * fields are backfilled). Without this document `fetchUserRole` cannot resolve
 * the chef role on a restored session, which would otherwise bounce an already
 * signed-in chef back to Sign-In after a refresh/reopen.
 */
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

const PHONE_PATTERN = /^\d{7,15}$/;

/**
 * Creates the member profile document using an identity already verified by
 * the `requireAuth` middleware (`uid`/`email` come from the ID token, never
 * from the request body). The email is preserved from the verified claim and
 * no longer accepted from the client.
 */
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
  // Clients may send either a bare national number (legacy) or a full
  // E.164 payload starting with '+'; E.164 is stored verbatim.
  const digitsOnly = rawPhoneNumber.startsWith('+')
    ? rawPhoneNumber.slice(1)
    : rawPhoneNumber;
  if (!PHONE_PATTERN.test(digitsOnly)) {
    throw new ProfileValidationError('Phone number must contain 7-15 digits');
  }

  // Uniqueness guard: another account already claims this email, so refuse
  // to create a second profile record for it. Re-saves for the SAME uid
  // (retry after a partial completion) keep working.
  const existingByEmail = await getProfileByEmail(normalizedEmail);
  if (existingByEmail && existingByEmail.uid !== uid) {
    throw new DuplicateProfileEmailError();
  }

  const docRef = getCanteenFirestore().doc(`users/${uid}`);
  const existing = await docRef.get();

  // E.164 input is stored verbatim; bare national numbers keep legacy
  // parity with the +1 country prefix used by the original payload.
  const storedPhone = rawPhoneNumber.startsWith('+')
    ? rawPhoneNumber
    : `+1${rawPhoneNumber}`;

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

/**
 * Deletes the user's Firestore profile, Firebase Auth account, and any
 * associated data. Blocks if the user has ongoing (Confirmed) orders.
 */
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

  // Per-user session and cart documents are single-doc-per-uid; remove both
  // rather than leaving orphaned records behind for a deleted account.
  await deleteSession(uid);
  await deleteCart(uid);

  try {
    await auth().deleteUser(uid);
  } catch {
    // Firebase Auth deletion is best-effort — the Firestore profile is
    // already gone, so the account is effectively unusable.
  }
}
