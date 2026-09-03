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
  reportTicket,
  resolveTicketAsChef,
} from '../services/ticketService';
import {
  ticketsCreateController,
  ticketsDeleteController,
  ticketsGetController,
  ticketsListController,
  ticketsResolveController,
  ticketsUpdateController,
} from './ticketsController';

jest.mock('../services/ticketService', () => ({
  reportTicket: jest.fn(),
  listTicketsForViewer: jest.fn(),
  getTicketDetails: jest.fn(),
  editOwnTicket: jest.fn(),
  deleteOwnTicket: jest.fn(),
  resolveTicketAsChef: jest.fn(),
  TicketValidationError: class TicketValidationError extends Error {},
  TicketNotFoundError: class TicketNotFoundError extends Error {},
  TicketAccessDeniedError: class TicketAccessDeniedError extends Error {},
  TicketStateConflictError: class TicketStateConflictError extends Error {},
}));

const mockReport = jest.mocked(reportTicket);
const mockList = jest.mocked(listTicketsForViewer);
const mockGet = jest.mocked(getTicketDetails);
const mockEdit = jest.mocked(editOwnTicket);
const mockDelete = jest.mocked(deleteOwnTicket);
const mockResolve = jest.mocked(resolveTicketAsChef);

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

function buildApp(options: { chef?: boolean } = {}): Express {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const identity = req as { uid?: string; email?: string };
    identity.uid = 'user-1';
    identity.email = options.chef
      ? 'ramesh@gmail.com'
      : 'divyaswarupa@everest.engineering';
    next();
  });
  app.get('/api/v1/tickets', ticketsListController);
  app.post('/api/v1/tickets', ticketsCreateController);
  app.get('/api/v1/tickets/:ticketId', ticketsGetController);
  app.patch('/api/v1/tickets/:ticketId', ticketsUpdateController);
  app.delete('/api/v1/tickets/:ticketId', ticketsDeleteController);
  app.post('/api/v1/tickets/:ticketId/resolve', ticketsResolveController);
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
  });
});
