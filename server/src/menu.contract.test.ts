import type { Express } from 'express';
import request from 'supertest';
import { createApp } from './app';
import { __resetInMemoryStoreForTests } from './services/menuService';

jest.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken: mockVerifyIdToken }),
}));
jest.mock('./config/firebase', () => ({ ensureFirebaseAdminApp: jest.fn() }));

const mockVerifyIdToken = jest.fn();

const CHEF_EMAIL = 'chef@everest.engineering';
const CHEF_HEADER = { Authorization: 'Bearer chef-token' };

const VALID_ITEM = {
  categoryId: 'lunch',
  name: 'Veg Biryani',
  description: 'Aromatic biryani with garden vegetables.',
  price: 70,
};

/**
 * Every menu photo is a Cloud Storage public URL: spec 017 moved the bundled
 * seed images out of the repository, so `imageUrl` now accepts http(s) only.
 */
const STORAGE_IMAGE_URL =
  'https://firebasestorage.googleapis.com/v0/b/canteen-bucket/o/menu-items%2Fcustom-1.jpg?alt=media';

describe('/api/v1/menu contract', () => {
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

  beforeEach(() => {
    __resetInMemoryStoreForTests();
    mockVerifyIdToken.mockReset().mockResolvedValue({
      uid: 'chef-1',
      email: CHEF_EMAIL,
    });
  });

  describe('GET /api/v1/menu/items', () => {
    it('starts empty and returns {"items":[]}', async () => {
      const res = await request(app).get('/api/v1/menu/items');

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ items: [] });
    });

    it('lists created items', async () => {
      await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send(VALID_ITEM);

      const res = await request(app).get('/api/v1/menu/items');

      expect(res.status).toBe(200);
      expect(res.body.items).toHaveLength(1);
      expect(res.body.items[0]).toMatchObject({
        name: 'Veg Biryani',
        price: 70,
        isAvailable: true,
        imageUrl: null,
        minQuantity: null,
      });
      expect(String(res.body.items[0].id)).toMatch(/^custom-/);
    });
  });

  describe('POST /api/v1/menu/items', () => {
    it.each([
      [{ ...VALID_ITEM, name: '   ' }, 'name is required'],
      [
        { ...VALID_ITEM, price: -5 },
        'price must be greater than 0 and at most 500',
      ],
      [
        { ...VALID_ITEM, price: 0 },
        'price must be greater than 0 and at most 500',
      ],
      [
        { ...VALID_ITEM, price: 501 },
        'price must be greater than 0 and at most 500',
      ],
      [
        { ...VALID_ITEM, minQuantity: 0 },
        'minQuantity must be null or a positive integer',
      ],
      [
        { ...VALID_ITEM, maxQuantity: 0 },
        'maxQuantity must be null or a positive integer',
      ],
      [
        { ...VALID_ITEM, maxQuantity: 2.5 },
        'maxQuantity must be null or a positive integer',
      ],
    ])(
      'rejects invalid payload %j with 400 VALIDATION',
      async (body, message) => {
        const res = await request(app)
          .post('/api/v1/menu/items')
          .set(CHEF_HEADER)
          .send(body);

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION');
        expect(res.body.error.message).toContain(message);
      },
    );

    it('returns 201 with the created item', async () => {
      const res = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send({
          ...VALID_ITEM,
          minQuantity: 2,
          maxQuantity: 20,
          imageUrl: STORAGE_IMAGE_URL,
        });

      expect(res.status).toBe(201);
      expect(res.body.item).toMatchObject({
        name: 'Veg Biryani',
        price: 70,
        minQuantity: 2,
        maxQuantity: 20,
        imageUrl: STORAGE_IMAGE_URL,
        isAvailable: true,
      });
    });

    it('accepts a remote imageUrl', async () => {
      const res = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send({
          ...VALID_ITEM,
          imageUrl:
            'https://firebasestorage.googleapis.com/v0/b/bucket/o/menu-items%2Fcustom-1.jpg?alt=media',
        });

      expect(res.status).toBe(201);
    });

    it('rejects a former bundled image path, which no longer exists', async () => {
      const res = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send({ ...VALID_ITEM, imageUrl: '/images/food/x.jpg' });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(/http\(s\)/);
    });

    it('rejects a local-only imageUrl, which is dead on every other device', async () => {
      const res = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send({
          ...VALID_ITEM,
          imageUrl: 'blob:http://localhost:8081/988f2933-7d9b-416f-bfb5',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(/http\(s\)/);
    });

    it('rejects a data: imageUrl', async () => {
      const res = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send({ ...VALID_ITEM, imageUrl: 'data:image/jpeg;base64,AAAA' });

      expect(res.status).toBe(400);
    });

    it('defaults a created item maxQuantity to the 20-unit ceiling when omitted', async () => {
      const res = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send(VALID_ITEM);

      expect(res.status).toBe(201);
      expect(res.body.item.maxQuantity).toBe(20);
    });

    // The chef optimistically pins a client id when adding an item; the
    // server must keep it so the follow-up edit/delete (also by that id)
    // reaches the same document and is visible to users.
    it('honors a client-supplied id so the item can be edited afterwards', async () => {
      const clientId = 'custom-item-1';

      const created = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send({ ...VALID_ITEM, id: clientId });
      expect(created.status).toBe(201);
      expect(created.body.item.id).toBe(clientId);

      const edited = await request(app)
        .patch(`/api/v1/menu/items/${clientId}`)
        .set(CHEF_HEADER)
        .send({ name: 'Veg Biryani Deluxe', price: 80 });

      expect(edited.status).toBe(200);
      expect(edited.body.item).toMatchObject({
        id: clientId,
        name: 'Veg Biryani Deluxe',
        price: 80,
      });
    });
  });

  describe('PATCH /api/v1/menu/items/:id', () => {
    it('updates fields and returns the merged item', async () => {
      const createdItem = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send(VALID_ITEM);
      const id = createdItem.body.item.id as string;

      const res = await request(app)
        .patch(`/api/v1/menu/items/${id}`)
        .set(CHEF_HEADER)
        .send({ isAvailable: false, price: 75 });

      expect(res.status).toBe(200);
      expect(res.body.item).toMatchObject({
        id,
        isAvailable: false,
        price: 75,
      });
    });

    it('updates maxQuantity and returns the merged item', async () => {
      const createdItem = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send({ ...VALID_ITEM, maxQuantity: 20 });
      const id = createdItem.body.item.id as string;

      const res = await request(app)
        .patch(`/api/v1/menu/items/${id}`)
        .set(CHEF_HEADER)
        .send({ maxQuantity: 30 });

      expect(res.status).toBe(200);
      expect(res.body.item.maxQuantity).toBe(30);
    });

    it('rejects a local-only imageUrl patch with 400', async () => {
      const createdItem = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send(VALID_ITEM);
      const id = createdItem.body.item.id as string;

      const res = await request(app)
        .patch(`/api/v1/menu/items/${id}`)
        .set(CHEF_HEADER)
        .send({ imageUrl: 'file:///var/mobile/tmp/photo.jpg' });

      expect(res.status).toBe(400);
    });

    it('clears a photo with an explicit null imageUrl patch', async () => {
      const createdItem = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send({ ...VALID_ITEM, imageUrl: STORAGE_IMAGE_URL });
      const id = createdItem.body.item.id as string;

      const res = await request(app)
        .patch(`/api/v1/menu/items/${id}`)
        .set(CHEF_HEADER)
        .send({ imageUrl: null });

      expect(res.status).toBe(200);
      expect(res.body.item.imageUrl).toBeNull();
    });

    it('rejects an invalid maxQuantity patch with 400', async () => {
      const createdItem = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send(VALID_ITEM);
      const id = createdItem.body.item.id as string;

      const res = await request(app)
        .patch(`/api/v1/menu/items/${id}`)
        .set(CHEF_HEADER)
        .send({ maxQuantity: 0 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    });

    it('rejects an out-of-range price patch with 400', async () => {
      const createdItem = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send(VALID_ITEM);
      const id = createdItem.body.item.id as string;

      const res = await request(app)
        .patch(`/api/v1/menu/items/${id}`)
        .set(CHEF_HEADER)
        .send({ price: 501 });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
      expect(res.body.error.message).toContain(
        'greater than 0 and at most 500',
      );
    });

    it('returns 404 for an unknown id', async () => {
      const res = await request(app)
        .patch('/api/v1/menu/items/does-not-exist')
        .set(CHEF_HEADER)
        .send({ price: 10 });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('DELETE /api/v1/menu/items/:id', () => {
    it('deletes an existing item and then reports 404 on re-delete', async () => {
      const createdItem = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send(VALID_ITEM);
      const id = createdItem.body.item.id as string;

      const first = await request(app)
        .delete(`/api/v1/menu/items/${id}`)
        .set(CHEF_HEADER);
      expect(first.status).toBe(200);
      expect(first.body).toStrictEqual({ deleted: true });

      const second = await request(app)
        .delete(`/api/v1/menu/items/${id}`)
        .set(CHEF_HEADER);
      expect(second.status).toBe(404);
    });

    it('deletes an item created with a client-supplied id', async () => {
      const clientId = 'custom-delete-me';
      const created = await request(app)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send({ ...VALID_ITEM, id: clientId });
      expect(created.status).toBe(201);
      expect(created.body.item.id).toBe(clientId);

      const removed = await request(app)
        .delete(`/api/v1/menu/items/${clientId}`)
        .set(CHEF_HEADER);
      expect(removed.status).toBe(200);
      expect(removed.body).toStrictEqual({ deleted: true });

      const list = await request(app).get('/api/v1/menu/items');
      expect(list.body.items).toHaveLength(0);
    });
  });

  describe('POST /api/v1/menu/seed', () => {
    it('inserts missing ids once and skips existing ones on repeat runs', async () => {
      const seedItems = [
        {
          id: 'lunch-veg-biryani',
          categoryId: 'lunch',
          name: 'Veg Biryani',
          description: 'Aromatic biryani.',
          price: 70,
          imageUrl: null,
          isAvailable: true,
          minQuantity: null,
        },
        {
          id: 'drinks-lassi',
          categoryId: 'drinks',
          name: 'Lassi',
          description: 'Sweet yogurt drink.',
          price: 40,
          imageUrl: null,
          isAvailable: true,
          minQuantity: null,
        },
      ];

      const first = await request(app)
        .post('/api/v1/menu/seed')
        .set(CHEF_HEADER)
        .send({ items: seedItems });
      expect(first.status).toBe(200);
      expect(first.body).toStrictEqual({ added: 2, skipped: 0 });

      // Chef edits one seeded item; a re-seed must not clobber it.
      await request(app)
        .patch('/api/v1/menu/items/lunch-veg-biryani')
        .set(CHEF_HEADER)
        .send({ price: 99 });
      const second = await request(app)
        .post('/api/v1/menu/seed')
        .set(CHEF_HEADER)
        .send({ items: seedItems });
      expect(second.body).toStrictEqual({ added: 0, skipped: 2 });

      const list = await request(app).get('/api/v1/menu/items');
      expect(list.body.items).toHaveLength(2);
      expect(
        list.body.items.find(
          (i: { id: string }) => i.id === 'lunch-veg-biryani',
        ).price,
      ).toBe(99);
    });

    it('rejects malformed seeds with 400', async () => {
      const res = await request(app)
        .post('/api/v1/menu/seed')
        .set(CHEF_HEADER)
        .send({ items: [{ id: '', categoryId: 'x' }] });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    });
  });

  it('rejects a chef-authenticated mutation with the wrong role blob (403)', async () => {
    mockVerifyIdToken.mockResolvedValue({
      uid: 'member-1',
      email: 'member@everest.engineering',
    });
    const app = createApp();

    const res = await request(app)
      .post('/api/v1/menu/items')
      .set('Authorization', 'Bearer user-token')
      .send(VALID_ITEM);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  describe('write-token gate', () => {
    let tokenedApp: Express;

    beforeAll(() => {
      process.env.MENU_WRITE_TOKEN = 'secret-token';
      tokenedApp = createApp();
    });

    afterAll(() => {
      delete process.env.MENU_WRITE_TOKEN;
    });

    it('rejects mutations without the header even when chef-authenticated (401)', async () => {
      const res = await request(tokenedApp)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send(VALID_ITEM);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('allows reads without the header but accepts writes with it', async () => {
      const readRes = await request(tokenedApp).get('/api/v1/menu/items');
      expect(readRes.status).toBe(200);

      const denied = await request(tokenedApp).delete(
        '/api/v1/menu/items/whatever',
      );
      expect(denied.status).toBe(401);

      const allowed = await request(tokenedApp)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .set('x-menu-write-token', 'secret-token')
        .send(VALID_ITEM);
      expect(allowed.status).toBe(201);
    });
  });

  describe('fail-closed default (PR review)', () => {
    let closedApp: Express;

    beforeAll(() => {
      delete process.env.MENU_WRITE_TOKEN;
      delete process.env.MENU_WRITE_ALLOW_OPEN;
      closedApp = createApp();
    });

    afterAll(() => {
      // Restore the demo opt-out for any later scenarios in this suite.
      process.env.MENU_WRITE_ALLOW_OPEN = 'on';
    });

    it('rejects every mutation with 401 when no token is configured', async () => {
      const created = await request(closedApp)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send(VALID_ITEM);
      expect(created.status).toBe(401);
      expect(created.body.error.code).toBe('UNAUTHORIZED');

      const patched = await request(closedApp)
        .patch('/api/v1/menu/items/whatever')
        .set(CHEF_HEADER);
      expect(patched.status).toBe(401);

      const deleted = await request(closedApp)
        .delete('/api/v1/menu/items/whatever')
        .set(CHEF_HEADER);
      expect(deleted.status).toBe(401);
    });

    it('still serves reads while closed', async () => {
      const res = await request(closedApp).get('/api/v1/menu/items');

      expect(res.status).toBe(200);
    });

    it('opens up again with the MENU_WRITE_ALLOW_OPEN=on opt-out', async () => {
      process.env.MENU_WRITE_ALLOW_OPEN = 'on';
      const openApp = createApp();

      const allowed = await request(openApp)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send(VALID_ITEM);

      expect(allowed.status).toBe(201);
      delete process.env.MENU_WRITE_ALLOW_OPEN;
    });
  });

  describe('implicit in-memory store refuses writes (no silent data loss)', () => {
    let implicitApp: Express;

    beforeAll(() => {
      delete process.env.MENU_STORE;
      delete process.env.FIREBASE_SERVICE_ACCOUNT;
      delete process.env.FIREBASE_PROJECT_ID;
      delete process.env.GOOGLE_CLOUD_PROJECT;
      delete process.env.GCLOUD_PROJECT;
      delete process.env.MENU_WRITE_TOKEN;
      process.env.MENU_WRITE_ALLOW_OPEN = 'on';
      implicitApp = createApp();
    });

    afterAll(() => {
      process.env.MENU_STORE = 'inmemory';
    });

    it('still serves reads from the in-memory store', async () => {
      const res = await request(implicitApp).get('/api/v1/menu/items');

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ items: [] });
    });

    it('rejects menu writes with 503 MENU_STORE_UNAVAILABLE', async () => {
      const created = await request(implicitApp)
        .post('/api/v1/menu/items')
        .set(CHEF_HEADER)
        .send(VALID_ITEM);
      expect(created.status).toBe(503);
      expect(created.body.error.code).toBe('MENU_STORE_UNAVAILABLE');

      const patched = await request(implicitApp)
        .patch('/api/v1/menu/items/custom-x')
        .set(CHEF_HEADER)
        .send({ price: 10 });
      expect(patched.status).toBe(503);

      const deleted = await request(implicitApp)
        .delete('/api/v1/menu/items/custom-x')
        .set(CHEF_HEADER);
      expect(deleted.status).toBe(503);

      const seeded = await request(implicitApp)
        .post('/api/v1/menu/seed')
        .set(CHEF_HEADER)
        .send({
          items: [
            {
              id: 'implicit-x',
              categoryId: 'lunch',
              name: 'Implicit',
              price: 10,
            },
          ],
        });
      expect(seeded.status).toBe(503);
    });
  });
});
