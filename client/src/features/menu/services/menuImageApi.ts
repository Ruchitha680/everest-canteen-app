import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SaveFormat, manipulateAsync } from 'expo-image-manipulator';
import { File as ExpoFile } from 'expo-file-system';
import strings from '../../../constants/strings.json';

import { apiBaseUrl } from '../../../services/registrationApi';
import { logger } from '../../../utils/logger';
import { authHeaders, remoteSyncEnabled } from './menuApi';

const MAX_UPLOAD_BYTES = 1 * 1024 * 1024;

const MAX_DIMENSIONS = [2048, 1600, 1280, 1024] as const;

const JPEG_QUALITIES = [0.9, 0.8, 0.7, 0.6] as const;

const UPLOAD_FILE_NAME = 'menu-photo.jpg';

export interface PreparedMenuImage {
  uri: string;
  fileName: string;
  mimeType: string;
}

export function preparedMenuImageFromUri(uri: string): PreparedMenuImage {
  return { uri, fileName: UPLOAD_FILE_NAME, mimeType: 'image/jpeg' };
}

function itemImageUrl(itemId: string): string {
  return `${apiBaseUrl()}/api/v1/menu/items/${encodeURIComponent(itemId)}/image`;
}

type ResizeAction = Parameters<typeof manipulateAsync>[1];

function resizeActions(
  asset: {
    width?: number | null;
    height?: number | null;
  },
  maxDimension: number,
): ResizeAction {
  const width = asset.width ?? 0;
  const height = asset.height ?? 0;
  if (!width || !height || Math.max(width, height) <= maxDimension) {
    return [];
  }
  return [
    {
      resize:
        width >= height ? { width: maxDimension } : { height: maxDimension },
    },
  ];
}

async function encodedSize(uri: string): Promise<number | null> {
  try {
    const size =
      Platform.OS === 'web'
        ? (await (await fetch(uri)).blob()).size
        : new ExpoFile(uri).size;
    return typeof size === 'number' && Number.isFinite(size) && size > 0
      ? size
      : null;
  } catch {
    return null;
  }
}

function discardOversizedIntermediate(uri: string, sourceUri: string): void {
  if (uri === sourceUri) {
    return;
  }
  if (Platform.OS === 'web') {
    if (uri.startsWith('blob:')) {
      URL.revokeObjectURL(uri);
    }
    return;
  }
  try {
    new ExpoFile(uri).delete();
  } catch {
    // Cleanup is best-effort; a failed cleanup must not block another attempt.
  }
}

async function encodeUnderLimit(
  sourceUri: string,
  asset: ImagePicker.ImagePickerAsset,
): Promise<string> {
  for (const maxDimension of MAX_DIMENSIONS) {
    const actions = resizeActions(asset, maxDimension);
    for (const quality of JPEG_QUALITIES) {
      const encoded = await manipulateAsync(sourceUri, actions, {
        compress: quality,
        format: SaveFormat.JPEG,
      });
      const size = await encodedSize(encoded.uri);
      if (size === null || size <= MAX_UPLOAD_BYTES) {
        return encoded.uri;
      }
      discardOversizedIntermediate(encoded.uri, sourceUri);
    }
  }
  throw new Error(strings.menu.itemPhotoProcessingError);
}

function isHeifAsset(asset: ImagePicker.ImagePickerAsset): boolean {
  const mimeType = (asset.mimeType ?? asset.file?.type ?? '').toLowerCase();
  const fileName = asset.fileName?.toLowerCase() ?? '';
  return (
    mimeType === 'image/heic' ||
    mimeType === 'image/heif' ||
    mimeType === 'image/heic-sequence' ||
    mimeType === 'image/heif-sequence' ||
    /\.(heic|heif)$/.test(fileName)
  );
}

async function convertHeifForBrowser(
  asset: ImagePicker.ImagePickerAsset,
): Promise<string> {
  const source = asset.file ?? (await (await fetch(asset.uri)).blob());
  // Keep the browser-only decoder out of native runtime initialization.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const heic2anyModule = require('heic2any') as typeof import('heic2any');
  const convertHeif = heic2anyModule.default;
  const converted = await convertHeif({
    blob: source,
    toType: 'image/jpeg',
    quality: JPEG_QUALITIES[0],
  });
  const jpeg = Array.isArray(converted) ? converted[0] : converted;
  if (!jpeg) {
    throw new Error('The HEIC/HEIF photo did not contain a usable image.');
  }
  return URL.createObjectURL(jpeg);
}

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
  let convertedUri: string | null = null;
  try {
    const sourceUri =
      Platform.OS === 'web' && isHeifAsset(asset)
        ? (convertedUri = await convertHeifForBrowser(asset))
        : asset.uri;
    const encodedUri = await encodeUnderLimit(sourceUri, asset);
    prepared = preparedMenuImageFromUri(encodedUri);
  } catch (error) {
    logger.warn(
      `Menu photo could not be processed: ${(error as Error).message}`,
    );
    if (
      error instanceof Error &&
      error.message === strings.menu.itemPhotoProcessingError
    ) {
      throw error;
    }
    throw new Error(strings.menu.itemPhotoProcessingError);
  } finally {
    if (convertedUri) {
      URL.revokeObjectURL(convertedUri);
    }
  }

  return prepared;
}

type MenuImageUploadPart = {
  name: string;
  type: string;
  bytes: () => Promise<Uint8Array>;
};

export async function buildMenuImageUploadPart(
  image: PreparedMenuImage,
): Promise<MenuImageUploadPart | File> {
  if (Platform.OS !== 'web') {
    const file = new ExpoFile(image.uri);
    const bytes = await file.bytes();
    return {
      name: image.fileName,
      type: image.mimeType,
      bytes: async () => bytes,
    };
  }
  const blob = await (await fetch(image.uri)).blob();
  return new File([blob], image.fileName, { type: image.mimeType });
}

function errorMessageFrom(payload: unknown): string | null {
  const message = (payload as { error?: { message?: unknown } } | null)?.error
    ?.message;
  return typeof message === 'string' && message.trim() ? message : null;
}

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
    form.append(
      'image',
      (await buildMenuImageUploadPart(image)) as unknown as Blob,
    );

    response = await fetch(url, {
      method: 'POST',
      headers: await authHeaders(),
      body: form,
    });
  } catch (error) {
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

  const uploaded = (await response.json()) as {
    imageUrl?: unknown;
    item?: { imageUrl?: unknown };
  } | null;
  const imageUrl = uploaded?.item?.imageUrl ?? uploaded?.imageUrl;
  return typeof imageUrl === 'string' ? imageUrl : null;
}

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
