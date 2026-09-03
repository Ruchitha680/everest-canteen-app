import { getMessaging } from 'firebase-admin/messaging';
import { ensureFirebaseAdminApp } from '../config/firebase';
import {
  getChefNotificationTokens,
  getTokenRecordsByUid,
  getTokensByUid,
  getWebTokensByUid,
  removeTokenFromAllUsers,
} from './fcmTokenService';
import { getActiveSessionFcmToken } from './sessionService';
import {
  sendOrderCompletedNotification,
  sendOrderPlacedNotification,
  sendTicketRaisedNotification,
  sendTicketResolvedNotification,
} from './notificationService';
import type { TicketDocument } from '../types/ticket';
import type { NotificationTokenRecord } from '../types/notification';
import type { UserDocument } from '../types/user';

jest.mock('firebase-admin/messaging', () => ({ getMessaging: jest.fn() }));
jest.mock('firebase-admin/auth', () => ({ getAuth: jest.fn() }));
jest.mock('../config/firebase', () => ({
  ensureFirebaseAdminApp: jest.fn(),
}));
jest.mock('./fcmTokenService', () => ({
  getChefNotificationTokens: jest.fn(),
  getTokenRecordsByUid: jest.fn(),
  getTokensByUid: jest.fn(),
  getWebTokensByUid: jest.fn(),
  removeTokenFromAllUsers: jest.fn(),
  isFcmDeliverable: jest.fn(
    (record: { kind: string }) =>
      record.kind === 'web' || record.kind === 'fcm',
  ),
}));
jest.mock('./sessionService', () => ({
  getActiveSessionFcmToken: jest.fn(),
}));

const mockGetMessaging = jest.mocked(getMessaging);
const mockGetChefTokens = jest.mocked(getChefNotificationTokens);
const mockGetTokenRecordsByUid = jest.mocked(getTokenRecordsByUid);
const mockGetTokensByUid = jest.mocked(getTokensByUid);
const mockGetWebTokensByUid = jest.mocked(getWebTokensByUid);
const mockEnsureFirebaseAdminApp = jest.mocked(ensureFirebaseAdminApp);
const mockRemoveToken = jest.mocked(removeTokenFromAllUsers);
const mockGetActiveSessionFcmToken = jest.mocked(getActiveSessionFcmToken);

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

  it('sends a completion notification to the active session token only', async () => {
    const order = makeOrder();
    mockGetTokensByUid.mockResolvedValue(['token-a', 'token-b']);
    mockGetActiveSessionFcmToken.mockResolvedValue('token-a');

    await sendOrderCompletedNotification(order);

    expect(mockEnsureFirebaseAdminApp).toHaveBeenCalled();
    expect(mockGetTokensByUid).toHaveBeenCalledWith('user-1');
    expect(mockSendEach).toHaveBeenCalledTimes(1);

    const messages = mockSendEach.mock.calls[0][0] as Array<{
      token: string;
      notification: { title: string; body: string };
      data: Record<string, string>;
    }>;
    expect(messages).toHaveLength(1);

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

  it('filters to the active session token when available', async () => {
    const order = makeOrder();
    mockGetTokensByUid.mockResolvedValue(['token-a', 'token-b', 'token-c']);
    mockGetActiveSessionFcmToken.mockResolvedValue('token-b');

    await sendOrderCompletedNotification(order);

    expect(mockGetActiveSessionFcmToken).toHaveBeenCalledWith('user-1');
    const messages = mockSendEach.mock.calls[0]![0] as Array<{
      token: string;
    }>;
    expect(messages).toHaveLength(1);
    expect(messages[0]!.token).toBe('token-b');
  });

  it('sends nothing when no active session token is set (fail-closed)', async () => {
    const order = makeOrder();
    mockGetTokensByUid.mockResolvedValue(['token-a', 'token-b']);
    mockGetActiveSessionFcmToken.mockResolvedValue(null);

    await sendOrderCompletedNotification(order);

    const messages = mockSendEach.mock.calls[0]?.[0] as
      Array<{ token: string }> | undefined;
    expect(messages ?? []).toHaveLength(0);
  });

  it('sends only the active token even if it rotated out of the pool', async () => {
    const order = makeOrder();
    mockGetTokensByUid.mockResolvedValue(['token-a', 'token-b']);
    mockGetActiveSessionFcmToken.mockResolvedValue('rotated-token-c');

    await sendOrderCompletedNotification(order);

    const messages = mockSendEach.mock.calls[0]![0] as Array<{ token: string }>;
    expect(messages).toHaveLength(1);
    expect(messages[0]!.token).toBe('rotated-token-c');
  });
});

describe('notificationService.sendOrderPlacedNotification', () => {
  let mockSendEach: jest.Mock;

  function makeUser(extra: Record<string, unknown> = {}): UserDocument {
    return {
      id: 'user-1',
      username: 'alice',
      email: 'alice@canteen.dev',
      phoneNumber: '9876543210',
      role: 'user',
      createdAt: '2026-08-24T03:00:00.000Z',
      updatedAt: '2026-08-24T03:00:00.000Z',
      ...extra,
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    mockSendEach = jest.fn().mockResolvedValue({
      responses: [{ success: true }, { success: true }],
    });
    mockGetMessaging.mockReturnValue({
      sendEach: mockSendEach,
    } as never);
    mockGetWebTokensByUid.mockResolvedValue(['user-token-a', 'user-token-b']);
    mockGetChefTokens.mockResolvedValue([
      webToken('chef-token-a'),
      {
        kind: 'expo',
        token: 'Exp-ignore-me',
        registeredAt: '2026-08-28T03:00:00.000Z',
      },
    ]);
    // By default the active session token is one of the user's registered
    // tokens, so order-confirmation without a deviceToken still reaches the
    // latest device via the fail-closed filter.
    mockGetActiveSessionFcmToken.mockResolvedValue('user-token-a');
  });

  it('notifies the user with "Your order is confirmed." wording over FCM', async () => {
    const order = makeOrder();
    const user = makeUser({ fullName: 'User Name' });

    await sendOrderPlacedNotification(order, user);

    const messages = mockSendEach.mock.calls[0]![0] as Array<{
      token: string;
      notification: { title: string; body: string };
    }>;
    expect(messages.some((m) => m.token === 'user-token-a')).toBe(true);
    const userMessage = messages.find((m) => m.token === 'user-token-a')!;
    expect(userMessage.notification.title).toBe('Order is Confirmed');
    expect(userMessage.notification.body).toMatch(
      /^Your order is confirmed · Idli \(₹60\.00\)$/,
    );
  });

  it('notifies every Chef web token with a clear "New order placed" payload', async () => {
    const order = makeOrder();
    const user = makeUser({ username: 'Alice' });

    await sendOrderPlacedNotification(order, user);

    const messages = mockSendEach.mock.calls[0]![0] as Array<{
      token: string;
      notification: { title: string; body: string };
    }>;
    const chefMessage = messages.find((m) => m.token === 'chef-token-a')!;
    expect(chefMessage.notification.title).toBe('New order placed');
    expect(chefMessage.notification.body).toBe('Alice ordered: Idli (₹60.00)');
    // Expo tokens are never in the order path — FCM only.
    expect(messages.some((m) => m.token.includes('Exp-ignore'))).toBe(false);
  });

  it('targets the ordering device token instead of broadcasting to every token', async () => {
    const order = makeOrder();
    const user = makeUser();

    await sendOrderPlacedNotification(order, user, 'device-token-1');

    const messages = mockSendEach.mock.calls[0]![0] as Array<{ token: string }>;
    expect(messages.map((m) => m.token)).toEqual(
      expect.arrayContaining(['device-token-1']),
    );
    expect(messages.map((m) => m.token)).not.toContain('user-token-a');
    expect(messages.map((m) => m.token)).not.toContain('user-token-b');
  });

  it('notifies only the active session token when no device token is present', async () => {
    const order = makeOrder();
    const user = makeUser();

    await sendOrderPlacedNotification(order, user);

    const userMessages = mockSendEach.mock.calls[0]![0] as Array<{
      token: string;
    }>;
    const deliveredWebTokens = userMessages
      .filter((m) => m.token.startsWith('user-token'))
      .map((m) => m.token);
    expect(deliveredWebTokens).toEqual(['user-token-a']);
  });

  it('sends no user notification when no active session token is set (fail-closed)', async () => {
    const order = makeOrder();
    const user = makeUser();
    mockGetActiveSessionFcmToken.mockResolvedValue(null);

    await sendOrderPlacedNotification(order, user);

    const messages = mockSendEach.mock.calls[0]![0] as Array<{ token: string }>;
    const userTokens = messages
      .filter((m) => m.token.startsWith('user-token'))
      .map((m) => m.token);
    expect(userTokens).toHaveLength(0);
  });

  it('never throws to the caller on delivery failure', async () => {
    mockSendEach.mockRejectedValue(new Error('fcm unavailable'));
    await expect(
      sendOrderPlacedNotification(makeOrder(), makeUser()),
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

  it('sends the ticket-resolved payload to the active session token via FCM', async () => {
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('user-token-1'),
      webToken('user-token-2'),
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue('user-token-2');
    const sendEach = jest.fn().mockResolvedValue({
      responses: [{ success: true, error: undefined }],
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
    mockGetActiveSessionFcmToken.mockResolvedValue('android-fcm-token');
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

  it('delivers only the active session token to the reporter via FCM', async () => {
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('user-web-token'),
      fcmToken('user-android-fcm-token'),
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue('user-android-fcm-token');
    const sendEach = jest.fn().mockResolvedValue({
      responses: [{ success: true, error: undefined }],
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
    ).toStrictEqual(['user-android-fcm-token']);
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

  it('filters FCM tokens to the active session when available', async () => {
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('user-web-1'),
      webToken('user-web-2'),
      fcmToken('user-android'),
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue('user-web-2');
    const sendEach = jest.fn().mockResolvedValue({
      responses: [{ success: true, error: undefined }],
    });
    mockGetMessaging.mockReturnValue({ sendEach } as never);
    global.fetch = jest.fn() as unknown as typeof fetch;

    await sendTicketResolvedNotification(TICKET);

    expect(mockGetActiveSessionFcmToken).toHaveBeenCalledWith('user-1');
    const messages = sendEach.mock.calls[0]![0] as Array<{ token: string }>;
    expect(messages).toHaveLength(1);
    expect(messages[0]!.token).toBe('user-web-2');
  });

  it('sends nothing when no active session token is set (fail-closed)', async () => {
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('user-web-1'),
      fcmToken('user-android'),
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue(null);
    const sendEach = jest.fn();
    mockGetMessaging.mockReturnValue({ sendEach } as never);
    global.fetch = jest.fn() as unknown as typeof fetch;

    await sendTicketResolvedNotification(TICKET);

    expect(sendEach).not.toHaveBeenCalled();
  });
});
