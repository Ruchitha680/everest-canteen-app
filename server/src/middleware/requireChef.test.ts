import express, { type Express } from 'express';
import request from 'supertest';

import { requireChef } from './requireChef';
import { getChefEmail } from '../config/env';

jest.mock('../config/env', () => ({
  getChefEmail: jest.fn(),
}));

const mockGetChefEmail = jest.mocked(getChefEmail);

const CHEF_EMAIL = 'ramesh@gmail.com';

interface UpstreamIdentity {
  uid?: string;
  email?: string;
}

function buildApp(
  upstream: UpstreamIdentity = { uid: 'chef-1', email: CHEF_EMAIL },
): Express {
  const app = express();
  app.use((req, _res, next) => {
    const identity = req as typeof req & UpstreamIdentity;
    identity.uid = upstream.uid;
    identity.email = upstream.email;
    next();
  });
  app.get('/probe', requireChef, (_req, res) => {
    res.status(200).json({ ok: true });
  });
  return app;
}

describe('requireChef', () => {
  beforeEach(() => {
    mockGetChefEmail.mockReset();
    mockGetChefEmail.mockReturnValue(CHEF_EMAIL);
  });

  it('lets a request whose verified email matches the configured chef through', async () => {
    const res = await request(buildApp()).get('/probe');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('matches the chef email case-insensitively and ignores surrounding spaces', async () => {
    const res = await request(
      buildApp({ uid: 'chef-1', email: '  RAMESH@Gmail.COM ' }),
    ).get('/probe');

    expect(res.status).toBe(200);
  });

  it('answers 403 FORBIDDEN for a valid non-chef caller', async () => {
    const res = await request(
      buildApp({ uid: 'user-9', email: 'chaitanya@everest.engineering' }),
    ).get('/probe');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('answers 401 UNAUTHORIZED when no verified identity is attached', async () => {
    const res = await request(buildApp({ email: CHEF_EMAIL })).get('/probe');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('answers 403 when the verified token carries no email claim', async () => {
    const res = await request(buildApp({ uid: 'chef-1' })).get('/probe');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('answers 403 for everyone when chef access is not configured', async () => {
    mockGetChefEmail.mockImplementation(() => {
      throw new Error('Missing required environment variable CHEF_EMAIL');
    });

    const res = await request(
      buildApp({ uid: 'user-1', email: CHEF_EMAIL }),
    ).get('/probe');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
