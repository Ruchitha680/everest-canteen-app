import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { View, useWindowDimensions } from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppButton } from '../../../../components/AppButton/AppButton';
import { AppModal } from '../../../../components/AppModal/AppModal';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useTicketDetails } from '../../hooks/useTicketDetails';
import { maxSheetHeight } from '../sheetLayout';
import { LoadingOverlay } from './LoadingOverlay';
import { TicketDetailsHeader } from './TicketDetailsHeader';
import { TicketDetailsRows } from './TicketDetailsRows';
import { createStyles } from './TicketDetailsModal.styles';

interface TicketDetailsModalProps {
  visible: boolean;
  ticketId: string | null;
  isChef: boolean;
  sessionUid?: string;
  onClose: () => void;
  onDelete?: (ticketId: string) => void;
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
  const styles = useMemo(
    () => createStyles(theme, maxSheetHeight(windowHeight)),
    [theme, windowHeight],
  );
  const state = useTicketDetails(visible, ticketId, isChef);
  const ticket = state.kind === 'ready' ? state.ticket : null;

  const canDelete =
    ticket !== null &&
    onDelete !== undefined &&
    sessionUid !== undefined &&
    sessionUid.length > 0 &&
    ticket.raisedByUid === sessionUid &&
    ticket.status === 'Open';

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
          {ticket !== null ? (
            <View style={styles.content} testID="ticket-details-content">
              <TicketDetailsHeader
                ticket={ticket}
                styles={styles}
                canDelete={canDelete}
                onDelete={onDelete}
              />
              <TicketDetailsRows
                ticket={ticket}
                styles={styles}
                sessionUid={sessionUid}
              />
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
