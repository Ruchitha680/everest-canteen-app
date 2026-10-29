import { AppText as Text } from '../../../../components/AppText/AppText';
import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { truncateLocation } from '../../services/ticketService';
import type { Ticket } from '../../types';
import type { TicketCardStyles } from './TicketCard.styles';

interface TicketCardMetaProps {
  ticket: Ticket;
  styles: TicketCardStyles;
  isOwnTicket: boolean;
}

export function TicketCardMeta({
  ticket,
  styles,
  isOwnTicket,
}: TicketCardMetaProps) {
  const theme = useTheme();

  return (
    <>
      <View style={styles.metaLine}>
        <Feather name="map-pin" size={16} color={theme.colors.muted} />
        <Text style={styles.location} numberOfLines={1}>
          {truncateLocation(ticket.location)}
        </Text>
        <View
          style={styles.metaTimeRow}
          testID={`ticket-meta-time-${ticket.id}`}
        >
          <Feather name="clock" size={15} color={theme.colors.muted} />
          <Text style={styles.time}>{ticket.time}</Text>
        </View>
      </View>
      {isOwnTicket ? (
        <View
          style={styles.raisedByBadge}
          testID={`raised-by-you-${ticket.id}`}
        >
          <Feather name="user" size={13} color={theme.colors.textSecondary} />
          <Text style={styles.raisedByText}>
            {strings.tickets.raisedByLabel}{' '}
            {strings.tickets.raisedByYou ?? 'you'}
          </Text>
        </View>
      ) : null}
    </>
  );
}
