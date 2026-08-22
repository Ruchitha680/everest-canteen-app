jest.mock('firebase-admin/app', () => ({
  getApps: jest.fn(() => [{}]),
  getApp: jest.fn(),
  initializeApp: jest.fn(),
}));

jest.mock('firebase-admin', () => ({
  auth: () => ({ getUserByEmail: mockGetUserByEmail }),
}));

const mockGetUserByEmail = jest.fn();

import { getRegistrationStatus } from './registrationService';

describe('registrationService', () => {
  beforeEach(() => {
    mockGetUserByEmail.mockReset();
  });

  it('maps user-not-found to unknown', async () => {
    mockGetUserByEmail.mockRejectedValue({ code: 'auth/user-not-found' });

    await expect(
      getRegistrationStatus('alice@everest.engineering'),
    ).resolves.toBe('unknown');
    expect(mockGetUserByEmail).toHaveBeenCalledWith(
      'alice@everest.engineering',
    );
  });

  it('maps an existing unverified account to pending', async () => {
    mockGetUserByEmail.mockResolvedValue({
      uid: 'u1',
      email: 'alice@everest.engineering',
      emailVerified: false,
    });

    await expect(
      getRegistrationStatus('alice@everest.engineering'),
    ).resolves.toBe('pending');
  });

  it('maps a verified account to registered', async () => {
    mockGetUserByEmail.mockResolvedValue({
      uid: 'u1',
      email: 'alice@everest.engineering',
      emailVerified: true,
    });

    await expect(
      getRegistrationStatus('alice@everest.engineering'),
    ).resolves.toBe('registered');
  });

  it('propagates unexpected admin errors', async () => {
    mockGetUserByEmail.mockRejectedValue(new Error('quota exceeded'));

    await expect(
      getRegistrationStatus('alice@everest.engineering'),
    ).rejects.toThrow('quota exceeded');
  });
});
