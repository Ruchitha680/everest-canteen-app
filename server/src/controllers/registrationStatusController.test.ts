import express, { type Express } from 'express';
import request from 'supertest';
import { registrationStatusHandler } from './registrationStatusController';
import { getRegistrationStatus } from '../services/registrationService';

jest.mock('../services/registrationService', () => ({
  getRegistrationStatus: jest.fn(),
}));

const mockGetRegistrationStatus = jest.mocked(getRegistrationStatus);

function buildApp(): Express {
  const app = express();
  app.get('/api/v1/auth/registration-status', registrationStatusHandler);
  return app;
}

describe('registrationStatusController', () => {
  const ORIGINAL_ENV = { ...process.env };
  let app: Express;

  beforeAll(() => {
    process.env.EXPO_PUBLIC_USER_DOMAIN = 'everest.engineering';
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  beforeEach(() => {
    app = buildApp();
    mockGetRegistrationStatus.mockReset();
  });

  it('answers 400 INVALID_EMAIL when the query param is missing', async () => {
    const res = await request(app).get('/api/v1/auth/registration-status');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_EMAIL');
    expect(mockGetRegistrationStatus).not.toHaveBeenCalled();
  });

  it('answers 400 INVALID_EMAIL for a malformed address', async () => {
    const res = await request(app)
      .get('/api/v1/auth/registration-status')
      .query({ email: 'abc@@x' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_EMAIL');
    expect(mockGetRegistrationStatus).not.toHaveBeenCalled();
  });

  it('answers 400 INVALID_DOMAIN for a foreign domain', async () => {
    const res = await request(app)
      .get('/api/v1/auth/registration-status')
      .query({ email: 'bob@gmail.com' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DOMAIN');
    expect(mockGetRegistrationStatus).not.toHaveBeenCalled();
  });

  it('accepts the configured chef email even on a foreign domain', async () => {
    process.env.CHEF_EMAIL = 'everestadmin007@gmail.com';
    mockGetRegistrationStatus.mockResolvedValue('registered');

    const res = await request(app)
      .get('/api/v1/auth/registration-status')
      .query({ email: 'everestadmin007@gmail.com' });

    expect(res.status).toBe(200);
    expect(mockGetRegistrationStatus).toHaveBeenCalledWith(
      'everestadmin007@gmail.com',
    );
  });

  it('accepts uppercase everest domains case-insensitively', async () => {
    mockGetRegistrationStatus.mockResolvedValue('pending');

    const res = await request(app)
      .get('/api/v1/auth/registration-status')
      .query({ email: 'USER@EVEREST.Engineering' });

    expect(res.status).toBe(200);
    expect(mockGetRegistrationStatus).toHaveBeenCalledWith(
      'USER@EVEREST.Engineering',
    );
  });

  it('trims surrounding whitespace before validating', async () => {
    mockGetRegistrationStatus.mockResolvedValue('unknown');

    const res = await request(app)
      .get('/api/v1/auth/registration-status')
      .query({ email: ' alice@everest.engineering ' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('unknown');
  });

  it('returns 200 with the service status via ok()', async () => {
    mockGetRegistrationStatus.mockResolvedValue('registered');

    const res = await request(app)
      .get('/api/v1/auth/registration-status')
      .query({ email: 'alice@everest.engineering' });

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ status: 'registered' });
  });
});
