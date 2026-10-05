import { cert, getApps, type App, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getStorage, type Storage } from 'firebase-admin/storage';

interface ServiceAccountJson {
  project_id?: string;
  client_email?: string;
  private_key?: string;
}

export class MenuImageStorageNotConfiguredError extends Error {}

function serviceAccountCredential():
  { credential: ReturnType<typeof cert>; projectId?: string } | undefined {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) {
    return undefined;
  }
  const parsed = JSON.parse(raw) as ServiceAccountJson;
  return {
    credential: cert({
      projectId: parsed.project_id,
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key?.replace(/\\n/g, '\n'),
    }),
    projectId: parsed.project_id,
  };
}

export function ensureFirebaseAdminApp(): App {
  const existing = getApps()[0];
  if (existing) {
    return existing;
  }
  const account = serviceAccountCredential();
  if (account) {
    return initializeApp({
      credential: account.credential,
      ...(account.projectId ? { projectId: account.projectId } : {}),
    });
  }
  const projectId =
    process.env.FIREBASE_PROJECT_ID ??
    process.env.GOOGLE_CLOUD_PROJECT ??
    process.env.GCLOUD_PROJECT;

  return initializeApp(projectId ? { projectId } : {});
}

export const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID ?? 'canteen';

let cachedFirestore: Firestore | undefined;

export function getCanteenFirestore(): Firestore {
  cachedFirestore ??= getFirestore(
    ensureFirebaseAdminApp(),
    FIRESTORE_DATABASE_ID,
  );
  return cachedFirestore;
}

let cachedStorage: Storage | undefined;

export function getCanteenStorage(): Storage {
  cachedStorage ??= getStorage(ensureFirebaseAdminApp());
  return cachedStorage;
}

function configuredBucketName(): string | undefined {
  return (
    process.env.FIREBASE_STORAGE_BUCKET?.trim() ||
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ||
    undefined
  );
}

export function getMenuImageBucket(): ReturnType<Storage['bucket']> {
  const bucketName = configuredBucketName();
  if (!bucketName) {
    throw new MenuImageStorageNotConfiguredError(
      'Photo storage is not configured: set FIREBASE_STORAGE_BUCKET to the bucket that holds the menu photos.',
    );
  }
  return getCanteenStorage().bucket(bucketName);
}
