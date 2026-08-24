import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = ({ colors, radius, spacing, shadow }: Theme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.4)',
      justifyContent: 'flex-end',
    },
    overlayCentered: {
      justifyContent: 'center',
    },
    panel: {
      width: '100%',
      alignSelf: 'center',
      backgroundColor: colors.card,
    },
    sheet: {
      maxWidth: 420,
      borderTopLeftRadius: radius.card,
      borderTopRightRadius: radius.card,
      paddingTop: spacing.xl,
      paddingHorizontal: spacing.xl,
    },
    dialog: {
      maxWidth: 520,
      borderRadius: radius.card,
      paddingTop: spacing.xl,
      paddingHorizontal: spacing.xl,
      paddingBottom: spacing.xl,
      ...shadow,
      elevation: 24,
    },
  });
