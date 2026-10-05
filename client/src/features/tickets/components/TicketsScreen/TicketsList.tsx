import { Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { motion } from '../../../../theme/motion';
import type { Role } from '../../../auth/types';
import { RESOLVED_TAB_ID, type Ticket } from '../../types';
import { CenteredState } from '../../../menu/components/CenteredState/CenteredState';
import { TicketCard } from '../TicketCard/TicketCard';
import { createStyles } from './TicketsList.styles';

export function TicketsList({
  isCompact,
  role,
  sessionUid,
  actionError,
  visibleTickets,
  query,
  selectedCategoryId,
  selectedStatusId,
  onResolve,
  onShowDetails,
  onEdit,
  onDelete,
}: {
  isCompact: boolean;
  role: Role;
  sessionUid: string | null;
  actionError: string | null;
  visibleTickets: Ticket[];
  query: string;
  selectedCategoryId: string;
  selectedStatusId: string;
  onResolve: (ticketId: string) => void;
  onShowDetails: (ticketId: string) => void;
  onEdit: (ticketId: string) => void;
  onDelete: (ticketId: string) => void;
}) {
  const theme = useTheme();
  const styles = createStyles(theme, { compact: isCompact });
  const isChef = role === 'chef';
  const sessionUidOpt = sessionUid ?? undefined;

  // Remounting on the active category and status makes Reanimated replay the
  // fade, so switching filters reads as a transition instead of a hard swap.
  // The search query is deliberately left out: re-fading on every keystroke
  // would flicker while the user is still typing.
  const filterKey = `${selectedCategoryId}:${selectedStatusId}`;

  return (
    <>
      {actionError ? (
        <Text style={styles.actionError} testID="tickets-action-error">
          {actionError}
        </Text>
      ) : null}

      <Animated.View
        key={filterKey}
        testID="tickets-list-content"
        entering={FadeIn.duration(motion.transition.crossFade.enter)}
      >
        {visibleTickets.length === 0 ? (
          <CenteredState
            emoji={query.length > 0 ? '🔍' : strings.tickets.emptyEmoji}
            message={
              query.length > 0
                ? strings.tickets.searchNoResults
                : selectedStatusId === RESOLVED_TAB_ID
                  ? strings.tickets.emptyResolvedMessage
                  : strings.tickets.emptyOpenMessage
            }
            testID={
              query.length > 0 ? 'search-empty-state' : 'empty-category-state'
            }
          />
        ) : (
          <View style={styles.cardList}>
            {visibleTickets.map((ticket) => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                role={role}
                sessionUid={sessionUidOpt}
                onResolve={
                  isChef && ticket.status === 'Open' ? onResolve : undefined
                }
                onShowDetails={onShowDetails}
                onEdit={
                  ticket.status === 'Open' &&
                  ticket.raisedByUid.length > 0 &&
                  ticket.raisedByUid === sessionUid
                    ? onEdit
                    : undefined
                }
                onDelete={
                  ticket.raisedByUid.length > 0 &&
                  ticket.raisedByUid === sessionUid
                    ? onDelete
                    : undefined
                }
              />
            ))}
          </View>
        )}
      </Animated.View>
    </>
  );
}
