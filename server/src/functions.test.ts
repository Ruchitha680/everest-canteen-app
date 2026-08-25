jest.mock('firebase-functions/v2/https', () => ({
  onRequest: jest.fn(() => 'api-stub'),
}));
jest.mock('firebase-functions/v2/scheduler', () => {
  const configs: unknown[] = [];
  const handlers: unknown[] = [];
  return {
    onSchedule: jest.fn((config: unknown, handler: unknown) => {
      configs.push(config);
      handlers.push(handler);
      return { config, handler };
    }),
    getCapturedConfigs: () => configs,
    getCapturedHandlers: () => handlers,
  };
});
jest.mock('firebase-functions/params', () => ({
  defineSecret: jest.fn(() => 'secret-stub'),
}));
jest.mock('./services/cleanupService', () => ({
  cleanupDoneOrders: jest.fn().mockResolvedValue({ deleted: 0 }),
}));
jest.mock('./services/ticketService', () => ({
  purgeResolvedTickets: jest.fn().mockResolvedValue(0),
}));

import { cleanupDoneOrders } from './services/cleanupService';
import { scheduledCleanup, cleanupResolvedTickets } from './functions';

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

    const configs = schedulerMock.getCapturedConfigs() as Array<
      Record<string, unknown>
    >;
    expect(configs[0]).toMatchObject({
      schedule: '30 16 * * *',
      timeZone: 'Asia/Kolkata',
    });
  });

  it('scheduledCleanup calls cleanupDoneOrders and logs the result', async () => {
    mockCleanup.mockResolvedValueOnce({ deleted: 5 });
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    const handlers = schedulerMock.getCapturedHandlers() as Array<
      () => Promise<void>
    >;
    await handlers[0]();

    expect(mockCleanup).toHaveBeenCalledTimes(1);
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('5 orders deleted'),
    );
    consoleSpy.mockRestore();
  });

  it('scheduledCleanup handles cleanup errors gracefully', async () => {
    mockCleanup.mockRejectedValueOnce(new Error('Firestore unavailable'));
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    const handlers = schedulerMock.getCapturedHandlers() as Array<
      () => Promise<void>
    >;
    await expect(handlers[0]()).resolves.not.toThrow();
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('Cleanup failed'),
      expect.any(Error),
    );
    consoleSpy.mockRestore();
  });
});
