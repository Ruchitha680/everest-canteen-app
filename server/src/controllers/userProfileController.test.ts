import express, { type Express } from 'express';
import request from 'supertest';
import {
  deleteUserProfileHandler,
  getUserProfileHandler,
  patchUserProfileHandler,
  saveUserProfileHandler,
} from './userProfileController';
import {
  DuplicateProfileEmailError,
  OngoingOrdersError,
  getProfileByEmail,
  ProfileNotFoundError,
  ProfileValidationError,
  saveUserProfile,
  updateProfileFields,
  deleteUserProfile,
} from '../services/userProfileService';
import type { AuthenticatedRequest } from '../types/http';

jest.mock('../services/userProfileService', () => ({
  ...jest.requireActual('../services/userProfileService'),
  getProfileByEmail: jest.fn(),
  updateProfileFields: jest.fn(),
  saveUserProfile: jest.fn(),
  deleteUserProfile: jest.fn(),
}));

const mockGetProfileByEmail = jest.mocked(getProfileByEmail);
const mockUpdateProfileFields = jest.mocked(updateProfileFields);
const mockSaveUserProfile = jest.mocked(saveUserProfile);
const mockDeleteUserProfile = jest.mocked(deleteUserProfile);

function buildApp(identity?: { uid?: string; email?: string }): Express {
  const app = express();
  app.use(express.json());
  // Mirrors what requireAuth attaches to the request: the handlers read the
  // identity exclusively from here and ignore any uid/email in the body/query.
  app.use((req, _res, next) => {
    if (identity) {
      (req as AuthenticatedRequest).uid = identity.uid;
      (req as AuthenticatedRequest).email = identity.email;
    }
    next();
  });
  app.get('/api/v1/users/profile', getUserProfileHandler);
  app.patch('/api/v1/users/profile', patchUserProfileHandler);
  app.post('/api/v1/users/profile', saveUserProfileHandler);
  app.delete('/api/v1/users/profile', deleteUserProfileHandler);
  return app;
}

describe('patchUserProfileHandler', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp({ uid: 'u1' });
    mockUpdateProfileFields.mockReset();
  });

  it('rejects requests without a verified identity', async () => {
    const anonApp = buildApp();
    const response = await request(anonApp)
      .patch('/api/v1/users/profile')
      .send({ fullName: 'X', phoneNumber: '' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(mockUpdateProfileFields).not.toHaveBeenCalled();
  });

  it('maps validation failures to a 400 envelope', async () => {
    mockUpdateProfileFields.mockRejectedValue(
      new ProfileValidationError(
        'Enter a valid 10-digit mobile number starting with 6-9.',
      ),
    );

    const response = await request(app).patch('/api/v1/users/profile').send({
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
      .send({ fullName: 'A', phoneNumber: '' });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('VALIDATION');
  });

  it('updates only the verified caller account, ignoring body uid', async () => {
    mockUpdateProfileFields.mockResolvedValue({
      uid: 'u1',
      email: 'divya@everest.engineering',
      fullName: 'Divya S',
      phoneNumber: '+911234567890',
    });

    const response = await request(app).patch('/api/v1/users/profile').send({
      uid: 'uid-of-someone-else',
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

  it('forwards unexpected service failures to the error handler', async () => {
    mockUpdateProfileFields.mockRejectedValue(new Error('firestore down'));

    const response = await request(app)
      .patch('/api/v1/users/profile')
      .send({ fullName: 'Divya', phoneNumber: '9876543210' });

    expect(response.status).toBe(500);
  });
});

describe('getUserProfileHandler', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp({ email: 'divya@everest.engineering' });
    mockGetProfileByEmail.mockReset();
  });

  it('rejects requests without a verified identity', async () => {
    const anonApp = buildApp();
    const response = await request(anonApp).get('/api/v1/users/profile');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(mockGetProfileByEmail).not.toHaveBeenCalled();
  });

  it('reads the verified caller email and lets chef identities resolve', async () => {
    mockGetProfileByEmail.mockResolvedValue(null);

    const response = await request(app)
      .get('/api/v1/users/profile')
      .query({ email: 'someone@gmail.com' });

    expect(response.status).toBe(200);
    expect(response.body.user).toBeNull();
    expect(mockGetProfileByEmail).toHaveBeenCalledTimes(1);
    expect(mockGetProfileByEmail).toHaveBeenCalledWith(
      'divya@everest.engineering',
    );
  });

  it('returns only the caller profile even when a different email is supplied', async () => {
    mockGetProfileByEmail.mockResolvedValue({
      uid: 'uid-1',
      email: 'divya@everest.engineering',
      fullName: 'Divya Swarupa',
      phoneNumber: '+911234567890',
    });

    const response = await request(app)
      .get('/api/v1/users/profile')
      .query({ email: 'victim@everest.engineering' });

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

  it('returns a null user when the caller has no account', async () => {
    mockGetProfileByEmail.mockResolvedValue(null);

    const response = await request(app).get('/api/v1/users/profile');

    expect(response.status).toBe(200);
    expect(response.body.user).toBeNull();
  });

  it('forwards service failures to the error handler', async () => {
    mockGetProfileByEmail.mockRejectedValue(new Error('firestore down'));

    const response = await request(app).get('/api/v1/users/profile');

    expect(response.status).toBe(500);
  });
});

describe('saveUserProfileHandler', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp({ uid: 'uid-1', email: 'new@everest.engineering' });
    mockSaveUserProfile.mockReset();
  });

  it('rejects requests without a verified identity', async () => {
    const anonApp = buildApp();
    const response = await request(anonApp)
      .post('/api/v1/users/profile')
      .send({ fullName: 'X', phoneNumber: '9876543210' });

    expect(response.status).toBe(401);
    expect(mockSaveUserProfile).not.toHaveBeenCalled();
  });

  it('creates the profile with the verified identity, ignoring body uid', async () => {
    mockSaveUserProfile.mockResolvedValue({
      uid: 'uid-1',
      email: 'new@everest.engineering',
      fullName: 'New User',
      phoneNumber: '+919876543210',
    });

    const response = await request(app).post('/api/v1/users/profile').send({
      uid: 'uid-of-someone-else',
      idToken: 'not-trusted-here',
      fullName: 'New User',
      phoneNumber: '+919876543210',
    });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe('new@everest.engineering');
    expect(mockSaveUserProfile).toHaveBeenCalledWith({
      uid: 'uid-1',
      email: 'new@everest.engineering',
      fullName: 'New User',
      phoneNumber: '+919876543210',
    });
  });

  it('maps a duplicate email rejection to a 409 EMAIL_ALREADY_REGISTERED envelope', async () => {
    mockSaveUserProfile.mockRejectedValue(new DuplicateProfileEmailError());

    const response = await request(app).post('/api/v1/users/profile').send({
      fullName: 'Duplicate Attempt',
      phoneNumber: '9876543210',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    expect(response.body.error.message).toBe(
      'This email is already registered. You already have an account — try signing in instead.',
    );
  });

  it('maps validation failures to a 400 envelope', async () => {
    mockSaveUserProfile.mockRejectedValue(
      new ProfileValidationError('Provide your full name.'),
    );

    const response = await request(app).post('/api/v1/users/profile').send({
      fullName: '',
      phoneNumber: '9876543210',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION');
  });

  it('forwards unexpected service failures to the error handler', async () => {
    mockSaveUserProfile.mockRejectedValue(new Error('firestore down'));

    const response = await request(app).post('/api/v1/users/profile').send({
      fullName: 'Divya',
      phoneNumber: '9876543210',
    });

    expect(response.status).toBe(500);
  });
});

describe('deleteUserProfileHandler', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp({ uid: 'u1' });
    mockDeleteUserProfile.mockReset();
  });

  it('rejects requests without a verified identity', async () => {
    const anonApp = buildApp();
    const response = await request(anonApp).delete('/api/v1/users/profile');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(mockDeleteUserProfile).not.toHaveBeenCalled();
  });

  it('deletes the caller profile on success', async () => {
    mockDeleteUserProfile.mockResolvedValue(undefined);

    const response = await request(app).delete('/api/v1/users/profile');

    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual({ deleted: true });
    expect(mockDeleteUserProfile).toHaveBeenCalledWith('u1');
  });

  it('maps ongoing-orders protection to a 409 ONGOING_ORDERS envelope', async () => {
    mockDeleteUserProfile.mockRejectedValue(
      new OngoingOrdersError('Order ORD-1 is still in progress'),
    );

    const response = await request(app).delete('/api/v1/users/profile');

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('ONGOING_ORDERS');
  });

  it('forwards unexpected service failures to the error handler', async () => {
    mockDeleteUserProfile.mockRejectedValue(new Error('firestore down'));

    const response = await request(app).delete('/api/v1/users/profile');

    expect(response.status).toBe(500);
  });
});
