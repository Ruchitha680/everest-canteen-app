import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import type { TicketStatus } from '../../types';
import {
  createStyles,
  type TicketStatusBadgeVariant,
} from './TicketStatusBadge.styles';

interface TicketStatusBadgeProps {
  status: TicketStatus;
  ticketId: string;
  variant?: TicketStatusBadgeVariant;
}

export function TicketStatusBadge({
  status,
  ticketId,
  variant = 'card',
}: TicketStatusBadgeProps) {
  const theme = useTheme();
  const { width } = useResponsive();
  const isOpen = status === 'Open';
  const card = variant === 'card';

  const styles = useMemo(
    () => createStyles(theme, { variant, width }),
    [theme, variant, width],
  );

  return (
    <View
      testID={
        card ? `ticket-status-${ticketId}` : `ticket-details-status-${ticketId}`
      }
      style={[styles.badge, isOpen ? styles.badgeOpen : styles.badgeResolved]}
    >
      <Text
        style={[
          styles.badgeLabel,
          isOpen ? styles.badgeOpenText : styles.badgeResolvedText,
        ]}
        {...(card
          ? {
              numberOfLines: 1,
              adjustsFontSizeToFit: true,
              minimumFontScale: 0.7,
            }
          : {})}
      >
        {isOpen ? strings.tickets.statusOpen : strings.tickets.statusResolved}
      </Text>
    </View>
  );
}
