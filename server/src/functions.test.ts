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
jest.mock('firebase-functions/v2/firestore', () => {
  const captures: Array<{
    documentPath: string;
    handler: unknown;
    database?: string;
  }> = [];
  return {
    onDocumentCreated: jest.fn(
      (
        documentOrOpts: string | { document: string; database?: string },
        handler: unknown,
      ) => {
        const isOpts = typeof documentOrOpts === 'object';
        const captured = {
          documentPath: isOpts ? documentOrOpts.document : documentOrOpts,
          handler,
          database: isOpts ? documentOrOpts.database : undefined,
        };
        captures.push(captured);
        return captured;
      },
    ),
    getCaptured: () => captures,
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
jest.mock('./models/ticketModel', () => ({
  claimTicketNotification: jest.fn(),
}));
jest.mock('./services/notificationService', () => ({
  sendTicketRaisedNotification: jest.fn(),
}));

import { cleanupDoneOrders } from './services/cleanupService';
import { claimTicketNotification } from './models/ticketModel';
import { scheduledCleanup, onTicketCreated } from './functions';
import { sendTicketRaisedNotification } from './services/notificationService';
import type { TicketDocument } from './types/ticket';

// Access the captured config/handler from the mock factory
// eslint-disable-next-line @typescript-eslint/no-require-imports
const schedulerMock = require('firebase-functions/v2/scheduler');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const firestoreMock = require('firebase-functions/v2/firestore');
const mockCleanup = jest.mocked(cleanupDoneOrders);
const mockClaim = jest.mocked(claimTicketNotification);
const mockSendTicketNotification = jest.mocked(sendTicketRaisedNotification);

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

describe('functions exports', () => {
  beforeEach(() => {
    mockCleanup.mockClear();
    mockClaim.mockReset();
    mockSendTicketNotification.mockReset();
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
    await handlers[0]!();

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
    await expect(handlers[0]!()).resolves.not.toThrow();
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('Cleanup failed'),
      expect.any(Error),
    );
    consoleSpy.mockRestore();
  });

  describe('onTicketCreated', () => {
    function triggerHandler(): (event: {
      data?: { data: () => TicketDocument };
    }) => Promise<void> {
      const captures = firestoreMock.getCaptured() as Array<{
        documentPath: string;
        handler: (event: unknown) => Promise<void>;
      }>;
      const last = captures[captures.length - 1]!;
      return last.handler;
    }

    it('is configured as an onCreate trigger on tickets/{ticketId}', () => {
      expect(onTicketCreated).toBeDefined();
      const captures = firestoreMock.getCaptured() as Array<{
        documentPath: string;
        database?: string;
      }>;
      const last = captures[captures.length - 1]!;
      expect(last.documentPath).toBe('tickets/{ticketId}');
      expect(last.database).toBe('canteen');
    });

    it('sends a notification for a User-raised ticket', async () => {
      mockClaim.mockResolvedValue(true);
      const handler = triggerHandler();

      await handler({ data: { data: () => TICKET } });

      expect(mockClaim).toHaveBeenCalledWith('TKT-123456');
      expect(mockSendTicketNotification).toHaveBeenCalledTimes(1);
      expect(mockSendTicketNotification).toHaveBeenCalledWith(TICKET);
    });

    it('skips Chef-raised tickets so the Chef never self-notifies', async () => {
      const handler = triggerHandler();

      await handler({
        data: { data: () => ({ ...TICKET, raisedByRole: 'chef' as const }) },
      });

      expect(mockClaim).not.toHaveBeenCalled();
      expect(mockSendTicketNotification).not.toHaveBeenCalled();
    });

    it('does not send again when the claim is already taken', async () => {
      mockClaim.mockResolvedValue(false);
      const handler = triggerHandler();

      await handler({ data: { data: () => TICKET } });

      expect(mockClaim).toHaveBeenCalledWith('TKT-123456');
      expect(mockSendTicketNotification).not.toHaveBeenCalled();
    });

    it('swallows a send failure so a duplicate trigger never corrupts the ticket', async () => {
      mockClaim.mockResolvedValue(true);
      mockSendTicketNotification.mockRejectedValueOnce(
        new Error('messaging/unavailable'),
      );
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      const handler = triggerHandler();

      await expect(
        handler({ data: { data: () => TICKET } }),
      ).resolves.not.toThrow();
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('onTicketCreated: failed'),
        expect.any(Error),
      );
      consoleSpy.mockRestore();
    });
  });
});
