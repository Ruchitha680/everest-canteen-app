import express, { type Express } from 'express';
import request from 'supertest';
import { setNotificationsEnabledHandler } from './fcmTokenController';
import { setNotificationsEnabled } from '../services/fcmTokenService';

jest.mock('../services/fcmTokenService', () => ({
  registerToken: jest.fn(),
  removeToken: jest.fn(),
  setNotificationsEnabled: jest.fn(),
}));

const mockSetNotificationsEnabled = jest.mocked(setNotificationsEnabled);

function buildApp(): Express {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as { uid?: string }).uid = 'user-1';
    next();
  });
  app.patch(
    '/api/v1/users/notification-preference',
    setNotificationsEnabledHandler,
  );
  return app;
}

describe('setNotificationsEnabledHandler', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockSetNotificationsEnabled.mockReset().mockResolvedValue(undefined);
  });

  it('updates the preference and returns the new value', async () => {
    const response = await request(app)
      .patch('/api/v1/users/notification-preference')
      .send({ enabled: false });

    expect(mockSetNotificationsEnabled).toHaveBeenCalledWith('user-1', false);
    expect(response.status).toBe(200);
    expect(response.body.notificationsEnabled).toBe(false);
  });

  it('rejects a non-boolean enabled value', async () => {
    const response = await request(app)
      .patch('/api/v1/users/notification-preference')
      .send({ enabled: 'yes' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION');
    expect(mockSetNotificationsEnabled).not.toHaveBeenCalled();
  });

  it('maps a service failure to a 500 envelope', async () => {
    mockSetNotificationsEnabled.mockRejectedValue(new Error('boom'));

    const response = await request(app)
      .patch('/api/v1/users/notification-preference')
      .send({ enabled: true });

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL');
  });
});
