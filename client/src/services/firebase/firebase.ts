import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  type Auth,
  getAuth,
  initializeAuth,
  type Persistence,
} from 'firebase/auth';
import { type Firestore, getFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as firebaseAuth from 'firebase/auth';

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
    const app = ensureApp();
    if (Platform.OS === 'web') {
      cachedAuth = getAuth(app);
    } else {
      // Native has no default persistence: without AsyncStorage the session
      // lives in memory only and dies on every reload. The helper ships in
      // the react-native build of firebase/auth, which TypeScript's web
      // resolution cannot see — hence the typed accessor.
      const rnAuth = firebaseAuth as unknown as {
        getReactNativePersistence: (
          storage: typeof AsyncStorage,
        ) => Persistence;
      };
      try {
        cachedAuth = initializeAuth(app, {
          persistence: rnAuth.getReactNativePersistence(AsyncStorage),
        });
      } catch {
        // Already initialized earlier in this session (e.g. fast refresh).
        cachedAuth = getAuth(app);
      }
    }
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
