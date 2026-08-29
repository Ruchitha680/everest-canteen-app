import { getMessaging } from 'firebase-admin/messaging';
import { ensureFirebaseAdminApp } from '../config/firebase';
import {
  getChefNotificationTokens,
  getTokenRecordsByUid,
  getTokensByUid,
  removeTokenFromAllUsers,
} from './fcmTokenService';
import {
  sendOrderCompletedNotification,
  sendTicketRaisedNotification,
  sendTicketResolvedNotification,
} from './notificationService';
import type { TicketDocument } from '../types/ticket';
import type { NotificationTokenRecord } from '../types/notification';

jest.mock('firebase-admin/messaging', () => ({ getMessaging: jest.fn() }));
jest.mock('firebase-admin/auth', () => ({ getAuth: jest.fn() }));
jest.mock('../config/firebase', () => ({
  ensureFirebaseAdminApp: jest.fn(),
}));
jest.mock('./fcmTokenService', () => ({
  getChefNotificationTokens: jest.fn(),
  getTokenRecordsByUid: jest.fn(),
  getTokensByUid: jest.fn(),
  removeTokenFromAllUsers: jest.fn(),
  isFcmDeliverable: jest.fn(
    (record: { kind: string }) =>
      record.kind === 'web' || record.kind === 'fcm',
  ),
}));

const mockGetMessaging = jest.mocked(getMessaging);
const mockGetChefTokens = jest.mocked(getChefNotificationTokens);
const mockGetTokenRecordsByUid = jest.mocked(getTokenRecordsByUid);
const mockGetTokensByUid = jest.mocked(getTokensByUid);
const mockEnsureFirebaseAdminApp = jest.mocked(ensureFirebaseAdminApp);
const mockRemoveToken = jest.mocked(removeTokenFromAllUsers);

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

function webToken(token: string): NotificationTokenRecord {
  return { kind: 'web', token, registeredAt: '2026-08-28T03:00:00.000Z' };
}

function fcmToken(token: string): NotificationTokenRecord {
  return { kind: 'fcm', token, registeredAt: '2026-08-28T03:00:00.000Z' };
}

function expoToken(token: string): NotificationTokenRecord {
  return { kind: 'expo', token, registeredAt: '2026-08-28T03:00:00.000Z' };
}

describe('sendTicketRaisedNotification', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = originalFetch;
  });

  it('sends via FCM to every Chef web and Android (fcm) token', async () => {
    mockGetChefTokens.mockResolvedValue([
      webToken('chef-token-1'),
      webToken('chef-token-2'),
      fcmToken('chef-android-token'),
    ]);
    const sendEach = jest.fn().mockResolvedValue({
      responses: [
        { success: true, error: undefined },
        { success: true, error: undefined },
        { success: true, error: undefined },
      ],
    });
    mockGetMessaging.mockReturnValue({ sendEach } as never);

    await sendTicketRaisedNotification(TICKET);

    expect(ensureFirebaseAdminApp).toHaveBeenCalled();
    expect(sendEach).toHaveBeenCalledTimes(1);
    const messages = sendEach.mock.calls[0][0] as Array<{
      token: string;
      notification: { title: string; body: string };
      data: Record<string, string>;
    }>;
    expect(messages.map((message) => message.token)).toStrictEqual([
      'chef-token-1',
      'chef-token-2',
      'chef-android-token',
    ]);
    expect(messages[0]?.notification.title).toBe('New ticket raised');
    // Body carries the ticket title · location (the push UI contract).
    expect(messages[0]?.notification.body).toBe(
      'AC leaking · Block B / Room 204',
    );
    expect(messages[0]?.data).toMatchObject({
      ticketId: 'TKT-123456',
      title: 'AC leaking',
      category: 'electrician',
      location: 'Block B / Room 204',
      raisedByName: 'Alex Johnson',
      createdAt: '2026-08-28T03:00:00.000Z',
    });
  });

  it('fans out to Expo push (existing paths) for mobile tokens with the same payload', async () => {
    mockGetChefTokens.mockResolvedValue([
      webToken('chef-web-token'),
      expoToken('ExponentPushToken[chef-phone]'),
    ]);
    const sendEach = jest
      .fn()
      .mockResolvedValue({ responses: [{ success: true, error: undefined }] });
    mockGetMessaging.mockReturnValue({ sendEach } as never);
    const fetchMock = jest.fn().mockResolvedValue({
      json: () => Promise.resolve({ data: [{ status: 'ok' }] }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await sendTicketRaisedNotification(TICKET);

    expect(
      sendEach.mock.calls[0][0].map(
        (message: { token: string }) => message.token,
      ),
    ).toStrictEqual(['chef-web-token']);

    expect(fetchMock).toHaveBeenCalledWith(
      'https://exp.host/--/api/v2/push/send',
      expect.objectContaining({ method: 'POST' }),
    );
    const posted = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(posted).toEqual([
      {
        to: 'ExponentPushToken[chef-phone]',
        title: 'New ticket raised',
        body: 'AC leaking · Block B / Room 204',
        data: expect.objectContaining({ ticketId: 'TKT-123456' }),
        channelId: 'tickets',
      },
    ]);
  });

  it('is a no-op when no Chef has registered tokens', async () => {
    mockGetChefTokens.mockResolvedValue([]);
    const sendEach = jest.fn();
    mockGetMessaging.mockReturnValue({ sendEach } as never);

    await expect(sendTicketRaisedNotification(TICKET)).resolves.toBeUndefined();
    expect(sendEach).not.toHaveBeenCalled();
  });

  it('prunes stale FCM tokens reported as no longer registered', async () => {
    mockGetChefTokens.mockResolvedValue([webToken('stale-token')]);
    mockGetMessaging.mockReturnValue({
      sendEach: jest.fn().mockResolvedValue({
        responses: [
          {
            success: false,
            error: { code: 'messaging/registration-token-not-registered' },
          },
        ],
      }),
    } as never);

    await sendTicketRaisedNotification(TICKET);

    expect(mockRemoveToken).toHaveBeenCalledWith('stale-token');
  });

  it('prunes Expo tokens Expo reports as DeviceNotRegistered', async () => {
    mockGetChefTokens.mockResolvedValue([expoToken('ExponentPushToken[dead]')]);
    global.fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          data: [
            { status: 'error', details: { error: 'DeviceNotRegistered' } },
          ],
        }),
    }) as unknown as typeof fetch;

    await sendTicketRaisedNotification(TICKET);

    expect(mockRemoveToken).toHaveBeenCalledWith('ExponentPushToken[dead]');
  });

  it('swallows a send failure so it never affects ticket creation', async () => {
    mockGetChefTokens.mockResolvedValue([webToken('chef-token-1')]);
    mockGetMessaging.mockReturnValue({
      sendEach: jest.fn().mockRejectedValue(new Error('messaging/unavailable')),
    } as never);

    await expect(sendTicketRaisedNotification(TICKET)).resolves.toBeUndefined();
  });
});

describe('sendTicketResolvedNotification', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = originalFetch;
  });

  it('sends the ticket-resolved payload to the reporter web tokens via FCM', async () => {
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('user-token-1'),
      webToken('user-token-2'),
    ]);
    const sendEach = jest.fn().mockResolvedValue({
      responses: [
        { success: true, error: undefined },
        { success: true, error: undefined },
      ],
    });
    mockGetMessaging.mockReturnValue({ sendEach } as never);

    await sendTicketResolvedNotification(TICKET);

    expect(mockGetTokenRecordsByUid).toHaveBeenCalledWith('user-1');
    expect(ensureFirebaseAdminApp).toHaveBeenCalled();
    expect(sendEach).toHaveBeenCalledTimes(1);
    const messages = sendEach.mock.calls[0][0] as Array<{
      token: string;
      notification: { title: string; body: string };
      data: Record<string, string>;
    }>;
    expect(messages.map((message) => message.token)).toStrictEqual([
      'user-token-1',
      'user-token-2',
    ]);
    for (const message of messages) {
      expect(message.notification.title).toBe('Ticket Resolved');
      expect(message.notification.body).toBe(
        'Your ticket AC leaking has been resolved.',
      );
      expect(message.data.type).toBe('ticket-resolved');
      expect(message.data.ticketId).toBe('TKT-123456');
      expect(message.data.title).toBe('AC leaking');
      expect(message.data.location).toBe('Block B / Room 204');
      expect(message.data.category).toBe('electrician');
    }
  });

  it('delivers Android (fcm) reporter tokens via Firebase Cloud Messaging', async () => {
    mockGetTokenRecordsByUid.mockResolvedValue([fcmToken('android-fcm-token')]);
    const sendEach = jest.fn().mockResolvedValue({
      responses: [{ success: true, error: undefined }],
    });
    mockGetMessaging.mockReturnValue({ sendEach } as never);
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;

    await sendTicketResolvedNotification(TICKET);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(sendEach).toHaveBeenCalledTimes(1);
    const messages = sendEach.mock.calls[0][0] as Array<{
      token: string;
      data: Record<string, string>;
    }>;
    expect(messages.map((message) => message.token)).toStrictEqual([
      'android-fcm-token',
    ]);
    expect(messages[0]?.data.type).toBe('ticket-resolved');
  });

  it('delivers via Expo push to legacy (expo) reporter tokens', async () => {
    mockGetTokenRecordsByUid.mockResolvedValue([
      expoToken('ExponentPushToken[user-phone]'),
    ]);
    const sendEach = jest.fn();
    mockGetMessaging.mockReturnValue({ sendEach } as never);
    const fetchMock = jest.fn().mockResolvedValue({
      json: () => Promise.resolve({ data: [{ status: 'ok' }] }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await sendTicketResolvedNotification(TICKET);

    expect(sendEach).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith(
      'https://exp.host/--/api/v2/push/send',
      expect.objectContaining({ method: 'POST' }),
    );
    const posted = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(posted).toEqual([
      {
        to: 'ExponentPushToken[user-phone]',
        title: 'Ticket Resolved',
        body: 'Your ticket AC leaking has been resolved.',
        data: expect.objectContaining({
          type: 'ticket-resolved',
          title: 'AC leaking',
          location: 'Block B / Room 204',
          category: 'electrician',
        }),
        channelId: 'tickets',
      },
    ]);
  });

  it('fans out to the specific reporter on web and Android (fcm) via FCM', async () => {
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('user-web-token'),
      fcmToken('user-android-fcm-token'),
    ]);
    const sendEach = jest.fn().mockResolvedValue({
      responses: [
        { success: true, error: undefined },
        { success: true, error: undefined },
      ],
    });
    mockGetMessaging.mockReturnValue({ sendEach } as never);
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;

    await sendTicketResolvedNotification(TICKET);

    expect(mockGetTokenRecordsByUid).toHaveBeenCalledTimes(1);
    expect(mockGetTokenRecordsByUid).toHaveBeenCalledWith('user-1');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(
      sendEach.mock.calls[0][0].map(
        (message: { token: string }) => message.token,
      ),
    ).toStrictEqual(['user-web-token', 'user-android-fcm-token']);
  });

  it('is a no-op when the reporter has no registered tokens', async () => {
    mockGetTokenRecordsByUid.mockResolvedValue([]);
    const sendEach = jest.fn();
    mockGetMessaging.mockReturnValue({ sendEach } as never);
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      sendTicketResolvedNotification(TICKET),
    ).resolves.toBeUndefined();
    expect(sendEach).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('swallows send failures so they never affect resolution', async () => {
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('user-token-1'),
      expoToken('ExponentPushToken[dead-phone]'),
    ]);
    mockGetMessaging.mockReturnValue({
      sendEach: jest.fn().mockRejectedValue(new Error('messaging/unavailable')),
    } as never);
    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error('network down')) as unknown as typeof fetch;

    await expect(
      sendTicketResolvedNotification(TICKET),
    ).resolves.toBeUndefined();
  });
});
