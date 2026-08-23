import { getApps, initializeApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

let authInstance: Auth | null = null;

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

export function getFirebaseAuth(): Auth {
  if (!authInstance) {
    const existingApp = getApps()[0];
    const app =
      existingApp ??
      initializeApp({
        apiKey: requiredEnv('EXPO_PUBLIC_FIREBASE_API_KEY'),
        authDomain: requiredEnv('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN'),
        projectId: requiredEnv('EXPO_PUBLIC_FIREBASE_PROJECT_ID'),
        appId: requiredEnv('EXPO_PUBLIC_FIREBASE_APP_ID'),
      });
    authInstance = getAuth(app);
  }
  return authInstance;
}
