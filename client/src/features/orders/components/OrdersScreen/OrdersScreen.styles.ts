import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  dimensions,
  spacing,
  typography,
  fonts,
}: Theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.pageBg,
    },
    body: {
      flex: 1,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl + 4,
    },
    headerBar: {
      backgroundColor: colors.pageBg,
      paddingBottom: spacing.xxl,
    },
    list: {
      flex: 1,
    },
    pausedMessage: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      textAlign: 'center',
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.delete,
      marginTop: spacing.sm,
    },
    cancelNotice: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      textAlign: 'center',
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
      marginTop: spacing.sm,
    },
  });
