import { fetchUserProfileRecord, fetchUserRole } from './roleService';

const mockGetIdToken = jest.fn();
const mockAuth: { currentUser: unknown } = { currentUser: null };
jest.mock('../../../services/firebase/firebase', () => ({
  getAuthenticatedIdToken: () => mockGetIdToken(),
  getFirebaseAuth: () => mockAuth,
}));

const mockApiGet = jest.fn();
jest.mock('../../../services/api/apiClient', () => ({
  apiGet: (...args: unknown[]) => mockApiGet(...args),
}));

describe('fetchUserRole', () => {
  beforeEach(() => {
    mockApiGet.mockReset();
    mockGetIdToken.mockReset();
    mockGetIdToken.mockResolvedValue('id-token-1');
    mockAuth.currentUser = null;
  });

  it('requests the profile record for the normalized email with the id token', async () => {
    mockApiGet.mockResolvedValue({ user: { role: 'user' } });

    await fetchUserRole('  Member@Everest.Engineering ');

    expect(mockApiGet).toHaveBeenCalledWith(
      '/api/v1/users/profile?email=member%40everest.engineering',
      { authToken: 'id-token-1' },
    );
  });

  it('returns the stored role when the profile carries one', async () => {
    mockApiGet.mockResolvedValue({ user: { role: 'user' } });

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: true,
      role: 'user',
    });
  });

  it('returns the chef role when the profile carries one', async () => {
    mockApiGet.mockResolvedValue({ user: { role: 'chef' } });

    await expect(fetchUserRole('chef@everest.engineering')).resolves.toEqual({
      ok: true,
      role: 'chef',
    });
  });

  it('fails safe when no Firebase session token can be minted', async () => {
    mockGetIdToken.mockResolvedValue(null);

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
      reason: 'none',
    });

    expect(mockApiGet).not.toHaveBeenCalled();
  });

  it('fails safe when the response has no recognizable role', async () => {
    mockApiGet.mockResolvedValue({ user: {} });

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
      reason: 'none',
    });
  });

  it('omits role from the payload entirely (legacy document)', async () => {
    mockApiGet.mockResolvedValue({ user: { uid: 'u1' } });

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
      reason: 'none',
    });
  });

  it('fails safe when the response carries no user record', async () => {
    mockApiGet.mockResolvedValue({ user: null });

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
      reason: 'none',
    });
  });

  it('treats a rejected server response as transient (reason network)', async () => {
    mockApiGet.mockRejectedValue(new Error('Request failed with status 500'));

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
      reason: 'network',
    });
  });

  it('fails safe when the network call throws (reason network)', async () => {
    mockApiGet.mockRejectedValue(new Error('offline'));

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
      reason: 'network',
    });
  });

  it('classifies an offline token mint as a network failure for a live identity', async () => {
    mockGetIdToken.mockResolvedValue(null);
    mockAuth.currentUser = { authenticated: true };

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
      reason: 'network',
    });

    mockAuth.currentUser = null;
  });

  it('short-circuits empty emails without a request', async () => {
    await expect(fetchUserRole('   ')).resolves.toEqual({
      ok: false,
      reason: 'none',
    });

    expect(mockApiGet).not.toHaveBeenCalled();
  });
});

describe('fetchUserProfileRecord', () => {
  beforeEach(() => {
    mockApiGet.mockReset();
  });

  it('normalizes the email and forwards the id token', async () => {
    mockApiGet.mockResolvedValue({
      user: { uid: 'u1', fullName: 'Ada', role: 'chef' },
    });

    await fetchUserProfileRecord('  Member@Everest.Engineering ', 'token-1');

    expect(mockApiGet).toHaveBeenCalledWith(
      '/api/v1/users/profile?email=member%40everest.engineering',
      { authToken: 'token-1' },
    );
  });

  it('omits the auth token when none is available', async () => {
    mockApiGet.mockResolvedValue({ user: { uid: 'u1' } });

    await fetchUserProfileRecord('member@everest.engineering', null);

    expect(mockApiGet).toHaveBeenCalledWith(
      '/api/v1/users/profile?email=member%40everest.engineering',
      { authToken: undefined },
    );
  });

  it('returns the user record when present', async () => {
    mockApiGet.mockResolvedValue({
      user: {
        uid: 'u1',
        fullName: 'Ada',
        email: 'member@everest.engineering',
        phoneNumber: '+919999999999',
        role: 'user',
      },
    });

    await expect(
      fetchUserProfileRecord('member@everest.engineering', 'token-1'),
    ).resolves.toEqual({
      uid: 'u1',
      fullName: 'Ada',
      email: 'member@everest.engineering',
      phoneNumber: '+919999999999',
      role: 'user',
    });
  });

  it('returns null when the response carries no user', async () => {
    mockApiGet.mockResolvedValue({ user: null });

    await expect(
      fetchUserProfileRecord('member@everest.engineering', 'token-1'),
    ).resolves.toBeNull();
  });

  it('returns null when the body itself is empty', async () => {
    mockApiGet.mockResolvedValue(null);

    await expect(
      fetchUserProfileRecord('member@everest.engineering', 'token-1'),
    ).resolves.toBeNull();
  });

  it('propagates transport failures so callers keep their own error contracts', async () => {
    const failure = new Error('Request failed with status 401');
    mockApiGet.mockRejectedValue(failure);

    await expect(
      fetchUserProfileRecord('member@everest.engineering', 'token-1'),
    ).rejects.toBe(failure);
  });
});
