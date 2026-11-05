import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import type { Responsive } from '../../../../utils/responsive';

export function createStyles(theme: Theme, responsive: Responsive) {
  const { colors, profile, spacing, typography } = theme;
  const sectionLabelSize = responsive.scale(profile.sectionLabelSize);
  const titleSize = responsive.scale(profile.valueSize);
  const descriptionSize = responsive.scale(profile.emailSize);
  const buttonTextSize = responsive.scale(profile.installButtonTextSize);

  return StyleSheet.create({
    content: {
      paddingHorizontal: profile.cardPaddingX,
      paddingVertical: profile.cardPaddingY,
    },
    sectionTitle: {
      fontFamily: typography.family.medium,
      fontSize: sectionLabelSize,
      lineHeight: typography.lineHeightFor(sectionLabelSize),
      color: colors.muted,
      marginBottom: spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: profile.iconTileGap,
    },
    iconBadge: {
      width: profile.iconTileSize,
      height: profile.iconTileSize,
      borderRadius: profile.iconTileRadius,
      backgroundColor: colors.profileIconTileBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    textColumn: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      fontFamily: typography.family.bold,
      fontSize: titleSize,
      lineHeight: typography.lineHeightFor(titleSize),
      color: colors.heading,
    },
    description: {
      marginTop: spacing.xs,
      fontFamily: typography.family.regular,
      fontSize: descriptionSize,
      lineHeight: typography.lineHeightFor(descriptionSize),
      color: colors.muted,
      ...typography.wrap,
    },
    actionWrap: {
      alignSelf: 'flex-end',
      marginTop: spacing.md,
    },
    installButton: {
      minHeight: profile.installButtonHeight,
      paddingHorizontal: profile.installButtonPaddingX,
      borderRadius: profile.installButtonRadius,
      borderWidth: profile.hairline,
      borderColor: colors.heading,
      alignItems: 'center',
      justifyContent: 'center',
    },
    installButtonBusy: {
      opacity: profile.installBusyOpacity,
    },
    installLabel: {
      fontFamily: typography.family.bold,
      fontSize: buttonTextSize,
      lineHeight: typography.lineHeightFor(buttonTextSize),
      color: colors.heading,
    },
  });
}
