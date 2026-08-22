import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

const LOGO_DISPLAY = {
  width: 220,
  height: 220,
} as const;

export const createStyles = ({ colors, spacing, typography }: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.splashBackground,
      alignItems: 'center',
      justifyContent: 'center',
    },
    logo: {
      width: LOGO_DISPLAY.width,
      height: LOGO_DISPLAY.height,
      marginBottom: spacing.xxl,
    },
    title: typography.textStyles.appTitle,
    tagline: typography.textStyles.appTagline,
  });
