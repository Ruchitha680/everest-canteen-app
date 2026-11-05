import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import { viewCartBarClearance } from './viewCartBarLayout';

interface MenuScreenStyleParams {
  compact: boolean;
  bottomInset?: number;
  hasCartBar?: boolean;
  gutter: number;
}

export const createStyles = (
  { colors, spacing, dimensions }: Theme,
  { compact, bottomInset = 0, hasCartBar, gutter }: MenuScreenStyleParams,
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
      paddingHorizontal: gutter,
      paddingBottom: hasCartBar
        ? viewCartBarClearance(compact, bottomInset)
        : compact
          ? spacing.xxl + 40
          : spacing.xxl,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
    },
    pausedContent: {
      flex: 1,
      justifyContent: 'center',
    },
    filterBarShell: {
      paddingHorizontal: gutter,
      paddingTop: spacing.sm,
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
