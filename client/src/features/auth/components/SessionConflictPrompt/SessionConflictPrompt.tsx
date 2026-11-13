import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { SessionConflictInfo } from '../../types';
import { createStyles } from './SessionConflictPrompt.styles';

interface SessionConflictPromptProps {
  conflictInfo: SessionConflictInfo;
  onContinueHere: () => void;
  onGoBack: () => void;
  isInvalidating: boolean;
  error?: string | null;
}

export function SessionConflictPrompt({
  conflictInfo: _conflictInfo,
  onContinueHere,
  onGoBack,
  isInvalidating,
  error,
}: SessionConflictPromptProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.overlay} testID="session-conflict-overlay">
      <View style={styles.container} testID="session-conflict-prompt">
        <Text style={styles.title}>{strings.auth.session.conflictTitle}</Text>
        <Text style={styles.message}>
          {strings.auth.session.conflictMessage}
        </Text>

        {isInvalidating ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color={theme.colors.accent} />
            <Text style={styles.loadingText}>
              {strings.auth.session.invalidating}
            </Text>
          </View>
        ) : (
          <View style={styles.buttonContainer}>
            <Pressable
              testID="session-conflict-continue"
              style={({ pressed }) => [
                styles.button,
                styles.primaryButton,
                pressed && styles.buttonPressed,
              ]}
              accessibilityRole="button"
              onPress={onContinueHere}
            >
              <Text style={styles.primaryButtonText}>
                {strings.auth.session.continueHere}
              </Text>
            </Pressable>

            <Pressable
              testID="session-conflict-go-back"
              style={({ pressed }) => [
                styles.button,
                styles.secondaryButton,
                pressed && styles.buttonPressed,
              ]}
              accessibilityRole="button"
              onPress={onGoBack}
            >
              <Text style={styles.secondaryButtonText}>
                {strings.auth.session.goBack}
              </Text>
            </Pressable>
          </View>
        )}

        {error ? (
          <View style={styles.errorContainer} testID="session-conflict-error">
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
