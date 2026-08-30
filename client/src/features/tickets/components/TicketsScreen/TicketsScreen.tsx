import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';

import strings from '../../../../constants/strings.json';
import {
  useActiveColorScheme,
  useTheme,
} from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { useCart } from '../../../cart/context/CartContext';
import { useHasUnavailableInCart } from '../../../cart/hooks/useHasUnavailableInCart';
import {
  ALL_CATEGORY_ID,
  TICKET_CATEGORIES,
  type TicketCategoryId,
} from '../../types';
import { useTicketsData } from '../../context/TicketsDataContext';
import { ticketsForCategory } from '../../services/ticketService';
import { useTicketSearch } from '../../hooks/useTicketSearch';
import { SearchInput } from '../../../menu/components/SearchInput/SearchInput';
import { AppHeader } from '../../../menu/components/AppHeader/AppHeader';
import { useAndroidBackToMenu } from '../../../menu/hooks/useAndroidBackToMenu';
import { TicketCategoryTabs } from '../TicketCategoryTabs/TicketCategoryTabs';
import { BottomTabBar } from '../../../menu/components/BottomTabBar/BottomTabBar';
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
  const colorScheme = useActiveColorScheme();

  useAndroidBackToMenu(role);

  const { tickets, reportTicket, updateTicket, resolveTicket } =
    useTicketsData();

  const { uid: sessionUid } = useSession();
  const sessionUidOpt = sessionUid ?? undefined;

  const cart = useCart();
  const hasUnavailable = useHasUnavailableInCart();
  const isChef = role === 'chef';

  const { ticketId: deepLinkTicketId } = useLocalSearchParams<{
    ticketId?: string;
  }>();

  const [selectedCategoryId, setSelectedCategoryId] = useState(ALL_CATEGORY_ID);

  const [isFormModalVisible, setIsFormModalVisible] = useState(false);

  /** Present while editing an own ticket; null means raise-report mode. */
  const [editingTicket, setEditingTicket] = useState<string | null>(null);

  const [detailsTicketId, setDetailsTicketId] = useState<string | null>(null);

  const [resolvingTicketId, setResolvingTicketId] = useState<string | null>(
    null,
  );

  const [actionError, setActionError] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resolveInFlightRef = useRef(false);
  const [resolving, setResolving] = useState(false);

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

  const categoryTickets = useMemo(
    () => ticketsForCategory(tickets, selectedCategoryId),
    [tickets, selectedCategoryId],
  );

  const {
    query,
    setQuery,
    results: visibleTickets,
  } = useTicketSearch(categoryTickets);

  const selectedCategory = TICKET_CATEGORIES.find(
    (category) => category.id === selectedCategoryId,
  );

  // Reset search when switching category tabs.
  useEffect(() => {
    setQuery('');
  }, [selectedCategoryId, setQuery]);

  // A push notification may deep-link to a specific ticket: on Web the service
  // worker (notificationclick) either focuses an open tab and posts an
  // OPEN_TICKET window message, or opens /tickets?ticketId=...; on native the
  // notification tap routes here with the same query param. Both just open the
  // details modal for that ticket.
  useEffect(() => {
    if (typeof deepLinkTicketId === 'string' && deepLinkTicketId.length > 0) {
      setDetailsTicketId(deepLinkTicketId);
    }
  }, [deepLinkTicketId]);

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

  function handleTabSelect(tab: 'menu' | 'orders' | 'tickets'): void {
    if (tab === 'tickets') {
      return;
    }

    router.push(`/${tab}`);
  }

  function openRaiseForm(): void {
    setActionError(null);
    setEditingTicket(null);
    setIsFormModalVisible(true);
  }

  function openEditForm(ticketId: string): void {
    setActionError(null);
    setEditingTicket(ticketId);
    setIsFormModalVisible(true);
  }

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

  return (
    <View style={styles.screen}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />

      <AppHeader
        role={role}
        isCompact={isCompact}
        activeTab="tickets"
        onSelectTab={handleTabSelect}
        ordersDot={cart.hasItems}
        ordersDotWarning={hasUnavailable}
      />

      <ScrollView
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
          <SearchInput
            value={query}
            onChangeText={setQuery}
            placeholder={strings.tickets.searchPlaceholder}
          />
          <TicketCategoryTabs
            categories={TICKET_CATEGORIES}
            selectedId={selectedCategoryId}
            onSelect={setSelectedCategoryId}
            isCompact={isCompact}
          />
        </View>

        <View style={styles.sectionHeading} testID="category-heading">
          <Text style={styles.sectionEmoji}>{selectedCategory?.emoji}</Text>
          <Text style={styles.sectionTitle}>{selectedCategory?.label}</Text>
        </View>

        {actionError ? (
          <Text style={styles.actionError} testID="tickets-action-error">
            {actionError}
          </Text>
        ) : null}

        {visibleTickets.length === 0 ? (
          <CenteredState
            emoji={
              query.length > 0
                ? '🔍'
                : (selectedCategory?.emoji ?? strings.menu.emptyCategoryEmoji)
            }
            message={
              query.length > 0
                ? strings.tickets.searchNoResults
                : strings.tickets.emptyMessage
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
              />
            ))}
          </View>
        )}
      </ScrollView>

      <Pressable
        testID="fab-report-ticket"
        accessibilityRole="button"
        accessibilityLabel={strings.tickets.reportTitle}
        style={styles.fab}
        onPress={openRaiseForm}
      >
        <Text style={styles.fabIcon}>+</Text>
      </Pressable>

      {isCompact ? (
        <BottomTabBar
          activeTab="tickets"
          onSelect={handleTabSelect}
          ordersDot={cart.hasItems}
          ordersDotWarning={hasUnavailable}
        />
      ) : null}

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
