import type { Express } from 'express';
import request from 'supertest';
import { createApp } from './app';
import { REFUND_FEATURE_VAR } from './config/env';

jest.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken: mockVerifyIdToken }),
}));
jest.mock('./config/firebase', () => ({ ensureFirebaseAdminApp: jest.fn() }));

const mockVerifyIdToken = jest.fn();

const AUTH_HEADER = { Authorization: 'Bearer good-token' };
const ENDPOINT = '/api/v1/config/features';

describe('feature flags contract', () => {
  const ORIGINAL_ENV = { ...process.env };
  let app: Express;

  beforeAll(() => {
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
    process.env.CHEF_EMAIL = 'chef@everest.engineering';
    app = createApp();
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  beforeEach(() => {
    delete process.env[REFUND_FEATURE_VAR];
    mockVerifyIdToken.mockReset();
    mockVerifyIdToken.mockResolvedValue({
      uid: 'user-1',
      email: 'member@everest.engineering',
    });
  });

  describe('authentication', () => {
    it('rejects a request with no Authorization header', async () => {
      const response = await request(app).get(ENDPOINT);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
      expect(mockVerifyIdToken).not.toHaveBeenCalled();
    });

    it('rejects a request whose bearer token fails verification', async () => {
      mockVerifyIdToken.mockRejectedValue(new Error('bad token'));

      const response = await request(app).get(ENDPOINT).set(AUTH_HEADER);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('serves an authenticated user regardless of role', async () => {
      const response = await request(app).get(ENDPOINT).set(AUTH_HEADER);

      expect(response.status).toBe(200);
    });
  });

  describe('flag reporting', () => {
    it('reports the flag as disabled when REFUND_FEATURE is unset', async () => {
      const response = await request(app).get(ENDPOINT).set(AUTH_HEADER);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ flags: { refundFeature: false } });
    });

    it.each(['on', 'true', '1', 'yes', 'ON', 'True', ' on '])(
      'reports the flag as enabled for %p',
      async (value) => {
        process.env[REFUND_FEATURE_VAR] = value;

        const response = await request(app).get(ENDPOINT).set(AUTH_HEADER);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ flags: { refundFeature: true } });
      },
    );

    it.each(['off', 'false', '0', 'no', 'enabled', ''])(
      'reports the flag as disabled for %p',
      async (value) => {
        process.env[REFUND_FEATURE_VAR] = value;

        const response = await request(app).get(ENDPOINT).set(AUTH_HEADER);

        expect(response.body).toEqual({ flags: { refundFeature: false } });
      },
    );

    it('is read-only: exposes no write route for flags', async () => {
      const post = await request(app).post(ENDPOINT).set(AUTH_HEADER).send({});

      expect(post.status).toBe(404);
    });
  });

  describe('disclosure guard', () => {
    it('never reflects the raw environment value or the variable name', async () => {
      process.env[REFUND_FEATURE_VAR] = 'on';

      const response = await request(app).get(ENDPOINT).set(AUTH_HEADER);

      const serialized = JSON.stringify(response.body);
      expect(serialized).not.toContain(REFUND_FEATURE_VAR);
      expect(serialized).not.toContain('on');
      expect(Object.keys(response.body.flags)).toEqual(['refundFeature']);
      expect(typeof response.body.flags.refundFeature).toBe('boolean');
    });
  });
});
