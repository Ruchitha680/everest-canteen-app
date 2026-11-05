import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { AppText } from '../AppText/AppText';
import { useTheme } from '../../theme/ThemeProvider';
import { useResponsive } from '../../utils/responsive';
import { createStyles } from './ScreenBackHeader.styles';

type ScreenBackHeaderVariant = 'default' | 'profile';

export interface ScreenBackHeaderProps {
  title: string;
  backAccessibilityLabel: string;
  topInset: number;
  onBack: () => void;
  testIDPrefix: string;
  headerBackgroundColor?: string;
  showHeaderBorder?: boolean;
  horizontalPadding?: number;
  backCircleSize?: number;
  backIconSize?: number;
  titleSize?: number;
  variant?: ScreenBackHeaderVariant;
}

export function ScreenBackHeader({
  title,
  backAccessibilityLabel,
  topInset,
  onBack,
  testIDPrefix,
  headerBackgroundColor,
  showHeaderBorder = true,
  horizontalPadding,
  backCircleSize,
  backIconSize,
  titleSize,
  variant = 'default',
}: ScreenBackHeaderProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () =>
      createStyles(theme, topInset, responsive, variant, horizontalPadding, {
        ...(backCircleSize !== undefined ? { backCircleSize } : {}),
        ...(titleSize !== undefined ? { titleSize } : {}),
      }),
    [
      theme,
      topInset,
      responsive,
      variant,
      horizontalPadding,
      backCircleSize,
      titleSize,
    ],
  );
  const isProfile = variant === 'profile';
  const iconSize =
    backIconSize ??
    (isProfile
      ? responsive.scale(theme.profile.backIconSize)
      : theme.typography.iconSize.md);
  const hitSlop = isProfile
    ? responsive.scale(theme.profile.backHitSlop)
    : theme.spacing.md;

  return (
    <View
      style={[
        styles.headerBar,
        headerBackgroundColor
          ? { backgroundColor: headerBackgroundColor }
          : null,
        !showHeaderBorder && styles.headerBarBorderless,
      ]}
      testID={`${testIDPrefix}-header`}
    >
      <View style={styles.headerInner} testID={`${testIDPrefix}-header-inner`}>
        <View
          style={styles.headerGroup}
          testID={`${testIDPrefix}-header-group`}
        >
          <Pressable
            onPress={onBack}
            hitSlop={hitSlop}
            accessibilityRole="button"
            accessibilityLabel={backAccessibilityLabel}
            testID={`${testIDPrefix}-back`}
          >
            <View
              style={styles.backCircle}
              testID={`${testIDPrefix}-back-circle`}
            >
              <Feather
                name="chevron-left"
                size={iconSize}
                color={theme.colors.heading}
              />
            </View>
          </Pressable>
          <AppText
            variant="sectionHeading"
            style={styles.screenTitle}
            numberOfLines={1}
          >
            {title}
          </AppText>
        </View>
      </View>
    </View>
  );
}
