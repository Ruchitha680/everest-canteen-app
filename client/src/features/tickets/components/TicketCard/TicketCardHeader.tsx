import { AppText as Text } from '../../../../components/AppText/AppText';
import { Pressable, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { PencilLine } from 'lucide-react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { Ticket } from '../../types';
import type { TicketCardStyles } from './TicketCard.styles';

interface TicketCardHeaderProps {
  ticket: Ticket;
  styles: TicketCardStyles;
  isOwnTicket: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onShowDetails?: (ticketId: string) => void;
  onEdit?: (ticketId: string) => void;
  onDelete?: (ticketId: string) => void;
}

export function TicketCardHeader({
  ticket,
  styles,
  isOwnTicket,
  canEdit,
  canDelete,
  onShowDetails,
  onEdit,
  onDelete,
}: TicketCardHeaderProps) {
  const theme = useTheme();

  return (
    <View style={styles.cardHeader}>
      <Pressable
        accessibilityLabel={
          isOwnTicket
            ? `${ticket.title}, ${strings.tickets.raisedByLabel} ${strings.tickets.raisedByYou ?? 'you'}`
            : ticket.title
        }
        onPress={onShowDetails ? () => onShowDetails(ticket.id) : undefined}
        style={styles.titlePressable}
      >
        <Text numberOfLines={2} style={styles.title}>
          {ticket.title}
        </Text>
      </Pressable>
      {canEdit || canDelete ? (
        <View style={styles.cardActions}>
          {canEdit ? (
            <Pressable
              testID={`edit-${ticket.id}`}
              accessibilityRole="button"
              accessibilityLabel={strings.tickets.editAction}
              style={styles.editIconButton}
              onPress={() => {
                onEdit?.(ticket.id);
              }}
            >
              <PencilLine size={16} color={theme.colors.textSecondary} />
            </Pressable>
          ) : null}
          {canDelete ? (
            <Pressable
              testID={`delete-${ticket.id}`}
              accessibilityRole="button"
              accessibilityLabel={strings.tickets.deleteAction}
              style={styles.deleteIconButton}
              onPress={() => {
                onDelete?.(ticket.id);
              }}
            >
              <MaterialCommunityIcons
                name="delete-outline"
                size={18}
                color={theme.colors.accent}
              />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
