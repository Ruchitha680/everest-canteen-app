import { memo, useMemo } from 'react';
import { View } from 'react-native';
import { AppText as Text } from '../../../../components/AppText/AppText';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import type { Role } from '../../../auth/types';
import type { Ticket } from '../../types';
import { TicketCardActions } from './TicketCardActions';
import { TicketCardHeader } from './TicketCardHeader';
import { TicketCardMeta } from './TicketCardMeta';
import { createStyles } from './TicketCard.styles';

interface TicketCardProps {
  ticket: Ticket;
  role: Role;
  onResolve?: (ticketId: string) => void;
  onShowDetails?: (ticketId: string) => void;
  onEdit?: (ticketId: string) => void;
  onDelete?: (ticketId: string) => void;
  sessionUid?: string;
}

export const TicketCard = memo(function TicketCard({
  ticket,
  role,
  onResolve,
  onShowDetails,
  onEdit,
  onDelete,
  sessionUid,
}: TicketCardProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () =>
      createStyles(theme, {
        scale: responsive.scale,
        phone: responsive.isPhone,
        width: responsive.width,
      }),
    [theme, responsive.width],
  );

  const isOpen = ticket.status === 'Open';
  const canResolve = role === 'chef' && isOpen && onResolve !== undefined;
  const canEdit = isOpen && onEdit !== undefined;
  const isOwnTicket =
    sessionUid !== undefined &&
    sessionUid.length > 0 &&
    ticket.raisedByUid === sessionUid;
  const canDelete = isOwnTicket && isOpen && onDelete !== undefined;

  return (
    <View style={styles.card} testID={`ticket-card-${ticket.id}`}>
      <View
        style={styles.dotGutter}
        accessible
        accessibilityLabel={
          isOpen ? strings.tickets.statusOpen : strings.tickets.statusResolved
        }
      >
        <View
          testID={`ticket-dot-${ticket.id}`}
          style={[
            styles.statusDot,
            isOpen ? styles.dotOpen : styles.dotResolved,
          ]}
        />
      </View>
      <View style={styles.cardBody}>
        <TicketCardHeader
          ticket={ticket}
          styles={styles}
          isOwnTicket={isOwnTicket}
          canEdit={canEdit}
          canDelete={canDelete}
          onShowDetails={onShowDetails}
          onEdit={onEdit}
          onDelete={onDelete}
        />
        <View style={styles.metaStack}>
          {ticket.description.trim().length > 0 ? (
            <View style={styles.descriptionRow}>
              <View style={styles.metaIconColumn}>
                <Feather
                  name="file-text"
                  size={16}
                  color={theme.colors.muted}
                />
              </View>
              <Text style={styles.description} numberOfLines={2}>
                {ticket.description}
              </Text>
            </View>
          ) : null}
          <TicketCardMeta
            ticket={ticket}
            styles={styles}
          />
          <TicketCardActions
            ticket={ticket}
            styles={styles}
            canResolve={canResolve}
            onResolve={onResolve}
            onShowDetails={onShowDetails}
          />
        </View>
      </View>
    </View>
  );
});
