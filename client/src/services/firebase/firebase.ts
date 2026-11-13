import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  type Auth,
  browserLocalPersistence,
  getAuth,
  initializeAuth,
  type Persistence,
} from 'firebase/auth';
import { type Firestore, getFirestore } from 'firebase/firestore';
import { NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as firebaseAuth from 'firebase/auth';

let cachedApp: ReturnType<typeof initializeApp> | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

/**
 * Native RNFB packages (@react-native-firebase/*) throw at module load when
 * their TurboModule is absent (e.g. Expo Go). Callers must check this before
 * dynamically importing them so the failed import is never attempted.
 */
export function hasNativeFirebaseMessaging(): boolean {
  return NativeModules.NativeRNFBTurboApp != null;
}

let firestoreNoiseGuardInstalled = false;

function silenceFirestoreConnectivityNoise(): void {
  if (firestoreNoiseGuardInstalled || typeof console === 'undefined') {
    return;
  }
  firestoreNoiseGuardInstalled = true;

  const matchesReachabilityNoise = (args: unknown[]): boolean =>
    args.some(
      (arg) =>
        typeof arg === 'string' &&
        arg.includes('Could not reach Cloud Firestore backend'),
    );

  const collect = (
    method: 'warn' | 'error',
  ): ((...args: unknown[]) => void) => {
    const original = console[method].bind(console) as (
      ...args: unknown[]
    ) => void;
    return (...args: unknown[]) => {
      if (matchesReachabilityNoise(args)) {
        return;
      }
      original(...args);
    };
  };

  const guarded = console as unknown as {
    warn: (...args: unknown[]) => void;
    error: (...args: unknown[]) => void;
  };
  guarded.warn = collect('warn');
  guarded.error = collect('error');
}
silenceFirestoreConnectivityNoise();

function ensureApp() {
  if (cachedApp) {
    return cachedApp;
  }
  const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
  const configuredAuthDomain = process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN;
  const config = {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain:
      Platform.OS === 'android'
        ? projectId
          ? `${projectId}.web.app`
          : configuredAuthDomain
        : configuredAuthDomain,
    projectId,
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  };
  cachedApp = getApps().length > 0 ? getApp() : initializeApp(config);
  return cachedApp;
}

export function getFirebaseAuth(): Auth {
  if (!cachedAuth) {
    const app = ensureApp();
    if (Platform.OS === 'web') {
      // localStorage-backed persistence makes one Firebase login the account
      // of the whole browser: every tab of this browser shares the same
      // signed-in state, so a freshly opened tab shows the member's session
      // instead of a second sign-in. Single-session semantics are still
      // enforced server-side (sessions/{uid}) and reconciled per-tab by the
      // status poll, which signs the whole browser out when another device
      // takes the session over.
      try {
        cachedAuth = initializeAuth(app, {
          persistence: browserLocalPersistence,
        });
      } catch {
        // Already initialized earlier in this session (e.g. fast refresh).
        cachedAuth = getAuth(app);
      }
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

/**
 * Resolves a fresh Firebase ID token for the signed-in user, or null when no
 * session exists / the token cannot be minted. Used to authorize server API
 * calls from client services (kept out of `authService` so any feature can
 * attach auth without pulling in session state).
 */
export async function getAuthenticatedIdToken(): Promise<string | null> {
  const currentUser = getFirebaseAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  try {
    return await currentUser.getIdToken();
  } catch {
    return null;
  }
}
