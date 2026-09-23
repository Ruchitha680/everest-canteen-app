import { fetchUserRole } from './roleService';

jest.mock('../../../services/registrationApi', () => ({
  apiBaseUrl: () => 'https://api.test',
}));

const mockGetIdToken = jest.fn();
const mockAuth: { currentUser: unknown } = { currentUser: null };
jest.mock('../../../services/firebase/firebase', () => ({
  getAuthenticatedIdToken: () => mockGetIdToken(),
  getFirebaseAuth: () => mockAuth,
}));

const mockFetch = jest.fn();
(globalThis as { fetch: unknown }).fetch = mockFetch;

function jsonResponse(
  body: unknown,
  ok = true,
): {
  ok: boolean;
  json: () => Promise<unknown>;
} {
  return { ok, json: () => Promise.resolve(body) };
}

describe('fetchUserRole', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    mockGetIdToken.mockReset();
    mockGetIdToken.mockResolvedValue('id-token-1');
    mockAuth.currentUser = null;
  });

  it('normalizes the email and requests the profile endpoint with auth', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ user: { role: 'user' } }));

    await fetchUserRole('  Member@Everest.Engineering ');

    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.test/api/v1/users/profile?email=member%40everest.engineering',
      { headers: { Authorization: 'Bearer id-token-1' } },
    );
  });

  it('returns the stored role when the profile carries one', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ user: { role: 'user' } }));

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: true,
      role: 'user',
    });
  });

  it('fails safe when no Firebase session token can be minted', async () => {
    mockGetIdToken.mockResolvedValue(null);

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
      reason: 'none',
    });

    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('fails safe when the response has no recognizable role', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ user: {} }));

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
      reason: 'none',
    });
  });

  it('omits role from the payload entirely (legacy document)', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ user: { uid: 'u1' } }));

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
      reason: 'none',
    });
  });

  it('treats a rejected server response as transient (reason network)', async () => {
    mockFetch.mockResolvedValue(jsonResponse({}, false));

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
      reason: 'network',
    });
  });

  it('fails safe when the network call throws (reason network)', async () => {
    mockFetch.mockRejectedValue(new Error('offline'));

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

    expect(mockFetch).not.toHaveBeenCalled();
  });
});
