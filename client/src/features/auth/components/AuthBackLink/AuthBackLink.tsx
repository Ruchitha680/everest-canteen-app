import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './AuthBackLink.styles';

interface AuthBackLinkProps {
  label: string;
  onPress: () => void;
  testID: string;
}

export function AuthBackLink({ label, onPress, testID }: AuthBackLinkProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Pressable
      testID={testID}
      accessibilityRole="link"
      style={styles.backLinkRow}
      onPress={onPress}
    >
      <Feather
        name="chevron-left"
        size={theme.typography.size.lg}
        color={theme.colors.textSecondary}
        style={styles.backIcon}
      />
      <Text style={styles.backLink}>{label}</Text>
    </Pressable>
  );
}
