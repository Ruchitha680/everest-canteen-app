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
}

export function ScreenBackHeader({
  title,
  backAccessibilityLabel,
  topInset,
  onBack,
  testIDPrefix,
}: ScreenBackHeaderProps) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, topInset),
    [theme, topInset],
  );

  return (
    <View style={styles.headerBar} testID={`${testIDPrefix}-header`}>
      <View style={styles.headerInnerWrap}>
        <View style={styles.headerInner}>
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
            <AppText variant="sectionHeading" style={styles.screenTitle}>
              {title}
            </AppText>
          </View>
        </View>
      </View>
    </View>
  );
}
