import type { Express } from 'express';
import request from 'supertest';
import { createApp } from './app';
import { __resetInMemoryStoreForTests } from './services/menuService';

jest.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken: mockVerifyIdToken }),
}));

const mockSave = jest.fn();
const mockDelete = jest.fn();
const mockGetMenuImageBucket = jest.fn();
const mockVerifyIdToken = jest.fn();

jest.mock('./config/firebase', () => ({
  ensureFirebaseAdminApp: jest.fn(),
  getCanteenFirestore: jest.fn(),
  getMenuImageBucket: () => mockGetMenuImageBucket(),
}));

const CHEF_EMAIL = 'chef@everest.engineering';
const CHEF_HEADER = { Authorization: 'Bearer chef-token' };
const BUCKET_NAME = 'everest-canteen-71e5a.appspot.com';
const ITEM_ID = 'custom-biryani';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function publicUrl(objectPath: string): string {
  return `https://firebasestorage.googleapis.com/v0/b/${BUCKET_NAME}/o/${encodeURIComponent(
    objectPath,
  )}?alt=media`;
}

function versionedPublicUrl(objectPath: string): RegExp {
  return new RegExp(`^${escapeRegExp(publicUrl(objectPath))}&v=[0-9a-f-]+$`);
}

const FOREIGN_IMAGE_URL = 'https://cdn.example.com/menu/custom-biryani.jpg';

describe('menu item image endpoints (contract)', () => {
  const ORIGINAL_ENV = { ...process.env };
  let app: Express;

  beforeAll(() => {
    process.env.CHEF_EMAIL = CHEF_EMAIL;
    delete process.env.MENU_WRITE_TOKEN;
    process.env.MENU_WRITE_ALLOW_OPEN = 'on';
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
    process.env.MENU_STORE = 'inmemory';
    app = createApp();
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  beforeEach(async () => {
    __resetInMemoryStoreForTests();
    jest.clearAllMocks();
    mockSave.mockResolvedValue(undefined);
    mockDelete.mockResolvedValue(undefined);
    mockGetMenuImageBucket.mockReset();
    mockGetMenuImageBucket.mockReturnValue({
      name: BUCKET_NAME,
      file: jest.fn(() => ({ save: mockSave, delete: mockDelete })),
    });
    mockVerifyIdToken.mockResolvedValue({ uid: 'chef-1', email: CHEF_EMAIL });
  });

  async function createItem(
    overrides: Record<string, unknown> = {},
  ): Promise<void> {
    const res = await request(app)
      .post('/api/v1/menu/items')
      .set(CHEF_HEADER)
      .send({
        id: ITEM_ID,
        categoryId: 'lunch',
        name: 'Veg Biryani',
        description: 'Aromatic biryani.',
        price: 70,
        ...overrides,
      });
    expect(res.status).toBe(201);
    expect(res.body.item.id).toBe(ITEM_ID);
  }

  describe('POST /api/v1/menu/items/:id/image', () => {
    it('uploads a photo and persists its public URL', async () => {
      await createItem();

      const res = await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .set(CHEF_HEADER)
        .attach('image', Buffer.from('jpegbytes!'), {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.status).toBe(200);
      expect(res.body.item.imageUrl).toMatch(
        versionedPublicUrl(`menu-items/${ITEM_ID}.jpg`),
      );
    });

    it('returns a fresh url when the photo is replaced', async () => {
      await createItem();

      const upload = () =>
        request(app)
          .post(`/api/v1/menu/items/${ITEM_ID}/image`)
          .set(CHEF_HEADER)
          .attach('image', Buffer.from('jpegbytes!'), {
            filename: 'photo.jpg',
            contentType: 'image/jpeg',
          });

      const first = await upload();
      const second = await upload();

      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(second.body.item.imageUrl).toMatch(
        versionedPublicUrl(`menu-items/${ITEM_ID}.jpg`),
      );
      expect(second.body.item.imageUrl).not.toBe(first.body.item.imageUrl);
    });

    it('serves the uploaded photo on the next read', async () => {
      await createItem();

      await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .set(CHEF_HEADER)
        .attach('image', Buffer.from('jpegbytes!'), {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
        });

      const list = await request(app).get('/api/v1/menu/items');
      const item = list.body.items.find(
        (entry: { id: string }) => entry.id === ITEM_ID,
      );

      expect(item.imageUrl).toMatch(
        versionedPublicUrl(`menu-items/${ITEM_ID}.jpg`),
      );
    });

    it('replaces a foreign-hosted image with an uploaded one', async () => {
      await createItem({ imageUrl: FOREIGN_IMAGE_URL });

      const res = await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .set(CHEF_HEADER)
        .attach('image', Buffer.from('jpegbytes!'), {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.status).toBe(200);
      expect(res.body.item.imageUrl).toMatch(
        versionedPublicUrl(`menu-items/${ITEM_ID}.jpg`),
      );
      expect(mockDelete).not.toHaveBeenCalled();
    });

    it('returns 404 for an unknown item', async () => {
      const res = await request(app)
        .post('/api/v1/menu/items/does-not-exist/image')
        .set(CHEF_HEADER)
        .attach('image', Buffer.from('jpegbytes!'), {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(mockSave).not.toHaveBeenCalled();
    });

    it('returns 400 when no file is attached', async () => {
      await createItem();

      const res = await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .set(CHEF_HEADER);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    });

    it('returns 400 for a non-image content type', async () => {
      await createItem();

      const res = await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .set(CHEF_HEADER)
        .attach('image', Buffer.from('%PDF-1.4'), {
          filename: 'menu.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    });

    it('returns 400 for an oversized photo', async () => {
      await createItem();

      const res = await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .set(CHEF_HEADER)
        .attach('image', Buffer.alloc(1 * 1024 * 1024 + 1, 7), {
          filename: 'huge.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
      expect(mockSave).not.toHaveBeenCalled();
    });

    it('rejects an unauthenticated upload', async () => {
      await createItem();

      const res = await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .attach('image', Buffer.from('jpegbytes!'), {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
        });

      expect(res.status).toBe(401);
      expect(mockSave).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /api/v1/menu/items/:id/image', () => {
    it('clears an uploaded photo and removes the object', async () => {
      await createItem();
      await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .set(CHEF_HEADER)
        .attach('image', Buffer.from('jpegbytes!'), {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
        });
      mockDelete.mockClear();

      const res = await request(app)
        .delete(`/api/v1/menu/items/${ITEM_ID}/image`)
        .set(CHEF_HEADER);

      expect(res.status).toBe(200);
      expect(res.body.item.imageUrl).toBeNull();
      expect(mockDelete).toHaveBeenCalledTimes(1);
    });

    it('clears a foreign-hosted image without touching the bucket', async () => {
      await createItem({ imageUrl: FOREIGN_IMAGE_URL });

      const res = await request(app)
        .delete(`/api/v1/menu/items/${ITEM_ID}/image`)
        .set(CHEF_HEADER);

      expect(res.status).toBe(200);
      expect(res.body.item.imageUrl).toBeNull();
      expect(mockDelete).not.toHaveBeenCalled();
    });

    it('returns 404 for an unknown item', async () => {
      const res = await request(app)
        .delete('/api/v1/menu/items/does-not-exist/image')
        .set(CHEF_HEADER);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('rejects an unauthenticated removal', async () => {
      await createItem();

      const res = await request(app).delete(
        `/api/v1/menu/items/${ITEM_ID}/image`,
      );

      expect(res.status).toBe(401);
    });
  });

  describe('deleting an item', () => {
    it('removes the uploaded photo along with the item', async () => {
      await createItem();
      await request(app)
        .post(`/api/v1/menu/items/${ITEM_ID}/image`)
        .set(CHEF_HEADER)
        .attach('image', Buffer.from('jpegbytes!'), {
          filename: 'photo.jpg',
          contentType: 'image/jpeg',
        });
      mockDelete.mockClear();

      const res = await request(app)
        .delete(`/api/v1/menu/items/${ITEM_ID}`)
        .set(CHEF_HEADER);

      expect(res.status).toBe(200);
      expect(mockDelete).toHaveBeenCalledTimes(1);
    });

    it('leaves a foreign-hosted image untouched when its item is deleted', async () => {
      await createItem({ imageUrl: FOREIGN_IMAGE_URL });

      const res = await request(app)
        .delete(`/api/v1/menu/items/${ITEM_ID}`)
        .set(CHEF_HEADER);

      expect(res.status).toBe(200);
      expect(mockDelete).not.toHaveBeenCalled();
    });
  });
});
