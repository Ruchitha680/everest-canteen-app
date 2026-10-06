import { memo, useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SquarePen, Trash2 } from 'lucide-react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import type { Role } from '../../../auth/types';
import type { Ticket } from '../../types';
import { createStyles } from './TicketCard.styles';

const MAX_LOCATION_WORDS = 12;

function truncateLocation(
  location: string,
  maxWords = MAX_LOCATION_WORDS,
): string {
  const words = location.trim().split(/\s+/);
  if (words.length <= maxWords) return location;
  return `${words.slice(0, maxWords).join(' ')}…`;
}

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

  const statusBadge = (
    <View
      testID={`ticket-status-${ticket.id}`}
      style={[styles.badge, isOpen ? styles.badgeOpen : styles.badgeResolved]}
    >
      <Text
        style={[isOpen ? styles.badgeOpenText : styles.badgeResolvedText]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {isOpen ? strings.tickets.statusOpen : strings.tickets.statusResolved}
      </Text>
    </View>
  );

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
                  <SquarePen size={18} color={theme.colors.textSecondary} />
                </Pressable>
              ) : null}
              {canDelete ? (
                <Pressable
                  testID={`delete-${ticket.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={strings.tickets.deleteAction}
                  style={styles.editIconButton}
                  onPress={() => {
                    onDelete?.(ticket.id);
                  }}
                >
                  <Trash2 size={18} color={theme.colors.textSecondary} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
        <View style={styles.metaStack}>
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
              <Feather
                name="user"
                size={13}
                color={theme.colors.textSecondary}
              />
              <Text style={styles.raisedByText}>
                {strings.tickets.raisedByLabel}{' '}
                {strings.tickets.raisedByYou ?? 'you'}
              </Text>
            </View>
          ) : null}
          <View style={styles.actionRow}>
            {statusBadge}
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
        </View>
      </View>
    </View>
  );
});
