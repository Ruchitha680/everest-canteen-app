import request from 'supertest';
import { createApp } from './app';
import { clearUsers } from './services/usersService';

process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';

describe('HTTP contract', () => {
  const app = createApp();

  describe('GET /api/status', () => {
    it('returns 200 JSON matching the status contract', async () => {
      const res = await request(app).get('/api/status');

      expect(res.status).toBe(200);
      expect(res.type).toBe('application/json');
      expect(res.body).toMatchObject({
        status: 'ok',
        service: 'e-canteen-api',
      });
      expect(typeof res.body.timestamp).toBe('string');
      expect(Number.isFinite(res.body.uptimeSeconds)).toBe(true);
    });
  });

  describe('POST /api/v1/cart/items', () => {
    it('answers 401 UNAUTHORIZED when no Bearer token is supplied', async () => {
      const res = await request(app)
        .post('/api/v1/cart/items')
        .send({ itemId: 'snacks-samosa' });

      expect(res.status).toBe(401);
      expect(res.type).toBe('application/json');
      expect(res.body).toEqual({
        error: { code: 'UNAUTHORIZED', message: expect.any(String) },
      });
    });

    it('answers 401 for non-Bearer authorization schemes', async () => {
      const res = await request(app)
        .post('/api/v1/cart/items')
        .set('Authorization', 'Basic dXNlcjpwYXNz')
        .send({});

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('unknown routes', () => {
    it('returns a 404 NOT_FOUND envelope as JSON', async () => {
      const res = await request(app).get('/does-not-exist');

      expect(res.status).toBe(404);
      expect(res.type).toBe('application/json');
      expect(res.body).toEqual({
        error: { code: 'NOT_FOUND', message: 'Route not found' },
      });
    });
  });

  describe('POST /api/users/register', () => {
    const validPayload = {
      username: 'Aayush',
      email: 'aayush@example.com',
      phoneNumber: '9841000000',
      password: 'MySecure#Pass1',
    };

    beforeEach(() => {
      clearUsers();
    });

    it('returns 201 with the complete profile payload on success', async () => {
      const res = await request(app)
        .post('/api/users/register')
        .send(validPayload);

      expect(res.status).toBe(201);
      expect(res.type).toBe('application/json');
      expect(res.body.user).toMatchObject({
        username: 'Aayush',
        email: 'aayush@example.com',
        phoneNumber: '9841000000',
        role: 'user',
      });
      expect(typeof res.body.user.id).toBe('string');
      expect(Number.isFinite(Date.parse(res.body.user.createdAt))).toBe(true);
      expect(Number.isFinite(Date.parse(res.body.user.updatedAt))).toBe(true);
      expect(res.body.user.credential).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain(validPayload.password);
    });

    it('returns a 400 VALIDATION envelope when required fields are missing', async () => {
      const res = await request(app)
        .post('/api/users/register')
        .send({ username: '', email: '', phoneNumber: '', password: '' });

      expect(res.status).toBe(400);
      expect(res.type).toBe('application/json');
      expect(res.body.error.code).toBe('VALIDATION');
      expect(typeof res.body.error.message).toBe('string');
    });

    it('returns a 409 CONFLICT envelope for an already registered email', async () => {
      await request(app).post('/api/users/register').send(validPayload);

      const res = await request(app)
        .post('/api/users/register')
        .send({ ...validPayload, username: 'Someone Else' });

      expect(res.status).toBe(409);
      expect(res.type).toBe('application/json');
      expect(res.body).toEqual({
        error: { code: 'CONFLICT', message: expect.any(String) },
      });
    });

    it('keeps existing routes unaffected', async () => {
      const res = await request(app).get('/api/status');

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });
  });
});
