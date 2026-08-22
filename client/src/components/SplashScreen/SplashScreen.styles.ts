import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

const MARK = {
  width: 120,
  domeWidth: 96,
  domeHeight: 48,
  knobSize: 12,
  baseHeight: 4,
} as const;

export const createStyles = ({ colors, spacing, typography }: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    mark: {
      alignItems: 'center',
      marginBottom: spacing.xxl,
    },
    markKnob: {
      width: MARK.knobSize,
      height: MARK.knobSize,
      borderRadius: MARK.knobSize / 2,
      backgroundColor: colors.onBrand,
      marginBottom: spacing.xs,
    },
    markDome: {
      width: MARK.domeWidth,
      height: MARK.domeHeight,
      borderTopLeftRadius: MARK.domeWidth / 2,
      borderTopRightRadius: MARK.domeWidth / 2,
      backgroundColor: colors.onBrand,
    },
    markBase: {
      width: MARK.width,
      height: MARK.baseHeight,
      borderRadius: MARK.baseHeight / 2,
      backgroundColor: colors.onBrand,
      marginTop: spacing.sm,
    },
    title: typography.textStyles.appTitle,
    tagline: typography.textStyles.appTagline,
  });
