import type { Express } from 'express';
import request from 'supertest';
import { createApp } from './app';
import { __resetInMemoryCategoriesForTests } from './services/menuCategoryService';
import { __resetInMemoryStoreForTests } from './services/menuService';

const VALID_CATEGORY = { label: 'Desserts', emoji: '🍰' };

describe('/api/v1/menu/categories contract', () => {
  const ORIGINAL_ENV = { ...process.env };
  let app: Express;

  beforeAll(() => {
    delete process.env.MENU_WRITE_TOKEN;
    // Demo-mode opt-out so unauthenticated mutation scenarios keep working.
    process.env.MENU_WRITE_ALLOW_OPEN = 'on';
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
    // These contract scenarios run against the in-memory store by design (the
    // suite clears it in beforeEach). Pin it so firebase/cloud env vars set by
    // the CI runner don't silently redirect them to Firestore (and return 200
    // on deletes that should be rejected as category-not-empty).
    process.env.MENU_STORE = 'inmemory';
    app = createApp();
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  beforeEach(() => {
    __resetInMemoryCategoriesForTests();
    __resetInMemoryStoreForTests();
  });

  it('GET lists the built-in defaults before any custom category', async () => {
    const res = await request(app).get('/api/v1/menu/categories');

    expect(res.status).toBe(200);
    expect(res.body.categories.length).toBe(6);
    expect(res.body.categories[0]).toMatchObject({
      id: 'breakfast',
      label: 'Breakfast',
      isDefault: true,
    });
  });

  it('POST creates a custom category and GET lists it after defaults', async () => {
    const created = await request(app)
      .post('/api/v1/menu/categories')
      .send(VALID_CATEGORY);

    expect(created.status).toBe(201);
    expect(created.body.category).toMatchObject({
      label: 'Desserts',
      emoji: '🍰',
      isDefault: false,
    });
    expect(String(created.body.category.id)).toMatch(/^custom-/);

    const list = await request(app).get('/api/v1/menu/categories');
    expect(list.body.categories).toHaveLength(7);
    expect(list.body.categories[6]).toMatchObject({ label: 'Desserts' });
  });

  it('rejects an empty label with 400 VALIDATION', async () => {
    const res = await request(app)
      .post('/api/v1/menu/categories')
      .send({ label: '   ' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('rejects a duplicate of a default label with 400 VALIDATION', async () => {
    const res = await request(app)
      .post('/api/v1/menu/categories')
      .send({ label: 'Breakfast' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('DELETE removes a custom category and 404s afterward', async () => {
    const created = await request(app)
      .post('/api/v1/menu/categories')
      .send(VALID_CATEGORY);
    const id = created.body.category.id as string;

    const first = await request(app).delete(`/api/v1/menu/categories/${id}`);
    expect(first.status).toBe(200);
    expect(first.body).toStrictEqual({ deleted: true });

    const second = await request(app).delete(`/api/v1/menu/categories/${id}`);
    expect(second.status).toBe(404);
  });

  it('DELETE refuses a default category with 400', async () => {
    const res = await request(app).delete('/api/v1/menu/categories/breakfast');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('DELETE refuses a category that still has items with 400', async () => {
    const created = await request(app)
      .post('/api/v1/menu/categories')
      .send(VALID_CATEGORY);
    const id = created.body.category.id as string;

    await request(app).post('/api/v1/menu/items').send({
      categoryId: id,
      name: 'Gulab Jamun',
      description: 'Sweet dumplings.',
      price: 30,
    });

    const res = await request(app).delete(`/api/v1/menu/categories/${id}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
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

    it('rejects category mutations without the header (401)', async () => {
      const res = await request(tokenedApp)
        .post('/api/v1/menu/categories')
        .send(VALID_CATEGORY);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('allows reads without the header but accepts writes with it', async () => {
      const readRes = await request(tokenedApp).get('/api/v1/menu/categories');
      expect(readRes.status).toBe(200);

      const allowed = await request(tokenedApp)
        .post('/api/v1/menu/categories')
        .set('x-menu-write-token', 'secret-token')
        .send(VALID_CATEGORY);
      expect(allowed.status).toBe(201);
    });
  });
});
