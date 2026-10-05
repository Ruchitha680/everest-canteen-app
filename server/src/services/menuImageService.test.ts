jest.mock('../config/firebase', () => ({
  getMenuImageBucket: jest.fn(),
  MenuImageStorageNotConfiguredError: class MenuImageStorageNotConfiguredError extends Error {},
}));

jest.mock('./menuService', () => ({
  ...jest.requireActual('./menuService'),
  findMenuItem: jest.fn(),
  updateMenuItem: jest.fn(),
}));

import {
  getMenuImageBucket,
  MenuImageStorageNotConfiguredError,
} from '../config/firebase';
import {
  MAX_IMAGE_BYTES,
  deleteMenuItemImageByUrl,
  storageObjectPathFor,
  uploadMenuItemImage,
} from './menuImageService';
import { findMenuItem, updateMenuItem } from './menuService';
import { MenuItemNotFoundError, ValidationError } from './menuService';

const mockGetMenuImageBucket = jest.mocked(getMenuImageBucket);
const mockFindMenuItem = jest.mocked(findMenuItem);
const mockUpdateMenuItem = jest.mocked(updateMenuItem);

const BUCKET = 'everest-canteen-71e5a.appspot.com';
const ITEM_ID = 'custom-biryani';
const BUNDLED_URL = '/images/food/lunch-veg-biryani.jpg';

const mockSave = jest.fn();
const mockDelete = jest.fn();

jest.mock('firebase-admin/storage', () => ({}));

function jpegBytes(): Express.Multer.File {
  return {
    fieldname: 'image',
    originalname: 'photo.jpg',
    encoding: '7bit',
    mimetype: 'image/jpeg',
    size: 12,
    buffer: Buffer.from('jpegbytes!'),
    stream: {} as never,
    destination: '',
    path: '',
    filename: 'photo.jpg',
  };
}

function pngBytes(): Express.Multer.File {
  return { ...jpegBytes(), mimetype: 'image/png', originalname: 'photo.png' };
}

function bucketStub() {
  return {
    name: BUCKET,
    file: jest.fn(() => ({ save: mockSave, delete: mockDelete })),
  };
}

function storageUrlFor(objectPath: string): string {
  return `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/${encodeURIComponent(objectPath)}?alt=media`;
}

describe('menuImageService', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetMenuImageBucket.mockReturnValue(
      bucketStub() as unknown as ReturnType<typeof getMenuImageBucket>,
    );
    mockSave.mockResolvedValue(undefined);
    mockDelete.mockResolvedValue(undefined);
    mockUpdateMenuItem.mockResolvedValue({
      id: ITEM_ID,
      categoryId: 'lunch',
      name: 'Veg Biryani',
      description: '',
      price: 70,
      imageUrl: null,
      isAvailable: true,
      minQuantity: null,
      maxQuantity: 20,
    });
    mockFindMenuItem.mockResolvedValue({
      id: ITEM_ID,
      categoryId: 'lunch',
      name: 'Veg Biryani',
      description: '',
      price: 70,
      imageUrl: null,
      isAvailable: true,
      minQuantity: null,
      maxQuantity: 20,
    });
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  describe('storageObjectPathFor', () => {
    it('nests objects under menu-items by item id', () => {
      expect(storageObjectPathFor(ITEM_ID, 'image/jpeg')).toBe(
        `menu-items/${ITEM_ID}.jpg`,
      );
    });

    it('maps each accepted content type to its extension', () => {
      expect(storageObjectPathFor(ITEM_ID, 'image/png')).toBe(
        `menu-items/${ITEM_ID}.png`,
      );
      expect(storageObjectPathFor(ITEM_ID, 'image/webp')).toBe(
        `menu-items/${ITEM_ID}.webp`,
      );
    });
  });

  describe('uploadMenuItemImage', () => {
    it('stores the bytes and returns the public download URL', async () => {
      const file = jpegBytes();

      const imageUrl = await uploadMenuItemImage(ITEM_ID, file);

      expect(imageUrl).toBe(storageUrlFor(`menu-items/${ITEM_ID}.jpg`));
    });

    it('publishes with an immutable cache header and the right content type', async () => {
      const file = jpegBytes();

      await uploadMenuItemImage(ITEM_ID, file);

      expect(mockSave).toHaveBeenCalledWith(file.buffer, {
        resumable: false,
        metadata: {
          contentType: 'image/jpeg',
          cacheControl: 'public,max-age=31536000,immutable',
        },
      });
    });

    it('rejects an item id that does not exist', async () => {
      mockFindMenuItem.mockResolvedValue(null);

      await expect(
        uploadMenuItemImage(ITEM_ID, jpegBytes()),
      ).rejects.toBeInstanceOf(MenuItemNotFoundError);
      expect(mockSave).not.toHaveBeenCalled();
    });

    it('rejects a non-image content type', async () => {
      const file = { ...jpegBytes(), mimetype: 'application/pdf' };

      await expect(uploadMenuItemImage(ITEM_ID, file)).rejects.toBeInstanceOf(
        ValidationError,
      );
      expect(mockSave).not.toHaveBeenCalled();
    });

    it('rejects an empty file', async () => {
      const file = { ...jpegBytes(), size: 0, buffer: Buffer.alloc(0) };

      await expect(uploadMenuItemImage(ITEM_ID, file)).rejects.toBeInstanceOf(
        ValidationError,
      );
    });

    it('rejects a file over the size limit', async () => {
      const file = { ...jpegBytes(), size: MAX_IMAGE_BYTES + 1 };

      await expect(uploadMenuItemImage(ITEM_ID, file)).rejects.toBeInstanceOf(
        ValidationError,
      );
      expect(mockSave).not.toHaveBeenCalled();
    });

    it('replaces a previously uploaded image without leaking the old object', async () => {
      const previousUrl = storageUrlFor(`menu-items/${ITEM_ID}.jpg`);
      mockFindMenuItem.mockResolvedValue({
        id: ITEM_ID,
        categoryId: 'lunch',
        name: 'Veg Biryani',
        description: '',
        price: 70,
        imageUrl: previousUrl,
        isAvailable: true,
        minQuantity: null,
        maxQuantity: 20,
      });

      await uploadMenuItemImage(ITEM_ID, jpegBytes());

      // Same path on replace, so the object is overwritten rather than
      // duplicated and nothing extra needs deleting.
      expect(mockSave).toHaveBeenCalledTimes(1);
      expect(mockDelete).not.toHaveBeenCalled();
    });

    it('leaves a bundled seed image alone when replacing it', async () => {
      mockFindMenuItem.mockResolvedValue({
        id: ITEM_ID,
        categoryId: 'lunch',
        name: 'Veg Biryani',
        description: '',
        price: 70,
        imageUrl: BUNDLED_URL,
        isAvailable: true,
        minQuantity: null,
        maxQuantity: 20,
      });

      const imageUrl = await uploadMenuItemImage(ITEM_ID, jpegBytes());

      expect(imageUrl).toBe(storageUrlFor(`menu-items/${ITEM_ID}.jpg`));
      expect(mockDelete).not.toHaveBeenCalled();
    });

    it('deletes the previous object when the new photo has a different extension', async () => {
      // The extension is part of the object path, so a format change would
      // otherwise strand the old file: still public, still never deleted.
      const file = jest.fn((_path: string) => ({
        save: mockSave,
        delete: mockDelete,
      }));
      mockGetMenuImageBucket.mockReturnValue({
        name: BUCKET,
        file,
      } as unknown as ReturnType<typeof getMenuImageBucket>);
      mockFindMenuItem.mockResolvedValue({
        id: ITEM_ID,
        categoryId: 'lunch',
        name: 'Veg Biryani',
        description: '',
        price: 70,
        imageUrl: storageUrlFor(`menu-items/${ITEM_ID}.jpg`),
        isAvailable: true,
        minQuantity: null,
        maxQuantity: 20,
      });

      const imageUrl = await uploadMenuItemImage(ITEM_ID, pngBytes());

      expect(imageUrl).toBe(storageUrlFor(`menu-items/${ITEM_ID}.png`));
      expect(file.mock.calls.map(([path]) => path)).toEqual([
        `menu-items/${ITEM_ID}.png`,
        `menu-items/${ITEM_ID}.jpg`,
      ]);
      expect(mockDelete).toHaveBeenCalledTimes(1);
    });

    it('keeps the previous photo when the new one fails to store', async () => {
      const file = jest.fn((_path: string) => ({
        save: mockSave,
        delete: mockDelete,
      }));
      mockGetMenuImageBucket.mockReturnValue({
        name: BUCKET,
        file,
      } as unknown as ReturnType<typeof getMenuImageBucket>);
      mockFindMenuItem.mockResolvedValue({
        id: ITEM_ID,
        categoryId: 'lunch',
        name: 'Veg Biryani',
        description: '',
        price: 70,
        imageUrl: storageUrlFor(`menu-items/${ITEM_ID}.jpg`),
        isAvailable: true,
        minQuantity: null,
        maxQuantity: 20,
      });
      mockSave.mockRejectedValue(new Error('storage unavailable'));

      await expect(uploadMenuItemImage(ITEM_ID, pngBytes())).rejects.toThrow(
        'storage unavailable',
      );

      // Deleting first would leave the item with no photo at all.
      expect(mockDelete).not.toHaveBeenCalled();
    });

    it('names the bucket when it does not exist', async () => {
      mockSave.mockRejectedValue(
        Object.assign(new Error('The specified bucket does not exist.'), {
          code: 404,
        }),
      );

      await expect(uploadMenuItemImage(ITEM_ID, jpegBytes())).rejects.toThrow(
        MenuImageStorageNotConfiguredError,
      );
      await expect(uploadMenuItemImage(ITEM_ID, jpegBytes())).rejects.toThrow(
        BUCKET,
      );
    });

    it('reports a permission problem as a configuration gap', async () => {
      mockSave.mockRejectedValue(
        Object.assign(new Error('Forbidden'), { code: 403 }),
      );

      await expect(uploadMenuItemImage(ITEM_ID, jpegBytes())).rejects.toThrow(
        MenuImageStorageNotConfiguredError,
      );
    });
  });

  describe('deleteMenuItemImageByUrl', () => {
    it('deletes the object behind a stored URL', async () => {
      const deleted = await deleteMenuItemImageByUrl(
        storageUrlFor(`menu-items/${ITEM_ID}.jpg`),
      );

      expect(deleted).toBe(true);
      expect(mockDelete).toHaveBeenCalledTimes(1);
    });

    it('never touches a bundled seed image path', async () => {
      const deleted = await deleteMenuItemImageByUrl(BUNDLED_URL);

      expect(deleted).toBe(false);
      expect(mockDelete).not.toHaveBeenCalled();
    });

    it('never touches a null image', async () => {
      const deleted = await deleteMenuItemImageByUrl(null);

      expect(deleted).toBe(false);
      expect(mockDelete).not.toHaveBeenCalled();
    });

    it('never touches an unrelated remote URL', async () => {
      const deleted = await deleteMenuItemImageByUrl(
        'https://example.com/some/other/photo.jpg',
      );

      expect(deleted).toBe(false);
      expect(mockDelete).not.toHaveBeenCalled();
    });

    it('treats an already-missing object as success', async () => {
      mockDelete.mockRejectedValue(
        Object.assign(new Error('No such object'), { code: 404 }),
      );

      await expect(
        deleteMenuItemImageByUrl(storageUrlFor(`menu-items/${ITEM_ID}.jpg`)),
      ).resolves.toBe(true);
    });

    it('reports failure but does not throw when the bucket errors', async () => {
      mockDelete.mockRejectedValue(new Error('storage unavailable'));

      await expect(
        deleteMenuItemImageByUrl(storageUrlFor(`menu-items/${ITEM_ID}.jpg`)),
      ).resolves.toBe(false);
    });
  });
});
