import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, spacing, typography }: Theme) =>
  StyleSheet.create({
    backLinkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      marginBottom: spacing.l,
      paddingVertical: spacing.xs,
    },
    backLink: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.heading,
    },
    backIcon: {
      marginRight: spacing.xs,
    },
  });
