import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams, useNavigation } from 'expo-router';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import {
  ALL_CATEGORY_ID,
  OPEN_TAB_ID,
  RESOLVED_TAB_ID,
  STATUS_TABS,
  TICKET_CATEGORIES,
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
import { createSegmentOverrides } from '../../../orders/components/OrdersScreen/OrdersScreen.styles';
import { TicketCategoryTabs } from '../TicketCategoryTabs/TicketCategoryTabs';
import { ConfirmDialog } from '../../../menu/components/ConfirmDialog/ConfirmDialog';
import { ReportIssueModal } from '../ReportIssueModal/ReportIssueModal';
import { TicketDetailsModal } from '../TicketDetailsModal/TicketDetailsModal';
import { TicketFab } from './TicketFab';
import { TicketsList } from './TicketsList';
import { createStyles } from './TicketsScreen.styles';

interface TicketsScreenProps {
  role: Role;
  isCompact: boolean;
}

export function TicketsScreen({ role, isCompact }: TicketsScreenProps) {
  const theme = useTheme();

  const styles = createStyles(theme, { compact: isCompact });

  const segmentStyles = useMemo(() => createSegmentOverrides(theme), [theme]);

  const { width: windowWidth } = useWindowDimensions();

  const fabRight = useMemo(() => {
    const { menuCardMaxWidth, avatarSize } = theme.dimensions;
    const gap = theme.spacing.xl;
    // Centered content column; on narrow windows the column spans full width.
    const columnRight =
      windowWidth > menuCardMaxWidth
        ? (windowWidth + menuCardMaxWidth) / 2
        : windowWidth;
    // Menu cards sit one padding step inside the column; gap keeps the + clear.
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

  // Tabs keep inactive screens attached (detachInactiveScreens: false) so
  // switching never re-layouts the ticket list. Dismiss modal overlays when
  // the screen loses focus so a form, details or confirmation dialog can't
  // linger over another tab. A blur listener (not useIsFocused) is used so
  // tab switches don't force a re-render of the whole list: with no overlay
  // open the dismiss setters are no-ops and React bails out.
  const navigation = useNavigation();

  const scrollRef = useRef<ScrollView>(null);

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

  // Tell the context when the report (Add/Edit) form is open and, in edit
  // mode, which ticket it works on, so the card stays at its previous version
  // until the form closes — it must never update behind the still-open sheet
  // (spec 010). Closing the form without a successful submission keeps the
  // list untouched.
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

  return (
    <View style={styles.screen}>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[0]}
      >
        {/* The filter bar must be a direct element child (never wrapped in
            a Fragment) so stickyHeaderIndices can pin only it — the ticket
            list below stays free to scroll. */}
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
              options={STATUS_TABS.map((tab) => ({
                key: tab.id,
                label:
                  tab.id === RESOLVED_TAB_ID
                    ? strings.tickets.resolvedTabLabel
                    : strings.tickets.openTabLabel,
              }))}
              activeKey={selectedStatusId}
              onChange={setSelectedStatusId}
              testIDPrefix="status-tab"
              styleOverrides={segmentStyles}
            />
          </View>

          <TicketCategoryTabs
            categories={TICKET_CATEGORIES.filter(
              (category) => category.id !== ALL_CATEGORY_ID,
            )}
            selectedId={selectedCategoryId}
            onSelect={setSelectedCategoryId}
            isCompact={isCompact}
          />
        </View>

        <TicketsList
          isCompact={isCompact}
          role={role}
          sessionUid={sessionUid}
          actionError={actionError}
          visibleTickets={visibleTickets}
          query={query}
          selectedStatusId={selectedStatusId}
          onResolve={setResolvingTicketId}
          onShowDetails={setDetailsTicketId}
          onEdit={openEditForm}
          onDelete={openDeleteForm}
        />
      </ScrollView>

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
