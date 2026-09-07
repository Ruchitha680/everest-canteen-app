import express, { type Express } from 'express';
import request from 'supertest';
import {
  getUserProfileHandler,
  patchUserProfileHandler,
  saveUserProfileHandler,
} from './userProfileController';
import {
  DuplicateProfileEmailError,
  getProfileByEmail,
  ProfileNotFoundError,
  ProfileValidationError,
  saveUserProfile,
  updateProfileFields,
} from '../services/userProfileService';

jest.mock('../services/userProfileService', () => ({
  ...jest.requireActual('../services/userProfileService'),
  getProfileByEmail: jest.fn(),
  updateProfileFields: jest.fn(),
  saveUserProfile: jest.fn(),
}));

const mockGetProfileByEmail = jest.mocked(getProfileByEmail);
const mockUpdateProfileFields = jest.mocked(updateProfileFields);
const mockSaveUserProfile = jest.mocked(saveUserProfile);

function buildApp(): Express {
  const app = express();
  app.use(express.json());
  app.get('/api/v1/users/profile', getUserProfileHandler);
  app.patch('/api/v1/users/profile', patchUserProfileHandler);
  app.post('/api/v1/users/profile', saveUserProfileHandler);
  return app;
}

describe('patchUserProfileHandler', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockUpdateProfileFields.mockReset();
  });

  it('rejects payloads without an account id', async () => {
    const response = await request(app)
      .patch('/api/v1/users/profile')
      .send({ fullName: 'X', phoneNumber: '' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION');
    expect(mockUpdateProfileFields).not.toHaveBeenCalled();
  });

  it('maps validation failures to a 400 envelope', async () => {
    mockUpdateProfileFields.mockRejectedValue(
      new ProfileValidationError(
        'Enter a valid 10-digit mobile number starting with 6-9.',
      ),
    );

    const response = await request(app).patch('/api/v1/users/profile').send({
      uid: 'u1',
      fullName: 'Divya',
      phoneNumber: '12345',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toContain('10-digit');
  });

  it('maps unknown accounts to a 404 envelope', async () => {
    mockUpdateProfileFields.mockRejectedValue(new ProfileNotFoundError());

    const response = await request(app)
      .patch('/api/v1/users/profile')
      .send({ uid: 'gone', fullName: 'A', phoneNumber: '' });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('VALIDATION');
  });

  it('returns the updated record on success', async () => {
    mockUpdateProfileFields.mockResolvedValue({
      uid: 'u1',
      email: 'divya@everest.engineering',
      fullName: 'Divya S',
      phoneNumber: '+911234567890',
    });

    const response = await request(app).patch('/api/v1/users/profile').send({
      uid: 'u1',
      fullName: 'Divya S',
      phoneNumber: '+911234567890',
    });

    expect(response.status).toBe(200);
    expect(response.body.user.fullName).toBe('Divya S');
    expect(mockUpdateProfileFields).toHaveBeenCalledWith({
      uid: 'u1',
      fullName: 'Divya S',
      phoneNumber: '+911234567890',
    });
  });

  it('preserves the existing email even when the client omits it', async () => {
    mockUpdateProfileFields.mockResolvedValue({
      uid: 'u1',
      email: 'divya@everest.engineering',
      fullName: 'Divya S',
      phoneNumber: '+911234567890',
    });

    const response = await request(app).patch('/api/v1/users/profile').send({
      uid: 'u1',
      fullName: 'Divya S',
      phoneNumber: '1234567890',
    });

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe('divya@everest.engineering');
    expect(mockUpdateProfileFields).toHaveBeenCalledWith({
      uid: 'u1',
      fullName: 'Divya S',
      phoneNumber: '1234567890',
    });
  });
});

describe('getUserProfileHandler', () => {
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
    mockGetProfileByEmail.mockReset();
  });

  it('rejects requests without a valid email', async () => {
    const response = await request(app).get('/api/v1/users/profile');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION');
    expect(mockGetProfileByEmail).not.toHaveBeenCalled();
  });

  it('accepts any well-formed email so chef identities resolve', async () => {
    mockGetProfileByEmail.mockResolvedValue(null);

    const response = await request(app)
      .get('/api/v1/users/profile')
      .query({ email: 'someone@gmail.com' });

    expect(response.status).toBe(200);
    expect(response.body.user).toBeNull();
    expect(mockGetProfileByEmail).toHaveBeenCalledWith('someone@gmail.com');
  });

  it('returns the matching member account', async () => {
    mockGetProfileByEmail.mockResolvedValue({
      uid: 'uid-1',
      email: 'divya@everest.engineering',
      fullName: 'Divya Swarupa',
      phoneNumber: '+911234567890',
    });

    const response = await request(app)
      .get('/api/v1/users/profile')
      .query({ email: 'divya@everest.engineering' });

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      uid: 'uid-1',
      email: 'divya@everest.engineering',
      fullName: 'Divya Swarupa',
      phoneNumber: '+911234567890',
    });
    expect(mockGetProfileByEmail).toHaveBeenCalledWith(
      'divya@everest.engineering',
    );
  });

  it('returns a null user when no account exists', async () => {
    mockGetProfileByEmail.mockResolvedValue(null);

    const response = await request(app)
      .get('/api/v1/users/profile')
      .query({ email: 'unknown@everest.engineering' });

    expect(response.status).toBe(200);
    expect(response.body.user).toBeNull();
  });

  it('forwards service failures to the error handler', async () => {
    mockGetProfileByEmail.mockRejectedValue(new Error('firestore down'));

    const response = await request(app)
      .get('/api/v1/users/profile')
      .query({ email: 'divya@everest.engineering' });

    expect(response.status).toBe(500);
  });
});

describe('saveUserProfileHandler', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
    mockSaveUserProfile.mockReset();
  });

  it('rejects requests without a session token', async () => {
    const response = await request(app)
      .post('/api/v1/users/profile')
      .send({ fullName: 'X', phoneNumber: '9876543210' });

    expect(response.status).toBe(401);
    expect(mockSaveUserProfile).not.toHaveBeenCalled();
  });

  it('creates the profile on success', async () => {
    mockSaveUserProfile.mockResolvedValue({
      uid: 'uid-1',
      email: 'new@everest.engineering',
      fullName: 'New User',
      phoneNumber: '+919876543210',
    });

    const response = await request(app).post('/api/v1/users/profile').send({
      idToken: 'token-1',
      fullName: 'New User',
      phoneNumber: '+919876543210',
    });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe('new@everest.engineering');
  });

  it('maps a duplicate email rejection to a 409 EMAIL_ALREADY_REGISTERED envelope', async () => {
    mockSaveUserProfile.mockRejectedValue(new DuplicateProfileEmailError());

    const response = await request(app).post('/api/v1/users/profile').send({
      idToken: 'token-1',
      fullName: 'Duplicate Attempt',
      phoneNumber: '9876543210',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    expect(response.body.error.message).toBe(
      'This email is already registered. You already have an account — try signing in instead.',
    );
  });
});
