import { getMessaging } from 'firebase-admin/messaging';
import { getAuth } from 'firebase-admin/auth';
import { getChefEmail } from '../config/env';
import { ensureFirebaseAdminApp, getCanteenFirestore } from '../config/firebase';
import { getTokensByUid, removeTokenFromAllUsers } from './fcmTokenService';
import {
  sendOrderCompletedNotification,
  sendTicketRaisedNotification,
} from './notificationService';
import type { TicketDocument } from '../types/ticket';

jest.mock('firebase-admin/messaging', () => ({ getMessaging: jest.fn() }));
jest.mock('firebase-admin/auth', () => ({ getAuth: jest.fn() }));
jest.mock('../config/firebase', () => ({
  ensureFirebaseAdminApp: jest.fn(),
  getCanteenFirestore: jest.fn(),
}));
jest.mock('../config/env', () => ({ getChefEmail: jest.fn() }));
jest.mock('./fcmTokenService', () => ({
  getTokensByUid: jest.fn(),
  removeTokenFromAllUsers: jest.fn(),
}));

const mockGetMessaging = jest.mocked(getMessaging);
const mockGetAuth = jest.mocked(getAuth);
const mockGetTokensByUid = jest.mocked(getTokensByUid);
const mockEnsureFirebaseAdminApp = jest.mocked(ensureFirebaseAdminApp);
const mockGetChefEmail = jest.mocked(getChefEmail);
const mockGetFirestore = jest.mocked(getCanteenFirestore);

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    orderId: 'ORD-1234',
    uid: 'user-1',
    status: 'Done' as const,
    createdAt: '2026-08-24T03:00:00.000Z',
    items: [
      {
        itemId: 'item-1',
        name: 'Idli',
        unitPriceRupees: 30,
        quantity: 2,
        lineAmountPaise: 6000,
      },
    ],
    amountPaise: 6000,
    currency: 'INR' as const,
    ...overrides,
  };
}

describe('notificationService.sendOrderCompletedNotification', () => {
  let mockSendEach: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    mockSendEach = jest.fn().mockResolvedValue({
      responses: [{ success: true }],
    });
    mockGetMessaging.mockReturnValue({
      sendEach: mockSendEach,
    } as never);
  });

  it('sends a completion notification to the owning user tokens only', async () => {
    const order = makeOrder();
    mockGetTokensByUid.mockResolvedValue(['token-a', 'token-b']);

    await sendOrderCompletedNotification(order);

    expect(mockEnsureFirebaseAdminApp).toHaveBeenCalled();
    expect(mockGetTokensByUid).toHaveBeenCalledWith('user-1');
    expect(mockSendEach).toHaveBeenCalledTimes(1);

    const messages = mockSendEach.mock.calls[0][0] as Array<{
      token: string;
      notification: { title: string; body: string };
      data: Record<string, string>;
    }>;
    expect(messages).toHaveLength(2);

    for (const message of messages) {
      expect(message.token).toMatch(/^token-/);
      expect(message.notification.title).toBe('Order Ready');
      expect(message.notification.body).toBe(
        'Your order is ready. Please come and collect your order.',
      );
      expect(message.data.orderId).toBe('ORD-1234');
      expect(message.data.items).toContain('Idli');
      expect(message.data.total).toBe('6000');
    }
  });

  it('sends nothing when the user has no tokens', async () => {
    const order = makeOrder();
    mockGetTokensByUid.mockResolvedValue([]);

    await sendOrderCompletedNotification(order);

    expect(mockGetTokensByUid).toHaveBeenCalledWith('user-1');
    expect(mockSendEach).not.toHaveBeenCalled();
  });

  it('never throws to the caller on delivery failure', async () => {
    const order = makeOrder();
    mockGetTokensByUid.mockResolvedValue(['token-a']);
    mockSendEach.mockRejectedValue(new Error('fcm unavailable'));

    await expect(
      sendOrderCompletedNotification(order),
    ).resolves.toBeUndefined();
  });
});

const TICKET: TicketDocument = {
  ticketId: 'TKT-123456',
  uid: 'user-1',
  raisedByRole: 'user',
  raisedByName: 'Alex Johnson',
  title: 'AC leaking',
  location: 'Block B / Room 204',
  category: 'electrician',
  description: '',
  status: 'Open',
  createdAt: '2026-08-28T03:00:00.000Z',
  updatedAt: '2026-08-28T03:00:00.000Z',
};

function mockChefTokens(tokens: string[]): void {
  mockGetChefEmail.mockReturnValue('chef@everest.com');
  mockGetAuth.mockReturnValue({
    getUserByEmail: jest.fn().mockResolvedValue({ uid: 'chef-uid' }),
  } as never);
  mockGetFirestore.mockReturnValue({
    collection: jest.fn(() => ({
      doc: jest.fn(() => ({
        get: jest.fn().mockResolvedValue({
          exists: tokens.length > 0,
          data: () => ({ fcmTokens: tokens }),
        }),
      })),
      where: jest.fn().mockResolvedValue({ empty: true, docs: [] }),
    })),
  } as never);
}

describe('sendTicketRaisedNotification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('sends a ticket notification to the Chef with full context', async () => {
    mockChefTokens(['chef-token-1']);
    const sendEach = jest
      .fn()
      .mockResolvedValue({ responses: [{ success: true, error: undefined }] });
    mockGetMessaging.mockReturnValue({ sendEach } as never);

    await sendTicketRaisedNotification(TICKET);

    expect(sendEach).toHaveBeenCalledTimes(1);
    const message = sendEach.mock.calls[0][0][0];
    expect(message.token).toBe('chef-token-1');
    expect(message.notification.title).toBe('New ticket raised');
    expect(message.notification.body).toContain('AC leaking');
    expect(message.notification.body).toContain('Electrician');
    expect(message.notification.body).toContain('Block B / Room 204');
    expect(message.notification.body).toContain('Alex Johnson');
    expect(message.data).toMatchObject({
      ticketId: 'TKT-123456',
      title: 'AC leaking',
      category: 'electrician',
      location: 'Block B / Room 204',
      raisedByName: 'Alex Johnson',
      createdAt: '2026-08-28T03:00:00.000Z',
    });
  });

  it('is a no-op when the Chef has no registered tokens', async () => {
    mockChefTokens([]);
    const sendEach = jest.fn();
    mockGetMessaging.mockReturnValue({ sendEach } as never);

    await expect(sendTicketRaisedNotification(TICKET)).resolves.toBeUndefined();
    expect(sendEach).not.toHaveBeenCalled();
  });

  it('swallows a send failure so it never throws', async () => {
    mockChefTokens(['chef-token-1']);
    mockGetMessaging.mockReturnValue({
      sendEach: jest.fn().mockRejectedValue(new Error('messaging/unavailable')),
    } as never);

    await expect(sendTicketRaisedNotification(TICKET)).resolves.toBeUndefined();
  });
});