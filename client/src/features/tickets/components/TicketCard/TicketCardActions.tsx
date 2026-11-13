import { AppText as Text } from '../../../../components/AppText/AppText';
import { Pressable, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { TicketStatusBadge } from '../TicketStatusBadge/TicketStatusBadge';
import type { Ticket } from '../../types';
import type { TicketCardStyles } from './TicketCard.styles';

interface TicketCardActionsProps {
  ticket: Ticket;
  styles: TicketCardStyles;
  canResolve: boolean;
  onResolve?: (ticketId: string) => void;
  onShowDetails?: (ticketId: string) => void;
}

export function TicketCardActions({
  ticket,
  styles,
  canResolve,
  onResolve,
  onShowDetails,
}: TicketCardActionsProps) {
  return (
    <View style={styles.actionRow}>
      <TicketStatusBadge status={ticket.status} ticketId={ticket.id} />
      {onShowDetails ? (
        <Pressable
          testID={`view-details-${ticket.id}`}
          accessibilityRole="button"
          accessibilityLabel={strings.tickets.viewDetails}
          style={styles.actionPill}
          onPress={() => onShowDetails(ticket.id)}
        >
          <Text
            style={styles.actionLabel}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {strings.tickets.viewDetails}
          </Text>
        </Pressable>
      ) : null}
      {canResolve ? (
        <Pressable
          testID={`resolve-${ticket.id}`}
          accessibilityRole="button"
          accessibilityLabel={strings.tickets.markResolved}
          style={styles.resolvePill}
          onPress={() => {
            onResolve?.(ticket.id);
          }}
        >
          <Text
            style={styles.resolveLabel}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {strings.tickets.markResolved}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
