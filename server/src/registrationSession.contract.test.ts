import type { Express } from 'express';
import request from 'supertest';
import { createApp } from './app';
import { requestRegistrationSessionToken } from './services/registrationSessionService';

jest.mock('./services/registrationSessionService', () => ({
  requestRegistrationSessionToken: jest.fn(),
}));

const mockRequestRegistrationSessionToken = jest.mocked(
  requestRegistrationSessionToken,
);

describe('POST /api/v1/auth/registration-session contract', () => {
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
    mockRequestRegistrationSessionToken.mockReset();
  });

  it('returns exactly {"token"} on success', async () => {
    mockRequestRegistrationSessionToken.mockResolvedValue({
      kind: 'created',
      token: 'custom-token-1',
    });

    const res = await request(app)
      .post('/api/v1/auth/registration-session')
      .send({ email: 'alice@everest.engineering' });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/json/);
    expect(res.body).toStrictEqual({ token: 'custom-token-1' });
  });

  it('passes the trimmed email to the service', async () => {
    mockRequestRegistrationSessionToken.mockResolvedValue({
      kind: 'created',
      token: 'tok',
    });

    await request(app)
      .post('/api/v1/auth/registration-session')
      .send({ email: '  alice@everest.engineering ' });

    expect(mockRequestRegistrationSessionToken).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
  });

  it('returns INVALID_EMAIL for a syntactically invalid email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/registration-session')
      .send({ email: 'not-an-email' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_EMAIL');
    expect(Object.keys(res.body)).toStrictEqual(['error']);
  });

  it('returns INVALID_EMAIL when the email is missing or not a string', async () => {
    const missing = await request(app)
      .post('/api/v1/auth/registration-session')
      .send({});

    const wrongType = await request(app)
      .post('/api/v1/auth/registration-session')
      .send({ email: 42 });

    expect(missing.status).toBe(400);
    expect(missing.body.error.code).toBe('INVALID_EMAIL');
    expect(wrongType.status).toBe(400);
    expect(wrongType.body.error.code).toBe('INVALID_EMAIL');
  });

  it('returns INVALID_DOMAIN for a foreign email domain', async () => {
    const res = await request(app)
      .post('/api/v1/auth/registration-session')
      .send({ email: 'someone@gmail.com' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DOMAIN');
  });

  it('returns USER_NOT_FOUND when no account exists', async () => {
    mockRequestRegistrationSessionToken.mockResolvedValue({
      kind: 'userNotFound',
    });

    const res = await request(app)
      .post('/api/v1/auth/registration-session')
      .send({ email: 'ghost@everest.engineering' });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('USER_NOT_FOUND');
  });

  it('returns EMAIL_NOT_VERIFIED while the account is unverified', async () => {
    mockRequestRegistrationSessionToken.mockResolvedValue({
      kind: 'emailNotVerified',
    });

    const res = await request(app)
      .post('/api/v1/auth/registration-session')
      .send({ email: 'pending@everest.engineering' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('returns ALREADY_COMPLETED once the profile exists', async () => {
    mockRequestRegistrationSessionToken.mockResolvedValue({
      kind: 'alreadyCompleted',
    });

    const res = await request(app)
      .post('/api/v1/auth/registration-session')
      .send({ email: 'done@everest.engineering' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_COMPLETED');
  });

  it('maps unexpected service failures to 500 INTERNAL via errorHandler', async () => {
    mockRequestRegistrationSessionToken.mockRejectedValue(new Error('boom'));

    const res = await request(app)
      .post('/api/v1/auth/registration-session')
      .send({ email: 'alice@everest.engineering' });

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
  });
});
