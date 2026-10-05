import {
  getMenuImageBucket,
  MenuImageStorageNotConfiguredError,
} from '../config/firebase';
import type { ApiMenuItem } from '../types/menu';
import { findMenuItem, updateMenuItem } from './menuService';
import { MenuItemNotFoundError, ValidationError } from './menuService';

/**
 * Chef-uploaded menu item photos live in Cloud Storage under `menu-items/`.
 * Reads are public (see `storage.rules`) so the app can render `imageUrl`
 * directly in an `<Image>` without minting per-client tokens; every write
 * goes through this module using the admin SDK, which bypasses rules.
 */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const OBJECT_PREFIX = 'menu-items';
const STORAGE_HOST = 'firebasestorage.googleapis.com';

/** Accepted content types, mapped to the extension we persist. */
const ALLOWED_CONTENT_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const PUBLIC_URL_TTL_MS = '31536000';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new ValidationError(message);
  }
}

/** Storage object path for an item's photo, e.g. `menu-items/custom-1.jpg`. */
export function storageObjectPathFor(
  itemId: string,
  contentType: string,
): string {
  const extension = ALLOWED_CONTENT_TYPES[contentType];
  assert(extension, `Unsupported image content type: ${contentType}`);
  return `${OBJECT_PREFIX}/${itemId}.${extension}`;
}

/**
 * Public download URL for a Storage object. This is the exact URL shape the
 * SDK hands back from `getDownloadURL()`, which is what lets
 * `deleteMenuItemImageByUrl` recover the object path later.
 */
export function publicUrlFor(bucketName: string, objectPath: string): string {
  return `https://${STORAGE_HOST}/v0/b/${bucketName}/o/${encodeURIComponent(
    objectPath,
  )}?alt=media`;
}

/**
 * Recovers the object path from a stored `imageUrl`, but only for our own
 * public download URLs. A third-party image host, and anything that is not an
 * absolute `https://` URL at all, returns `null` so a delete can never reach
 * outside the `menu-items/` prefix.
 */
function objectPathFromUrl(imageUrl: string | null | undefined): string | null {
  if (typeof imageUrl !== 'string' || imageUrl.trim() === '') {
    return null;
  }
  const url = imageUrl.trim();
  if (!url.startsWith('https://')) {
    return null;
  }
  if (!url.includes(STORAGE_HOST) || !url.includes('/o/')) {
    return null;
  }

  const marker = '/o/';
  const encodedPath = url
    .slice(url.indexOf(marker) + marker.length)
    .split('?')[0];
  if (typeof encodedPath !== 'string' || encodedPath === '') {
    return null;
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(encodedPath);
  } catch {
    return null;
  }

  return decoded.startsWith(`${OBJECT_PREFIX}/`) ? decoded : null;
}

function assertUploadableImage(file: Express.Multer.File): void {
  assert(file, 'image file is required');
  assert(
    Object.hasOwn(ALLOWED_CONTENT_TYPES, file.mimetype),
    'image must be a JPEG, PNG or WebP file',
  );
  assert(typeof file.size === 'number' && file.size > 0, 'image file is empty');
  assert(
    typeof file.size === 'number' && file.size <= MAX_IMAGE_BYTES,
    'image must be 5 MB or smaller',
  );
}

/**
 * Turns a Storage failure into an error the API can report usefully.
 *
 * Google's own message for a missing bucket is "The specified bucket does not
 * exist", which says nothing about the cause and reaches the chef as a generic
 * "Internal server error". A wrong bucket name is an operator mistake, so it is
 * reported as the configuration problem it is, naming the bucket that was used.
 */
function describeStorageFailure(error: unknown, bucketName: string): unknown {
  const code = (error as { code?: unknown }).code;
  if (code === 404 || code === 'storage/bucket-not-found') {
    return new MenuImageStorageNotConfiguredError(
      `Photo storage is not configured: the bucket "${bucketName}" does not exist. Check FIREBASE_STORAGE_BUCKET.`,
    );
  }
  if (code === 403 || code === 'storage/permission-denied') {
    return new MenuImageStorageNotConfiguredError(
      `Photo storage is not configured: the service account cannot write to "${bucketName}".`,
    );
  }
  return error;
}

/**
 * Stores a chef-picked photo for an item and returns the public URL to
 * persist in `imageUrl`.
 *
 * The object path is derived from the item id, so replacing a photo with the
 * *same* format overwrites the previous upload rather than accumulating one
 * object per edit. When the format changes the extension is part of the path,
 * so the old object would be stranded; it is removed here instead.
 */
export async function uploadMenuItemImage(
  itemId: string,
  file: Express.Multer.File,
): Promise<string> {
  assertUploadableImage(file);

  const existing = await findMenuItem(itemId);
  if (!existing) {
    throw new MenuItemNotFoundError(itemId);
  }

  const bucket = getMenuImageBucket();
  const objectPath = storageObjectPathFor(itemId, file.mimetype);
  const object = bucket.file(objectPath);

  // `cacheControl` is object metadata rather than a top-level save option,
  // and `immutable` is safe because the path is keyed by item id: replacing
  // a photo overwrites the same object rather than adding a new URL.
  try {
    await object.save(file.buffer, {
      resumable: false,
      metadata: {
        contentType: file.mimetype,
        cacheControl: `public,max-age=${PUBLIC_URL_TTL_MS},immutable`,
      },
    });
  } catch (error) {
    throw describeStorageFailure(error, bucket.name);
  }

  // Only once the new object is safely stored, and only for the object this
  // item actually pointed at, so a concurrent upload cannot be deleted out from
  // under another chef. Best-effort: a stranded object is a leak, not a reason
  // to fail a save that already succeeded.
  const previousPath = objectPathFromUrl(existing.imageUrl);
  if (previousPath && previousPath !== objectPath) {
    await deleteMenuItemImageByUrl(existing.imageUrl);
  }

  return publicUrlFor(bucket.name, objectPath);
}

/**
 * Best-effort removal of the object behind an `imageUrl`. Returns whether a
 * delete was actually issued. A bundled seed image is left untouched, and a
 * storage failure is reported rather than thrown so a menu-item deletion is
 * never blocked by image cleanup.
 */
export async function deleteMenuItemImageByUrl(
  imageUrl: string | null | undefined,
): Promise<boolean> {
  const objectPath = objectPathFromUrl(imageUrl);
  if (!objectPath) {
    return false;
  }

  try {
    await getMenuImageBucket().file(objectPath).delete();
    return true;
  } catch (error) {
    const code = (error as { code?: unknown }).code;
    if (code === 404) {
      // Already gone — the desired end state either way.
      return true;
    }
    return false;
  }
}

/** Persists a new public URL onto the item, fanning out via the menu event. */
export async function setMenuItemImageUrl(
  itemId: string,
  imageUrl: string | null,
): Promise<ApiMenuItem> {
  return updateMenuItem(itemId, { imageUrl });
}
