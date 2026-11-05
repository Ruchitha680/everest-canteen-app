import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const MAX_TOOLTIP_WIDTH = 150;

export const createStyles = (
  { colors, radius, spacing, typography }: Theme,
  sizes: {
    scale: (base: number) => number;
    isPhone?: boolean;
  } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  const s = sizes.scale;
  const isPhone = sizes.isPhone ?? false;
  return StyleSheet.create({
    lineRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md + 4,
      gap: spacing.md,
    },
    lineInfo: {
      flex: 1,
      gap: 2,
    },
    imageBox: {
      width: s(84),
      height: s(84),
      borderRadius: s(20),
      overflow: 'hidden',
      backgroundColor: colors.actionBg,
    },
    imageUnavailable: {
      opacity: 0.4,
    },
    name: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[16],
      color: colors.heading,
      ...typography.wrap,
    },
    nameUnavailable: {
      color: colors.muted,
    },
    nameBlock: {
      marginTop: spacing.sm,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flexShrink: 1,
    },
    nameGutter: {
      width: isPhone ? 0 : MAX_TOOLTIP_WIDTH,
    },
    unavailableText: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.xs,
      lineHeight: typography.lineHeight[12],
      color: colors.muted,
    },
    removeButton: {
      alignItems: 'center',
      justifyContent: 'center',
      width: 28,
      height: 28,
      borderRadius: radius.control,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    metaControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      transform: [{ translateY: -spacing.lg }],
    },
    metaStepper: {
      justifyContent: 'center',
    },
    price: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size[18],
      color: colors.heading,
    },
  });
};
