import {
  Platform,
  StyleSheet,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, radius, typography }: Theme) => {
  const minWidth = 80;
  const height = 36;
  const paddingHorizontal = 12;
  const gap = 6;
  const fontSize = typography.size.sm;
  const pillTransition =
    Platform.OS === 'web'
      ? ({
          transition: 'background-color 150ms ease, border-color 150ms ease',
        } as ViewStyle)
      : null;
  const colorTransition =
    Platform.OS === 'web'
      ? ({ transition: 'color 150ms ease' } as TextStyle)
      : null;

  return StyleSheet.create({
    pill: {
      minWidth,
      height,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      borderRadius: radius.statusPill,
      borderWidth: 1,
      paddingHorizontal,
      gap,
      ...pillTransition,
    },
    openPill: {
      backgroundColor: colors.lightGreen,
      borderColor: colors.green,
      borderRadius: radius.button,
    },
    pausedPill: {
      backgroundColor: colors.lightDelete,
      borderColor: colors.error,
      borderRadius: radius.button,
    },
    label: {
      flexShrink: 0,
      fontFamily: typography.family.semibold,
      fontSize,
      ...colorTransition,
    },
    icon: {
      ...colorTransition,
    },
    openLabel: {
      color: colors.green,
    },
    pausedLabel: {
      color: colors.error,
    },
    savingPill: {
      opacity: 0.6,
    },
  });
};
