import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

interface MenuScreenStyleParams {
  compact: boolean;
  bottomInset?: number;
}

export const createStyles = (
  { colors, spacing, dimensions }: Theme,
  { compact }: MenuScreenStyleParams,
) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    scroll: {
      flex: 1,
    },
    content: {
      paddingHorizontal: spacing.xl,
      paddingBottom: compact ? spacing.xxl + 40 : spacing.xxl,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      gap: spacing.md,
    },
    pausedContent: {
      flexGrow: 1,
      justifyContent: 'center',
    },
    menuColumn: {
      gap: spacing.md,
      paddingTop: spacing.xs,
    },
    filterBarSticky: {
      backgroundColor: colors.surface,
      gap: spacing.md,
      paddingTop: 0,
      paddingBottom: spacing.sm,
    },
    cardList: {
      alignItems: 'flex-start',
      gap: spacing.md + 2,
    },
  });
