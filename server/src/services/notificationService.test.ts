import { sendOrderCompletedNotification } from './notificationService';
import { getTokensByUid } from './fcmTokenService';
import { ensureFirebaseAdminApp } from '../config/firebase';
import { getMessaging } from 'firebase-admin/messaging';

jest.mock('../config/firebase', () => ({
  ensureFirebaseAdminApp: jest.fn(),
  getCanteenFirestore: jest.fn(() => ({
    collection: jest.fn(() => ({})),
  })),
}));

jest.mock('./fcmTokenService', () => ({
  getTokensByUid: jest.fn(),
  removeTokenFromAllUsers: jest.fn(),
}));

jest.mock('firebase-admin/messaging', () => ({
  getMessaging: jest.fn(() => ({
    sendEach: jest.fn(),
  })),
}));

const mockGetTokensByUid = jest.mocked(getTokensByUid);
const mockEnsureFirebaseAdminApp = jest.mocked(ensureFirebaseAdminApp);
const mockGetMessaging = jest.mocked(getMessaging);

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
