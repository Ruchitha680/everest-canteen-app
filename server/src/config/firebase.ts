import { cert, getApps, type App, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getStorage, type Storage } from 'firebase-admin/storage';

interface ServiceAccountJson {
  project_id?: string;
  client_email?: string;
  private_key?: string;
}

/**
 * Raised when a photo upload is attempted but no Storage bucket can be
 * identified. It is an operator problem, not a chef mistake, so it is
 * reported as its own condition rather than as a generic server error.
 */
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

/**
 * Every canteen document lives in the project's named `canteen` Firestore
 * database — never in `(default)`. The client hard-codes the same fallback
 * (EXPO_PUBLIC_FIRESTORE_DATABASE_ID), so both sides always meet in one
 * database.
 */
export const FIRESTORE_DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID ?? 'canteen';

let cachedFirestore: Firestore | undefined;

/** Admin handle for the named `canteen` Firestore database. */
export function getCanteenFirestore(): Firestore {
  cachedFirestore ??= getFirestore(
    ensureFirebaseAdminApp(),
    FIRESTORE_DATABASE_ID,
  );
  return cachedFirestore;
}

let cachedStorage: Storage | undefined;

/**
 * Admin handle for Cloud Storage. Reads are public (see `storage.rules`) so
 * `imageUrl` renders directly in the app's `<Image>`; all writes happen here
 * and therefore bypass rules.
 */
export function getCanteenStorage(): Storage {
  cachedStorage ??= getStorage(ensureFirebaseAdminApp());
  return cachedStorage;
}

/**
 * The configured bucket name, or `undefined` when nothing names one.
 *
 * `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` is the client's own bucket setting, so
 * it is the one this project reliably has: server and client then always agree
 * on the bucket, and a photo the app renders is a photo the server wrote.
 */
function configuredBucketName(): string | undefined {
  return (
    process.env.FIREBASE_STORAGE_BUCKET?.trim() ||
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ||
    undefined
  );
}

/**
 * Bucket handle for chef-uploaded menu item photos.
 *
 * The name is always passed explicitly. `Storage.bucket()` with no argument
 * can only guess a default from the app's `storageBucket` option, which this
 * app never sets, so that call fails with the SDK's opaque "Bucket name not
 * specified or invalid". Guessing a name from the project id is no better: the
 * default bucket is `<projectId>.firebasestorage.app` on current projects but
 * `<projectId>.appspot.com` on older ones, and a wrong guess surfaces much
 * later as a confusing "bucket does not exist" from Google's API.
 */
export function getMenuImageBucket(): ReturnType<Storage['bucket']> {
  const bucketName = configuredBucketName();
  if (!bucketName) {
    throw new MenuImageStorageNotConfiguredError(
      'Photo storage is not configured: set FIREBASE_STORAGE_BUCKET to the bucket that holds the menu photos.',
    );
  }
  return getCanteenStorage().bucket(bucketName);
}
