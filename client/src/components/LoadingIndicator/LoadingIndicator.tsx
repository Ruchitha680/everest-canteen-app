import { useMemo } from 'react';
import { View } from 'react-native';
import { AppText as Text } from '../AppText/AppText';
import { useTheme } from '../../theme/ThemeProvider';
import { LoadingArc } from './LoadingArc';

interface LoadingIndicatorProps {
  label: string;
  testID?: string;
}

export function LoadingIndicator({ label, testID }: LoadingIndicatorProps) {
  const theme = useTheme();
  const styles = useMemo(
    () => ({
      row: {
        flexDirection: 'row' as const,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
        gap: theme.spacing.sm,
      },
      label: {
        color: theme.colors.textSecondary,
        fontFamily: theme.typography.family.medium,
        fontSize: theme.typography.size.md,
      },
    }),
    [theme],
  );

  return (
    <View
      style={styles.row}
      testID={testID}
      role="status"
      accessibilityLiveRegion="polite"
    >
      <LoadingArc />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}
