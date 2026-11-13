import { useCallback, useMemo, type ReactElement, type RefObject } from 'react';
import { FlatList, View } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import type { Ticket } from '../../types';
import { TicketCard } from '../TicketCard/TicketCard';
import { ActionErrorRow } from './ActionErrorRow';
import { TicketsEmptyState } from './TicketsEmptyState';
import { createStyles } from './TicketsList.styles';
import { LoadingSkeletonList } from '../../../../components/LoadingIndicator/LoadingSkeletonList';
import strings from '../../../../constants/strings.json';

export type TicketRow =
  | { kind: 'error'; rowKey: string }
  | { kind: 'ticket'; rowKey: string; ticket: Ticket };

const ERROR_ROW_KEY = 'tickets-action-error-row';

const rowKeyExtractor = (row: TicketRow) => row.rowKey;

interface TicketsListProps {
  tickets: Ticket[];
  isLoading: boolean;
  actionError: string | null;
  query: string;
  selectedStatusId: string;
  role: Role;
  isChef: boolean;
  isCompact: boolean;
  sessionUid?: string;
  scrollRef: RefObject<FlatList<TicketRow> | null>;
  header: ReactElement;
  onResolve: (ticketId: string) => void;
  onShowDetails: (ticketId: string) => void;
  onEdit: (ticketId: string) => void;
  onDelete: (ticketId: string) => void;
}

export function TicketsList({
  tickets,
  isLoading,
  actionError,
  query,
  selectedStatusId,
  role,
  isChef,
  isCompact,
  sessionUid,
  scrollRef,
  header,
  onResolve,
  onShowDetails,
  onEdit,
  onDelete,
}: TicketsListProps) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact: isCompact }),
    [theme, isCompact],
  );

  const rows = useMemo<TicketRow[]>(() => {
    const ticketRows: TicketRow[] = tickets.map((ticket) => ({
      kind: 'ticket',
      rowKey: ticket.id,
      ticket,
    }));

    if (actionError === null || ticketRows.length === 0) {
      return ticketRows;
    }

    return [{ kind: 'error', rowKey: ERROR_ROW_KEY }, ...ticketRows];
  }, [tickets, actionError]);

  const renderItem = useCallback(
    ({ item }: { item: TicketRow }) => {
      if (item.kind === 'error') {
        return <ActionErrorRow message={actionError ?? ''} />;
      }

      const ticket = item.ticket;

      return (
        <TicketCard
          ticket={ticket}
          role={role}
          sessionUid={sessionUid}
          onResolve={isChef && ticket.status === 'Open' ? onResolve : undefined}
          onShowDetails={onShowDetails}
          onEdit={
            ticket.status === 'Open' &&
            ticket.raisedByUid.length > 0 &&
            ticket.raisedByUid === sessionUid
              ? onEdit
              : undefined
          }
          onDelete={
            ticket.raisedByUid.length > 0 && ticket.raisedByUid === sessionUid
              ? onDelete
              : undefined
          }
        />
      );
    },
    [
      actionError,
      role,
      isChef,
      sessionUid,
      onResolve,
      onShowDetails,
      onEdit,
      onDelete,
    ],
  );

  const renderSeparator = useCallback(
    ({ leadingItem }: { leadingItem: TicketRow | undefined }) =>
      leadingItem?.kind === 'error' ? null : (
        <View style={styles.cardSeparator} />
      ),
    [styles.cardSeparator],
  );

  const listEmpty = isLoading ? (
    <LoadingSkeletonList
      label={strings.tickets.loadingTickets}
      variant="ticket"
      testID="tickets-loading"
    />
  ) : (
    <TicketsEmptyState
      actionError={
        actionError !== null && rows.length === 0 ? actionError : null
      }
      query={query}
      selectedStatusId={selectedStatusId}
    />
  );

  return (
    <FlatList
      ref={scrollRef}
      style={styles.scroll}
      contentContainerStyle={styles.content}
      data={isLoading ? [] : rows}
      keyExtractor={rowKeyExtractor}
      renderItem={renderItem}
      ItemSeparatorComponent={renderSeparator}
      ListHeaderComponent={header}
      ListEmptyComponent={listEmpty}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      stickyHeaderIndices={[0]}
    />
  );
}
