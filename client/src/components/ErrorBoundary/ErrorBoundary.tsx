import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './ErrorBoundary.styles';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Optional label for the retry button; defaults to a general string. */
  retryLabel?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Catches render/lifecycle errors from its subtree so a single failing
 * screen can never take down the whole app (release APKs red-boxless). When
 * an error is caught it renders the message plus a retry button that resets
 * the subtree — useful both as a safety net and to surface the actual error
 * text on-device while debugging.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary] caught error:', error, info.componentStack);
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
  const styles = createStyles(theme);

  return (
    <View style={styles.container} testID="error-boundary">
      <Text style={styles.title}>Something went wrong</Text>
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
        <Text style={styles.buttonLabel}>{retryLabel ?? 'Try again'}</Text>
      </Pressable>
    </View>
  );
}
