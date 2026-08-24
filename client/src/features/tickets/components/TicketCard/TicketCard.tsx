import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import type { Ticket } from '../../types';
import { createStyles } from './TicketCard.styles';

interface TicketCardProps {
  ticket: Ticket;
  role: Role;
  /** Chef-only resolve; absent for users so no resolve UI renders. */
  onResolve?: (ticketId: string) => void;
  /** Opens the shared details modal; ownership is enforced by the caller. */
  onShowDetails?: (ticketId: string) => void;
  /** Provided only for the viewer's own Open tickets (spec 010 US1). */
  onEdit?: (ticketId: string) => void;
}

/** One reported issue: copy, relative time, status badge, chef-only resolve. */
export function TicketCard({
  ticket,
  role,
  onResolve,
  onShowDetails,
  onEdit,
}: TicketCardProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const isOpen = ticket.status === 'Open';
  const canResolve = role === 'chef' && isOpen && onResolve !== undefined;
  const canEdit = isOpen && onEdit !== undefined;

  const statusBadge = (
    <View
      testID={`ticket-status-${ticket.id}`}
      style={[styles.badge, isOpen ? styles.badgeOpen : styles.badgeResolved]}
    >
      <Text style={[isOpen ? styles.badgeOpenText : styles.badgeResolvedText]}>
        {isOpen ? strings.tickets.statusOpen : strings.tickets.statusResolved}
      </Text>
    </View>
  );

  return (
    <Pressable
      style={styles.card}
      testID={`ticket-card-${ticket.id}`}
      accessibilityRole="button"
      onPress={onShowDetails ? () => onShowDetails(ticket.id) : undefined}
    >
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
        <Text style={styles.title}>{ticket.title}</Text>
        <View style={styles.metaStack}>
          <View style={styles.metaLine}>
            <Feather name="map-pin" size={16} color={theme.colors.muted} />
            <Text style={styles.location}>{ticket.location}</Text>
            <Feather
              name="clock"
              size={15}
              color={theme.colors.muted}
              style={styles.clockIcon}
            />
            <Text style={styles.time}>{ticket.time}</Text>
          </View>
          {canResolve || canEdit ? (
            <View style={styles.actionRow}>
              {statusBadge}
              {canEdit ? (
                <Pressable
                  testID={`edit-${ticket.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={strings.tickets.editAction}
                  style={styles.editPill}
                  onPress={() => {
                    onEdit?.(ticket.id);
                  }}
                >
                  <Feather
                    name="edit-2"
                    size={15}
                    color={theme.colors.textSecondary}
                  />
                  <Text style={styles.editLabel}>{strings.menu.editItem}</Text>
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
                  <Feather
                    name="check-circle"
                    size={16}
                    color={theme.colors.green}
                  />
                  <Text style={styles.resolveLabel}>
                    {strings.tickets.markResolved}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            statusBadge
          )}
        </View>
      </View>
    </Pressable>
  );
}
