import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';
import type { Responsive } from '../../utils/responsive';

export const createStyles = (theme: Theme, responsive: Responsive) => {
  const profileFontSize = responsive.scale(theme.profile.actionTextSize);

  return StyleSheet.create({
    button: {
      backgroundColor: theme.colors.accent,
      borderRadius: theme.radius.appButton,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.m,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: theme.spacing.s,
    },
    buttonDisabled: {
      opacity: 0.5,
    },
    buttonProfile: {
      minHeight: theme.profile.actionHeight,
      borderRadius: theme.profile.actionRadius,
      paddingHorizontal: theme.spacing.m,
      borderWidth: 0,
    },
    buttonDestructiveSoft: {
      backgroundColor: theme.colors.errBg,
      borderWidth: 0,
    },
    buttonDestructiveOutline: {
      backgroundColor: 'transparent',
      borderWidth: theme.dimensions.hairline,
      borderColor: theme.colors.profileSolid,
    },
    buttonProfileSignOut: {
      backgroundColor: theme.colors.profileSignOutBg,
    },
    buttonProfileDelete: {
      backgroundColor: theme.colors.profileDeleteBg,
    },
    label: {
      fontFamily: theme.typography.family.semibold,
      fontSize: theme.typography.size.sm,
      lineHeight: theme.typography.lineHeight[14],
      color: theme.colors.textOnAccent,
    },
    labelProfile: {
      fontFamily: theme.typography.family.bold,
      fontSize: profileFontSize,
      lineHeight: theme.typography.lineHeightFor(profileFontSize),
    },
    labelDestructive: {
      color: theme.colors.profileSolid,
    },
    labelProfileSignOut: {
      color: theme.colors.profileSignOutText,
    },
    labelProfileDelete: {
      color: theme.colors.profileDeleteText,
    },
    labelDisabled: {
      fontFamily: theme.typography.family.semibold,
      fontSize: theme.typography.size.sm,
      lineHeight: theme.typography.lineHeight[14],
      color: theme.colors.textSecondary,
    },
  });
};
