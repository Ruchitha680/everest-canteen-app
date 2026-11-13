import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import type { Responsive } from '../../../../utils/responsive';

const wrapAnywhere = { overflowWrap: 'anywhere' } as const;

export function createStyles(theme: Theme, responsive: Responsive) {
  const { colors, profile, typography } = theme;
  const labelSize = responsive.scale(profile.labelSize);
  const valueSize = responsive.scale(profile.valueSize);

  return StyleSheet.create({
    row: {
      alignSelf: 'stretch',
      borderBottomWidth: profile.hairline,
      borderBottomColor: colors.profileDivider,
      paddingHorizontal: profile.cardPaddingX,
      paddingVertical: profile.cardPaddingY,
    },
    rowLast: {
      borderBottomWidth: 0,
    },
    rowLabel: {
      fontFamily: typography.family.medium,
      fontSize: labelSize,
      lineHeight: typography.lineHeightFor(labelSize),
      color: colors.muted,
      marginBottom: profile.valueGap,
    },
    rowValue: {
      fontFamily: typography.family.semibold,
      fontSize: valueSize,
      lineHeight: typography.lineHeightFor(valueSize),
      color: colors.heading,
      ...typography.wrap,
      ...wrapAnywhere,
    },
  });
}
