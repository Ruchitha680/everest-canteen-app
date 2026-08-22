import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      width: '100%',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radius.card,
      paddingVertical: spacing.lg,
      paddingHorizontal: spacing.xl,
    },
    cardPressed: {
      opacity: 0.85,
    },
    accentBar: {
      width: 4,
      height: 24,
      borderRadius: 2,
      backgroundColor: colors.accent,
      marginRight: spacing.md,
    },
    title: {
      fontFamily: typography.family.semibold,
      fontSize: 16,
      color: colors.text,
    },
  });
