jest.mock('firebase-functions/v2/https', () => {
  const apiOptions: unknown[] = [];
  const apiHandlers: unknown[] = [];
  return {
    onRequest: jest.fn((options: unknown, handler: unknown) => {
      apiOptions.push(options);
      apiHandlers.push(handler);
      return { options, handler };
    }),
    getCapturedApiOptions: () => apiOptions,
    getCapturedApiHandlers: () => apiHandlers,
  };
});
jest.mock('firebase-functions/v2/scheduler', () => {
  const handlers: unknown[] = [];
  return {
    onSchedule: jest.fn((config: unknown, handler: unknown) => {
      handlers.push(handler);
      return { config, handler };
    }),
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
  defineSecret: jest.fn((name: string) => ({ key: name })),
}));
jest.mock('./services/ticketService', () => ({
  purgeResolvedTickets: jest.fn().mockResolvedValue(0),
}));
jest.mock('./services/cleanupService', () => ({
  purgeExpiredDoneOrders: jest.fn().mockResolvedValue(0),
}));
jest.mock('./services/refundService', () => ({
  retryPendingRefunds: jest.fn().mockResolvedValue(0),
}));
jest.mock('./app', () => ({ createApp: jest.fn() }));
jest.mock('./models/ticketModel', () => ({
  claimTicketNotification: jest.fn(),
}));
jest.mock('./services/notificationService', () => ({
  sendTicketRaisedNotification: jest.fn(),
}));
jest.mock('./services/orderAutoCancelTask', () => ({
  handleChefOrderReminderTask: jest.fn(),
  handleAutoCancelTask: jest.fn(),
  verifyTaskToken: jest.fn(),
}));

import { claimTicketNotification } from './models/ticketModel';
import { purgeExpiredDoneOrders } from './services/cleanupService';
import { retryPendingRefunds as runRefundSweep } from './services/refundService';
import {
  API_SECRET_NAMES,
  api,
  autoCancelOrderTask,
  cleanupExpiredDoneOrders,
  cleanupResolvedTickets,
  onTicketCreated,
  retryPendingRefunds,
} from './functions';
import {
  handleChefOrderReminderTask,
  handleAutoCancelTask,
  verifyTaskToken,
} from './services/orderAutoCancelTask';
import { sendTicketRaisedNotification } from './services/notificationService';
import { purgeResolvedTickets } from './services/ticketService';
import { createApp } from './app';
import { FIREBASE_WEB_API_KEY_VAR, LOGIN_PRIVATE_KEY_VAR } from './config/env';
import type { TicketDocument } from './types/ticket';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const firestoreMock = require('firebase-functions/v2/firestore');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const schedulerMock = require('firebase-functions/v2/scheduler');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const httpsMock = require('firebase-functions/v2/https');
const mockClaim = jest.mocked(claimTicketNotification);
const mockSendTicketNotification = jest.mocked(sendTicketRaisedNotification);
const mockPurgeExpiredDoneOrders = jest.mocked(purgeExpiredDoneOrders);
const mockRetryPendingRefunds = jest.mocked(runRefundSweep);
const mockPurgeResolvedTickets = jest.mocked(purgeResolvedTickets);
const mockCreateApp = jest.mocked(createApp);
const mockHandleAutoCancelTask = jest.mocked(handleAutoCancelTask);
const mockHandleChefOrderReminderTask = jest.mocked(
  handleChefOrderReminderTask,
);
const mockVerifyTaskToken = jest.mocked(verifyTaskToken);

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

describe('api function secrets', () => {
  function apiOptions(): { secrets?: Array<{ key: string }> } {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const httpsMock = require('firebase-functions/v2/https');
    const options = httpsMock.getCapturedApiOptions() as Array<{
      secrets?: Array<{ key: string }>;
    }>;
    return options[0]!;
  }

  it('injects every secret the encrypted-login flow needs', () => {
    const injected =
      apiOptions()
        .secrets?.map((secret) => secret.key)
        .sort() ?? [];
    expect(injected).toEqual([...API_SECRET_NAMES].sort());
  });

  it('keeps the login env vars wired to the api handler', () => {
    const defineSecretMock = jest.requireMock('firebase-functions/params')
      .defineSecret as jest.Mock;
    expect(defineSecretMock).toHaveBeenCalledWith(LOGIN_PRIVATE_KEY_VAR);
    expect(defineSecretMock).toHaveBeenCalledWith(FIREBASE_WEB_API_KEY_VAR);
  });
});

describe('functions exports', () => {
  beforeEach(() => {
    mockClaim.mockReset();
    mockSendTicketNotification.mockReset();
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

  describe('cleanupExpiredDoneOrders (nightly order purge)', () => {
    function triggerHandler(): () => Promise<void> {
      return (
        cleanupExpiredDoneOrders as unknown as {
          handler: () => Promise<void>;
        }
      ).handler;
    }

    it('is registered as a scheduler trigger', () => {
      expect(cleanupExpiredDoneOrders).toBeDefined();
    });

    it('runs nightly at 10:00 PM IST', () => {
      expect(cleanupExpiredDoneOrders).toMatchObject({
        config: { schedule: '0 22 * * *', timeZone: 'Asia/Kolkata' },
      });
    });

    it('purges the expired Done orders when it runs', async () => {
      mockPurgeExpiredDoneOrders.mockReset();
      mockPurgeExpiredDoneOrders.mockResolvedValue(3);

      await triggerHandler()();

      expect(mockPurgeExpiredDoneOrders).toHaveBeenCalledTimes(1);
    });
  });

  describe('retryPendingRefunds (016 refund sweep)', () => {
    function refundHandler(): () => Promise<void> {
      return (
        retryPendingRefunds as unknown as { handler: () => Promise<void> }
      ).handler;
    }

    it('is registered as a scheduler trigger', () => {
      expect(retryPendingRefunds).toBeDefined();
    });

    it('runs every 15 minutes in IST with the Razorpay secrets bound', () => {
      expect(retryPendingRefunds).toMatchObject({
        config: {
          schedule: 'every 15 minutes',
          timeZone: 'Asia/Kolkata',
          secrets: [{ key: 'RAZORPAY_KEY_ID' }, { key: 'RAZORPAY_KEY_SECRET' }],
        },
      });
    });

    it('sweeps the queued refunds when it runs', async () => {
      mockRetryPendingRefunds.mockReset();

      await refundHandler()();

      expect(mockRetryPendingRefunds).toHaveBeenCalledTimes(1);
    });
  });

  describe('api request handler', () => {
    function apiHandler(): (req: unknown, res: unknown) => void {
      const handlers = httpsMock.getCapturedApiHandlers() as Array<
        (req: unknown, res: unknown) => void
      >;
      return handlers[0]!;
    }

    beforeEach(() => {
      mockCreateApp.mockReset();
    });

    it('bootstraps the app once and reuses it across requests', () => {
      const expressApp = jest.fn();
      mockCreateApp.mockReturnValue(expressApp as never);
      const handler = apiHandler();

      expect(api).toBeDefined();
      handler({}, {});
      handler({}, {});

      expect(mockCreateApp).toHaveBeenCalledTimes(1);
      expect(expressApp).toHaveBeenCalledTimes(2);
    });
  });

  describe('autoCancelOrderTask (15-minute auto-cancel HTTP target)', () => {
    function taskHandler(): (req: unknown, res: unknown) => Promise<void> {
      const handlers = httpsMock.getCapturedApiHandlers() as Array<
        (req: unknown, res: unknown) => Promise<void>
      >;
      return handlers[handlers.length - 1]!;
    }

    function mockRes() {
      return {
        json: jest.fn(),
        send: jest.fn(),
        status: jest.fn(),
      };
    }

    beforeEach(() => {
      mockHandleAutoCancelTask.mockReset();
      mockHandleChefOrderReminderTask.mockReset();
      mockVerifyTaskToken.mockReset();
      mockVerifyTaskToken.mockResolvedValue(true);
    });

    it('is registered as an onRequest with the Razorpay secrets', () => {
      expect(autoCancelOrderTask).toBeDefined();
      expect(autoCancelOrderTask).toMatchObject({
        options: {
          secrets: [{ key: 'RAZORPAY_KEY_ID' }, { key: 'RAZORPAY_KEY_SECRET' }],
        },
      });
    });

    it('forwards the request body to the auto-cancel handler', async () => {
      mockHandleAutoCancelTask.mockResolvedValue(undefined);
      const res = mockRes();

      await taskHandler()(
        {
          body: { orderId: 'ord_123' },
          headers: { authorization: 'Bearer ok' },
        },
        res,
      );

      expect(mockVerifyTaskToken).toHaveBeenCalledWith('Bearer ok');
      expect(mockHandleAutoCancelTask).toHaveBeenCalledWith({
        orderId: 'ord_123',
      });
      expect(res.json).toHaveBeenCalledWith({ status: 'ok' });
    });

    it('forwards chef reminder tasks to the reminder handler', async () => {
      mockHandleChefOrderReminderTask.mockResolvedValue(undefined);
      const res = mockRes();

      await taskHandler()(
        {
          body: { orderId: 'ord_123', taskType: 'chef-reminder' },
          headers: { authorization: 'Bearer ok' },
        },
        res,
      );

      expect(mockHandleChefOrderReminderTask).toHaveBeenCalledWith({
        orderId: 'ord_123',
        taskType: 'chef-reminder',
      });
      expect(mockHandleAutoCancelTask).not.toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith({ status: 'ok' });
    });

    it('answers 401 and skips the handler when the token is invalid', async () => {
      mockVerifyTaskToken.mockResolvedValue(false);
      const res = mockRes();
      res.status.mockReturnValue(res);

      await taskHandler()(
        {
          body: { orderId: 'ord_123' },
          headers: { authorization: 'Bearer bad' },
        },
        res,
      );

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'unauthorized' });
      expect(mockHandleAutoCancelTask).not.toHaveBeenCalled();
    });

    it('answers 500 when the auto-cancel handler throws', async () => {
      mockHandleAutoCancelTask.mockRejectedValue(new Error('boom'));
      const res = mockRes();
      res.status.mockReturnValue(res);

      await taskHandler()(
        {
          body: { orderId: 'ord_123' },
          headers: { authorization: 'Bearer ok' },
        },
        res,
      );

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ error: 'internal' });
    });
  });

  describe('cleanupResolvedTickets (nightly ticket purge)', () => {
    it('purges the resolved tickets when it runs', async () => {
      mockPurgeResolvedTickets.mockClear();
      mockPurgeExpiredDoneOrders.mockClear();
      const handlers = schedulerMock.getCapturedHandlers() as Array<
        () => Promise<void>
      >;
      const handler = (
        cleanupResolvedTickets as unknown as { handler: () => Promise<void> }
      ).handler;
      expect(handlers).toContain(handler);
      expect(cleanupResolvedTickets).toBeDefined();
      expect(cleanupResolvedTickets).toMatchObject({
        config: { schedule: '0 22 * * *', timeZone: 'Asia/Kolkata' },
      });

      await handler();

      expect(mockPurgeResolvedTickets).toHaveBeenCalledTimes(1);
      expect(mockPurgeExpiredDoneOrders).not.toHaveBeenCalled();
    });
  });
});
