import express, { type Express } from 'express';
import request from 'supertest';

import { requireAuth } from './requireAuth';
import { ensureFirebaseAdminApp } from '../config/firebase';

jest.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken: mockVerifyIdToken }),
}));

jest.mock('../config/firebase', () => ({
  ensureFirebaseAdminApp: jest.fn(),
}));

const mockVerifyIdToken = jest.fn<
  Promise<{ uid: string }>,
  [string, boolean]
>();

function buildApp(): Express {
  const app = express();
  app.post('/probe', requireAuth, (req, res) => {
    const { uid } = req as { uid?: string };
    res.status(200).json({ uid: uid ?? null });
  });
  return app;
}

describe('requireAuth', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockVerifyIdToken.mockReset();
    jest.mocked(ensureFirebaseAdminApp).mockClear();
  });

  it('answers 401 UNAUTHORIZED when the Authorization header is missing', async () => {
    const res = await request(app).post('/probe');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });

  it('answers 401 when the scheme is not Bearer', async () => {
    const res = await request(app)
      .post('/probe')
      .set('Authorization', 'Basic abc123');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });

  it('answers 401 when the Bearer token is empty', async () => {
    const res = await request(app)
      .post('/probe')
      .set('Authorization', 'Bearer ');

    expect(res.status).toBe(401);
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });

  it('initializes Firebase before verifying', async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: 'user-1' });

    await request(app).post('/probe').set('Authorization', 'Bearer good-token');

    expect(ensureFirebaseAdminApp).toHaveBeenCalled();
  });

  it('passes the verified uid downstream on success', async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: 'user-42' });

    const res = await request(app)
      .post('/probe')
      .set('Authorization', 'Bearer good-token');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ uid: 'user-42' });
    expect(mockVerifyIdToken).toHaveBeenCalledWith('good-token', true);
  });

  it('verifies with checkRevoked so revoked (post-password-reset) tokens fail', async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: 'user-1' });

    await request(app)
      .post('/probe')
      .set('Authorization', 'Bearer fresh-token');

    expect(mockVerifyIdToken).toHaveBeenCalledWith('fresh-token', true);
  });

  it('maps a rejected token (expired/revoked) to 401', async () => {
    mockVerifyIdToken.mockRejectedValue(new Error('id-token-expired'));

    const res = await request(app)
      .post('/probe')
      .set('Authorization', 'Bearer old-token');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
