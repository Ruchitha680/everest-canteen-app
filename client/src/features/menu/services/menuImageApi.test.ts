import { Platform } from 'react-native';
import { File as ExpoFile } from 'expo-file-system';
import strings from '../../../constants/strings.json';

import {
  buildMenuImageUploadPart,
  deleteMenuItemPhoto,
  pickMenuImage,
  uploadMenuItemPhoto,
} from './menuImageApi';

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn(),
  SaveFormat: { JPEG: 'jpeg', PNG: 'png', WEBP: 'webp' },
}));

jest.mock('heic2any', () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock('./menuApi', () => ({
  remoteSyncEnabled: jest.fn(),
  authHeaders: jest.fn(),
}));

import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync } from 'expo-image-manipulator';
import heic2any from 'heic2any';

import { authHeaders, remoteSyncEnabled } from './menuApi';

const expoFileMock = ExpoFile as unknown as {
  __setSize: (uri: string, size: number) => void;
  __reset: () => void;
  __getDeletedUris: () => string[];
};

const mockRequestPermissions = jest.mocked(
  ImagePicker.requestMediaLibraryPermissionsAsync,
);
const mockLaunch = jest.mocked(ImagePicker.launchImageLibraryAsync);
const mockManipulate = jest.mocked(manipulateAsync);
const mockConvertHeic = jest.mocked(heic2any);
const mockRemoteSyncEnabled = jest.mocked(remoteSyncEnabled);
const mockAuthHeaders = jest.mocked(authHeaders);

const ORIGINAL_SYNC = process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;
const ORIGINAL_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;
const ORIGINAL_URL_DESCRIPTOR = Object.getOwnPropertyDescriptor(global, 'URL');

const ITEM_ID = 'custom-1';

function jsonResponse(body: unknown, ok = true, status = 200) {
  return Promise.resolve({
    ok,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response);
}

describe('menuImageApi', () => {
  const originalPlatform = Platform.OS;
  const fetchMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    expoFileMock.__reset();
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.test';
    mockRemoteSyncEnabled.mockReturnValue(true);
    mockAuthHeaders.mockResolvedValue({ Authorization: 'Bearer id-token' });
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', {
      value: originalPlatform,
      configurable: true,
    });
    if (ORIGINAL_URL_DESCRIPTOR) {
      Object.defineProperty(global, 'URL', ORIGINAL_URL_DESCRIPTOR);
    } else {
      Reflect.deleteProperty(global, 'URL');
    }
    if (ORIGINAL_SYNC === undefined) {
      delete process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC;
    } else {
      process.env.EXPO_PUBLIC_MENU_REMOTE_SYNC = ORIGINAL_SYNC;
    }
    if (ORIGINAL_BASE_URL === undefined) {
      delete process.env.EXPO_PUBLIC_API_BASE_URL;
    } else {
      process.env.EXPO_PUBLIC_API_BASE_URL = ORIGINAL_BASE_URL;
    }
  });

  function pickerResult(
    overrides: Partial<{
      uri: string;
      width: number;
      height: number;
      mimeType: string;
      fileName: string;
      file: File;
    }> = {},
  ) {
    return {
      canceled: false as const,
      assets: [
        {
          uri: 'file:///tmp/picked.png',
          width: 2400,
          height: 1600,
          mimeType: 'image/png',
          ...overrides,
        },
      ],
    };
  }

  async function expectPicked() {
    return pickMenuImage();
  }

  describe('pickMenuImage', () => {
    it('requests media library permission before opening the picker', async () => {
      mockRequestPermissions.mockResolvedValue({ granted: true } as never);
      mockLaunch.mockResolvedValue(pickerResult());
      mockManipulate.mockResolvedValue({
        uri: 'file:///tmp/small.jpg',
        width: 1024,
        height: 683,
      });

      await expectPicked();

      expect(mockRequestPermissions).toHaveBeenCalledTimes(1);
      expect(mockLaunch).toHaveBeenCalledTimes(1);
      expect(mockRequestPermissions.mock.invocationCallOrder[0]!).toBeLessThan(
        mockLaunch.mock.invocationCallOrder[0]!,
      );
    });

    it('asks only for the images media type and a single selection', async () => {
      mockRequestPermissions.mockResolvedValue({ granted: true } as never);
      mockLaunch.mockResolvedValue(pickerResult());
      mockManipulate.mockResolvedValue({
        uri: 'file:///tmp/small.jpg',
        width: 1024,
        height: 683,
      });

      await expectPicked();

      expect(mockLaunch).toHaveBeenCalledWith(
        expect.objectContaining({
          mediaTypes: ['images'],
          allowsMultipleSelection: false,
          allowsEditing: false,
        }),
      );
    });

    it('returns null when the chef cancels the picker', async () => {
      mockRequestPermissions.mockResolvedValue({ granted: true } as never);
      mockLaunch.mockResolvedValue({ canceled: true, assets: null });

      await expect(expectPicked()).resolves.toBeNull();
      expect(mockManipulate).not.toHaveBeenCalled();
    });

    it('returns null when the picker yields no assets', async () => {
      mockRequestPermissions.mockResolvedValue({ granted: true } as never);
      mockLaunch.mockResolvedValue({ canceled: false, assets: [] });

      await expect(expectPicked()).resolves.toBeNull();
    });

    it('throws a chef-facing error when permission is denied', async () => {
      mockRequestPermissions.mockResolvedValue({ granted: false } as never);

      await expect(expectPicked()).rejects.toThrow(/photo library permission/i);
      expect(mockLaunch).not.toHaveBeenCalled();
    });

    it('downscales a large landscape photo on its width and re-encodes as JPEG', async () => {
      mockRequestPermissions.mockResolvedValue({ granted: true } as never);
      mockLaunch.mockResolvedValue(
        pickerResult({
          uri: 'file:///tmp/huge.jpg',
          width: 4000,
          height: 3000,
        }),
      );
      mockManipulate.mockResolvedValue({
        uri: 'file:///tmp/resized.jpg',
        width: 2048,
        height: 1536,
      });

      const picked = await expectPicked();

      expect(mockManipulate).toHaveBeenCalledWith(
        'file:///tmp/huge.jpg',
        [{ resize: { width: 2048 } }],
        { compress: 0.9, format: 'jpeg' },
      );
      expect(picked).toEqual({
        uri: 'file:///tmp/resized.jpg',
        fileName: 'menu-photo.jpg',
        mimeType: 'image/jpeg',
      });
    });

    it('downscales a large portrait photo on its height so the long edge really is capped', async () => {
      mockRequestPermissions.mockResolvedValue({ granted: true } as never);
      mockLaunch.mockResolvedValue(
        pickerResult({
          uri: 'file:///tmp/tall.jpg',
          width: 3024,
          height: 4032,
        }),
      );
      mockManipulate.mockResolvedValue({
        uri: 'file:///tmp/tall-resized.jpg',
        width: 1536,
        height: 2048,
      });

      await expectPicked();

      expect(mockManipulate).toHaveBeenCalledWith(
        'file:///tmp/tall.jpg',
        [{ resize: { height: 2048 } }],
        { compress: 0.9, format: 'jpeg' },
      );
    });

    it('caps the short edge of a square photo', async () => {
      mockRequestPermissions.mockResolvedValue({ granted: true } as never);
      mockLaunch.mockResolvedValue(
        pickerResult({
          uri: 'file:///tmp/square.jpg',
          width: 3000,
          height: 3000,
        }),
      );
      mockManipulate.mockResolvedValue({
        uri: 'file:///tmp/square-resized.jpg',
        width: 2048,
        height: 2048,
      });

      await expectPicked();

      expect(mockManipulate).toHaveBeenCalledWith(
        'file:///tmp/square.jpg',
        [{ resize: { width: 2048 } }],
        { compress: 0.9, format: 'jpeg' },
      );
    });

    it('does not upscale a photo that is already small enough', async () => {
      mockRequestPermissions.mockResolvedValue({ granted: true } as never);
      mockLaunch.mockResolvedValue(
        pickerResult({ uri: 'file:///tmp/small.png', width: 640, height: 480 }),
      );
      mockManipulate.mockResolvedValue({
        uri: 'file:///tmp/reencoded.jpg',
        width: 640,
        height: 480,
      });

      await expectPicked();

      expect(mockManipulate).toHaveBeenCalledWith('file:///tmp/small.png', [], {
        compress: 0.9,
        format: 'jpeg',
      });
    });

    it('reduces JPEG quality until the encoded photo fits within 1 MB', async () => {
      mockRequestPermissions.mockResolvedValue({ granted: true } as never);
      mockLaunch.mockResolvedValue(pickerResult());
      mockManipulate
        .mockResolvedValueOnce({
          uri: 'file:///tmp/quality-90.jpg',
          width: 2048,
          height: 1365,
        })
        .mockResolvedValueOnce({
          uri: 'file:///tmp/quality-80.jpg',
          width: 2048,
          height: 1365,
        });
      expoFileMock.__setSize('file:///tmp/quality-90.jpg', 1_500_000);
      expoFileMock.__setSize('file:///tmp/quality-80.jpg', 900_000);

      const picked = await expectPicked();

      expect(mockManipulate).toHaveBeenNthCalledWith(
        1,
        'file:///tmp/picked.png',
        [{ resize: { width: 2048 } }],
        { compress: 0.9, format: 'jpeg' },
      );
      expect(mockManipulate).toHaveBeenNthCalledWith(
        2,
        'file:///tmp/picked.png',
        [{ resize: { width: 2048 } }],
        { compress: 0.8, format: 'jpeg' },
      );
      expect(picked?.uri).toBe('file:///tmp/quality-80.jpg');
      expect(expoFileMock.__getDeletedUris()).toEqual([
        'file:///tmp/quality-90.jpg',
      ]);
    });

    it('reduces dimensions after lower qualities still exceed 1 MB', async () => {
      mockRequestPermissions.mockResolvedValue({ granted: true } as never);
      mockLaunch.mockResolvedValue(pickerResult({ width: 4000, height: 3000 }));
      const oversizedUris = [
        'file:///tmp/2048-90.jpg',
        'file:///tmp/2048-80.jpg',
        'file:///tmp/2048-70.jpg',
        'file:///tmp/2048-60.jpg',
      ];
      for (const uri of oversizedUris) {
        mockManipulate.mockResolvedValueOnce({
          uri,
          width: 2048,
          height: 1536,
        });
        expoFileMock.__setSize(uri, 1_500_000);
      }
      mockManipulate.mockResolvedValueOnce({
        uri: 'file:///tmp/1600-90.jpg',
        width: 1600,
        height: 1200,
      });
      expoFileMock.__setSize('file:///tmp/1600-90.jpg', 950_000);

      const picked = await expectPicked();

      expect(mockManipulate).toHaveBeenCalledTimes(5);
      expect(mockManipulate).toHaveBeenLastCalledWith(
        'file:///tmp/picked.png',
        [{ resize: { width: 1600 } }],
        { compress: 0.9, format: 'jpeg' },
      );
      expect(picked?.uri).toBe('file:///tmp/1600-90.jpg');
    });

    it('shows a clear error and deletes oversized intermediates when no encoding fits', async () => {
      mockRequestPermissions.mockResolvedValue({ granted: true } as never);
      mockLaunch.mockResolvedValue(pickerResult({ width: 4000, height: 3000 }));
      mockManipulate.mockImplementation(async () => {
        const uri = `file:///tmp/oversized-${mockManipulate.mock.calls.length}.jpg`;
        expoFileMock.__setSize(uri, 1_500_000);
        return { uri, width: 1024, height: 768 };
      });

      await expect(expectPicked()).rejects.toThrow(
        strings.menu.itemPhotoProcessingError,
      );

      expect(mockManipulate).toHaveBeenCalledTimes(16);
      expect(expoFileMock.__getDeletedUris()).toHaveLength(16);
    });

    it('uses the compressed uri as the local preview source', async () => {
      mockRequestPermissions.mockResolvedValue({ granted: true } as never);
      mockLaunch.mockResolvedValue(pickerResult());
      mockManipulate.mockResolvedValue({
        uri: 'file:///tmp/resized.jpg',
        width: 1024,
        height: 683,
      });

      const picked = await expectPicked();

      expect(picked?.uri).toBe('file:///tmp/resized.jpg');
    });

    it('converts HEIC in the browser before resizing to JPEG', async () => {
      Object.defineProperty(Platform, 'OS', {
        value: 'web',
        configurable: true,
      });
      const sourceFile = new File(['heic-data'], 'photo.heic', {
        type: 'image/heic',
      });
      const convertedJpeg = new Blob(['jpeg-data'], { type: 'image/jpeg' });
      mockRequestPermissions.mockResolvedValue({ granted: true } as never);
      mockLaunch.mockResolvedValue(
        pickerResult({
          uri: 'blob:source-heic',
          fileName: 'photo.heic',
          mimeType: 'image/heic',
          file: sourceFile,
          width: 3000,
          height: 2000,
        }),
      );
      mockConvertHeic.mockResolvedValue(convertedJpeg);
      fetchMock.mockResolvedValue({
        blob: async () => new Blob([new Uint8Array(900_000)]),
      });
      const createObjectURL = jest.fn(() => 'blob:converted-jpeg');
      const revokeObjectURL = jest.fn();
      Object.defineProperty(global, 'URL', {
        value: { createObjectURL, revokeObjectURL },
        configurable: true,
      });
      mockManipulate.mockResolvedValue({
        uri: 'blob:resized-jpeg',
        width: 2048,
        height: 1365,
      });

      const picked = await expectPicked();

      expect(mockConvertHeic).toHaveBeenCalledWith({
        blob: sourceFile,
        toType: 'image/jpeg',
        quality: 0.9,
      });
      expect(mockManipulate).toHaveBeenCalledWith(
        'blob:converted-jpeg',
        [{ resize: { width: 2048 } }],
        { compress: 0.9, format: 'jpeg' },
      );
      expect(picked?.uri).toBe('blob:resized-jpeg');
      expect(createObjectURL).toHaveBeenCalledWith(convertedJpeg);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:converted-jpeg');
      expect(fetchMock).toHaveBeenCalledWith('blob:resized-jpeg');
    });

    it('surfaces a compression failure as a chef-facing error', async () => {
      mockRequestPermissions.mockResolvedValue({ granted: true } as never);
      mockLaunch.mockResolvedValue(pickerResult());
      mockManipulate.mockRejectedValue(new Error('boom'));

      await expect(expectPicked()).rejects.toThrow(/could not be processed/i);
    });
  });

  describe('uploadMenuItemPhoto', () => {
    const image = {
      uri: 'file:///tmp/resized.jpg',
      fileName: 'menu-photo.jpg',
      mimeType: 'image/jpeg',
    };

    it('posts multipart form data to the item image endpoint', async () => {
      fetchMock.mockReturnValue(
        jsonResponse({
          imageUrl: 'https://cdn.test/menu-items/custom-1/x.jpg',
        }),
      );

      const url = await uploadMenuItemPhoto(ITEM_ID, image);

      expect(fetchMock).toHaveBeenCalledWith(
        `https://api.example.test/api/v1/menu/items/${ITEM_ID}/image`,
        expect.objectContaining({ method: 'POST' }),
      );
      const init = fetchMock.mock.calls[0][1] as RequestInit;
      expect(init.body).toBeInstanceOf(FormData);
      expect((init.body as FormData).has('image')).toBe(true);
      expect(url).toBe('https://cdn.test/menu-items/custom-1/x.jpg');
    });

    it('never sets Content-Type by hand so the boundary survives', async () => {
      fetchMock.mockReturnValue(
        jsonResponse({ imageUrl: 'https://cdn/x.jpg' }),
      );

      await uploadMenuItemPhoto(ITEM_ID, image);

      const init = fetchMock.mock.calls[0][1] as RequestInit;
      expect(init.headers).not.toHaveProperty('Content-Type');
    });

    it('sends the chef auth headers from the shared api service', async () => {
      fetchMock.mockReturnValue(
        jsonResponse({ imageUrl: 'https://cdn/x.jpg' }),
      );

      await uploadMenuItemPhoto(ITEM_ID, image);

      expect(mockAuthHeaders).toHaveBeenCalledTimes(1);
      const init = fetchMock.mock.calls[0][1] as RequestInit;
      expect(init.headers).toEqual({ Authorization: 'Bearer id-token' });
    });

    it('escapes an item id that needs encoding', async () => {
      fetchMock.mockReturnValue(
        jsonResponse({ imageUrl: 'https://cdn/x.jpg' }),
      );

      await uploadMenuItemPhoto('custom/1 2', image);

      expect(fetchMock.mock.calls[0][0]).toBe(
        'https://api.example.test/api/v1/menu/items/custom%2F1%202/image',
      );
    });

    it('returns the stored url from the response body', async () => {
      fetchMock.mockReturnValue(
        jsonResponse({ imageUrl: 'https://cdn/y.jpg' }),
      );

      await expect(uploadMenuItemPhoto(ITEM_ID, image)).resolves.toBe(
        'https://cdn/y.jpg',
      );
    });

    it('reads the url from the item the server echoes back', async () => {
      fetchMock.mockReturnValue(
        jsonResponse({
          item: { id: ITEM_ID, imageUrl: 'https://cdn.test/rotated.jpg' },
        }),
      );

      await expect(uploadMenuItemPhoto(ITEM_ID, image)).resolves.toBe(
        'https://cdn.test/rotated.jpg',
      );
    });

    it('returns null when the response has no imageUrl', async () => {
      fetchMock.mockReturnValue(jsonResponse({}));

      await expect(uploadMenuItemPhoto(ITEM_ID, image)).resolves.toBeNull();
    });

    it('throws the server validation message for a rejected image', async () => {
      fetchMock.mockReturnValue(
        jsonResponse(
          { error: { message: 'image must be a JPEG, PNG or WebP file' } },
          false,
          400,
        ),
      );

      await expect(uploadMenuItemPhoto(ITEM_ID, image)).rejects.toThrow(
        'image must be a JPEG, PNG or WebP file',
      );
    });

    it('throws a readable error when the network fails', async () => {
      fetchMock.mockRejectedValue(new Error('Network request failed'));

      await expect(uploadMenuItemPhoto(ITEM_ID, image)).rejects.toThrow(
        /could not be uploaded/i,
      );
    });

    it('is a no-op when remote sync is disabled', async () => {
      mockRemoteSyncEnabled.mockReturnValue(false);

      await expect(uploadMenuItemPhoto(ITEM_ID, image)).resolves.toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe('buildMenuImageUploadPart', () => {
    const image = {
      uri: 'file:///tmp/resized.jpg',
      fileName: 'menu-photo.jpg',
      mimeType: 'image/jpeg',
    };

    it('reads the picked file into bytes Expo fetch can serialize', async () => {
      const part = (await buildMenuImageUploadPart(image)) as {
        name: string;
        type: string;
        bytes: () => Promise<Uint8Array>;
      };

      expect(part.name).toBe('menu-photo.jpg');
      expect(part.type).toBe('image/jpeg');
      await expect(part.bytes()).resolves.toEqual(new Uint8Array([1, 2, 3]));
    });

    it('reads a web blob url back into a File the browser can send', async () => {
      Object.defineProperty(Platform, 'OS', {
        value: 'web',
        configurable: true,
      });
      const blob = new Blob(['jpeg-bytes'], { type: 'image/jpeg' });
      global.fetch = jest
        .fn()
        .mockResolvedValue({ blob: async () => blob } as unknown as Response);

      const part = (await buildMenuImageUploadPart({
        ...image,
        uri: 'blob:https://web/abc',
      })) as File;

      expect(part).toBeInstanceOf(File);
      expect(part.name).toBe('menu-photo.jpg');
      expect(part.type).toBe('image/jpeg');
      expect((global.fetch as unknown as jest.Mock).mock.calls[0][0]).toBe(
        'blob:https://web/abc',
      );
    });
  });

  describe('deleteMenuItemPhoto', () => {
    it('sends a DELETE to the item image endpoint', async () => {
      fetchMock.mockReturnValue(jsonResponse({ imageUrl: null }));

      await expect(deleteMenuItemPhoto(ITEM_ID)).resolves.toBe(true);
      expect(fetchMock).toHaveBeenCalledWith(
        `https://api.example.test/api/v1/menu/items/${ITEM_ID}/image`,
        expect.objectContaining({ method: 'DELETE' }),
      );
    });

    it('returns false when remote sync is disabled', async () => {
      mockRemoteSyncEnabled.mockReturnValue(false);

      await expect(deleteMenuItemPhoto(ITEM_ID)).resolves.toBe(false);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('returns false when the server rejects the removal', async () => {
      fetchMock.mockReturnValue(
        jsonResponse({ error: { message: 'nope' } }, false, 403),
      );

      await expect(deleteMenuItemPhoto(ITEM_ID)).resolves.toBe(false);
    });

    it('returns false when the network fails', async () => {
      fetchMock.mockRejectedValue(new Error('Network request failed'));

      await expect(deleteMenuItemPhoto(ITEM_ID)).resolves.toBe(false);
    });
  });
});
