import express from 'express';
import request from 'supertest';

import { createRouter } from './index';
import { getChefEmail } from '../config/env';

jest.mock('../middleware/requireAuth', () => ({
  requireAuth: (
    req: express.Request,
    _res: express.Response,
    next: express.NextFunction,
  ) => {
    Object.assign(req, { uid: 'user-42', email: 'alice@everest.engineering' });
    next();
  },
}));

jest.mock('../config/env', () => ({
  ...jest.requireActual('../config/env'),
  getChefEmail: jest.fn(),
}));

const mockGetChefEmail = jest.mocked(getChefEmail);

const CHEF_EMAIL = 'chef@everest.engineering';

const CHEF_ONLY_ROUTES = [
  ['get', '/api/v1/kitchen/orders'],
  ['get', '/api/v1/kitchen/orders/stream'],
  ['patch', '/api/v1/orders/ORD-1/status'],
  ['post', '/api/v1/menu/items'],
  ['patch', '/api/v1/menu/items/x'],
  ['delete', '/api/v1/menu/items/x'],
  ['post', '/api/v1/menu/seed'],
  ['post', '/api/v1/menu/categories'],
  ['delete', '/api/v1/menu/categories/x'],
  ['put', '/api/v1/canteen/status'],
  ['post', '/api/v1/tickets/cleanup'],
] as const;

describe('chef-gated routes reject verified non-chef callers', () => {
  const app = express();

  beforeAll(() => {
    app.use(express.json());
    app.use(createRouter());
  });

  beforeEach(() => {
    mockGetChefEmail.mockReset();
    mockGetChefEmail.mockReturnValue(CHEF_EMAIL);
  });

  it.each(CHEF_ONLY_ROUTES)(
    '%s %s is unreachable for a non-chef member',
    async (method, path) => {
      const req = request(app)[method](path) as request.Test;
      const res = await req.send({});

      expect(res.status).toBe(403);
      expect(res.body).toEqual({
        error: { code: 'FORBIDDEN', message: expect.any(String) },
      });
    },
  );

  it('the chef gate fails closed when chef email is not configured', async () => {
    mockGetChefEmail.mockImplementation(() => {
      throw new Error('Missing required environment variable CHEF_EMAIL');
    });

    const res = await request(app).get('/api/v1/kitchen/orders');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
