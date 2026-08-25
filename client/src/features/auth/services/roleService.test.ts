import { fetchUserRole } from './roleService';

jest.mock('../../../services/registrationApi', () => ({
  apiBaseUrl: () => 'https://api.test',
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
  });

  it('normalizes the email and requests the profile endpoint', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ user: { role: 'user' } }));

    await fetchUserRole('  Member@Everest.Engineering ');

    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.test/api/v1/users/profile?email=member%40everest.engineering',
    );
  });

  it('returns the stored role when the profile carries one', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ user: { role: 'user' } }));

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: true,
      role: 'user',
    });
  });

  it('fails safe when the response has no recognizable role', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ user: {} }));

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
    });
  });

  it('omits role from the payload entirely (legacy document)', async () => {
    mockFetch.mockResolvedValue(jsonResponse({ user: { uid: 'u1' } }));

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
    });
  });

  it('fails safe on non-2xx responses', async () => {
    mockFetch.mockResolvedValue(jsonResponse({}, false));

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
    });
  });

  it('fails safe when the network call throws', async () => {
    mockFetch.mockRejectedValue(new Error('offline'));

    await expect(fetchUserRole('member@everest.engineering')).resolves.toEqual({
      ok: false,
    });
  });

  it('short-circuits empty emails without a request', async () => {
    await expect(fetchUserRole('   ')).resolves.toEqual({ ok: false });

    expect(mockFetch).not.toHaveBeenCalled();
  });
});
