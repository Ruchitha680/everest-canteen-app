import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { AppText } from '../AppText/AppText';
import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './ScreenBackHeader.styles';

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
  backIconSize = 20,
  titleSize,
}: ScreenBackHeaderProps) {
  const theme = useTheme();
  const styles = useMemo(
    () =>
      createStyles(theme, topInset, horizontalPadding, {
        ...(backCircleSize !== undefined ? { backCircleSize } : {}),
        ...(titleSize !== undefined ? { titleSize } : {}),
      }),
    [theme, topInset, horizontalPadding, backCircleSize, titleSize],
  );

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
            hitSlop={12}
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
                size={backIconSize}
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
