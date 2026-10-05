import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SaveFormat, manipulateAsync } from 'expo-image-manipulator';

import { apiBaseUrl } from '../../../services/registrationApi';
import { logger } from '../../../utils/logger';
import { authHeaders, remoteSyncEnabled } from './menuApi';

/**
 * Long edge of the photo we keep.
 *
 * Modern phone photos are 3000-4000px and several megabytes, which is wasteful
 * to upload. The cap has to clear the largest box the photo is ever shown in,
 * though: the menu card renders it at roughly 116px wide and a 2x display wants
 * 232px, while chef-side previews and full-screen review go larger. 2048px is
 * comfortably above both while keeping re-encoding cheap, and it is only ever
 * applied to photos already larger than that — smaller ones are left alone.
 */
const MAX_DIMENSION = 2048;

/**
 * JPEG quality for the upload. High enough that a chef's photo looks like the
 * photo they picked: menu images get re-encoded once, here, and any further
 * loss compounds every time the app caches a smaller copy.
 */
const JPEG_QUALITY = 0.9;

const UPLOAD_FILE_NAME = 'menu-photo.jpg';

/** A local photo, already downscaled and re-encoded, ready to be uploaded. */
export interface PreparedMenuImage {
  /**
   * Local URI of the prepared photo: a cache file on Android, a `blob:` URL on
   * web. Safe to render directly as a preview before the upload lands.
   */
  uri: string;
  fileName: string;
  mimeType: string;
}

/**
 * Rebuilds the upload descriptor from a bare URI. The draft only carries the
 * URI across the component boundary, so the encoder's file name and MIME type
 * are restated here rather than duplicated at the call site.
 */
export function preparedMenuImageFromUri(uri: string): PreparedMenuImage {
  return { uri, fileName: UPLOAD_FILE_NAME, mimeType: 'image/jpeg' };
}

function itemImageUrl(itemId: string): string {
  return `${apiBaseUrl()}/api/v1/menu/items/${encodeURIComponent(itemId)}/image`;
}

/**
 * Only shrink, and only on the long edge.
 *
 * `manipulateAsync` takes a width or a height and derives the other, so the
 * axis has to match the orientation. Constraining width alone would cap a
 * landscape photo correctly but leave a portrait one (say 3024x4032) at
 * 2048x2731 — still a third over the limit, and the largest photos a chef is
 * most likely to pick are portrait.
 */
type ResizeAction = Parameters<typeof manipulateAsync>[1];

function resizeActions(asset: {
  width?: number | null;
  height?: number | null;
}): ResizeAction {
  const width = asset.width ?? 0;
  const height = asset.height ?? 0;
  if (!width || !height || Math.max(width, height) <= MAX_DIMENSION) {
    return [];
  }
  return [
    {
      resize:
        width >= height ? { width: MAX_DIMENSION } : { height: MAX_DIMENSION },
    },
  ];
}

/**
 * Opens the device photo library and returns a prepared photo, or `null` when
 * the chef backs out. Throws a chef-readable message when the library is
 * unreachable or the photo cannot be processed.
 *
 * Library only: no camera is ever opened. `allowsEditing` is also pinned off so
 * no platform can put its own crop step in front of the chef and quietly change
 * what they picked.
 */
export async function pickMenuImage(): Promise<PreparedMenuImage | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error(
      'Photo library permission is required to add or replace a photo.',
    );
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: false,
    allowsEditing: false,
  });

  if (result.canceled) {
    return null;
  }
  const asset = result.assets[0];
  if (!asset) {
    return null;
  }

  let prepared: PreparedMenuImage;
  try {
    const resized = await manipulateAsync(asset.uri, resizeActions(asset), {
      compress: JPEG_QUALITY,
      format: SaveFormat.JPEG,
    });
    prepared = preparedMenuImageFromUri(resized.uri);
  } catch (error) {
    logger.warn(
      `Menu photo could not be processed: ${(error as Error).message}`,
    );
    throw new Error('That photo could not be processed. Try another one.');
  }

  return prepared;
}

/**
 * React Native's networking stack understands `{ uri, name, type }` and streams
 * the file itself. Web has no such notion, so the `blob:` URL has to be read
 * back into a real `File` first.
 *
 * The two shapes share no type, which is why this is a union rather than one
 * normalised part.
 */
export type MenuImageUploadPart = { uri: string; name: string; type: string };

export async function buildMenuImageUploadPart(
  image: PreparedMenuImage,
): Promise<MenuImageUploadPart | File> {
  if (Platform.OS !== 'web') {
    return { uri: image.uri, name: image.fileName, type: image.mimeType };
  }
  const blob = await (await fetch(image.uri)).blob();
  return new File([blob], image.fileName, { type: image.mimeType });
}

function errorMessageFrom(payload: unknown): string | null {
  const message = (payload as { error?: { message?: unknown } } | null)?.error
    ?.message;
  return typeof message === 'string' && message.trim() ? message : null;
}

/**
 * Uploads the photo for an item and returns the stored public URL, or `null`
 * when remote sync is off. Throws with the server's own message so the chef
 * sees why a photo was rejected (wrong format, too large, …).
 */
export async function uploadMenuItemPhoto(
  itemId: string,
  image: PreparedMenuImage,
): Promise<string | null> {
  if (!remoteSyncEnabled()) {
    return null;
  }

  const url = itemImageUrl(itemId);
  let response: Response;
  try {
    const form = new FormData();
    // `FormData` is typed from the DOM, which has no notion of React Native's
    // `{ uri, name, type }` descriptor. The runtime selected by `Platform` does
    // accept it, so the cast is deliberate rather than a workaround.
    form.append('image', (await buildMenuImageUploadPart(image)) as Blob);

    // Deliberately no `Content-Type` header: the runtime has to append its own
    // multipart boundary, and setting the header by hand truncates the body.
    response = await fetch(url, {
      method: 'POST',
      headers: await authHeaders(),
      body: form,
    });
  } catch (error) {
    // Nothing about the request reached the server, so there is no server
    // message worth passing on.
    logger.warn(
      `Menu photo upload for "${itemId}" failed: ${(error as Error).message}`,
    );
    throw new Error('That photo could not be uploaded. Try again.');
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(
      errorMessageFrom(body) ??
        `That photo could not be uploaded (error ${response.status}).`,
    );
  }

  const uploaded = (await response.json()) as { imageUrl?: unknown } | null;
  return typeof uploaded?.imageUrl === 'string' ? uploaded.imageUrl : null;
}

/** Removes the item's stored photo. Resolves `false` when it did not happen. */
export async function deleteMenuItemPhoto(itemId: string): Promise<boolean> {
  if (!remoteSyncEnabled()) {
    return false;
  }
  try {
    const response = await fetch(itemImageUrl(itemId), {
      method: 'DELETE',
      headers: await authHeaders(),
    });
    return response.ok;
  } catch (error) {
    logger.warn(
      `Menu photo removal for "${itemId}" failed: ${(error as Error).message}`,
    );
    return false;
  }
}
