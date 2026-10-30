import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import {
  ActivityIndicator,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { PrimaryButton } from '../../../../components/PrimaryButton/PrimaryButton';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './AuthStatusScreen.styles';

export interface AuthStatusScreenProps {
  containerStyle?: StyleProp<ViewStyle>;
  messageStyle?: StyleProp<TextStyle>;
  processingMessage: string;
  error?: string | null;
  actionTitle?: string;
  onAction?: () => void;
}

export function AuthStatusScreen({
  containerStyle,
  messageStyle,
  processingMessage,
  error,
  actionTitle,
  onAction,
}: AuthStatusScreenProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (error) {
    return (
      <View style={[containerStyle, styles.errorContainer]}>
        <Text style={[messageStyle, styles.errorMessage]}>{error}</Text>
        {actionTitle && onAction ? (
          <PrimaryButton title={actionTitle} onPress={onAction} />
        ) : null}
      </View>
    );
  }

  return (
    <View style={[containerStyle, styles.processingContainer]}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <Text style={[messageStyle, styles.processingMessage]}>
        {processingMessage}
      </Text>
    </View>
  );
}
