import express, { type Express } from 'express';
import request from 'supertest';

import { errorHandler } from '../middleware/errorHandler';
import type { TicketDocument } from '../types/ticket';
import {
  TicketAccessDeniedError,
  TicketNotFoundError,
  TicketStateConflictError,
  TicketValidationError,
  deleteOwnTicket,
  editOwnTicket,
  getTicketDetails,
  listTicketsForViewer,
  purgeResolvedTickets,
  reportTicket,
  resolveTicketAsChef,
  resolveTicketMemberContacts,
} from '../services/ticketService';
import { writeSseStream } from '../utils/sse';
import { emitTicketsChange } from '../services/ticketsEvents';
import {
  resolveNamesController,
  ticketsCleanupController,
  ticketsCreateController,
  ticketsDeleteController,
  ticketsGetController,
  ticketsListController,
  ticketsResolveController,
  ticketsStreamHandler,
  ticketsUpdateController,
} from './ticketsController';

jest.mock('../services/ticketService', () => ({
  reportTicket: jest.fn(),
  listTicketsForViewer: jest.fn(),
  getTicketDetails: jest.fn(),
  editOwnTicket: jest.fn(),
  deleteOwnTicket: jest.fn(),
  resolveTicketAsChef: jest.fn(),
  resolveTicketMemberContacts: jest.fn(),
  purgeResolvedTickets: jest.fn(),
  TicketValidationError: class TicketValidationError extends Error {},
  TicketNotFoundError: class TicketNotFoundError extends Error {},
  TicketAccessDeniedError: class TicketAccessDeniedError extends Error {},
  TicketStateConflictError: class TicketStateConflictError extends Error {},
}));
jest.mock('../utils/sse', () => ({
  writeSseStream: jest.fn(),
}));

const mockReport = jest.mocked(reportTicket);
const mockList = jest.mocked(listTicketsForViewer);
const mockGet = jest.mocked(getTicketDetails);
const mockEdit = jest.mocked(editOwnTicket);
const mockDelete = jest.mocked(deleteOwnTicket);
const mockResolve = jest.mocked(resolveTicketAsChef);
const mockResolveContacts = jest.mocked(resolveTicketMemberContacts);
const mockPurge = jest.mocked(purgeResolvedTickets);
const mockWriteSseStream = jest.mocked(writeSseStream);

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
  createdAt: '2026-08-24T03:00:00.000Z',
  updatedAt: '2026-08-24T03:00:00.000Z',
};

function buildApp(
  options: { chef?: boolean; withUid?: boolean } = {},
): Express {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const identity = req as { uid?: string; email?: string };
    if (options.withUid !== false) {
      identity.uid = 'user-1';
      identity.email = options.chef
        ? 'ramesh@gmail.com'
        : 'member@everest.engineering';
    }
    next();
  });
  app.get('/api/v1/tickets', ticketsListController);
  app.post('/api/v1/tickets', ticketsCreateController);
  app.get('/api/v1/tickets/:ticketId', ticketsGetController);
  app.patch('/api/v1/tickets/:ticketId', ticketsUpdateController);
  app.delete('/api/v1/tickets/:ticketId', ticketsDeleteController);
  app.post('/api/v1/tickets/:ticketId/resolve', ticketsResolveController);
  app.post('/api/v1/tickets/cleanup', ticketsCleanupController);
  app.post('/api/v1/users/resolve-names', resolveNamesController);
  app.use(errorHandler);
  return app;
}

describe('ticketsController', () => {
  let app: Express;

  beforeEach(() => {
    process.env.CHEF_EMAIL = 'ramesh@gmail.com';
    process.env.MENU_WRITE_ALLOW_OPEN = '';
    delete process.env.MENU_WRITE_TOKEN;
    app = buildApp();
    mockReport.mockReset();
    mockList.mockReset();
    mockGet.mockReset();
    mockEdit.mockReset();
    mockDelete.mockReset();
    mockResolve.mockReset();
    mockResolveContacts.mockReset();
    mockPurge.mockReset();
    mockWriteSseStream.mockReset();
  });

  describe('create', () => {
    it('returns 201 with the created ticket for an authenticated user', async () => {
      mockReport.mockResolvedValue({ ticket: TICKET });

      const res = await request(app).post('/api/v1/tickets').send({
        title: 'AC leaking',
        location: 'Block B / Room 204',
        category: 'electrician',
      });

      expect(res.status).toBe(201);
      expect(res.body.ticket.ticketId).toBe('TKT-123456');
      expect(mockReport).toHaveBeenCalledWith(
        'user-1',
        'user',
        expect.anything(),
      );
    });

    it('maps validation failures to 400 without writing', async () => {
      mockReport.mockRejectedValue(
        new TicketValidationError('Title and location are required'),
      );

      const res = await request(app).post('/api/v1/tickets').send({});

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    });

    it('rejects with 401 when no uid is present', async () => {
      const anonApp = buildApp({ withUid: false });

      const res = await request(anonApp).post('/api/v1/tickets').send({});

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockReport).not.toHaveBeenCalled();
    });

    it('forwards unexpected failures to the error handler', async () => {
      mockReport.mockRejectedValue(new Error('firestore down'));

      const res = await request(app).post('/api/v1/tickets').send({});

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('list', () => {
    it('scopes the list to the caller without chef authority', async () => {
      mockList.mockResolvedValue({ tickets: [TICKET] });

      const res = await request(app).get('/api/v1/tickets');

      expect(res.status).toBe(200);
      expect(mockList).toHaveBeenCalledWith('user-1', false);
    });

    it('unlocks the full list behind chef authority', async () => {
      const chefApp = buildApp({ chef: true });
      mockList.mockResolvedValue({ tickets: [] });

      await request(chefApp).get('/api/v1/tickets');

      expect(mockList).toHaveBeenCalledWith('user-1', true);
    });

    it('passes status and category query filters through', async () => {
      mockList.mockResolvedValue({ tickets: [] });

      const res = await request(app).get(
        '/api/v1/tickets?status=Resolved&category=plumber',
      );

      expect(res.status).toBe(200);
      expect(mockList).toHaveBeenCalledWith('user-1', false, {
        status: 'Resolved',
        category: 'plumber',
      });
    });

    it('treats an unknown status value as no status filter', async () => {
      mockList.mockResolvedValue({ tickets: [] });

      await request(app).get('/api/v1/tickets?status=Closed&category=all');

      expect(mockList).toHaveBeenCalledWith('user-1', false);
    });

    it('rejects with 401 when no uid is present', async () => {
      const anonApp = buildApp({ withUid: false });

      const res = await request(anonApp).get('/api/v1/tickets');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockList).not.toHaveBeenCalled();
    });

    it('forwards unexpected failures to the error handler', async () => {
      mockList.mockRejectedValue(new Error('firestore down'));

      const res = await request(app).get('/api/v1/tickets');

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('get details', () => {
    it('returns 200 to the owner and maps denial to 403', async () => {
      mockGet.mockResolvedValue({ ticket: TICKET });
      await request(app).get('/api/v1/tickets/TKT-123456');
      expect(mockGet).toHaveBeenCalledWith('TKT-123456', 'user-1', false);

      mockGet.mockRejectedValue(
        new TicketAccessDeniedError('You can only access your own tickets'),
      );
      const res = await request(app).get('/api/v1/tickets/TKT-123456');
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('maps unknown ids to 404', async () => {
      mockGet.mockRejectedValue(new TicketNotFoundError('Ticket not found'));

      const res = await request(app).get('/api/v1/tickets/TKT-000000');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('rejects with 401 when no uid is present', async () => {
      const anonApp = buildApp({ withUid: false });

      const res = await request(anonApp).get('/api/v1/tickets/TKT-123456');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockGet).not.toHaveBeenCalled();
    });

    it('forwards unexpected failures to the error handler', async () => {
      mockGet.mockRejectedValue(new Error('firestore down'));

      const res = await request(app).get('/api/v1/tickets/TKT-123456');

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('update', () => {
    it('returns the updated ticket on success', async () => {
      mockEdit.mockResolvedValue({ ticket: TICKET });

      const res = await request(app)
        .patch('/api/v1/tickets/TKT-123456')
        .send({ title: 't', location: 'l', category: 'plumber' });

      expect(res.status).toBe(200);
      expect(mockEdit).toHaveBeenCalledWith(
        'TKT-123456',
        'user-1',
        expect.anything(),
      );
    });

    it('maps resolved-ticket conflicts to 409', async () => {
      mockEdit.mockRejectedValue(
        new TicketStateConflictError(
          'Resolved tickets can no longer be edited',
        ),
      );

      const res = await request(app)
        .patch('/api/v1/tickets/TKT-123456')
        .send({ title: 't', location: 'l', category: 'plumber' });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('rejects with 401 when no uid is present', async () => {
      const anonApp = buildApp({ withUid: false });

      const res = await request(anonApp)
        .patch('/api/v1/tickets/TKT-123456')
        .send({ title: 't', location: 'l', category: 'plumber' });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockEdit).not.toHaveBeenCalled();
    });

    it('forwards unexpected failures to the error handler', async () => {
      mockEdit.mockRejectedValue(new Error('firestore down'));

      const res = await request(app)
        .patch('/api/v1/tickets/TKT-123456')
        .send({ title: 't', location: 'l', category: 'plumber' });

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('delete', () => {
    it('deletes the caller-owned ticket on success', async () => {
      mockDelete.mockResolvedValue({ deleted: true });

      const res = await request(app).delete('/api/v1/tickets/TKT-123456');

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ deleted: true });
      expect(mockDelete).toHaveBeenCalledWith('TKT-123456', 'user-1');
    });

    it('maps non-owner deletion to 403', async () => {
      mockDelete.mockRejectedValue(
        new TicketAccessDeniedError('You can only access your own tickets'),
      );

      const res = await request(app).delete('/api/v1/tickets/TKT-123456');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('maps unknown ids to 404', async () => {
      mockDelete.mockRejectedValue(new TicketNotFoundError('Ticket not found'));

      const res = await request(app).delete('/api/v1/tickets/TKT-000000');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('rejects with 401 when no uid is present', async () => {
      const anonApp = buildApp({ withUid: false });

      const res = await request(anonApp).delete('/api/v1/tickets/TKT-123456');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockDelete).not.toHaveBeenCalled();
    });

    it('forwards unexpected failures to the error handler', async () => {
      mockDelete.mockRejectedValue(new Error('firestore down'));

      const res = await request(app).delete('/api/v1/tickets/TKT-123456');

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('resolve', () => {
    it('rejects callers without chef authority before touching the service', async () => {
      const res = await request(app).post('/api/v1/tickets/TKT-123456/resolve');

      expect(res.status).toBe(401);
      expect(mockResolve).not.toHaveBeenCalled();
    });

    it('resolves with chef authority and maps conflicts to 409', async () => {
      const chefApp = buildApp({ chef: true });

      mockResolve.mockResolvedValue({
        ticket: { ...TICKET, status: 'Resolved' },
      });
      const okRes = await request(chefApp).post(
        '/api/v1/tickets/TKT-123456/resolve',
      );
      expect(okRes.status).toBe(200);
      expect(okRes.body.ticket.status).toBe('Resolved');

      mockResolve.mockRejectedValue(
        new TicketStateConflictError('Ticket is already resolved'),
      );
      const conflict = await request(chefApp).post(
        '/api/v1/tickets/TKT-123456/resolve',
      );
      expect(conflict.status).toBe(409);
    });

    it('rejects with 401 when no uid is present', async () => {
      const anonApp = buildApp({ withUid: false });

      const res = await request(anonApp).post(
        '/api/v1/tickets/TKT-123456/resolve',
      );

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockResolve).not.toHaveBeenCalled();
    });

    it('forwards unexpected failures to the error handler', async () => {
      const chefApp = buildApp({ chef: true });
      mockResolve.mockRejectedValue(new Error('firestore down'));

      const res = await request(chefApp).post(
        '/api/v1/tickets/TKT-123456/resolve',
      );

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('cleanup', () => {
    it('purges resolved tickets and reports the count', async () => {
      mockPurge.mockResolvedValue(12);

      const res = await request(app).post('/api/v1/tickets/cleanup');

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ deleted: 12 });
      expect(mockPurge).toHaveBeenCalledWith();
    });

    it('rejects with 401 when no uid is present', async () => {
      const anonApp = buildApp({ withUid: false });

      const res = await request(anonApp).post('/api/v1/tickets/cleanup');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(mockPurge).not.toHaveBeenCalled();
    });

    it('forwards unexpected failures to the error handler', async () => {
      mockPurge.mockRejectedValue(new Error('firestore down'));

      const res = await request(app).post('/api/v1/tickets/cleanup');

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });

  describe('ticketsStreamHandler', () => {
    let unsubscribe: () => void;

    afterEach(() => {
      unsubscribe?.();
    });

    function captureSubscribe(): (send: jest.Mock) => () => void {
      let captured: (send: jest.Mock) => () => void = () => () => undefined;
      mockWriteSseStream.mockImplementation((_req, _res, subscribe) => {
        captured = subscribe as (send: jest.Mock) => () => void;
        return () => undefined;
      });
      ticketsStreamHandler(
        { uid: 'user-1' } as unknown as express.Request,
        {} as express.Response,
      );
      return captured;
    }

    it('rejects with 401 when no uid is present', () => {
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      } as unknown as express.Response;

      ticketsStreamHandler({} as express.Request, res);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(mockWriteSseStream).not.toHaveBeenCalled();
    });

    it('pushes the initial tickets and swallows reader failures', async () => {
      mockList.mockResolvedValue({ tickets: [TICKET] });
      const send = jest.fn();
      const subscribe = captureSubscribe();

      unsubscribe = subscribe(send);
      await Promise.resolve();
      await Promise.resolve();

      expect(send).toHaveBeenCalledWith({ tickets: [TICKET] });
      expect(mockList).toHaveBeenCalledWith('user-1', false);

      mockList.mockRejectedValue(new Error('db down'));
      emitTicketsChange();
      await Promise.resolve();
      await Promise.resolve();

      expect(send).toHaveBeenCalledTimes(1);
    });

    it('re-pushes after a change and swallows re-read failures', async () => {
      mockList
        .mockResolvedValueOnce({ tickets: [TICKET] })
        .mockRejectedValueOnce(new Error('db down'));
      const send = jest.fn();
      const subscribe = captureSubscribe();

      unsubscribe = subscribe(send);
      await Promise.resolve();
      await Promise.resolve();

      emitTicketsChange();
      await Promise.resolve();
      await Promise.resolve();

      expect(send).toHaveBeenCalledTimes(1);
    });

    it('swallows a failed initial read without pushing', async () => {
      mockList.mockRejectedValue(new Error('db down'));
      const send = jest.fn();
      const subscribe = captureSubscribe();

      unsubscribe = subscribe(send);
      await Promise.resolve();
      await Promise.resolve();

      expect(send).not.toHaveBeenCalled();
    });
  });

  describe('resolve-names', () => {
    it('resolves names for the calling member without chef authority', async () => {
      mockResolveContacts.mockResolvedValue({
        names: { 'user-2': 'Priya' },
        phones: {},
      });

      const res = await request(app)
        .post('/api/v1/users/resolve-names')
        .send({ uids: ['user-2'] });

      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({
        names: { 'user-2': 'Priya' },
        phones: {},
      });
      expect(mockResolveContacts).toHaveBeenCalledWith('user-1', false, [
        'user-2',
      ]);
    });

    it('passes chef authority through to the service', async () => {
      const chefApp = buildApp({ chef: true });
      mockResolveContacts.mockResolvedValue({ names: {}, phones: {} });

      await request(chefApp)
        .post('/api/v1/users/resolve-names')
        .send({ uids: ['mgmt-1'] });

      expect(mockResolveContacts).toHaveBeenCalledWith('user-1', true, [
        'mgmt-1',
      ]);
    });

    it('returns 401 without an authenticated uid', async () => {
      const anonApp = express();
      anonApp.use(express.json());
      anonApp.post('/api/v1/users/resolve-names', (req, res, next) => {
        resolveNamesController(req, res, next);
      });
      anonApp.use(errorHandler);

      const res = await request(anonApp).post('/api/v1/users/resolve-names');

      expect(res.status).toBe(401);
      expect(mockResolveContacts).not.toHaveBeenCalled();
    });

    it('maps oversized batches to 400 VALIDATION', async () => {
      mockResolveContacts.mockRejectedValue(
        new (
          jest.requireMock('../services/ticketService')
            .TicketValidationError as typeof Error
        )('Resolve at most 50 uids per request'),
      );

      const res = await request(app)
        .post('/api/v1/users/resolve-names')
        .send({ uids: Array.from({ length: 51 }, (_, i) => `uid-${i}`) });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    });

    it('forwards unexpected failures to the error handler', async () => {
      mockResolveContacts.mockRejectedValue(new Error('firestore down'));

      const res = await request(app)
        .post('/api/v1/users/resolve-names')
        .send({ uids: ['user-2'] });

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL');
    });
  });
});
