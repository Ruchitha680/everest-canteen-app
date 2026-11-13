import { OAuth2Client } from 'google-auth-library';
import {
  claimChefOrderReminder,
  findOrderByOrderId,
} from '../models/orderModel';
import { logger } from '../utils/logger';
import { sendOrderAcceptanceReminderToChefs } from './notificationService';
import {
  handleChefOrderReminderTask,
  verifyTaskToken,
} from './orderAutoCancelTask';

jest.mock('../models/orderModel', () => ({
  claimChefOrderReminder: jest.fn(),
  findOrderByOrderId: jest.fn(),
  transitionOrderToCancelled: jest.fn(),
}));
jest.mock('./ordersEvents', () => ({ emitOrdersChange: jest.fn() }));
jest.mock('./refundService', () => ({ requestRefundForOrder: jest.fn() }));
jest.mock('./notificationService', () => ({
  sendOrderAcceptanceReminderToChefs: jest.fn(),
}));
jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn() }));

const MockOAuth2Client = jest.mocked(OAuth2Client);
const mockClaimChefOrderReminder = jest.mocked(claimChefOrderReminder);
const mockFindOrderByOrderId = jest.mocked(findOrderByOrderId);
const mockLogger = jest.mocked(logger);
const mockSendReminder = jest.mocked(sendOrderAcceptanceReminderToChefs);
const verifyIdToken = jest.fn();

const SERVICE_ACCOUNT = 'tasks@example.iam.gserviceaccount.com';
const TASK_URL = 'https://example.com/autoCancelOrderTask';

describe('handleChefOrderReminderTask', () => {
  const order = {
    orderId: 'ORD-1234',
    uid: 'user-1',
    userName: 'Alice',
    status: 'Confirmed' as const,
    createdAt: new Date(Date.now() - 11 * 60 * 1000).toISOString(),
    items: [],
    amountPaise: 2000,
    currency: 'INR' as const,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockFindOrderByOrderId.mockResolvedValue({ id: 'doc-1', data: order });
    mockClaimChefOrderReminder.mockResolvedValue('claimed');
  });

  it('notifies chefs for a still-confirmed order after ten minutes', async () => {
    await handleChefOrderReminderTask({ orderId: 'ORD-1234' });

    expect(mockClaimChefOrderReminder).toHaveBeenCalledWith('ORD-1234');
    expect(mockSendReminder).toHaveBeenCalledWith(order);
  });

  it.each(['Accepted', 'Cancelled'] as const)(
    'skips a %s order',
    async (status) => {
      mockFindOrderByOrderId.mockResolvedValue({
        id: 'doc-1',
        data: { ...order, status },
      });

      await handleChefOrderReminderTask({ orderId: 'ORD-1234' });

      expect(mockClaimChefOrderReminder).not.toHaveBeenCalled();
      expect(mockSendReminder).not.toHaveBeenCalled();
    },
  );

  it('skips when the task runs before the ten-minute deadline', async () => {
    mockFindOrderByOrderId.mockResolvedValue({
      id: 'doc-1',
      data: { ...order, createdAt: new Date().toISOString() },
    });

    await handleChefOrderReminderTask({ orderId: 'ORD-1234' });

    expect(mockClaimChefOrderReminder).not.toHaveBeenCalled();
    expect(mockSendReminder).not.toHaveBeenCalled();
  });

  it('skips a reminder already claimed by an earlier task delivery', async () => {
    mockClaimChefOrderReminder.mockResolvedValue('not-eligible');

    await handleChefOrderReminderTask({ orderId: 'ORD-1234' });

    expect(mockSendReminder).not.toHaveBeenCalled();
  });
});

describe('verifyTaskToken', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.CLOUD_TASKS_SERVICE_ACCOUNT = SERVICE_ACCOUNT;
    process.env.AUTO_CANCEL_TASK_URL = TASK_URL;
    MockOAuth2Client.mockImplementation(
      () => ({ verifyIdToken }) as unknown as OAuth2Client,
    );
  });

  afterAll(() => {
    delete process.env.CLOUD_TASKS_SERVICE_ACCOUNT;
    delete process.env.AUTO_CANCEL_TASK_URL;
  });

  it('rejects a request with no Authorization header', async () => {
    await expect(verifyTaskToken(undefined)).resolves.toBe(false);
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it('rejects a non-Bearer Authorization header', async () => {
    await expect(verifyTaskToken('Basic abc')).resolves.toBe(false);
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it('rejects when task config is missing', async () => {
    delete process.env.AUTO_CANCEL_TASK_URL;

    await expect(verifyTaskToken('Bearer token')).resolves.toBe(false);
    expect(verifyIdToken).not.toHaveBeenCalled();
    expect(mockLogger.error).toHaveBeenCalled();
  });

  it('rejects when the token fails verification', async () => {
    verifyIdToken.mockRejectedValue(new Error('bad signature'));

    await expect(verifyTaskToken('Bearer token')).resolves.toBe(false);
    expect(mockLogger.warn).toHaveBeenCalled();
  });

  it('rejects a valid token from an unexpected service account', async () => {
    verifyIdToken.mockResolvedValue({
      getPayload: () => ({ email: 'other@example.iam.gserviceaccount.com' }),
    });

    await expect(verifyTaskToken('Bearer token')).resolves.toBe(false);
  });

  it('accepts a valid token from the expected service account', async () => {
    verifyIdToken.mockResolvedValue({
      getPayload: () => ({ email: SERVICE_ACCOUNT }),
    });

    await expect(verifyTaskToken('Bearer token')).resolves.toBe(true);
    expect(verifyIdToken).toHaveBeenCalledWith({
      idToken: 'token',
      audience: TASK_URL,
    });
  });
});
