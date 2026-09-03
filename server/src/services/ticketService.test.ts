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
} from './ticketService';
import type { TicketDocument } from '../types/ticket';

jest.mock('../models/ticketModel', () => ({
  ticketIdExists: jest.fn(),
  createTicket: jest.fn(),
  claimTicketNotification: jest.fn(),
  getTicketById: jest.fn(),
  listTicketsByUid: jest.fn(),
  listAllTickets: jest.fn(),
  updateTicketFields: jest.fn(),
  resolveOpenTicketAtomically: jest.fn(),
  deleteResolvedTicketAtomically: jest.fn(),
  deleteTicketById: jest.fn(),
  listTicketIdsByStatus: jest.fn(),
  getUserDisplayName: jest.fn(),
}));

jest.mock('./notificationService', () => ({
  sendTicketRaisedNotification: jest.fn(),
  sendTicketResolvedNotification: jest.fn(),
}));

import {
  createTicket,
  claimTicketNotification,
  deleteResolvedTicketAtomically,
  deleteTicketById,
  getTicketById,
  getUserDisplayName,
  listAllTickets,
  listTicketIdsByStatus,
  listTicketsByUid,
  resolveOpenTicketAtomically,
  ticketIdExists,
  updateTicketFields,
} from '../models/ticketModel';
import {
  sendTicketRaisedNotification,
  sendTicketResolvedNotification,
} from './notificationService';

const mockExists = jest.mocked(ticketIdExists);
const mockCreate = jest.mocked(createTicket);
const mockClaim = jest.mocked(claimTicketNotification);
const mockSendTicketNotification = jest.mocked(sendTicketRaisedNotification);
const mockSendTicketResolved = jest.mocked(sendTicketResolvedNotification);
const mockGetById = jest.mocked(getTicketById);
const mockListByUid = jest.mocked(listTicketsByUid);
const mockListAll = jest.mocked(listAllTickets);
const mockUpdateFields = jest.mocked(updateTicketFields);
const mockResolveAtomic = jest.mocked(resolveOpenTicketAtomically);
const mockDeleteAtomic = jest.mocked(deleteResolvedTicketAtomically);
const mockDeleteById = jest.mocked(deleteTicketById);
const mockIdsByStatus = jest.mocked(listTicketIdsByStatus);
const mockDisplayName = jest.mocked(getUserDisplayName);

function ticket(overrides: Partial<TicketDocument>): TicketDocument {
  return {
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
    ...overrides,
  };
}

describe('ticketService', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockDisplayName.mockResolvedValue('Alex Johnson');
    mockExists.mockResolvedValue(false);
  });

  describe('reportTicket', () => {
    it('creates an Open ticket with trimmed fields and display name', async () => {
      await reportTicket('user-1', 'user', {
        title: '  AC leaking ',
        location: ' Block B / Room 204 ',
        category: 'electrician',
        description: ' dripping near the socket ',
      });

      expect(mockCreate).toHaveBeenCalledTimes(1);
      const stored = mockCreate.mock.calls[0]![0] as TicketDocument;
      expect(stored.title).toBe('AC leaking');
      expect(stored.location).toBe('Block B / Room 204');
      expect(stored.description).toBe('dripping near the socket');
      expect(stored.status).toBe('Open');
      expect(stored.uid).toBe('user-1');
      expect(stored.raisedByRole).toBe('user');
      expect(stored.raisedByName).toBe('Alex Johnson');
      expect(stored.ticketId).toMatch(/^TKT-\d{6}$/);
      expect(stored.createdAt).toBe(stored.updatedAt);
    });

    it('defaults the description to an empty string when absent', async () => {
      await reportTicket('user-1', 'user', {
        title: 't',
        location: 'l',
        category: 'other',
      });

      expect(mockCreate.mock.calls[0]![0].description).toBe('');
    });

    it('claims and sends the Chef notification for a user-raised ticket', async () => {
      mockClaim.mockResolvedValue(true);

      const { ticket: stored } = await reportTicket('user-1', 'user', {
        title: 'AC leaking',
        location: 'Block B / Room 204',
        category: 'electrician',
      });

      expect(mockClaim).toHaveBeenCalledWith(stored.ticketId);
      expect(mockSendTicketNotification).toHaveBeenCalledWith(stored);
    });

    it('skips the Chef notification when a concurrent claim already won', async () => {
      mockClaim.mockResolvedValue(false);

      const { ticket: stored } = await reportTicket('user-1', 'user', {
        title: 'AC leaking',
        location: 'Block B / Room 204',
        category: 'electrician',
      });

      expect(mockClaim).toHaveBeenCalledWith(stored.ticketId);
      expect(mockSendTicketNotification).not.toHaveBeenCalled();
    });

    it('does not notify the Chef for chef-raised tickets', async () => {
      await reportTicket('user-1', 'chef', {
        title: 'AC leaking',
        location: 'Block B / Room 204',
        category: 'electrician',
      });

      expect(mockClaim).not.toHaveBeenCalled();
      expect(mockSendTicketNotification).not.toHaveBeenCalled();
    });

    it('swallows notification failures without rejecting the ticket create', async () => {
      mockClaim.mockRejectedValue(new Error('claim failed'));

      await expect(
        reportTicket('user-1', 'user', {
          title: 'AC leaking',
          location: 'Block B / Room 204',
          category: 'electrician',
        }),
      ).resolves.toBeDefined();
      expect(mockCreate).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['missing title', { location: 'l', category: 'other' }],
      ['missing location', { title: 't', category: 'other' }],
      ['unknown category', { title: 't', location: 'l', category: 'plumbing' }],
      [
        'oversized title',
        { title: 'x'.repeat(31), location: 'l', category: 'other' },
      ],
      [
        'oversized location',
        { title: 't', location: 'x'.repeat(31), category: 'other' },
      ],
      [
        'oversized description',
        {
          title: 't',
          location: 'l',
          category: 'other',
          description: 'x'.repeat(51),
        },
      ],
    ])('rejects %s without writing', async (_name, body) => {
      await expect(reportTicket('user-1', 'user', body)).rejects.toBeInstanceOf(
        TicketValidationError,
      );
      expect(mockCreate).not.toHaveBeenCalled();
    });
  });

  describe('listTicketsForViewer', () => {
    it('returns every ticket for every viewer, newest first', async () => {
      const older = ticket({ ticketId: 'TKT-1', uid: 'someone-else' });
      const newer = ticket({
        ticketId: 'TKT-2',
        uid: 'user-1',
        createdAt: '2026-08-25T03:00:00.000Z',
      });
      mockListAll.mockResolvedValue([older, newer]);

      const result = await listTicketsForViewer('user-1', false);

      expect(result.tickets.map((entry) => entry.ticketId)).toStrictEqual([
        'TKT-2',
        'TKT-1',
      ]);
      expect(mockListAll).toHaveBeenCalled();
      expect(mockListByUid).not.toHaveBeenCalled();
    });

    it('is unchanged for chef authority', async () => {
      mockListAll.mockResolvedValue([ticket({ uid: 'someone-else' })]);

      const result = await listTicketsForViewer('chef-1', true);

      expect(result.tickets).toHaveLength(1);
      expect(mockListAll).toHaveBeenCalled();
      expect(mockListByUid).not.toHaveBeenCalled();
    });
  });

  describe('getTicketDetails', () => {
    it('returns any ticket to any member', async () => {
      mockGetById.mockResolvedValue(ticket({ uid: 'someone-else' }));

      await expect(
        getTicketDetails('TKT-123456', 'user-1', false),
      ).resolves.toStrictEqual({ ticket: ticket({ uid: 'someone-else' }) });
    });

    it('surfaces unknown ids as 404', async () => {
      mockGetById.mockResolvedValue(null);

      await expect(
        getTicketDetails('TKT-000000', 'user-1', true),
      ).rejects.toBeInstanceOf(TicketNotFoundError);
    });
  });

  describe('editOwnTicket', () => {
    const body = {
      title: 'New title',
      location: 'New location',
      category: 'plumber',
    };

    it('patches only the editable fields for the owner of an Open ticket', async () => {
      mockGetById.mockResolvedValue(ticket({}));

      const result = await editOwnTicket('TKT-123456', 'user-1', body);

      expect(mockUpdateFields).toHaveBeenCalledWith('TKT-123456', {
        title: 'New title',
        location: 'New location',
        category: 'plumber',
        description: '',
      });
      expect(result.ticket.title).toBe('New title');
      expect(result.ticket.category).toBe('plumber');
      expect(result.ticket.description).toBe('');
      expect(result.ticket.status).toBe('Open');
    });

    it('blocks non-owners, resolved tickets and invalid payloads', async () => {
      mockGetById.mockResolvedValue(ticket({ uid: 'someone-else' }));
      await expect(
        editOwnTicket('TKT-123456', 'user-1', body),
      ).rejects.toBeInstanceOf(TicketAccessDeniedError);

      mockGetById.mockResolvedValue(ticket({ status: 'Resolved' }));
      await expect(
        editOwnTicket('TKT-123456', 'user-1', body),
      ).rejects.toBeInstanceOf(TicketStateConflictError);
      expect(mockUpdateFields).not.toHaveBeenCalled();

      mockGetById.mockResolvedValue(ticket({}));
      await expect(
        editOwnTicket('TKT-123456', 'user-1', {
          title: '',
          location: '',
          category: 'other',
        }),
      ).rejects.toBeInstanceOf(TicketValidationError);
      expect(mockUpdateFields).not.toHaveBeenCalled();
    });
  });

  describe('deleteOwnTicket', () => {
    it('deletes the caller-owned ticket permanently', async () => {
      mockGetById.mockResolvedValue(ticket({}));

      await expect(
        deleteOwnTicket('TKT-123456', 'user-1'),
      ).resolves.toStrictEqual({ deleted: true });
      expect(mockDeleteById).toHaveBeenCalledWith('TKT-123456');
    });

    it('rejects when the ticket belongs to another user', async () => {
      mockGetById.mockResolvedValue(ticket({ uid: 'someone-else' }));

      await expect(
        deleteOwnTicket('TKT-123456', 'user-1'),
      ).rejects.toBeInstanceOf(TicketAccessDeniedError);
      expect(mockDeleteById).not.toHaveBeenCalled();
    });

    it('rejects when the ticket does not exist', async () => {
      mockGetById.mockResolvedValue(null);

      await expect(
        deleteOwnTicket('TKT-000000', 'user-1'),
      ).rejects.toBeInstanceOf(TicketNotFoundError);
      expect(mockDeleteById).not.toHaveBeenCalled();
    });

    it('deletes a ticket regardless of Resolved status', async () => {
      mockGetById.mockResolvedValue(ticket({ status: 'Resolved' }));

      await expect(
        deleteOwnTicket('TKT-123456', 'user-1'),
      ).resolves.toStrictEqual({ deleted: true });
      expect(mockDeleteById).toHaveBeenCalledWith('TKT-123456');
    });
  });

  describe('resolveTicketAsChef', () => {
    it('maps atomic outcomes to tickets and domain errors', async () => {
      const resolved = ticket({ status: 'Resolved' });
      mockResolveAtomic.mockResolvedValue({
        kind: 'applied',
        document: resolved,
      });

      await expect(resolveTicketAsChef('TKT-123456')).resolves.toStrictEqual({
        ticket: resolved,
      });

      mockResolveAtomic.mockResolvedValue({
        kind: 'wrong-status',
        status: 'Resolved',
      });
      await expect(resolveTicketAsChef('TKT-123456')).rejects.toBeInstanceOf(
        TicketStateConflictError,
      );

      mockResolveAtomic.mockResolvedValue({ kind: 'missing' });
      await expect(resolveTicketAsChef('TKT-123456')).rejects.toBeInstanceOf(
        TicketNotFoundError,
      );
    });

    it('notifies the reporter once when the transition is applied', async () => {
      const resolved = ticket({ status: 'Resolved' });
      mockResolveAtomic.mockResolvedValue({
        kind: 'applied',
        document: resolved,
      });

      await expect(resolveTicketAsChef('TKT-123456')).resolves.toStrictEqual({
        ticket: resolved,
      });

      expect(mockSendTicketResolved).toHaveBeenCalledTimes(1);
      expect(mockSendTicketResolved).toHaveBeenCalledWith(resolved);
    });

    it('does not notify on a missing or already-resolved ticket', async () => {
      mockResolveAtomic.mockResolvedValue({ kind: 'missing' });
      await resolveTicketAsChef('TKT-123456').catch(() => undefined);
      expect(mockSendTicketResolved).not.toHaveBeenCalled();

      mockResolveAtomic.mockResolvedValue({
        kind: 'wrong-status',
        status: 'Resolved',
      });
      await resolveTicketAsChef('TKT-123456').catch(() => undefined);
      expect(mockSendTicketResolved).not.toHaveBeenCalled();
    });

    it('swallows a notification error while the ticket stays resolved', async () => {
      const resolved = ticket({ status: 'Resolved' });
      mockResolveAtomic.mockResolvedValue({
        kind: 'applied',
        document: resolved,
      });
      mockSendTicketResolved.mockRejectedValue(
        new Error('messaging/unavailable'),
      );

      await expect(resolveTicketAsChef('TKT-123456')).resolves.toStrictEqual({
        ticket: resolved,
      });
    });
  });

  describe('purgeResolvedTickets', () => {
    it('deletes exactly the still-resolved candidates and counts them', async () => {
      mockIdsByStatus.mockResolvedValue(['TKT-1', 'TKT-2', 'TKT-3']);
      mockDeleteAtomic.mockResolvedValueOnce(true);
      mockDeleteAtomic.mockResolvedValueOnce(false);
      mockDeleteAtomic.mockResolvedValueOnce(true);

      await expect(purgeResolvedTickets()).resolves.toBe(2);

      expect(mockIdsByStatus).toHaveBeenCalledWith('Resolved');
      expect(mockDeleteAtomic).toHaveBeenCalledTimes(3);
    });

    it('is a no-op with zero candidates', async () => {
      mockIdsByStatus.mockResolvedValue([]);

      await expect(purgeResolvedTickets()).resolves.toBe(0);
      expect(mockDeleteAtomic).not.toHaveBeenCalled();
    });
  });
});
