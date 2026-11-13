import { AppText as Text } from '../../../../components/AppText/AppText';
import { Pressable, View } from 'react-native';
import { Trash2 } from 'lucide-react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { TicketStatusBadge } from '../TicketStatusBadge/TicketStatusBadge';
import type { Ticket } from '../../types';
import type { TicketDetailsStyles } from './TicketDetailsModal.styles';

interface TicketDetailsHeaderProps {
  ticket: Ticket;
  styles: TicketDetailsStyles;
  canDelete: boolean;
  onDelete?: (ticketId: string) => void;
}

export function TicketDetailsHeader({
  ticket,
  styles,
  canDelete,
  onDelete,
}: TicketDetailsHeaderProps) {
  const theme = useTheme();

  return (
    <View style={styles.headerRow}>
      <Text style={styles.heading}>{strings.tickets.detailsTitle}</Text>
      <View style={styles.headerActions}>
        <TicketStatusBadge
          status={ticket.status}
          ticketId={ticket.id}
          variant="sheet"
        />
        {canDelete ? (
          <Pressable
            testID={`ticket-details-delete-${ticket.id}`}
            accessibilityRole="button"
            accessibilityLabel={strings.tickets.deleteAction}
            style={styles.iconButton}
            onPress={() => onDelete?.(ticket.id)}
          >
            <Trash2 size={18} color={theme.colors.error} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
