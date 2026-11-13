import { useCallback, useEffect, useMemo, useRef } from 'react';
import { FlatList, View } from 'react-native';
import { useLocalSearchParams, useNavigation } from 'expo-router';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { OPEN_TAB_ID, RESOLVED_TAB_ID } from '../../types';
import { useTicketsData } from '../../context/TicketsDataContext';
import { useTicketSearch } from '../../hooks/useTicketSearch';
import { useTicketsActions } from '../../hooks/useTicketsActions';
import { useTicketsScreenEffects } from '../../hooks/useTicketsScreenEffects';
import { useAndroidBackToMenu } from '../../../menu/hooks/useAndroidBackToMenu';
import { ConfirmDialog } from '../../../menu/components/ConfirmDialog/ConfirmDialog';
import { ReportIssueModal } from '../ReportIssueModal/ReportIssueModal';
import { TicketDetailsModal } from '../TicketDetailsModal/TicketDetailsModal';
import { TicketFab } from './TicketFab';
import { TicketsFilterBar } from './TicketsFilterBar';
import { TicketsList, type TicketRow } from './TicketsList';
import { createStyles } from './TicketsScreen.styles';

interface TicketsScreenProps {
  role: Role;
  isCompact: boolean;
  showLoadingPreview?: boolean;
}

export function TicketsScreen({
  role,
  isCompact,
  showLoadingPreview = false,
}: TicketsScreenProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  useAndroidBackToMenu(role);

  const {
    tickets,
    isLoading,
    filters,
    setFilters,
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

  const selectedCategoryId = filters.category;

  const selectedStatusId =
    filters.status === 'Resolved' ? RESOLVED_TAB_ID : OPEN_TAB_ID;

  const setSelectedCategoryId = useCallback(
    (value: string) => {
      setFilters({ category: value });
    },
    [setFilters],
  );

  const setSelectedStatusId = useCallback(
    (value: string) => {
      setFilters({
        status: value === RESOLVED_TAB_ID ? 'Resolved' : 'Open',
      });
    },
    [setFilters],
  );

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

  const { query, setQuery, results: visibleTickets } = useTicketSearch(tickets);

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

  return (
    <View style={styles.screen}>
      <TicketsList
        tickets={visibleTickets}
        isLoading={isLoading || showLoadingPreview}
        actionError={actionError}
        query={query}
        selectedStatusId={selectedStatusId}
        role={role}
        isChef={isChef}
        isCompact={isCompact}
        sessionUid={sessionUidOpt}
        scrollRef={scrollRef}
        header={
          <TicketsFilterBar
            query={query}
            onQueryChange={setQuery}
            selectedStatusId={selectedStatusId}
            onStatusChange={setSelectedStatusId}
            selectedCategoryId={selectedCategoryId}
            onCategoryChange={setSelectedCategoryId}
            isCompact={isCompact}
          />
        }
        onResolve={setResolvingTicketId}
        onShowDetails={setDetailsTicketId}
        onEdit={openEditForm}
        onDelete={openDeleteForm}
      />

      <TicketFab onPress={openRaiseForm} />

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
