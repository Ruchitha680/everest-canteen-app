import express, { type Express } from 'express';
import request from 'supertest';
import {
  registerFCMTokenHandler,
  removeFCMTokenHandler,
  setNotificationsEnabledHandler,
} from './fcmTokenController';
import {
  registerToken,
  removeToken,
  setNotificationsEnabled,
} from '../services/fcmTokenService';

jest.mock('../services/fcmTokenService', () => ({
  registerToken: jest.fn(),
  removeToken: jest.fn(),
  setNotificationsEnabled: jest.fn(),
}));

const mockRegisterToken = jest.mocked(registerToken);
const mockRemoveToken = jest.mocked(removeToken);
const mockSetNotificationsEnabled = jest.mocked(setNotificationsEnabled);

function buildApp(withUid = true): Express {
  const app = express();
  app.use(express.json());
  if (withUid) {
    app.use((req, _res, next) => {
      (req as { uid?: string }).uid = 'user-1';
      next();
    });
  }
  app.post('/api/v1/users/notification-token', registerFCMTokenHandler);
  app.delete('/api/v1/users/notification-token', removeFCMTokenHandler);
  app.patch(
    '/api/v1/users/notification-preference',
    setNotificationsEnabledHandler,
  );
  return app;
}

describe('registerFCMTokenHandler', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockRegisterToken.mockReset().mockResolvedValue(undefined);
  });

  it('registers a token that defaults to the web kind', async () => {
    const response = await request(app)
      .post('/api/v1/users/notification-token')
      .send({ token: 'tok-1' });

    expect(mockRegisterToken).toHaveBeenCalledWith('user-1', 'tok-1', 'web');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ ok: true });
  });

  it('honors an explicit fcm kind and trims the token', async () => {
    await request(app)
      .post('/api/v1/users/notification-token')
      .send({ token: '  tok-2 ', kind: 'fcm' });

    expect(mockRegisterToken).toHaveBeenCalledWith('user-1', 'tok-2', 'fcm');
  });

  it('falls back to web for an unknown kind', async () => {
    await request(app)
      .post('/api/v1/users/notification-token')
      .send({ token: 'tok-3', kind: 'sms' });

    expect(mockRegisterToken).toHaveBeenCalledWith('user-1', 'tok-3', 'web');
  });

  it('rejects a missing push token with 400', async () => {
    const response = await request(app)
      .post('/api/v1/users/notification-token')
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION');
    expect(mockRegisterToken).not.toHaveBeenCalled();
  });

  it('rejects with 401 when no uid is present', async () => {
    const noUidApp = buildApp(false);
    const response = await request(noUidApp)
      .post('/api/v1/users/notification-token')
      .send({ token: 'tok' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(mockRegisterToken).not.toHaveBeenCalled();
  });

  it('maps a service failure to a 500 envelope', async () => {
    mockRegisterToken.mockRejectedValue(new Error('boom'));
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    const response = await request(app)
      .post('/api/v1/users/notification-token')
      .send({ token: 'tok' });

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL');
    consoleError.mockRestore();
  });
});

describe('removeFCMTokenHandler', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockRemoveToken.mockReset().mockResolvedValue(undefined);
  });

  it('removes the token passed as a query parameter', async () => {
    const response = await request(app)
      .delete('/api/v1/users/notification-token')
      .query({ token: 'tok-9' });

    expect(mockRemoveToken).toHaveBeenCalledWith('user-1', 'tok-9');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ ok: true });
  });

  it('trims the query token', async () => {
    await request(app)
      .delete('/api/v1/users/notification-token')
      .query({ token: '  tok-9 ' });

    expect(mockRemoveToken).toHaveBeenCalledWith('user-1', 'tok-9');
  });

  it('rejects a missing token with 400', async () => {
    const response = await request(app).delete(
      '/api/v1/users/notification-token',
    );

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION');
    expect(mockRemoveToken).not.toHaveBeenCalled();
  });

  it('rejects with 401 when no uid is present', async () => {
    const noUidApp = buildApp(false);
    const response = await request(noUidApp)
      .delete('/api/v1/users/notification-token')
      .query({ token: 'tok' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('maps a service failure to a 500 envelope', async () => {
    mockRemoveToken.mockRejectedValue(new Error('boom'));
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    const response = await request(app)
      .delete('/api/v1/users/notification-token')
      .query({ token: 'tok' });

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL');
    consoleError.mockRestore();
  });
});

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

  it('rejects with 401 when no uid is present', async () => {
    const noUidApp = buildApp(false);
    const response = await request(noUidApp)
      .patch('/api/v1/users/notification-preference')
      .send({ enabled: true });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(mockSetNotificationsEnabled).not.toHaveBeenCalled();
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
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    const response = await request(app)
      .patch('/api/v1/users/notification-preference')
      .send({ enabled: true });

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL');
    consoleError.mockRestore();
  });
});
