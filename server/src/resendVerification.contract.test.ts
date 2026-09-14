import type { Express } from 'express';
import request from 'supertest';
import { createApp } from './app';
import { requestResendVerification } from './services/resendVerificationService';

jest.mock('./services/resendVerificationService', () => ({
  requestResendVerification: jest.fn(),
}));

const mockRequestResendVerification = jest.mocked(requestResendVerification);

describe('POST /api/v1/auth/resend-verification contract', () => {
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
    mockRequestResendVerification.mockReset();
  });

  it('returns exactly {"tempPassword"} for a genuinely pending account', async () => {
    mockRequestResendVerification.mockResolvedValue({
      kind: 'rotated',
      tempPassword: 'abc-123',
    });

    const res = await request(app)
      .post('/api/v1/auth/resend-verification')
      .send({ email: 'pending@everest.engineering' });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/json/);
    expect(res.body).toStrictEqual({ tempPassword: 'abc-123' });
  });

  it('passes the trimmed email to the service', async () => {
    mockRequestResendVerification.mockResolvedValue({
      kind: 'rotated',
      tempPassword: 'tok',
    });

    await request(app)
      .post('/api/v1/auth/resend-verification')
      .send({ email: '  alice@everest.engineering ' });

    expect(mockRequestResendVerification).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
  });

  it('returns INVALID_EMAIL for a syntactically invalid email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/resend-verification')
      .send({ email: 'not-an-email' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_EMAIL');
    expect(Object.keys(res.body)).toStrictEqual(['error']);
  });

  it('returns INVALID_DOMAIN for a foreign email domain', async () => {
    const res = await request(app)
      .post('/api/v1/auth/resend-verification')
      .send({ email: 'someone@gmail.com' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DOMAIN');
  });

  it('returns USER_NOT_FOUND when no account exists', async () => {
    mockRequestResendVerification.mockResolvedValue({
      kind: 'userNotFound',
    });

    const res = await request(app)
      .post('/api/v1/auth/resend-verification')
      .send({ email: 'ghost@everest.engineering' });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('USER_NOT_FOUND');
  });

  it('returns ALREADY_REGISTERED without a password for a completed account', async () => {
    mockRequestResendVerification.mockResolvedValue({
      kind: 'alreadyRegistered',
    });

    const res = await request(app)
      .post('/api/v1/auth/resend-verification')
      .send({ email: 'done@everest.engineering' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ALREADY_REGISTERED');
    expect(res.body).not.toHaveProperty('tempPassword');
  });

  it('maps unexpected service failures to 500 INTERNAL via errorHandler', async () => {
    mockRequestResendVerification.mockRejectedValue(new Error('boom'));

    const res = await request(app)
      .post('/api/v1/auth/resend-verification')
      .send({ email: 'alice@everest.engineering' });

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
  });
});
