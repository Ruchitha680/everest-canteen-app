import { getMessaging } from 'firebase-admin/messaging';
import { ensureFirebaseAdminApp } from '../config/firebase';
import {
  getChefUserRecords,
  getTokenRecordsByUid,
  removeTokenFromAllUsers,
} from './fcmTokenService';
import { getActiveSessionFcmToken } from './sessionService';
import {
  sendNewOrderToChefs,
  sendOrderAcceptanceReminderToChefs,
  sendOrderAcceptedNotification,
  sendOrderCancelledNotification,
  sendOrderCompletedNotification,
  sendOrderPlacedUserNotification,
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
  getChefUserRecords: jest.fn(),
  getTokenRecordsByUid: jest.fn(),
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
const mockGetChefUserRecords = jest.mocked(getChefUserRecords);
const mockGetTokenRecordsByUid = jest.mocked(getTokenRecordsByUid);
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

function webToken(
  token: string,
  registeredAt?: string,
): NotificationTokenRecord {
  return {
    kind: 'web',
    token,
    registeredAt: registeredAt ?? '2026-08-28T03:00:00.000Z',
  };
}

function fcmToken(
  token: string,
  registeredAt?: string,
): NotificationTokenRecord {
  return {
    kind: 'fcm',
    token,
    registeredAt: registeredAt ?? '2026-08-28T03:00:00.000Z',
  };
}

function expoToken(token: string): NotificationTokenRecord {
  return { kind: 'expo', token, registeredAt: '2026-08-28T03:00:00.000Z' };
}

interface SentMessage {
  token: string;
  notification: { title: string; body: string };
  data: Record<string, string>;
  android: { notification: { tag: string } };
}

describe('notificationService.sendOrderAcceptedNotification', () => {
  let mockSendEach: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    mockSendEach = jest.fn().mockResolvedValue({
      responses: [{ success: true }],
    });
    mockGetMessaging.mockReturnValue({
      sendEach: mockSendEach,
    } as never);
    mockGetActiveSessionFcmToken.mockResolvedValue(null);
  });

  it('tells the user the kitchen accepted the order', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([webToken('token-a')]);

    await sendOrderAcceptedNotification(order);

    expect(mockGetTokenRecordsByUid).toHaveBeenCalledWith('user-1');
    expect(mockSendEach).toHaveBeenCalledTimes(1);

    const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
    expect(messages).toHaveLength(1);
    expect(messages[0]!.data.title).toBe('Order accepted');
    expect(messages[0]!.data.body).toBe(
      'ORD-1234 · 2 × Idli. The kitchen is preparing it.',
    );
    expect(messages[0]!.data.orderId).toBe('ORD-1234');
    expect(messages[0]!.data.total).toBe('6000');
  });

  it('tags the push separately from the placed and done notifications', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([webToken('token-a')]);

    await sendOrderAcceptedNotification(order);

    const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
    expect(messages[0]!.data.tag).toBe('order-ORD-1234-accepted');
  });

  it('sends nothing when the user has no tokens', async () => {
    mockGetTokenRecordsByUid.mockResolvedValue([]);

    await sendOrderAcceptedNotification(makeOrder());

    expect(mockSendEach).not.toHaveBeenCalled();
  });

  it('never throws to the caller on delivery failure', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([webToken('token-a')]);
    mockSendEach.mockRejectedValue(new Error('fcm unavailable'));

    await expect(sendOrderAcceptedNotification(order)).resolves.toBeUndefined();
  });
});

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
    mockGetActiveSessionFcmToken.mockResolvedValue(null);
  });

  it('sends a completion notification to the active session token only', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('token-a'),
      webToken('token-b'),
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue('token-a');

    await sendOrderCompletedNotification(order);

    expect(mockEnsureFirebaseAdminApp).toHaveBeenCalled();
    expect(mockGetTokenRecordsByUid).toHaveBeenCalledWith('user-1');
    expect(mockSendEach).toHaveBeenCalledTimes(1);

    const messages = mockSendEach.mock.calls[0][0] as Array<SentMessage>;
    expect(messages).toHaveLength(1);

    for (const message of messages) {
      expect(message.token).toMatch(/^token-/);
      expect(message.data.title).toBe('Order delivered');
      expect(message.data.body).toBe('ORD-1234 · 2 × Idli. Enjoy your meal!');
      expect(message.data.orderId).toBe('ORD-1234');
      expect(message.data.items).toContain('Idli');
      expect(message.data.total).toBe('6000');
      expect(message.data.tag).toBe('order-ORD-1234-done');
    }
  });

  it('sends nothing when the user has no tokens', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([]);

    await sendOrderCompletedNotification(order);

    expect(mockGetTokenRecordsByUid).toHaveBeenCalledWith('user-1');
    expect(mockSendEach).not.toHaveBeenCalled();
  });

  it('never throws to the caller on delivery failure', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([webToken('token-a')]);
    mockSendEach.mockRejectedValue(new Error('fcm unavailable'));

    await expect(
      sendOrderCompletedNotification(order),
    ).resolves.toBeUndefined();
  });

  it('filters to the active session token when available', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('token-a'),
      webToken('token-b'),
      webToken('token-c'),
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue('token-b');

    await sendOrderCompletedNotification(order);

    expect(mockGetActiveSessionFcmToken).toHaveBeenCalledWith('user-1');
    const messages = mockSendEach.mock.calls[0]![0] as Array<{
      token: string;
    }>;
    expect(messages).toHaveLength(1);
    expect(messages[0]!.token).toBe('token-b');
  });

  it('falls back to the newest registered token when no active session token is set (fail-open)', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('token-a', '2026-08-24T03:00:00.000Z'),
      webToken('token-b', '2026-08-28T03:00:00.000Z'),
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue(null);

    await sendOrderCompletedNotification(order);

    const messages = mockSendEach.mock.calls[0]![0] as Array<{ token: string }>;
    expect(messages).toHaveLength(1);
    expect(messages[0]!.token).toBe('token-b');
  });

  it('sends only the active token even if it rotated out of the pool', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('token-a'),
      webToken('token-b'),
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue('rotated-token-c');

    await sendOrderCompletedNotification(order);

    const messages = mockSendEach.mock.calls[0]![0] as Array<{ token: string }>;
    expect(messages).toHaveLength(1);
    expect(messages[0]!.token).toBe('rotated-token-c');
  });

  it('falls back to the newest token when the active-session lookup fails', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('token-a', '2026-08-24T03:00:00.000Z'),
      webToken('token-b', '2026-08-28T03:00:00.000Z'),
    ]);
    mockGetActiveSessionFcmToken.mockRejectedValue(new Error('db down'));

    await sendOrderCompletedNotification(order);

    const messages = mockSendEach.mock.calls[0]![0] as Array<{ token: string }>;
    expect(messages).toHaveLength(1);
    expect(messages[0]!.token).toBe('token-b');
  });

  it('tolerates a response list that is smaller than the sent batch', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([webToken('token-a')]);
    mockSendEach.mockResolvedValue({ responses: [] });

    await expect(
      sendOrderCompletedNotification(order),
    ).resolves.toBeUndefined();

    expect(mockSendEach).toHaveBeenCalledTimes(1);
  });

  it('tolerates a response list that exceeds the sent batch', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([webToken('token-a')]);
    mockSendEach.mockResolvedValue({
      responses: [{ success: true }, { success: true }],
    });

    await expect(
      sendOrderCompletedNotification(order),
    ).resolves.toBeUndefined();

    expect(mockSendEach).toHaveBeenCalledTimes(1);
  });

  it('ignores dropped tokens whose cleanup itself fails', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([webToken('stale-token')]);
    mockGetActiveSessionFcmToken.mockResolvedValue('stale-token');
    mockSendEach.mockResolvedValue({
      responses: [
        {
          success: false,
          error: { code: 'messaging/registration-token-not-registered' },
        },
      ],
    });
    mockRemoveToken.mockRejectedValue(new Error('db down'));

    await expect(
      sendOrderCompletedNotification(order),
    ).resolves.toBeUndefined();

    expect(mockRemoveToken).toHaveBeenCalledWith('stale-token');
  });

  it('counts a failed response that carries no error code as a hard failure', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([webToken('token-a')]);
    mockGetActiveSessionFcmToken.mockResolvedValue('token-a');
    mockSendEach.mockResolvedValue({ responses: [{ success: false }] });

    await expect(
      sendOrderCompletedNotification(order),
    ).resolves.toBeUndefined();

    expect(mockRemoveToken).not.toHaveBeenCalled();
  });

  it('orders records safely when registeredAt is missing on every entry', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([
      { kind: 'web', token: 'token-a', registeredAt: null } as never,
      { kind: 'web', token: 'token-b', registeredAt: null } as never,
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue(null);

    await sendOrderCompletedNotification(order);

    const messages = mockSendEach.mock.calls[0]![0] as Array<{ token: string }>;
    expect(messages).toHaveLength(1);
  });
});

describe('notificationService.sendOrderPlacedUserNotification', () => {
  let mockSendEach: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    mockSendEach = jest.fn().mockResolvedValue({
      responses: [{ success: true }, { success: true }],
    });
    mockGetMessaging.mockReturnValue({
      sendEach: mockSendEach,
    } as never);
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('user-token-a'),
      webToken('user-token-b'),
    ]);
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'chef-1', records: [webToken('chef-token-a')] },
    ]);
    mockGetActiveSessionFcmToken.mockImplementation(async (uid: string) =>
      uid === 'user-1' ? 'user-token-a' : 'chef-token-a',
    );
  });

  it('notifies the user with the reference order-requested wording over FCM', async () => {
    const order = makeOrder();

    await sendOrderPlacedUserNotification(order);

    const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
    expect(messages.some((m) => m.token === 'user-token-a')).toBe(true);
    const userMessage = messages.find((m) => m.token === 'user-token-a')!;
    expect(userMessage.data.title).toBe('Order requested');
    expect(userMessage.data.body).toBe(
      'ORD-1234 · 2 × Idli. Waiting for the kitchen to accept.',
    );
  });

  it('never sends a chef notification', async () => {
    const order = makeOrder();

    await sendOrderPlacedUserNotification(order);

    const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
    expect(messages.some((m) => m.data.title === 'New order placed')).toBe(
      false,
    );
  });

  it('targets the ordering device token instead of broadcasting to every token', async () => {
    const order = makeOrder();

    await sendOrderPlacedUserNotification(order, 'device-token-1');

    const messages = mockSendEach.mock.calls[0]![0] as Array<{ token: string }>;
    expect(messages.map((m) => m.token)).toEqual(
      expect.arrayContaining(['device-token-1']),
    );
    expect(messages.map((m) => m.token)).not.toContain('user-token-a');
    expect(messages.map((m) => m.token)).not.toContain('user-token-b');
  });

  it('omits the user message when the reporter has no deliverable token', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([]);
    mockGetActiveSessionFcmToken.mockResolvedValue(null);

    await sendOrderPlacedUserNotification(order);

    expect(mockSendEach).not.toHaveBeenCalled();
  });

  it('notifies only the active session token when no device token is present', async () => {
    const order = makeOrder();

    await sendOrderPlacedUserNotification(order);

    const userMessages = mockSendEach.mock.calls[0]![0] as Array<{
      token: string;
    }>;
    const deliveredWebTokens = userMessages
      .filter((m) => m.token.startsWith('user-token'))
      .map((m) => m.token);
    expect(deliveredWebTokens).toEqual(['user-token-a']);
  });

  it('falls back to the newest registered user token when no active session token is set (fail-open)', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('user-token-a', '2026-08-24T03:00:00.000Z'),
      webToken('user-token-b', '2026-08-28T03:00:00.000Z'),
    ]);
    mockGetActiveSessionFcmToken.mockImplementation(async (uid: string) =>
      uid === 'user-1' ? null : 'chef-token-a',
    );

    await sendOrderPlacedUserNotification(order);

    const messages = mockSendEach.mock.calls[0]![0] as Array<{ token: string }>;
    const userTokens = messages
      .filter((m) => m.token.startsWith('user-token'))
      .map((m) => m.token);
    expect(userTokens).toEqual(['user-token-b']);
  });

  it('never throws to the caller on delivery failure', async () => {
    mockSendEach.mockRejectedValue(new Error('fcm unavailable'));
    await expect(
      sendOrderPlacedUserNotification(makeOrder()),
    ).resolves.toBeUndefined();
  });
});

describe('notificationService.sendNewOrderToChefs', () => {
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
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'chef-1', records: [webToken('chef-token-a')] },
    ]);
    mockGetActiveSessionFcmToken.mockImplementation(async (uid: string) =>
      uid === 'user-1' ? 'user-token-a' : 'chef-token-a',
    );
  });

  it("notifies the Chef's single active-session target with a clear 'New order placed' payload", async () => {
    const order = makeOrder();
    const user = makeUser({ username: 'Alice' });

    await sendNewOrderToChefs(order, user);

    const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
    const chefMessages = messages.filter(
      (m) => m.data.title === 'New order placed',
    );
    expect(chefMessages.map((m) => m.token)).toStrictEqual(['chef-token-a']);
    expect(chefMessages[0]!.data.body).toBe('Alice ordered: Idli (₹60.00)');
    for (const message of messages) {
      expect(message.data.tag).toBe('order-ORD-1234');
    }
  });

  it('does not send a customer order-placed notification', async () => {
    const order = makeOrder();
    const user = makeUser();

    await sendNewOrderToChefs(order, user);

    const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
    expect(messages.some((m) => m.data.title === 'Order placed 🎉')).toBe(
      false,
    );
  });

  it('resolves multiple chef targets in profile order and skips chefs with no target', async () => {
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'chef-1', records: [webToken('chef-1-local')] },
      { uid: 'chef-2', records: [] },
      { uid: 'chef-3', records: [webToken('chef-3-local')] },
    ]);
    mockGetActiveSessionFcmToken.mockImplementation(async (uid: string) =>
      uid === 'chef-2' ? null : `active-${uid}`,
    );

    await sendNewOrderToChefs(makeOrder(), makeUser());

    const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
    expect(messages.map((message) => message.token)).toStrictEqual([
      'active-chef-1',
      'active-chef-3',
    ]);
  });

  it('caps concurrent chef target lookups while preserving order', async () => {
    const chefs = Array.from({ length: 12 }, (_, index) => ({
      uid: `chef-${index}`,
      records: [webToken(`chef-${index}-local`)],
    }));
    mockGetChefUserRecords.mockResolvedValue(chefs);
    let active = 0;
    let maxActive = 0;
    mockGetActiveSessionFcmToken.mockImplementation(async (uid: string) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active -= 1;
      return `active-${uid}`;
    });

    await sendNewOrderToChefs(makeOrder(), makeUser());

    const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
    expect(maxActive).toBe(10);
    expect(messages.map((message) => message.token)).toStrictEqual(
      chefs.map((chef) => `active-${chef.uid}`),
    );
  });

  it('never throws to the caller on delivery failure', async () => {
    mockSendEach.mockRejectedValue(new Error('fcm unavailable'));
    await expect(
      sendNewOrderToChefs(makeOrder(), makeUser()),
    ).resolves.toBeUndefined();
  });

  it('resolves the chef-facing display name from the userName record', async () => {
    mockGetActiveSessionFcmToken.mockImplementation(async (uid: string) =>
      uid === 'user-1' ? 'user-token-a' : 'chef-token-a',
    );
    const order = makeOrder();
    const user = makeUser({ username: undefined, userName: 'Alice' });

    await sendNewOrderToChefs(order, user);

    const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
    const chefMessages = messages.filter(
      (m) => m.data.title === 'New order placed',
    );
    expect(chefMessages[0]!.data.body).toBe('Alice ordered: Idli (₹60.00)');
  });

  it('labels unknown reporters as Customer in the chef payload', async () => {
    mockGetActiveSessionFcmToken.mockImplementation(async (uid: string) =>
      uid === 'user-1' ? 'user-token-a' : 'chef-token-a',
    );
    const order = makeOrder();
    const user = makeUser({ fullName: '', username: undefined });

    await sendNewOrderToChefs(order, user);

    const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
    const chefMessages = messages.filter(
      (m) => m.data.title === 'New order placed',
    );
    expect(chefMessages[0]!.data.body).toBe('Customer ordered: Idli (₹60.00)');
  });

  it('omits the phone suffix when the order has no user phone', async () => {
    const order = makeOrder({ userPhone: '' });
    const user = makeUser({ username: 'Alice' });

    await sendNewOrderToChefs(order, user);

    const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
    const chefBody = messages.find((m) => m.data.title === 'New order placed')!
      .data.body;
    expect(chefBody).toBe('Alice ordered: Idli (₹60.00)');
    expect(chefBody).not.toContain('| Phone:');
  });
});

describe('notificationService.sendOrderAcceptanceReminderToChefs', () => {
  let reminderSendEach: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    reminderSendEach = jest.fn().mockResolvedValue({
      responses: [{ success: true }],
    });
    mockGetMessaging.mockReturnValue({ sendEach: reminderSendEach } as never);
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'chef-1', records: [webToken('chef-token-a')] },
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue('chef-token-a');
  });

  it('sends the pending order reminder to the Chef through FCM', async () => {
    await sendOrderAcceptanceReminderToChefs(
      makeOrder({ status: 'Confirmed', userName: 'Alice' }),
    );

    const messages = reminderSendEach.mock.calls[0]![0] as Array<SentMessage>;
    expect(messages).toHaveLength(1);
    expect(messages[0]!.token).toBe('chef-token-a');
    expect(messages[0]!.data.title).toBe('Order awaiting acceptance');
    expect(messages[0]!.data.body).toContain('Alice');
    expect(messages[0]!.data.body).toContain('ORD-1234');
    expect(messages[0]!.data.body).toContain('waiting for 10 minutes');
    expect(messages[0]!.data.body).toContain('Idli');
    expect(messages[0]!.data.body).toContain('₹60.00');
    expect(messages[0]!.data.tag).toBe('order-ORD-1234-acceptance-reminder');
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

describe('sendTicketRaisedNotification', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = originalFetch;
    mockGetActiveSessionFcmToken.mockResolvedValue(null);
  });

  it('sends via FCM to the single active-session Chef target only (no stacking)', async () => {
    mockGetChefUserRecords.mockResolvedValue([
      {
        uid: 'chef-1',
        records: [
          webToken('chef-token-1'),
          webToken('chef-token-2'),
          fcmToken('chef-android-token'),
        ],
      },
    ]);
    mockGetActiveSessionFcmToken.mockImplementation(async (uid: string) =>
      uid === 'chef-1' ? 'chef-android-token' : null,
    );
    const sendEach = jest.fn().mockResolvedValue({
      responses: [{ success: true, error: undefined }],
    });
    mockGetMessaging.mockReturnValue({ sendEach } as never);

    await sendTicketRaisedNotification(TICKET);

    expect(ensureFirebaseAdminApp).toHaveBeenCalled();
    expect(sendEach).toHaveBeenCalledTimes(1);
    const messages = sendEach.mock.calls[0][0] as Array<SentMessage>;
    expect(messages.map((message) => message.token)).toStrictEqual([
      'chef-android-token',
    ]);
    expect(messages[0]?.data.title).toBe('New ticket raised');
    expect(messages[0]?.data.body).toBe(
      'New ticket: AC leaking · Block B / Room 204',
    );
    expect(messages[0]?.data).toMatchObject({
      ticketId: 'TKT-123456',
      ticketTitle: 'AC leaking',
      category: 'electrician',
      location: 'Block B / Room 204',
      raisedByName: 'Alex Johnson',
      createdAt: '2026-08-28T03:00:00.000Z',
    });
    expect(messages[0]?.data.tag).toBe('ticket-TKT-123456');
  });

  it('routes a legacy Expo Chef token through Expo when it is the single active target', async () => {
    mockGetChefUserRecords.mockResolvedValue([
      {
        uid: 'chef-1',
        records: [expoToken('ExponentPushToken[chef-phone]')],
      },
    ]);
    mockGetActiveSessionFcmToken.mockImplementation(async (uid: string) =>
      uid === 'chef-1' ? 'ExponentPushToken[chef-phone]' : null,
    );
    const sendEach = jest.fn();
    mockGetMessaging.mockReturnValue({ sendEach } as never);
    const fetchMock = jest.fn().mockResolvedValue({
      json: () => Promise.resolve({ data: [{ status: 'ok' }] }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await sendTicketRaisedNotification(TICKET);

    expect(sendEach).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith(
      'https://exp.host/--/api/v2/push/send',
      expect.objectContaining({ method: 'POST' }),
    );
    const posted = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(posted).toEqual([
      {
        to: 'ExponentPushToken[chef-phone]',
        title: 'New ticket raised',
        body: 'New ticket: AC leaking · Block B / Room 204',
        data: expect.objectContaining({ ticketId: 'TKT-123456' }),
        channelId: 'tickets',
      },
    ]);
  });

  it('is a no-op when no Chef has registered tokens', async () => {
    mockGetChefUserRecords.mockResolvedValue([]);
    const sendEach = jest.fn();
    mockGetMessaging.mockReturnValue({ sendEach } as never);

    await expect(sendTicketRaisedNotification(TICKET)).resolves.toBeUndefined();
    expect(sendEach).not.toHaveBeenCalled();
  });

  it('prunes stale FCM tokens reported as no longer registered', async () => {
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'chef-1', records: [webToken('stale-token')] },
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue('stale-token');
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
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'chef-1', records: [expoToken('ExponentPushToken[dead]')] },
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue('ExponentPushToken[dead]');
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
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'chef-1', records: [webToken('chef-token-1')] },
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue('chef-token-1');
    mockGetMessaging.mockReturnValue({
      sendEach: jest.fn().mockRejectedValue(new Error('messaging/unavailable')),
    } as never);

    await expect(sendTicketRaisedNotification(TICKET)).resolves.toBeUndefined();
  });

  it('skips chefs whose session resolves to no deliverable target', async () => {
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'inactive-chef', records: [] },
      { uid: 'active-chef', records: [webToken('active-chef-token')] },
    ]);
    mockGetActiveSessionFcmToken.mockImplementation(async (uid: string) =>
      uid === 'active-chef' ? 'active-chef-token' : null,
    );
    const sendEach = jest.fn().mockResolvedValue({
      responses: [{ success: true }],
    });
    mockGetMessaging.mockReturnValue({ sendEach } as never);

    await sendTicketRaisedNotification(TICKET);

    const messages = sendEach.mock.calls[0]![0] as Array<{ token: string }>;
    expect(messages.map((message) => message.token)).toStrictEqual([
      'active-chef-token',
    ]);
  });
});

describe('notificationService expo body handling', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = originalFetch;
    mockGetActiveSessionFcmToken.mockResolvedValue(null);
  });

  it('counts the batch as failed when Expo returns no data array', async () => {
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'chef-1', records: [expoToken('ExponentPushToken[chef-phone]')] },
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue(
      'ExponentPushToken[chef-phone]',
    );
    mockGetMessaging.mockReturnValue({ sendEach: jest.fn() } as never);
    global.fetch = jest.fn().mockResolvedValue({
      json: () => Promise.resolve({ data: null }),
    }) as unknown as typeof fetch;

    await expect(sendTicketRaisedNotification(TICKET)).resolves.toBeUndefined();
  });

  it('skips expo receipts that do not align with the sent batch', async () => {
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'chef-1', records: [expoToken('ExponentPushToken[chef-phone]')] },
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue(
      'ExponentPushToken[chef-phone]',
    );
    mockGetMessaging.mockReturnValue({ sendEach: jest.fn() } as never);
    global.fetch = jest.fn().mockResolvedValue({
      json: () => Promise.resolve({ data: [] }),
    }) as unknown as typeof fetch;

    await expect(sendTicketRaisedNotification(TICKET)).resolves.toBeUndefined();
  });

  it('tolerates expo receipts that exceed the sent batch', async () => {
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'chef-1', records: [expoToken('ExponentPushToken[chef-phone]')] },
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue(
      'ExponentPushToken[chef-phone]',
    );
    mockGetMessaging.mockReturnValue({ sendEach: jest.fn() } as never);
    global.fetch = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          data: [{ status: 'ok' }, { status: 'ok' }],
        }),
    }) as unknown as typeof fetch;

    await expect(sendTicketRaisedNotification(TICKET)).resolves.toBeUndefined();
  });

  it('accumulates failures when the Expo fetch itself rejects', async () => {
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'chef-1', records: [expoToken('ExponentPushToken[chef-phone]')] },
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue(
      'ExponentPushToken[chef-phone]',
    );
    mockGetMessaging.mockReturnValue({ sendEach: jest.fn() } as never);
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error('network down')) as unknown as typeof fetch;

    await expect(sendTicketRaisedNotification(TICKET)).resolves.toBeUndefined();
    expect(consoleError).toHaveBeenCalledWith(
      '[Notification] Expo push error:',
      expect.any(Error),
    );
    consoleError.mockRestore();
  });
});

describe('notificationService retries', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    global.fetch = originalFetch;
    mockGetActiveSessionFcmToken.mockResolvedValue(null);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('retries retryable FCM errors and succeeds on the next attempt', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([webToken('token-a')]);
    mockGetActiveSessionFcmToken.mockResolvedValue('token-a');
    const sendEach = jest
      .fn()
      .mockResolvedValueOnce({
        responses: [
          { success: false, error: { code: 'messaging/unavailable' } },
        ],
      })
      .mockResolvedValueOnce({ responses: [{ success: true }] });
    mockGetMessaging.mockReturnValue({ sendEach } as never);

    const send = sendOrderCompletedNotification(order);
    await jest.advanceTimersByTimeAsync(1000);
    await send;

    expect(sendEach).toHaveBeenCalledTimes(2);
  });

  it('retries retryable expo failures and succeeds on the next attempt', async () => {
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'chef-1', records: [expoToken('ExponentPushToken[chef-phone]')] },
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue(
      'ExponentPushToken[chef-phone]',
    );
    mockGetMessaging.mockReturnValue({ sendEach: jest.fn() } as never);
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        json: () =>
          Promise.resolve({
            data: [
              { status: 'error', details: { error: 'MessageRateExceeded' } },
            ],
          }),
      })
      .mockResolvedValueOnce({
        json: () => Promise.resolve({ data: [{ status: 'ok' }] }),
      });
    global.fetch = fetchMock as unknown as typeof fetch;

    const send = sendTicketRaisedNotification(TICKET);
    await jest.advanceTimersByTimeAsync(1000);
    await send;

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('gives up after the retry budget is exhausted', async () => {
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'chef-1', records: [expoToken('ExponentPushToken[chef-phone]')] },
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue(
      'ExponentPushToken[chef-phone]',
    );
    mockGetMessaging.mockReturnValue({ sendEach: jest.fn() } as never);
    const fetchMock = jest.fn().mockResolvedValue({
      json: () =>
        Promise.resolve({
          data: [{ status: 'error', details: {} }],
        }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const send = sendTicketRaisedNotification(TICKET);
    await jest.advanceTimersByTimeAsync(8000);
    await send;

    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('gives up on retryable FCM errors once the budget is exhausted', async () => {
    const order = makeOrder();
    mockGetTokenRecordsByUid.mockResolvedValue([webToken('token-a')]);
    mockGetActiveSessionFcmToken.mockResolvedValue('token-a');
    const sendEach = jest.fn().mockResolvedValue({
      responses: [{ success: false, error: { code: 'messaging/unavailable' } }],
    });
    mockGetMessaging.mockReturnValue({ sendEach } as never);

    const send = sendOrderCompletedNotification(order);
    await jest.advanceTimersByTimeAsync(8000);
    await send;

    expect(sendEach).toHaveBeenCalledTimes(4);
  });
});

describe('sendTicketResolvedNotification', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = originalFetch;
    mockGetActiveSessionFcmToken.mockResolvedValue(null);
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
    const messages = sendEach.mock.calls[0][0] as Array<SentMessage>;
    expect(messages.map((message) => message.token)).toStrictEqual([
      'user-token-2',
    ]);
    for (const message of messages) {
      expect(message.data.title).toBe('Ticket marked as resolved');
      expect(message.data.body).toBe(
        '“AC leaking” was resolved by the canteen team.',
      );
      expect(message.data.type).toBe('ticket-resolved');
      expect(message.data.ticketId).toBe('TKT-123456');
      expect(message.data.ticketTitle).toBe('AC leaking');
      expect(message.data.location).toBe('Block B / Room 204');
      expect(message.data.category).toBe('electrician');
      expect(message.data.tag).toBe('ticket-TKT-123456-resolved');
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

  it('delivers via Expo push to a legacy (expo) reporter token when it is the active target', async () => {
    mockGetTokenRecordsByUid.mockResolvedValue([
      expoToken('ExponentPushToken[user-phone]'),
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue(
      'ExponentPushToken[user-phone]',
    );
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
        title: 'Ticket marked as resolved',
        body: '“AC leaking” was resolved by the canteen team.',
        data: expect.objectContaining({
          type: 'ticket-resolved',
          ticketTitle: 'AC leaking',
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

  it('falls back to the newest registered token when no active session token is set (fail-open)', async () => {
    mockGetTokenRecordsByUid.mockResolvedValue([
      webToken('user-web-1', '2026-08-24T03:00:00.000Z'),
      fcmToken('user-android', '2026-08-25T03:00:00.000Z'),
      webToken('user-web-2', '2026-08-28T03:00:00.000Z'),
    ]);
    const sendEach = jest.fn().mockResolvedValue({
      responses: [{ success: true, error: undefined }],
    });
    mockGetMessaging.mockReturnValue({ sendEach } as never);
    global.fetch = jest.fn() as unknown as typeof fetch;

    await sendTicketResolvedNotification(TICKET);

    const messages = sendEach.mock.calls[0]![0] as Array<{ token: string }>;
    expect(messages).toHaveLength(1);
    expect(messages[0]!.token).toBe('user-web-2');
  });
});

describe('notificationService.sendOrderCancelledNotification', () => {
  let mockSendEach: jest.Mock;

  function cancelledOrder(overrides: Record<string, unknown> = {}) {
    return makeOrder({
      status: 'Cancelled',
      cancelledAt: '2026-08-29T03:00:00.000Z',
      ...overrides,
    });
  }

  beforeEach(() => {
    jest.clearAllMocks();
    mockSendEach = jest.fn().mockResolvedValue({
      responses: [{ success: true }],
    });
    mockGetMessaging.mockReturnValue({
      sendEach: mockSendEach,
    } as never);
    mockGetActiveSessionFcmToken.mockResolvedValue(null);
  });

  describe('when the customer cancelled', () => {
    beforeEach(() => {
      mockGetChefUserRecords.mockResolvedValue([
        { uid: 'chef-1', records: [webToken('chef-token-a')] },
      ]);
      mockGetActiveSessionFcmToken.mockResolvedValue('chef-token-a');
    });

    it('tells the Chef who cancelled, what, and for how much', async () => {
      await sendOrderCancelledNotification(
        cancelledOrder({
          cancelledBy: 'user',
          userName: 'Alice',
          userPhone: '9876543210',
        }),
      );

      expect(mockGetChefUserRecords).toHaveBeenCalled();
      const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
      expect(messages).toHaveLength(1);
      expect(messages[0]!.token).toBe('chef-token-a');
      expect(messages[0]!.data.title).toBe('Order cancelled');
      expect(messages[0]!.data.body).toBe(
        'Alice cancelled the order: Idli (₹60.00)',
      );
      expect(messages[0]!.data.orderId).toBe('ORD-1234');
      expect(messages[0]!.data.cancelledBy).toBe('user');
      expect(messages[0]!.data.username).toBe('Alice');
      expect(messages[0]!.data.total).toBe('6000');
    });

    it('falls back to "Customer" when the order has no name', async () => {
      await sendOrderCancelledNotification(
        cancelledOrder({ cancelledBy: 'user' }),
      );

      const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
      expect(messages[0]!.data.body).toBe(
        'Customer cancelled the order: Idli (₹60.00)',
      );
      expect(messages[0]!.data.username).toBe('Customer');
    });

    it('tags the push separately from the placed, accepted and done notifications', async () => {
      await sendOrderCancelledNotification(
        cancelledOrder({ cancelledBy: 'user' }),
      );

      const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
      expect(messages[0]!.data.tag).toBe('order-ORD-1234-cancelled');
    });

    it('never notifies the customer about their own cancellation', async () => {
      await sendOrderCancelledNotification(
        cancelledOrder({ cancelledBy: 'user' }),
      );

      expect(mockGetTokenRecordsByUid).not.toHaveBeenCalled();
    });

    it('sends one push per Chef even when several are registered', async () => {
      mockGetChefUserRecords.mockResolvedValue([
        { uid: 'chef-1', records: [webToken('chef-token-a')] },
        { uid: 'chef-2', records: [webToken('chef-token-b')] },
      ]);
      mockGetActiveSessionFcmToken.mockImplementation(
        async (uid: string) => `${uid}-token`,
      );

      await sendOrderCancelledNotification(
        cancelledOrder({ cancelledBy: 'user' }),
      );

      const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
      expect(messages.map((message) => message.token)).toStrictEqual([
        'chef-1-token',
        'chef-2-token',
      ]);
    });

    it('sends nothing but warns loudly when no Chef profiles exist', async () => {
      const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();
      mockGetChefUserRecords.mockResolvedValue([]);

      await sendOrderCancelledNotification(
        cancelledOrder({ cancelledBy: 'user' }),
      );

      expect(mockSendEach).not.toHaveBeenCalled();
      expect(consoleWarn).toHaveBeenCalledWith(
        expect.stringContaining(
          'cancellation SKIPPED tag=order-ORD-1234-cancelled audience=chefs',
        ),
      );
      consoleWarn.mockRestore();
    });

    it('skips a Chef whose only target is a legacy Expo token', async () => {
      mockGetChefUserRecords.mockResolvedValue([
        { uid: 'chef-1', records: [expoToken('ExponentPushToken[chef]')] },
      ]);
      mockGetActiveSessionFcmToken.mockResolvedValue('ExponentPushToken[chef]');

      await sendOrderCancelledNotification(
        cancelledOrder({ cancelledBy: 'user' }),
      );

      expect(mockSendEach).not.toHaveBeenCalled();
    });

    it('never throws to the caller on delivery failure', async () => {
      mockSendEach.mockRejectedValue(new Error('fcm unavailable'));

      await expect(
        sendOrderCancelledNotification(cancelledOrder({ cancelledBy: 'user' })),
      ).resolves.toBeUndefined();
    });
  });

  describe('when the Chef cancelled', () => {
    beforeEach(() => {
      mockGetTokenRecordsByUid.mockResolvedValue([webToken('user-token-a')]);
      mockGetActiveSessionFcmToken.mockResolvedValue('user-token-a');
    });

    it('tells the customer the order was cancelled and the refund credited', async () => {
      await sendOrderCancelledNotification(
        cancelledOrder({ cancelledBy: 'chef', userName: 'Alice' }),
      );

      expect(mockGetTokenRecordsByUid).toHaveBeenCalledWith('user-1');
      const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
      expect(messages).toHaveLength(1);
      expect(messages[0]!.token).toBe('user-token-a');
      expect(messages[0]!.data.title).toBe('Order cancelled');
      expect(messages[0]!.data.body).toBe(
        'ORD-1234 · ₹60.00 will be refunded in 5–10 working days.',
      );
      expect(messages[0]!.data.orderId).toBe('ORD-1234');
      expect(messages[0]!.data.cancelledBy).toBe('chef');
      expect(messages[0]!.data.tag).toBe('order-ORD-1234-cancelled');
    });

    it('never names the Chef in the customer-facing copy', async () => {
      await sendOrderCancelledNotification(
        cancelledOrder({ cancelledBy: 'chef', userName: 'Alice' }),
      );

      const messages = mockSendEach.mock.calls[0]![0] as Array<SentMessage>;
      expect(messages[0]!.data.body).not.toContain('Alice');
      expect(messages[0]!.data.username).toBeUndefined();
    });

    it('never notifies the Chef about the Chef own cancellation', async () => {
      await sendOrderCancelledNotification(
        cancelledOrder({ cancelledBy: 'chef' }),
      );

      expect(mockGetChefUserRecords).not.toHaveBeenCalled();
    });

    it('sends nothing but warns loudly when the customer has no tokens at all', async () => {
      const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();
      mockGetTokenRecordsByUid.mockResolvedValue([]);
      mockGetActiveSessionFcmToken.mockResolvedValue(null);

      await sendOrderCancelledNotification(
        cancelledOrder({ cancelledBy: 'chef' }),
      );

      expect(mockGetTokenRecordsByUid).toHaveBeenCalledWith('user-1');
      expect(mockSendEach).not.toHaveBeenCalled();
      expect(consoleWarn).toHaveBeenCalledWith(
        expect.stringContaining(
          'cancellation SKIPPED tag=order-ORD-1234-cancelled audience=customer',
        ),
      );
      consoleWarn.mockRestore();
    });

    it('never throws to the caller on delivery failure', async () => {
      mockSendEach.mockRejectedValue(new Error('fcm unavailable'));

      await expect(
        sendOrderCancelledNotification(cancelledOrder({ cancelledBy: 'chef' })),
      ).resolves.toBeUndefined();
    });
  });

  it('warns when a Chef profile exists but has no push token', async () => {
    const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();
    mockGetChefUserRecords.mockResolvedValue([{ uid: 'chef-1', records: [] }]);
    mockGetActiveSessionFcmToken.mockResolvedValue(null);

    await sendOrderCancelledNotification(
      cancelledOrder({ cancelledBy: 'user' }),
    );

    expect(mockSendEach).not.toHaveBeenCalled();
    expect(consoleWarn).toHaveBeenCalledWith(
      expect.stringContaining('1 Chef profile(s), 0 deliverable token(s)'),
    );
    consoleWarn.mockRestore();
  });

  it('defaults to notifying the Chef when the actor is missing', async () => {
    mockGetChefUserRecords.mockResolvedValue([
      { uid: 'chef-1', records: [webToken('chef-token-a')] },
    ]);
    mockGetActiveSessionFcmToken.mockResolvedValue('chef-token-a');

    await sendOrderCancelledNotification(cancelledOrder());

    expect(mockGetChefUserRecords).toHaveBeenCalled();
    expect(mockGetTokenRecordsByUid).not.toHaveBeenCalled();
    expect(mockSendEach).toHaveBeenCalledTimes(1);
  });
});
