import { OAuth2Client } from 'google-auth-library';
import { logger } from '../utils/logger';
import { verifyTaskToken } from './orderAutoCancelTask';

jest.mock('../models/orderModel', () => ({
  findOrderByOrderId: jest.fn(),
  transitionOrderToCancelled: jest.fn(),
}));
jest.mock('./ordersEvents', () => ({ emitOrdersChange: jest.fn() }));
jest.mock('./refundService', () => ({ requestRefundForOrder: jest.fn() }));
jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn() }));

const MockOAuth2Client = jest.mocked(OAuth2Client);
const mockLogger = jest.mocked(logger);
const verifyIdToken = jest.fn();

const SERVICE_ACCOUNT = 'tasks@example.iam.gserviceaccount.com';
const TASK_URL = 'https://example.com/autoCancelOrderTask';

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
