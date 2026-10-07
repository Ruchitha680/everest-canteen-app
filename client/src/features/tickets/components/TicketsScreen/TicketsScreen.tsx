import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useLocalSearchParams, useNavigation } from 'expo-router';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { motion } from '../../../../theme/motion';
import type { Role } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import {
  ALL_CATEGORY_ID,
  OPEN_TAB_ID,
  RESOLVED_TAB_ID,
  STATUS_TABS,
  TICKET_CATEGORIES,
  type Ticket,
} from '../../types';
import { useTicketsData } from '../../context/TicketsDataContext';
import {
  ticketsForCategory,
  ticketsForStatus,
} from '../../services/ticketService';
import { useTicketSearch } from '../../hooks/useTicketSearch';
import { useTicketsActions } from '../../hooks/useTicketsActions';
import { useTicketsScreenEffects } from '../../hooks/useTicketsScreenEffects';
import { SearchInput } from '../../../menu/components/SearchInput/SearchInput';
import { useAndroidBackToMenu } from '../../../menu/hooks/useAndroidBackToMenu';
import { SegmentedToggle } from '../../../../components/SegmentedToggle/SegmentedToggle';
import { createSegmentOverrides } from '../../../../components/SegmentedToggle/SegmentedToggle.styles';
import { TicketCategoryTabs } from '../TicketCategoryTabs/TicketCategoryTabs';
import { ConfirmDialog } from '../../../menu/components/ConfirmDialog/ConfirmDialog';
import { CenteredState } from '../../../menu/components/CenteredState/CenteredState';
import { ReportIssueModal } from '../ReportIssueModal/ReportIssueModal';
import { TicketDetailsModal } from '../TicketDetailsModal/TicketDetailsModal';
import { TicketCard } from '../TicketCard/TicketCard';
import { TicketFab } from './TicketFab';
import { createStyles } from './TicketsScreen.styles';

interface TicketsScreenProps {
  role: Role;
  isCompact: boolean;
}

type TicketRow =
  | { kind: 'error'; rowKey: string }
  | { kind: 'ticket'; rowKey: string; ticket: Ticket };

const ERROR_ROW_KEY = 'tickets-action-error-row';

const rowKeyExtractor = (row: TicketRow) => row.rowKey;

export function TicketsScreen({ role, isCompact }: TicketsScreenProps) {
  const theme = useTheme();

  const styles = useMemo(
    () => createStyles(theme, { compact: isCompact }),
    [theme, isCompact],
  );

  const segmentStyles = useMemo(() => createSegmentOverrides(theme), [theme]);

  const statusOptions = useMemo(
    () =>
      STATUS_TABS.map((tab) => ({
        key: tab.id,
        label:
          tab.id === RESOLVED_TAB_ID
            ? strings.tickets.resolvedTabLabel
            : strings.tickets.openTabLabel,
      })),
    [],
  );

  const categoryOptions = useMemo(
    () =>
      TICKET_CATEGORIES.filter((category) => category.id !== ALL_CATEGORY_ID),
    [],
  );

  const { width: windowWidth } = useWindowDimensions();

  const fabRight = useMemo(() => {
    const { menuCardMaxWidth, avatarSize } = theme.dimensions;
    const gap = theme.spacing.xl;

    const columnRight =
      windowWidth > menuCardMaxWidth
        ? (windowWidth + menuCardMaxWidth) / 2
        : windowWidth;

    const cardsRight = columnRight - gap;
    const fabLeft = cardsRight + gap + theme.spacing.sm + theme.spacing.md;

    const desiredInset = windowWidth - (fabLeft + avatarSize);

    return Math.max(gap, desiredInset);
  }, [theme, windowWidth]);

  useAndroidBackToMenu(role);

  const {
    tickets,
    reportTicket,
    setReportFormOpen,
    updateTicket,
    resolveTicket,
    deleteTicket,
  } = useTicketsData();

  const { uid: sessionUid } = useSession();
  const sessionUidOpt = sessionUid ?? undefined;

  const isChef = role === 'chef';

  const { ticketId: deepLinkTicketId } = useLocalSearchParams<{
    ticketId?: string;
  }>();

  const { tab: deepLinkTab } = useLocalSearchParams<{
    tab?: string;
  }>();

  const [selectedCategoryId, setSelectedCategoryId] = useState('electrician');

  const [selectedStatusId, setSelectedStatusId] = useState(OPEN_TAB_ID);

  const navigation = useNavigation();

  const scrollRef = useRef<FlatList<TicketRow>>(null);

  const {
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
  } = useTicketsActions({
    tickets,
    reportTicket,
    updateTicket,
    resolveTicket,
    deleteTicket,
  });

  useEffect(() => {
    setReportFormOpen(isFormModalVisible, editingTicket);
  }, [isFormModalVisible, editingTicket, setReportFormOpen]);

  const statusTickets = useMemo(
    () =>
      ticketsForStatus(
        tickets,
        selectedStatusId === RESOLVED_TAB_ID ? 'Resolved' : 'Open',
      ),
    [tickets, selectedStatusId],
  );

  const categoryTickets = useMemo(
    () => ticketsForCategory(statusTickets, selectedCategoryId),
    [statusTickets, selectedCategoryId],
  );

  const {
    query,
    setQuery,
    results: visibleTickets,
  } = useTicketSearch(categoryTickets);

  useTicketsScreenEffects({
    navigation,
    scrollRef,
    setQuery,
    selectedCategoryId,
    selectedStatusId,
    setSelectedStatusId,
    setDetailsTicketId,
    deepLinkTicketId,
    deepLinkTab,
    dismissOverlays,
  });

  const rows = useMemo<TicketRow[]>(() => {
    const ticketRows: TicketRow[] = visibleTickets.map((ticket) => ({
      kind: 'ticket',
      rowKey: ticket.id,
      ticket,
    }));

    if (actionError === null || ticketRows.length === 0) {
      return ticketRows;
    }

    return [{ kind: 'error', rowKey: ERROR_ROW_KEY }, ...ticketRows];
  }, [visibleTickets, actionError]);

  const renderItem = useCallback(
    ({ item }: { item: TicketRow }) => {
      if (item.kind === 'error') {
        return (
          <Text style={styles.actionErrorRow} testID="tickets-action-error">
            {actionError}
          </Text>
        );
      }

      const ticket = item.ticket;

      return (
        <TicketCard
          ticket={ticket}
          role={role}
          sessionUid={sessionUidOpt}
          onResolve={
            isChef && ticket.status === 'Open'
              ? setResolvingTicketId
              : undefined
          }
          onShowDetails={setDetailsTicketId}
          onEdit={
            ticket.status === 'Open' &&
            ticket.raisedByUid.length > 0 &&
            ticket.raisedByUid === sessionUid
              ? openEditForm
              : undefined
          }
          onDelete={
            ticket.raisedByUid.length > 0 && ticket.raisedByUid === sessionUid
              ? openDeleteForm
              : undefined
          }
        />
      );
    },
    [
      role,
      isChef,
      sessionUid,
      sessionUidOpt,
      actionError,
      styles.actionErrorRow,
      setResolvingTicketId,
      setDetailsTicketId,
      openEditForm,
      openDeleteForm,
    ],
  );

  const renderSeparator = useCallback(
    ({ leadingItem }: { leadingItem: TicketRow | undefined }) =>
      leadingItem?.kind === 'error' ? null : (
        <View style={styles.cardSeparator} />
      ),
    [styles.cardSeparator],
  );

  const listHeader = (
    <View style={styles.listHeader}>
      <View style={styles.filterBarSticky}>
        <View style={styles.filterItem}>
          <SearchInput
            value={query}
            onChangeText={setQuery}
            placeholder={strings.tickets.searchPlaceholder}
          />
        </View>

        <View style={styles.filterItem}>
          <SegmentedToggle
            options={statusOptions}
            activeKey={selectedStatusId}
            onChange={setSelectedStatusId}
            testIDPrefix="status-tab"
            styleOverrides={segmentStyles}
          />
        </View>

        <TicketCategoryTabs
          categories={categoryOptions}
          selectedId={selectedCategoryId}
          onSelect={setSelectedCategoryId}
          isCompact={isCompact}
        />
      </View>
    </View>
  );

  const listEmpty = (
    <View>
      {actionError !== null && rows.length === 0 ? (
        <Text style={styles.actionErrorRow} testID="tickets-action-error">
          {actionError}
        </Text>
      ) : null}

      <CenteredState
        emoji={query.length > 0 ? '🔍' : strings.tickets.emptyEmoji}
        message={
          query.length > 0
            ? strings.tickets.searchNoResults
            : selectedStatusId === RESOLVED_TAB_ID
              ? strings.tickets.emptyResolvedMessage
              : strings.tickets.emptyOpenMessage
        }
        testID={
          query.length > 0 ? 'search-empty-state' : 'empty-category-state'
        }
      />
    </View>
  );

  return (
    <View style={styles.screen}>
      <Animated.View
        key={`${selectedCategoryId}:${selectedStatusId}`}
        style={styles.scroll}
        entering={FadeIn.duration(motion.transition.crossFade.enter)}
        testID="tickets-list-content"
      >
        <FlatList
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.content}
          data={rows}
          keyExtractor={rowKeyExtractor}
          renderItem={renderItem}
          ItemSeparatorComponent={renderSeparator}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={listEmpty}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          stickyHeaderIndices={[0]}
        />
      </Animated.View>

      <TicketFab
        isCompact={isCompact}
        right={fabRight}
        onPress={openRaiseForm}
      />

      <ReportIssueModal
        visible={isFormModalVisible}
        onClose={closeForm}
        onSubmit={submitForm}
        mode={editingTicket ? 'edit' : 'report'}
        initialValues={editInitialValues}
      />

      <TicketDetailsModal
        visible={detailsTicketId !== null}
        ticketId={detailsTicketId}
        isChef={isChef}
        sessionUid={sessionUidOpt}
        onDelete={deleteFromDetails}
        onClose={closeDetails}
      />

      <ConfirmDialog
        visible={resolvingTicketId !== null}
        onCancel={closeResolveDialog}
        onConfirm={() => {
          void confirmResolve();
        }}
        title={strings.tickets.resolveConfirmTitle}
        body={strings.tickets.resolveConfirmBody}
        variant="resolve"
        loading={resolving}
      />

      <ConfirmDialog
        visible={deletingTicketId !== null}
        onCancel={closeDeleteDialog}
        onConfirm={() => {
          void confirmDelete();
        }}
        title={strings.tickets.deleteConfirmTitle}
        body={strings.tickets.deleteConfirmBody}
        variant="delete"
        loading={deleting}
      />
    </View>
  );
}
