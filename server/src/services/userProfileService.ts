import { getApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { auth } from 'firebase-admin';
import { ensureFirebaseAdminApp } from '../config/firebase';

const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID ?? 'canteen';

export interface SaveUserProfileInput {
  idToken: string;
  fullName: string;
  phoneNumber: string;
}

export interface SavedUserProfile {
  uid: string;
  email: string;
  fullName: string;
  phoneNumber: string;
}

export class InvalidSessionTokenError extends Error {
  constructor(message = 'Invalid or expired session token') {
    super(message);
    this.name = 'InvalidSessionTokenError';
  }
}

export class ProfileValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProfileValidationError';
  }
}

const PHONE_PATTERN = /^\d{7,15}$/;

export async function saveUserProfile(
  input: SaveUserProfileInput,
): Promise<SavedUserProfile> {
  ensureFirebaseAdminApp();

  const fullName = input.fullName.trim();
  const rawPhoneNumber = input.phoneNumber.trim();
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

  let decodedToken: { uid: string; email?: string };
  try {
    decodedToken = await auth().verifyIdToken(input.idToken.trim());
  } catch {
    throw new InvalidSessionTokenError();
  }

  const { uid } = decodedToken;
  const email =
    typeof decodedToken.email === 'string'
      ? decodedToken.email.trim().toLowerCase()
      : '';
  if (!email) {
    throw new InvalidSessionTokenError('Session token carries no email claim');
  }

  const docRef = getFirestore(getApp(), FIRESTORE_DATABASE_ID).doc(
    `users/${uid}`,
  );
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
    email,
    phoneNumber: storedPhone,
    ...(existing.exists
      ? { createdAt: existing.get('createdAt') }
      : { createdAt: now }),
    updatedAt: now,
    profileComplete: true,
    role: 'user',
    status: 'active',
  });

  return { uid, email, fullName, phoneNumber: storedPhone };
}
