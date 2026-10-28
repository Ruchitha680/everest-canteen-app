import { apiGet } from '../../../services/api/apiClient';
import strings from '../../../constants/strings.json';
import { fetchTickets, toTicket } from './ticketApi';

jest.mock('../../../services/api/apiClient', () => ({
  ...jest.requireActual('../../../services/api/apiClient'),
  apiGet: jest.fn(),
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({
    currentUser: {
      getIdToken: jest.fn().mockResolvedValue('token-1'),
    },
  }),
}));

jest.mock('../../menu/services/menuApi', () => ({
  remoteSyncEnabled: () => true,
}));

const mockApiGet = jest.mocked(apiGet);

const NOW = new Date(2026, 5, 15, 12, 0, 0, 0);

const BASE = {
  ticketId: 'TKT-1',
  title: 'Spill in washroom',
  location: '2nd floor',
  category: 'cleaner',
  description: 'Water on the floor',
  status: 'Open',
  uid: 'user-1',
  raisedByRole: 'user',
  raisedByName: 'Ruchithaa',
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(NOW);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('fetchTickets', () => {
  beforeEach(() => {
    mockApiGet.mockReset();
    mockApiGet.mockResolvedValue({ tickets: [] });
  });

  it('asks for the whole collection when no filters are given', async () => {
    await expect(fetchTickets()).resolves.toEqual([]);

    expect(mockApiGet).toHaveBeenCalledWith('/api/v1/tickets', {
      authToken: 'token-1',
    });
  });

  it('scopes the request with status and category query params', async () => {
    await fetchTickets({ status: 'Resolved', category: 'plumber' });

    expect(mockApiGet).toHaveBeenCalledWith(
      '/api/v1/tickets?status=Resolved&category=plumber',
      { authToken: 'token-1' },
    );
  });
});

describe('toTicket timestamp', () => {
  it('labels a same-day ticket with Today and the clock time', () => {
    const ticket = toTicket({
      ...BASE,
      createdAt: new Date(2026, 5, 15, 9, 5, 0, 0).toISOString(),
    });

    expect(ticket?.time).toBe('Today · 9:05 AM');
  });

  it('labels an earlier-day ticket with its calendar date and clock time', () => {
    const ticket = toTicket({
      ...BASE,
      createdAt: new Date(2026, 5, 12, 18, 42, 0, 0).toISOString(),
    });

    expect(ticket?.time).toBe('12 Jun 2026 · 6:42 PM');
  });

  it('includes the time for tickets spanning month, year, and leap day', () => {
    const cases: Array<[string, string]> = [
      [
        new Date(2026, 4, 31, 23, 59, 0, 0).toISOString(),
        '31 May 2026 · 11:59 PM',
      ],
      [
        new Date(2025, 11, 31, 23, 45, 0, 0).toISOString(),
        '31 Dec 2025 · 11:45 PM',
      ],
      [
        new Date(2028, 1, 29, 9, 7, 0, 0).toISOString(),
        '29 Feb 2028 · 9:07 AM',
      ],
      [new Date(2026, 5, 1, 0, 3, 0, 0).toISOString(), '1 Jun 2026 · 12:03 AM'],
    ];

    for (const [createdAt, expected] of cases) {
      expect(toTicket({ ...BASE, createdAt })?.time).toBe(expected);
    }
  });

  it('never renders a past ticket as a date without a time', () => {
    const ticket = toTicket({
      ...BASE,
      createdAt: new Date(2024, 2, 3, 14, 6, 0, 0).toISOString(),
    });

    expect(ticket?.time).toMatch(/^3 Mar 2024 · \d{1,2}:\d{2} [AP]M$/);
  });

  it('preserves the raw createdAt for the details view', () => {
    const createdAt = new Date(2026, 5, 12, 18, 42, 0, 0).toISOString();
    const ticket = toTicket({ ...BASE, createdAt });

    expect(ticket?.createdAt).toBe(createdAt);
  });

  it('falls back to Just now when the server sends no createdAt', () => {
    const ticket = toTicket({ ...BASE });

    expect(ticket?.time).toBe(strings.common.justNow);
    expect(ticket?.createdAt).toBeNull();
  });

  it('falls back to Just now when createdAt is not a string', () => {
    const ticket = toTicket({
      ...BASE,
      createdAt: { seconds: 1, nanoseconds: 0 },
    });

    expect(ticket?.time).toBe(strings.common.justNow);
    expect(ticket?.createdAt).toBeNull();
  });
});
