import type { Express } from 'express';
import request from 'supertest';
import { createApp } from './app';
import { getRegistrationStatus } from './services/registrationService';

jest.mock('./services/registrationService', () => ({
  getRegistrationStatus: jest.fn(),
}));

const mockGetRegistrationStatus = jest.mocked(getRegistrationStatus);

describe('GET /api/v1/auth/registration-status contract', () => {
  const ORIGINAL_ENV = { ...process.env };
  let app: Express;

  beforeAll(() => {
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
    app = createApp();
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  beforeEach(() => {
    mockGetRegistrationStatus.mockReset();
  });

  it.each([['unknown'], ['pending'], ['registered']] as const)(
    'returns exactly {"status":"%s"} on success',
    async (status) => {
      mockGetRegistrationStatus.mockResolvedValue(status);

      const res = await request(app)
        .get('/api/v1/auth/registration-status')
        .query({ email: `user-${status}@everest.engineering` });

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/json/);
      expect(res.body).toStrictEqual({ status });
    },
  );

  it('returns the ApiErrorResponse envelope for INVALID_EMAIL', async () => {
    const res = await request(app)
      .get('/api/v1/auth/registration-status')
      .query({ email: 'not-an-email' });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body)).toStrictEqual(['error']);
    expect(Object.keys(res.body.error).sort()).toStrictEqual([
      'code',
      'message',
    ]);
    expect(typeof res.body.error.message).toBe('string');
    expect(res.body.error.message.length).toBeGreaterThan(0);
  });

  it('returns the ApiErrorResponse envelope for INVALID_DOMAIN', async () => {
    const res = await request(app)
      .get('/api/v1/auth/registration-status')
      .query({ email: 'someone@gmail.com' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DOMAIN');
  });

  it('maps unexpected service failures to 500 INTERNAL via errorHandler', async () => {
    mockGetRegistrationStatus.mockRejectedValue(new Error('boom'));

    const res = await request(app)
      .get('/api/v1/auth/registration-status')
      .query({ email: 'alice@everest.engineering' });

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
  });

  it('leaves the existing /api/status contract untouched', async () => {
    const res = await request(app).get('/api/status');

    expect(res.status).toBe(404);
  });

  it('allows cross-origin web clients via CORS', async () => {
    const res = await request(app)
      .get('/api/v1/auth/registration-status')
      .query({ email: 'alice@everest.engineering' })
      .set('Origin', 'http://localhost:8090');

    expect(res.headers['access-control-allow-origin']).toBe(
      'http://localhost:8090',
    );
  });

  it('rejects unknown origins from CORS', async () => {
    const res = await request(app)
      .get('/api/v1/auth/registration-status')
      .query({ email: 'alice@everest.engineering' })
      .set('Origin', 'http://evil.example');

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  describe('CORS with preview channel origins', () => {
    const PREVIEW_ORIGIN =
      'https://everest-canteen-71e5a--link-5063738d-kktbgzwe.web.app';

    afterEach(() => {
      delete process.env.CORS_ORIGIN;
    });

    it('allows a Firebase Hosting preview channel origin via wildcard pattern', async () => {
      process.env.CORS_ORIGIN =
        'https://everest-canteen-71e5a--*.web.app,https://everest-canteen-71e5a.web.app';
      mockGetRegistrationStatus.mockResolvedValue('registered');
      const previewApp = createApp();

      const res = await request(previewApp)
        .get('/api/v1/auth/registration-status')
        .query({ email: 'alice@everest.engineering' })
        .set('Origin', PREVIEW_ORIGIN);

      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe(PREVIEW_ORIGIN);
    });

    it('answers CORS preflight for an allowed preview channel origin', async () => {
      process.env.CORS_ORIGIN = 'https://everest-canteen-71e5a--*.web.app';
      const previewApp = createApp();

      const res = await request(previewApp)
        .options('/api/v1/auth/login')
        .set('Origin', PREVIEW_ORIGIN)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'content-type');

      expect(res.status).toBe(204);
      expect(res.headers['access-control-allow-origin']).toBe(PREVIEW_ORIGIN);
      expect(res.headers['access-control-allow-methods']).toContain('POST');
    });
  });
});
