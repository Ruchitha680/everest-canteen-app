import { useCallback, useMemo, useRef, useState } from 'react';

import strings from '../../../constants/strings.json';
import { useToast } from '../../toast/context/ToastContext';
import type { ToastOptions } from '../../toast/types';
import type { Ticket, TicketCategoryId } from '../types';
import type { useTicketsData } from '../context/TicketsDataContext';

type TicketsData = ReturnType<typeof useTicketsData>;

interface TicketsActionsOptions {
  tickets: Ticket[];
  reportTicket: TicketsData['reportTicket'];
  updateTicket: TicketsData['updateTicket'];
  resolveTicket: TicketsData['resolveTicket'];
  deleteTicket: TicketsData['deleteTicket'];
}

export function useTicketsActions({
  tickets,
  reportTicket,
  updateTicket,
  resolveTicket,
  deleteTicket,
}: TicketsActionsOptions) {
  const toast = useToast();

  const [isFormModalVisible, setIsFormModalVisible] = useState(false);
  const [editingTicket, setEditingTicket] = useState<string | null>(null);
  const [detailsTicketId, setDetailsTicketId] = useState<string | null>(null);
  const [resolvingTicketId, setResolvingTicketId] = useState<string | null>(
    null,
  );
  const [deletingTicketId, setDeletingTicketId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const resolveInFlightRef = useRef(false);
  const deleteInFlightRef = useRef(false);

  function showToast(
    message: string,
    header: string,
    options?: Pick<ToastOptions, 'type' | 'icon'>,
  ): void {
    toast.show(message, { header, type: 'success', ...options });
  }

  const editInitialValues = useMemo(() => {
    if (!editingTicket) {
      return undefined;
    }

    const ticket = tickets.find((entry) => entry.id === editingTicket);

    return ticket
      ? {
          title: ticket.title,
          location: ticket.location,
          category: ticket.category,
          description: ticket.description ?? '',
        }
      : undefined;
  }, [editingTicket, tickets]);

  function openRaiseForm(): void {
    setActionError(null);
    setEditingTicket(null);
    setIsFormModalVisible(true);
  }

  const openEditForm = useCallback((ticketId: string) => {
    setActionError(null);
    setEditingTicket(ticketId);
    setIsFormModalVisible(true);
  }, []);

  const closeForm = useCallback(() => {
    setIsFormModalVisible(false);
    setEditingTicket(null);
  }, []);

  async function submitForm(draft: {
    title: string;
    location: string;
    category: TicketCategoryId;
    description?: string;
  }): Promise<boolean> {
    const isEdit = editingTicket !== null;

    const succeeded = editingTicket
      ? await updateTicket(editingTicket, {
          title: draft.title,
          location: draft.location,
          category: draft.category,
          description: draft.description ?? '',
        })
      : await reportTicket(draft);

    if (succeeded) {
      setEditingTicket(null);
      setIsFormModalVisible(false);

      showToast(
        isEdit
          ? strings.tickets.updateSuccess
          : strings.tickets.reportSuccess.replace('{title}', draft.title),
        isEdit
          ? strings.tickets.updateSuccessHeader
          : strings.tickets.reportSuccessHeader,
        isEdit ? undefined : { type: 'warning', icon: 'success' },
      );
    }

    return succeeded;
  }

  async function confirmResolve(): Promise<void> {
    const ticketId = resolvingTicketId;

    if (!ticketId || resolveInFlightRef.current) {
      return;
    }

    resolveInFlightRef.current = true;
    setResolving(true);

    const succeeded = await resolveTicket(ticketId);

    resolveInFlightRef.current = false;
    setResolving(false);
    setResolvingTicketId(null);

    setActionError(succeeded ? null : strings.tickets.actionFailed);
    if (succeeded) {
      const title = tickets.find((ticket) => ticket.id === ticketId)?.title;
      showToast(
        strings.tickets.resolveSuccess.replace('{title}', title ?? ticketId),
        strings.tickets.resolveSuccessHeader,
      );
    }
  }

  const openDeleteForm = useCallback((ticketId: string) => {
    setActionError(null);
    setDeletingTicketId(ticketId);
  }, []);

  const closeResolveDialog = useCallback(() => {
    setResolvingTicketId(null);
  }, []);

  const closeDeleteDialog = useCallback(() => {
    setDeletingTicketId(null);
  }, []);

  const closeDetails = useCallback(() => {
    setDetailsTicketId(null);
  }, []);

  const dismissOverlays = useCallback(() => {
    setIsFormModalVisible(false);
    setEditingTicket(null);
    setDetailsTicketId(null);
    setResolvingTicketId(null);
    setDeletingTicketId(null);
  }, []);

  const deleteFromDetails = useCallback(
    (ticketId: string) => {
      setDetailsTicketId(null);
      openDeleteForm(ticketId);
    },
    [openDeleteForm],
  );

  async function confirmDelete(): Promise<void> {
    const ticketId = deletingTicketId;

    if (!ticketId || deleteInFlightRef.current) {
      return;
    }

    deleteInFlightRef.current = true;
    setDeleting(true);

    const succeeded = await deleteTicket(ticketId);

    deleteInFlightRef.current = false;
    setDeleting(false);
    setDeletingTicketId(null);
    setDetailsTicketId(null);

    if (succeeded) {
      setActionError(null);
      const title = tickets.find((ticket) => ticket.id === ticketId)?.title;
      showToast(
        strings.tickets.deleteSuccess.replace('{title}', title ?? ticketId),
        strings.tickets.deleteSuccessHeader,
        { type: 'info', icon: 'delete' },
      );
    } else {
      setActionError(strings.tickets.actionFailed);
    }
  }

  return {
    isFormModalVisible,
    editingTicket,
    editInitialValues,
    openRaiseForm,
    openEditForm,
    closeForm,
    submitForm,
    detailsTicketId,
    setDetailsTicketId,
    closeDetails,
    deleteFromDetails,
    resolvingTicketId,
    setResolvingTicketId,
    closeResolveDialog,
    confirmResolve,
    resolving,
    deletingTicketId,
    openDeleteForm,
    closeDeleteDialog,
    confirmDelete,
    deleting,
    actionError,
    dismissOverlays,
  };
}
