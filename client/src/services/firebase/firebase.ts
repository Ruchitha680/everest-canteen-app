import { getApp, getApps, initializeApp } from 'firebase/app';
import { type Auth, getAuth } from 'firebase/auth';
import { type Firestore, getFirestore } from 'firebase/firestore';

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required Firebase environment variable: ${name}. ` +
        'Inject it via Infisical (see client/.env.example).',
    );
  }
  return value;
}

let cachedApp: ReturnType<typeof initializeApp> | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

function ensureApp() {
  if (cachedApp) {
    return cachedApp;
  }
  const config = {
    apiKey: requiredEnv('EXPO_PUBLIC_FIREBASE_API_KEY'),
    authDomain: requiredEnv('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN'),
    projectId: requiredEnv('EXPO_PUBLIC_FIREBASE_PROJECT_ID'),
    storageBucket: requiredEnv('EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: requiredEnv('EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID'),
    appId: requiredEnv('EXPO_PUBLIC_FIREBASE_APP_ID'),
  };
  cachedApp = getApps().length > 0 ? getApp() : initializeApp(config);
  return cachedApp;
}

export function getFirebaseAuth(): Auth {
  if (!cachedAuth) {
    cachedAuth = getAuth(ensureApp());
  }
  return cachedAuth;
}

export function getFirebaseFirestore(): Firestore {
  if (!cachedDb) {
    const databaseId =
      process.env.EXPO_PUBLIC_FIRESTORE_DATABASE_ID ?? 'canteen';
    cachedDb = getFirestore(ensureApp(), databaseId);
  }
  return cachedDb;
}

export function getAuthenticatedEmail(): string | null {
  const email = getFirebaseAuth().currentUser?.email;
  if (!email) {
    return null;
  }
  return email.trim().toLowerCase();
}
