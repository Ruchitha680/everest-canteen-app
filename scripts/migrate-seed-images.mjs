#!/usr/bin/env node
/**
 * Spec 017: migrates the 59 bundled seed images into Cloud Storage and
 * backfills each item's `imageUrl`, so the binaries can be deleted from the
 * repository and the app has a single image source.
 *
 * Uploaded objects are written at `menu-items/<item-id>.jpg` — the same path
 * and the same metadata the chef upload endpoint produces — so a migrated
 * photo is indistinguishable from an uploaded one and remains replaceable and
 * removable through the existing chef flow.
 *
 * The Firestore backfill is mandatory rather than optional: the client seed
 * push is gated by a per-device flag and `seedMenuItems` skips ids that
 * already exist, so re-pushing the menu updates nothing. Each document is
 * patched directly.
 *
 * Requires the same firebase-admin credential the server uses
 * (`FIREBASE_SERVICE_ACCOUNT` env JSON, typically injected via
 * `infisical run --env=dev`) and the bucket in `FIREBASE_STORAGE_BUCKET`.
 * Idempotent — safe to re-run.
 *
 * Usage:
 *   npm run menu:images:migrate             # upload + backfill
 *   npm run menu:images:migrate -- --dry-run # report only, writes nothing
 *   npm run menu:images:migrate:dev         # creds from Infisical dev env
 *
 * `--print-urls` emits the FOOD_IMAGES table for
 * `client/src/features/menu/data/menuData.ts` without touching Storage, which
 * is how that table is refreshed if the bucket ever changes.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

/** Mirrors menuImageService. */
const OBJECT_PREFIX = 'menu-items';
const STORAGE_HOST = 'firebasestorage.googleapis.com';
const PUBLIC_URL_TTL_SECONDS = 31536000;
const CONTENT_TYPE = 'image/jpeg';
/** Seed photos are ~200 KB; the cap only exists to bound a pathological read. */
const MAX_BUFFER = 8 * 1024 * 1024;

/**
 * Where the photos are read from. They were removed from the worktree by this
 * very migration, so a fresh checkout no longer has them on disk — the git
 * history does, at the commit that last contained them. The worktree is tried
 * first so the script also works on a branch where the images are still
 * present and the migration is being rehearsed.
 */
const SEED_IMAGE_GIT_PATH = 'client/assets/images/food';
const MENU_ITEMS_JSON = new URL(
  '../server/scripts/menu-items.json',
  import.meta.url,
);
const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url));
const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID ?? 'canteen';
const MENU_COLLECTION = 'menuItems';

/** The commit whose tree still holds the photos, or `null` if none does. */
function lastCommitWithSeedImages() {
  const result = spawnSync(
    'git',
    ['rev-list', '-1', 'HEAD', '--', SEED_IMAGE_GIT_PATH],
    { cwd: REPO_ROOT, encoding: 'utf8' },
  );
  const rev = result.stdout.trim();
  return result.status === 0 && rev !== '' ? rev : null;
}

function readSeedImage(id, gitRev) {
  const filename = `${id}.jpg`;
  const onDisk = join(REPO_ROOT, SEED_IMAGE_GIT_PATH, filename);
  if (existsSync(onDisk)) {
    return readFileSync(onDisk);
  }
  if (!gitRev) {
    throw new Error(
      `${onDisk} is missing and no git commit still contains the seed photos. ` +
        'Restore them from history, or re-run from the commit before the migration.',
    );
  }
  const fromGit = spawnSync(
    'git',
    ['show', `${gitRev}:${SEED_IMAGE_GIT_PATH}/${filename}`],
    { cwd: REPO_ROOT, maxBuffer: MAX_BUFFER },
  );
  if (fromGit.status !== 0) {
    throw new Error(
      `could not read ${filename} from ${gitRev}: ` +
        (fromGit.stderr || '').trim().slice(0, 200),
    );
  }
  return fromGit.stdout;
}

function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) {
    return undefined;
  }
  return JSON.parse(raw);
}

function required(msg) {
  console.error(`✖ ${msg}`);
  process.exitCode = 1;
  return null;
}

/**
 * Bucket name, preferring the server's own setting. Never derived from the
 * project id: the default suffix differs between `.firebasestorage.app` and
 * `.appspot.com`, and a wrong guess only surfaces much later as a confusing
 * "bucket does not exist".
 */
function configuredBucketName() {
  return (
    process.env.FIREBASE_STORAGE_BUCKET?.trim() ||
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ||
    ''
  );
}

function ensureApp() {
  if (getApps().length > 0) {
    return;
  }
  const serviceAccount = loadServiceAccount();
  if (serviceAccount) {
    initializeApp({
      credential: cert({
        projectId: serviceAccount.project_id,
        clientEmail: serviceAccount.client_email,
        privateKey: (serviceAccount.private_key ?? '').replace(/\\n/g, '\n'),
      }),
    });
    return;
  }
  const projectId =
    process.env.FIREBASE_PROJECT_ID ??
    process.env.GOOGLE_CLOUD_PROJECT ??
    process.env.GCLOUD_PROJECT;
  initializeApp(projectId ? { projectId } : {});
}

function storageObjectPathFor(itemId) {
  return `${OBJECT_PREFIX}/${itemId}.jpg`;
}

/**
 * The exact URL shape the SDK hands back from `getDownloadURL()`, which is what
 * lets the server recover the object path on delete.
 */
function publicUrlFor(bucketName, objectPath) {
  return `https://${STORAGE_HOST}/v0/b/${bucketName}/o/${encodeURIComponent(
    objectPath,
  )}?alt=media`;
}

function readSeedItemIds() {
  const items = JSON.parse(readFileSync(MENU_ITEMS_JSON, 'utf8'));
  return items.map((item) => item.id);
}

function printUrls(bucketName) {
  for (const id of readSeedItemIds()) {
    const url = publicUrlFor(bucketName, storageObjectPathFor(id));
    console.log(`  '${id}':\n    '${url}',`);
  }
}

async function migrate(bucketName, { dryRun }) {
  const itemIds = readSeedItemIds();
  const gitRev = lastCommitWithSeedImages();
  const bucket = getStorage(getApps()[0]).bucket(bucketName);
  const db = getFirestore(getApps()[0], FIRESTORE_DATABASE_ID);
  const collection = db.collection(MENU_COLLECTION);

  if (!existsSync(join(REPO_ROOT, SEED_IMAGE_GIT_PATH, `${itemIds[0]}.jpg`))) {
    console.log(
      `Reading the seed photos from git history (${gitRev ?? 'no revision found'}).`,
    );
  }

  let uploaded = 0;
  let backfilled = 0;
  const failures = [];

  for (const id of itemIds) {
    const objectPath = storageObjectPathFor(id);
    try {
      const buffer = readSeedImage(id, gitRev);
      if (dryRun) {
        console.log(`→ ${objectPath} (${buffer.length} bytes) + set imageUrl`);
      } else {
        await bucket.file(objectPath).save(buffer, {
          resumable: false,
          metadata: {
            contentType: CONTENT_TYPE,
            cacheControl: `public,max-age=${PUBLIC_URL_TTL_SECONDS},immutable`,
          },
        });
        uploaded += 1;
      }

      const imageUrl = publicUrlFor(bucketName, objectPath);
      if (!dryRun) {
        await collection
          .doc(id)
          .set({ imageUrl, updatedAt: Date.now() }, { merge: true });
        backfilled += 1;
      }
      console.log(`✔ ${id} → ${objectPath}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push({ id, message });
      console.error(`✖ ${id}: ${message}`);
    }
  }

  console.log(
    `\n${dryRun ? 'Would migrate' : 'Migrated'} ${itemIds.length} seed images ` +
      `to bucket "${bucketName}": ${uploaded} uploaded, ${backfilled} backfilled, ` +
      `${failures.length} failed.`,
  );
  if (failures.length > 0) {
    return required(
      `${failures.length} item(s) failed; the migration is incomplete.`,
    );
  }
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const bucketName = configuredBucketName();
  if (!bucketName) {
    return required(
      'No photo storage bucket is configured. Set FIREBASE_STORAGE_BUCKET (or ' +
        'EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET) to the bucket that holds the ' +
        'menu photos, then re-run.',
    );
  }

  if (process.argv.includes('--print-urls')) {
    printUrls(bucketName);
    return;
  }

  ensureApp();
  await migrate(bucketName, { dryRun });
}

main().catch((error) => {
  console.error('✖ migrate-seed-images failed:', error);
  process.exitCode = 1;
});
