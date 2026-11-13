import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';
import sharp from 'sharp';

const MAX_EDGE = 512;
const OBJECT_PREFIX = 'menu-items/';
const CACHE_CONTROL = 'public,max-age=31536000,immutable';

function ensureApp() {
  if (getApps().length > 0) return;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (raw) {
    const parsed = JSON.parse(raw);
    initializeApp({
      credential: cert({
        projectId: parsed.project_id,
        clientEmail: parsed.client_email,
        privateKey: parsed.private_key?.replace(/\\n/g, '\n'),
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

ensureApp();

const bucketName =
  process.env.FIREBASE_STORAGE_BUCKET?.trim() ||
  process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim();
if (!bucketName) {
  throw new Error(
    'Set FIREBASE_STORAGE_BUCKET to the bucket that holds the menu photos.',
  );
}

const bucket = getStorage(getApp()).bucket(bucketName);
const [files] = await bucket.getFiles({ prefix: OBJECT_PREFIX });

let resized = 0;
let skipped = 0;
let failed = 0;

for (const file of files) {
  try {
    const [buffer] = await file.download();
    const metadata = await sharp(buffer).metadata();
    const longestEdge = Math.max(metadata.width ?? 0, metadata.height ?? 0);
    if (longestEdge <= MAX_EDGE) {
      skipped += 1;
      continue;
    }
    const output = await sharp(buffer)
      .rotate()
      .resize(MAX_EDGE, MAX_EDGE, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    if (output.byteLength >= buffer.byteLength) {
      skipped += 1;
      continue;
    }
    await file.save(output, {
      resumable: false,
      metadata: {
        contentType: 'image/jpeg',
        cacheControl: CACHE_CONTROL,
      },
    });
    resized += 1;
    console.log(
      `Resized ${file.name}: ${Math.round(buffer.byteLength / 1024)}KB -> ${Math.round(output.byteLength / 1024)}KB`,
    );
  } catch (error) {
    failed += 1;
    console.warn(`Skipped ${file.name}: ${error?.message ?? String(error)}`);
  }
}

console.log(
  `Done. ${files.length} objects found: ${resized} resized, ${skipped} skipped, ${failed} failed.`,
);
