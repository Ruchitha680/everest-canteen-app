import { StyleSheet } from 'react-native';

import { BREAKPOINTS, scale as scaleValue } from '../../../../utils/responsive';
import type { Theme } from '../../../../theme/theme';

export type TicketStatusBadgeVariant = 'card' | 'sheet';

interface TicketStatusBadgeStyleParams {
  variant: TicketStatusBadgeVariant;
  width: number;
}

export const createStyles = (
  { colors, spacing, radius, typography }: Theme,
  { variant, width }: TicketStatusBadgeStyleParams,
) => {
  const card = variant === 'card';
  const phone = width < BREAKPOINTS.phone;
  const s = card
    ? (base: number) => scaleValue(width, base)
    : (base: number) => base;

  return StyleSheet.create({
    badge: card
      ? {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          height: s(spacing.lg + 18),
          borderRadius: radius.statusPill,
          paddingHorizontal: spacing.md,
          flexShrink: phone ? 0 : 1,
          minWidth: 0,
        }
      : {
          alignSelf: 'flex-start',
          borderRadius: radius.statusPill,
          paddingHorizontal: spacing.md + 2,
          paddingVertical: spacing.xs + 2,
        },
    badgeOpen: {
      backgroundColor: colors.lightDelete,
      ...(card
        ? { paddingHorizontal: (phone ? spacing.sm : spacing.md) + spacing.xs }
        : {}),
    },
    badgeResolved: {
      backgroundColor: colors.lightGreen,
    },
    badgeLabel: card
      ? {
          flexShrink: 1,
          minWidth: 0,
          fontFamily: typography.family.semibold,
          fontSize: phone ? typography.size[13] : typography.size.xs,
          textAlign: 'center',
        }
      : {
          fontFamily: typography.family.semibold,
          fontSize: typography.size.sm,
        },
    badgeOpenText: {
      color: colors.error,
    },
    badgeResolvedText: {
      color: colors.green,
    },
  });
};
