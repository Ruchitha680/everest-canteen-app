jest.mock('firebase-functions/v2/https', () => ({
  onRequest: jest.fn(() => 'api-stub'),
}));
jest.mock('firebase-functions/v2/scheduler', () => {
  let capturedConfig: unknown;
  let capturedHandler: unknown;
  return {
    onSchedule: jest.fn((config: unknown, handler: unknown) => {
      capturedConfig = config;
      capturedHandler = handler;
      return { config, handler };
    }),
    getCapturedConfig: () => capturedConfig,
    getCapturedHandler: () => capturedHandler,
  };
});
jest.mock('firebase-functions/params', () => ({
  defineSecret: jest.fn(() => 'secret-stub'),
}));
jest.mock('./services/cleanupService', () => ({
  cleanupDoneOrders: jest.fn().mockResolvedValue({ deleted: 0 }),
}));

import { cleanupDoneOrders } from './services/cleanupService';
import { scheduledCleanup } from './functions';

// Access the captured config/handler from the mock factory
// eslint-disable-next-line @typescript-eslint/no-require-imports
const schedulerMock = require('firebase-functions/v2/scheduler');
const mockCleanup = jest.mocked(cleanupDoneOrders);

describe('functions exports', () => {
  beforeEach(() => {
    mockCleanup.mockClear();
  });

  it('exports scheduledCleanup configured with 10:00 PM IST cron', () => {
    expect(scheduledCleanup).toBeDefined();

    const config = schedulerMock.getCapturedConfig();
    expect(config).toMatchObject({
      schedule: '30 16 * * *',
      timeZone: 'Asia/Kolkata',
    });
  });

  it('scheduledCleanup calls cleanupDoneOrders and logs the result', async () => {
    mockCleanup.mockResolvedValueOnce({ deleted: 5 });
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    const handler = schedulerMock.getCapturedHandler() as () => Promise<void>;
    await handler();

    expect(mockCleanup).toHaveBeenCalledTimes(1);
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('5 orders deleted'),
    );
    consoleSpy.mockRestore();
  });

  it('scheduledCleanup handles cleanup errors gracefully', async () => {
    mockCleanup.mockRejectedValueOnce(new Error('Firestore unavailable'));
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    const handler = schedulerMock.getCapturedHandler() as () => Promise<void>;
    await expect(handler()).resolves.not.toThrow();
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('Cleanup failed'),
      expect.any(Error),
    );
    consoleSpy.mockRestore();
  });
});
