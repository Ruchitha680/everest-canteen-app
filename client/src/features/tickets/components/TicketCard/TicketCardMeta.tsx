import { AppText as Text } from '../../../../components/AppText/AppText';
import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '../../../../theme/ThemeProvider';
import { truncateLocation } from '../../services/ticketService';
import type { Ticket } from '../../types';
import type { TicketCardStyles } from './TicketCard.styles';

interface TicketCardMetaProps {
  ticket: Ticket;
  styles: TicketCardStyles;
}

export function TicketCardMeta({ ticket, styles }: TicketCardMetaProps) {
  const theme = useTheme();

  return (
    <View style={styles.metaLine}>
      <View style={styles.metaIconColumn}>
        <Feather name="map-pin" size={16} color={theme.colors.muted} />
      </View>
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
  );
}
