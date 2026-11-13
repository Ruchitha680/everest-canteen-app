import { AppText as Text } from '../AppText/AppText';
import { Component, type ReactNode, useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import strings from '../../constants/strings.json';
import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './ErrorBoundary.styles';

interface ErrorBoundaryProps {
  children: ReactNode;
  retryLabel?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  private handleRetry = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    if (this.state.error) {
      return (
        <ErrorBoundaryMessage
          message={this.state.error.message}
          retryLabel={this.props.retryLabel}
          onRetry={this.handleRetry}
        />
      );
    }
    return this.props.children;
  }
}

function ErrorBoundaryMessage({
  message,
  retryLabel,
  onRetry,
}: {
  message: string;
  retryLabel?: string;
  onRetry: () => void;
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container} testID="error-boundary">
      <Text style={styles.title}>{strings.common.errorTitle}</Text>
      <ScrollView
        style={styles.messageScroll}
        contentContainerStyle={styles.messageContent}
      >
        <Text style={styles.message} testID="error-boundary-message">
          {message}
        </Text>
      </ScrollView>
      <Pressable
        testID="error-boundary-retry"
        accessibilityRole="button"
        style={styles.button}
        onPress={onRetry}
      >
        <Text style={styles.buttonLabel}>
          {retryLabel ?? strings.common.tryAgain}
        </Text>
      </Pressable>
    </View>
  );
}
