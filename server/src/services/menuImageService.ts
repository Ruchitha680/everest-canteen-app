import { randomUUID } from 'node:crypto';
import {
  getMenuImageBucket,
  MenuImageStorageNotConfiguredError,
} from '../config/firebase';
import type { ApiMenuItem } from '../types/menu';
import { findMenuItem, updateMenuItem } from './menuService';
import { MenuItemNotFoundError, ValidationError } from './menuService';

export const MAX_IMAGE_BYTES = 1 * 1024 * 1024;

const OBJECT_PREFIX = 'menu-items';
const STORAGE_HOST = 'firebasestorage.googleapis.com';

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

export function storageObjectPathFor(
  itemId: string,
  contentType: string,
): string {
  const extension = ALLOWED_CONTENT_TYPES[contentType];
  assert(extension, `Unsupported image content type: ${contentType}`);
  return `${OBJECT_PREFIX}/${itemId}.${extension}`;
}

export function publicUrlFor(bucketName: string, objectPath: string): string {
  return `https://${STORAGE_HOST}/v0/b/${bucketName}/o/${encodeURIComponent(
    objectPath,
  )}?alt=media`;
}

function versionedPublicUrlFor(bucketName: string, objectPath: string): string {
  return `${publicUrlFor(bucketName, objectPath)}&v=${randomUUID()}`;
}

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
    'image must be 1 MB or smaller',
  );
}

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

  const previousPath = objectPathFromUrl(existing.imageUrl);
  if (previousPath && previousPath !== objectPath) {
    await deleteMenuItemImageByUrl(existing.imageUrl);
  }

  return versionedPublicUrlFor(bucket.name, objectPath);
}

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
      return true;
    }
    return false;
  }
}

export async function setMenuItemImageUrl(
  itemId: string,
  imageUrl: string | null,
): Promise<ApiMenuItem> {
  return updateMenuItem(itemId, { imageUrl });
}
