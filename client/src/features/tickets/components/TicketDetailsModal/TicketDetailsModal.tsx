import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Trash2 } from 'lucide-react-native';

import strings from '../../../../constants/strings.json';
import { AppButton } from '../../../../components/AppButton/AppButton';
import { AppModal } from '../../../../components/AppModal/AppModal';
import { useTheme } from '../../../../theme/ThemeProvider';
import { ApiError } from '../../../../services/api/apiClient';
import { TICKET_CATEGORIES, type Ticket } from '../../types';
import { fetchTicketDetails } from '../../services/ticketApi';
import { formatOrderTimestamp } from '../../../orders/components/OrderCard/formatOrderTimestamp';
import { createStyles } from './TicketDetailsModal.styles';
import { LoadingOverlay } from './LoadingOverlay';

interface TicketDetailsModalProps {
  visible: boolean;
  ticketId: string | null;
  /** Chefs see every ticket; users see own only. */
  isChef: boolean;
  /** Viewer's uid for "Raised by you" distinction. */
  sessionUid?: string;
  onClose: () => void;
  onDelete?: (ticketId: string) => void;
}

type DetailsState =
  | { kind: 'loading' }
  | { kind: 'ready'; ticket: Ticket }
  | { kind: 'error'; message: string };

function errorMessageFor(error: unknown): string {
  if (error instanceof ApiError && error.code === 'NOT_FOUND') {
    return strings.tickets.detailsNotFound;
  }
  if (error instanceof ApiError && error.code === 'FORBIDDEN') {
    return strings.tickets.detailsUnauthorized;
  }
  return strings.tickets.detailsLoadFailed;
}

function maxSheetHeight(windowHeight: number): number {
  return Math.min(Math.round(windowHeight * 0.92), 680);
}
export function TicketDetailsModal({
  visible,
  ticketId,
  isChef,
  sessionUid,
  onClose,
  onDelete,
}: TicketDetailsModalProps) {
  const theme = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const styles = createStyles(theme, maxSheetHeight(windowHeight));
  const [state, setState] = useState<DetailsState>({ kind: 'loading' });
  const prevVisibleRef = useRef(false);


  if (visible && !prevVisibleRef.current) {
    prevVisibleRef.current = true;
    setState({ kind: 'loading' });
  } else if (!visible) {
    prevVisibleRef.current = false;
  }

  useEffect(() => {
    if (!visible || !ticketId) {
      return undefined;
    }
    let active = true;
    setState({ kind: 'loading' });
    fetchTicketDetails(ticketId, isChef)
      .then((ticket) => {
        if (!active) {
          return;
        }
        if (ticket) {
          setState({ kind: 'ready', ticket });
        } else {
          setState({
            kind: 'error',
            message: strings.tickets.detailsLoadFailed,
          });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setState({ kind: 'error', message: errorMessageFor(error) });
        }
      });
    return () => {
      active = false;
    };
  }, [visible, ticketId, isChef]);

  return (
    <>
      {visible && state.kind === 'loading' ? (
        <LoadingOverlay
          a11yLabel={strings.tickets.detailsLoading}
          onRequestClose={onClose}
        />
      ) : null}
      <AppModal
        visible={visible && state.kind !== 'loading'}
        onClose={onClose}
        closeOnOutsidePress={false}
      >
        <View style={styles.sheet} testID="ticket-details-modal">
          {state.kind === 'error' ? (
            <Text style={styles.errorText} testID="ticket-details-error">
              {state.message}
            </Text>
          ) : null}
          {state.kind === 'ready' ? (
            <View style={styles.content} testID="ticket-details-content">
              <View style={styles.headerRow}>
                <Text style={styles.heading}>
                  {strings.tickets.detailsTitle}
                </Text>
                <View style={styles.headerActions}>
                  <View
                    style={[
                      styles.statusBadge,
                      state.ticket.status === 'Open'
                        ? styles.statusOpen
                        : styles.statusResolved,
                    ]}
                    testID={`ticket-details-status-${state.ticket.id}`}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        state.ticket.status === 'Open'
                          ? styles.statusOpenText
                          : styles.statusResolvedText,
                      ]}
                    >
                      {state.ticket.status === 'Open'
                        ? strings.tickets.statusOpen
                        : strings.tickets.statusResolved}
                    </Text>
                  </View>
                  {onDelete &&
                  sessionUid &&
                  sessionUid.length > 0 &&
                  state.ticket.raisedByUid === sessionUid &&
                  state.ticket.status === 'Open' ? (
                    <Pressable
                      testID={`ticket-details-delete-${state.ticket.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={strings.tickets.deleteAction}
                      style={styles.iconButton}
                      onPress={() => onDelete(state.ticket.id)}
                    >
                      <Trash2 size={18} color={theme.colors.error} />
                    </Pressable>
                  ) : null}
                </View>
              </View>
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.rows}
                showsVerticalScrollIndicator={false}
              >
                <DetailRow
                  label={strings.tickets.titleLabel}
                  value={state.ticket.title}
                />
                <View style={styles.divider} />
                <DetailRow
                  label={strings.tickets.locationLabel}
                  value={state.ticket.location}
                />
                <View style={styles.divider} />
                <DetailRow
                  label={strings.tickets.categoryLabel}
                  value={
                    TICKET_CATEGORIES.find(
                      (entry) => entry.id === state.ticket.category,
                    )?.label ?? state.ticket.category
                  }
                  icon={
                    TICKET_CATEGORIES.find(
                      (entry) => entry.id === state.ticket.category,
                    )?.emoji
                  }
                />
                <View style={styles.divider} />
                <DetailRow
                  label={strings.tickets.raisedByLabel}
                  value={
                    sessionUid &&
                    state.ticket.raisedByUid === sessionUid &&
                    state.ticket.raisedByUid.length > 0
                      ? `${state.ticket.raisedByName} (${strings.tickets.raisedByYou ?? 'you'})`
                      : state.ticket.raisedByName
                  }
                  testID={`ticket-raised-by-${state.ticket.id}`}
                />
                <View style={styles.divider} />
                <DetailRow
                  label={strings.tickets.createdLabel}
                  value={
                    state.ticket.createdAt
                      ? formatOrderTimestamp(state.ticket.createdAt)
                      : state.ticket.time
                  }
                />
                {state.ticket.description.length > 0 ? (
                  <>
                    <View style={styles.divider} />
                    <DetailRow
                      label={strings.tickets.descriptionLabel}
                      value={state.ticket.description}
                    />
                  </>
                ) : null}
              </ScrollView>
            </View>
          ) : null}
          <View style={styles.footer}>
            <AppButton
              label={strings.tickets.close}
              onPress={onClose}
              testID="ticket-details-close"
            />
          </View>
        </View>
      </AppModal>
    </>
  );
}

function DetailRow({
  label,
  value,
  icon,
  testID,
}: {
  label: string;
  value: string;
  icon?: string;
  testID?: string;
}) {
  const theme = useTheme();
  const styles = createStyles(theme);
  return (
    <View style={styles.row}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} testID={testID}>
        {icon ? `${icon} ${value}` : value}
      </Text>
    </View>
  );
}
