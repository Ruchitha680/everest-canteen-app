import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const CONTENT_MAX_WIDTH = 580;

export const createStyles = ({ colors, fonts, spacing }: Theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    content: {
      alignItems: 'center',
      alignSelf: 'center',
      width: '100%',
      maxWidth: CONTENT_MAX_WIDTH,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.xxl,
      paddingBottom: spacing.xxl,
    },
    appName: {
      fontFamily: fonts.extrabold,
      fontSize: 30,
      color: colors.accent,
      textAlign: 'center',
    },
    welcome: {
      fontFamily: fonts.bold,
      fontSize: 24,
      color: colors.heading,
      textAlign: 'center',
      marginTop: spacing.lg,
    },
    heading: {
      fontFamily: fonts.semibold,
      fontSize: 18,
      color: colors.textSecondary,
      textAlign: 'center',
      marginTop: spacing.sm,
    },
    roleLine: {
      fontFamily: fonts.semibold,
      fontSize: 15,
      color: colors.accent,
      textAlign: 'center',
      marginTop: spacing.xl,
    },
    cardList: {
      width: '100%',
      marginTop: spacing.xl,
      gap: spacing.md,
    },
  });
