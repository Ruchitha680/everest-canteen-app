import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const MOBILE_MAX_WIDTH = 900;
export const HEADER_HEIGHT_DESKTOP = 310;
export const HEADER_HEIGHT_MOBILE = 240;
export const FORM_MAX_WIDTH = 580;

export const createStyles = (
  { colors, fonts, palette, radius, spacing }: Theme,
  isCompact: boolean,
) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    header: {
      height: isCompact ? HEADER_HEIGHT_MOBILE : HEADER_HEIGHT_DESKTOP,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    appName: {
      fontFamily: fonts.extrabold,
      fontSize: isCompact ? 26 : 34,
      color: palette.white,
    },
    scroll: {
      flex: 1,
    },
    formContainer: {
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.xxl,
      paddingBottom: spacing.xxl,
    },
    form: {
      width: '100%',
      maxWidth: FORM_MAX_WIDTH,
    },
    welcomeTitle: {
      fontFamily: fonts.extrabold,
      fontSize: isCompact ? 24 : 28,
      color: colors.heading,
      textAlign: 'center',
    },
    welcomeSubtitle: {
      fontFamily: fonts.medium,
      fontSize: 16,
      color: colors.textSecondary,
      textAlign: 'center',
      marginTop: spacing.sm,
      marginBottom: spacing.xxl,
    },
    submit: {
      height: 64,
      borderRadius: radius.field,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    submitDisabled: {
      opacity: 0.7,
    },
    submitLabel: {
      fontFamily: fonts.semibold,
      fontSize: 18,
      color: palette.white,
    },
  });
