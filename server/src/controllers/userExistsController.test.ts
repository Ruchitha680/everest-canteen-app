import express, { type Express } from 'express';
import request from 'supertest';
import { userExistsHandler } from './userExistsController';
import { userDocumentExists } from '../services/userDirectoryService';
import { errorHandler } from '../middleware/errorHandler';

jest.mock('../services/userDirectoryService', () => ({
  userDocumentExists: jest.fn(),
}));

const mockUserDocumentExists = jest.mocked(userDocumentExists);

function buildApp(): Express {
  const app = express();
  app.get('/api/v1/users/exists', userExistsHandler);
  app.use(errorHandler);
  return app;
}

describe('userExistsController', () => {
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
    mockUserDocumentExists.mockReset();
  });

  it('answers 400 INVALID_EMAIL when the query param is missing', async () => {
    const res = await request(app).get('/api/v1/users/exists');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_EMAIL');
    expect(mockUserDocumentExists).not.toHaveBeenCalled();
  });

  it('answers 400 INVALID_EMAIL for a malformed address', async () => {
    const res = await request(app)
      .get('/api/v1/users/exists')
      .query({ email: 'abc@' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_EMAIL');
    expect(mockUserDocumentExists).not.toHaveBeenCalled();
  });

  it('answers 400 INVALID_DOMAIN for a foreign domain', async () => {
    const res = await request(app)
      .get('/api/v1/users/exists')
      .query({ email: 'bob@gmail.com' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DOMAIN');
    expect(mockUserDocumentExists).not.toHaveBeenCalled();
  });

  it('returns 200 with exists=true when the profile document is found', async () => {
    mockUserDocumentExists.mockResolvedValue(true);

    const res = await request(app)
      .get('/api/v1/users/exists')
      .query({ email: 'alice@everest.engineering' });

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ exists: true });
    expect(mockUserDocumentExists).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
  });

  it('returns 200 with exists=false when no profile document is found', async () => {
    mockUserDocumentExists.mockResolvedValue(false);

    const res = await request(app)
      .get('/api/v1/users/exists')
      .query({ email: 'alice@everest.engineering' });

    expect(res.status).toBe(200);
    expect(res.body).toStrictEqual({ exists: false });
  });

  it('lowercases the address before the Firestore lookup', async () => {
    mockUserDocumentExists.mockResolvedValue(false);

    const res = await request(app)
      .get('/api/v1/users/exists')
      .query({ email: 'Alice@EVEREST.engineering' });

    expect(res.status).toBe(200);
    expect(mockUserDocumentExists).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
  });

  it('trims surrounding whitespace before validating', async () => {
    mockUserDocumentExists.mockResolvedValue(true);

    const res = await request(app)
      .get('/api/v1/users/exists')
      .query({ email: ' alice@everest.engineering ' });

    expect(res.status).toBe(200);
    expect(mockUserDocumentExists).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
  });

  it('forwards service failures to the error handler as 500', async () => {
    mockUserDocumentExists.mockRejectedValue(new Error('firestore down'));

    const res = await request(app)
      .get('/api/v1/users/exists')
      .query({ email: 'alice@everest.engineering' });

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
  });
});
