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
}

export function ScreenBackHeader({
  title,
  backAccessibilityLabel,
  topInset,
  onBack,
  testIDPrefix,
  headerBackgroundColor,
  showHeaderBorder = true,
}: ScreenBackHeaderProps) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, topInset),
    [theme, topInset],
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
                size={20}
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
