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
  const config = {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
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
      
      
      
      
      
      
      
      try {
        cachedAuth = initializeAuth(app, {
          persistence: browserLocalPersistence,
        });
      } catch {
        
        cachedAuth = getAuth(app);
      }
    } else {
      
      
      
      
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
