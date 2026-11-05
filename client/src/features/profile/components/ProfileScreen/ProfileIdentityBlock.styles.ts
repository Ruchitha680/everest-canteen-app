import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import type { Responsive } from '../../../../utils/responsive';

export function createStyles(theme: Theme, responsive: Responsive) {
  const { colors, profile, typography } = theme;
  const avatarInitialSize = responsive.scale(profile.avatarInitialSize);
  const nameSize = responsive.scale(profile.nameSize);
  const emailSize = responsive.scale(profile.emailSize);
  const editButtonSize = responsive.scale(profile.editButtonSize);

  return StyleSheet.create({
    identity: {
      alignItems: 'center',
      paddingVertical: theme.spacing.md,
    },
    circle: {
      width: profile.avatarSize,
      height: profile.avatarSize,
      borderRadius: profile.avatarSize / 2,
      backgroundColor: colors.profileAvatarBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.sm,
    },
    circleInitial: {
      fontFamily: typography.family.displayBold,
      fontSize: avatarInitialSize,
      lineHeight: typography.lineHeightFor(avatarInitialSize),
      color: colors.profileAvatarText,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: profile.nameGap,
      marginTop: theme.spacing.sm,
    },
    identityName: {
      fontFamily: typography.family.displayBold,
      fontSize: nameSize,
      lineHeight: typography.lineHeightFor(nameSize),
      color: colors.heading,
      flexShrink: 1,
    },
    editCircle: {
      width: editButtonSize,
      height: editButtonSize,
      borderRadius: editButtonSize / 2,
      backgroundColor: colors.profileControlBg,
      borderWidth: profile.hairline,
      borderColor: colors.profileControlBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    email: {
      marginTop: theme.spacing.xs,
      fontFamily: typography.family.regular,
      fontSize: emailSize,
      lineHeight: typography.lineHeightFor(emailSize),
      color: colors.muted,
      textAlign: 'center',
      ...typography.wrap,
    },
    roleBadge: {
      marginTop: theme.spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: profile.roleBadgeGap,
      backgroundColor: colors.accentSoft,
      borderRadius: theme.radius.statusPill,
      paddingHorizontal: profile.roleBadgePaddingX,
      paddingVertical: profile.roleBadgePaddingY,
    },
    roleBadgeText: {
      color: colors.textOnSurface,
    },
  });
}
