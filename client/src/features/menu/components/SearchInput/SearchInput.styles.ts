import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
  StyleSheet.create({
    field: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radius.field,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.md,
    },
    fieldFocused: {
      borderColor: colors.accent,
    },
    input: {
      flex: 1,
      fontFamily: typography.family.regular,
      // 16px minimum: iOS Safari and Android Chrome auto-zoom the page into
      // any focused input whose text is smaller than this, so keep the search
      // field at the safe floor to stop unexpected zooming while typing.
      fontSize: typography.size.md,
      color: colors.text,
      paddingVertical: 0,
      outlineWidth: 0,
      outlineColor: 'transparent',
    },
  });
