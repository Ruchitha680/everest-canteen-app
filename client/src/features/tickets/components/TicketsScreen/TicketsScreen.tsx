import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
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
  type TicketCategoryId,
} from '../../types';
import { useTicketsData } from '../../context/TicketsDataContext';
import {
  ticketsForCategory,
  ticketsForStatus,
} from '../../services/ticketService';
import { useTicketSearch } from '../../hooks/useTicketSearch';
import { SearchInput } from '../../../menu/components/SearchInput/SearchInput';
import { useAndroidBackToMenu } from '../../../menu/hooks/useAndroidBackToMenu';
import { SegmentedToggle } from '../../../../components/SegmentedToggle/SegmentedToggle';
import { createSegmentOverrides } from '../../../orders/components/OrdersScreen/OrdersScreen.styles';
import { TicketCategoryTabs } from '../TicketCategoryTabs/TicketCategoryTabs';
import { CenteredState } from '../../../menu/components/CenteredState/CenteredState';
import { ConfirmDialog } from '../../../menu/components/ConfirmDialog/ConfirmDialog';
import { TicketCard } from '../TicketCard/TicketCard';
import { ReportIssueModal } from '../ReportIssueModal/ReportIssueModal';
import { TicketDetailsModal } from '../TicketDetailsModal/TicketDetailsModal';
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

  const { tickets, reportTicket, updateTicket, resolveTicket, deleteTicket } =
    useTicketsData();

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

  const [isFormModalVisible, setIsFormModalVisible] = useState(false);

  const [editingTicket, setEditingTicket] = useState<string | null>(null);

  const [detailsTicketId, setDetailsTicketId] = useState<string | null>(null);

  const [resolvingTicketId, setResolvingTicketId] = useState<string | null>(
    null,
  );

  const [deletingTicketId, setDeletingTicketId] = useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resolveInFlightRef = useRef(false);

  const [resolving, setResolving] = useState(false);

  const deleteInFlightRef = useRef(false);

  const [deleting, setDeleting] = useState(false);

  // Tabs keep inactive screens attached (detachInactiveScreens: false) so
  // switching never re-layouts the ticket list. Dismiss modal overlays when
  // the screen loses focus so a form, details or confirmation dialog can't
  // linger over another tab. A blur listener (not useIsFocused) is used so
  // tab switches don't force a re-render of the whole list: with no overlay
  // open the dismiss setters are no-ops and React bails out.
  const navigation = useNavigation();

  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [selectedStatusId, selectedCategoryId]);

  useEffect(
    () =>
      navigation.addListener('focus', () => {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
        // Returning to the screen (tabs keep it mounted) should always surface
        // the default Open tab rather than a previously-selected one.
        setSelectedStatusId(OPEN_TAB_ID);
      }),
    [navigation],
  );

  useEffect(
    () =>
      navigation.addListener('blur', () => {
        setIsFormModalVisible(false);
        setEditingTicket(null);
        setDetailsTicketId(null);
        setResolvingTicketId(null);
        setDeletingTicketId(null);
      }),
    [navigation],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  function showToast(message: string): void {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }

    setToastMessage(message);

    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToastMessage(null);
    }, 3000);
  }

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

  useEffect(() => {
    setQuery('');
  }, [selectedCategoryId, selectedStatusId, setQuery]);

  useEffect(() => {
    if (typeof deepLinkTicketId === 'string' && deepLinkTicketId.length > 0) {
      setDetailsTicketId(deepLinkTicketId);
    }
  }, [deepLinkTicketId]);

  useEffect(() => {
    if (deepLinkTab === RESOLVED_TAB_ID) {
      setSelectedStatusId(RESOLVED_TAB_ID);
    }
  }, [deepLinkTab]);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return undefined;
    }

    const onMessage = (event: MessageEvent): void => {
      const { type, ticketId: eventTicketId } = event.data ?? {};

      if (type === 'OPEN_TICKET' && typeof eventTicketId === 'string') {
        setDetailsTicketId(eventTicketId);
      }
    };

    window.addEventListener('message', onMessage);

    return () => {
      window.removeEventListener('message', onMessage);
    };
  }, []);

  // Stable prefill so reopening the sheet doesn't reset the form mid-edit.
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
        isEdit ? strings.tickets.updateSuccess : strings.tickets.reportSuccess,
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
  }

  const openDeleteForm = useCallback((ticketId: string) => {
    setActionError(null);
    setDeletingTicketId(ticketId);
  }, []);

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
      showToast(strings.tickets.deleteSuccess);
    } else {
      setActionError(strings.tickets.actionFailed);
    }
  }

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

        {actionError ? (
          <Text style={styles.actionError} testID="tickets-action-error">
            {actionError}
          </Text>
        ) : null}

        {visibleTickets.length === 0 ? (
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
        ) : (
          <View style={styles.cardList}>
            {visibleTickets.map((ticket) => (
              <TicketCard
                key={ticket.id}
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
                  ticket.raisedByUid.length > 0 &&
                  ticket.raisedByUid === sessionUid
                    ? openDeleteForm
                    : undefined
                }
              />
            ))}
          </View>
        )}
      </ScrollView>

      <Pressable
        testID="fab-report-ticket"
        accessibilityRole="button"
        accessibilityLabel={strings.tickets.reportTitle}
        style={[styles.fab, { right: fabRight }]}
        onPress={openRaiseForm}
      >
        <Text style={styles.fabIcon}>+</Text>
      </Pressable>

      <ReportIssueModal
        visible={isFormModalVisible}
        onClose={() => {
          setIsFormModalVisible(false);
          setEditingTicket(null);
        }}
        onSubmit={submitForm}
        mode={editingTicket ? 'edit' : 'report'}
        initialValues={editInitialValues}
      />

      <TicketDetailsModal
        visible={detailsTicketId !== null}
        ticketId={detailsTicketId}
        isChef={isChef}
        sessionUid={sessionUidOpt}
        onDelete={(ticketId) => {
          setDetailsTicketId(null);
          openDeleteForm(ticketId);
        }}
        onClose={() => {
          setDetailsTicketId(null);
        }}
      />

      <ConfirmDialog
        visible={resolvingTicketId !== null}
        onCancel={() => {
          setResolvingTicketId(null);
        }}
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
        onCancel={() => {
          setDeletingTicketId(null);
        }}
        onConfirm={() => {
          void confirmDelete();
        }}
        title={strings.tickets.deleteConfirmTitle}
        body={strings.tickets.deleteConfirmBody}
        variant="delete"
        loading={deleting}
      />

      {toastMessage ? (
        <View
          style={styles.toast}
          testID="tickets-toast"
          accessibilityRole="alert"
        >
          <Feather name="check-circle" size={18} color={theme.colors.green} />
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      ) : null}
    </View>
  );
}
