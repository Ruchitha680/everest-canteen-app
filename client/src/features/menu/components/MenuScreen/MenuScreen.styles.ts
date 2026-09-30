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
    },
    pausedContent: {
      flex: 1,
      justifyContent: 'center',
    },
    filterBarShell: {
      paddingHorizontal: spacing.xl,
      paddingBottom: spacing.md,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
    },
    filterBar: {
      gap: spacing.md,
      paddingTop: 0,
      paddingBottom: spacing.sm,
    },
    listHeader: {
      paddingTop: spacing.xs,
      paddingBottom: spacing.md,
    },
    listItem: {
      paddingBottom: spacing.md + 2,
    },
  });
