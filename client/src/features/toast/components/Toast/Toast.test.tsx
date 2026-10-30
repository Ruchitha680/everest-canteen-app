import { act } from 'react';
import { StyleSheet } from 'react-native';
import renderer from 'react-test-renderer';

import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { getTheme } from '../../../../theme/theme';
import { TOAST_EXIT_DURATION_MS } from '../../constants';
import { Toast } from './Toast';

function renderToast(props: {
  header?: string;
  message?: string;
  type?: 'success' | 'error' | 'info' | 'warning';
  duration?: number;
  testID?: string;
  onDismiss?: () => void;
}) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <ThemeProvider>
        <Toast
          header={props.header ?? 'Test header'}
          message={props.message ?? 'Test message'}
          {...props}
        />
      </ThemeProvider>,
    );
  });
  return tree;
}

function hostStyle(host: renderer.ReactTestInstance): Record<string, unknown> {
  return Object.assign(
    {},
    ...(host.props.style as Array<object | null | undefined>).filter(Boolean),
  );
}

function textStyle(host: renderer.ReactTestInstance): Record<string, unknown> {
  const flat = StyleSheet.flatten(host.props.style);
  return flat as Record<string, unknown>;
}

describe('Toast component', () => {
  it('renders the bold uppercase header and the message subtitle', () => {
    const tree = renderToast({ header: 'Saved', message: 'Item removed' });

    const header = tree.root.findByProps({ children: 'Saved' });
    expect(header).toBeTruthy();
    const headerStyle = textStyle(header);
    expect(headerStyle.textTransform).toBe('uppercase');
    expect(headerStyle.fontFamily).toBe(
      getTheme('light').typography.family.bold,
    );

    const message = tree.root.findByProps({ children: 'Item removed' });
    expect(message).toBeTruthy();
    const messageStyle = textStyle(message);
    expect(messageStyle.fontFamily).toBe(
      getTheme('light').typography.family.regular,
    );
    expect(messageStyle.fontSize).toBeLessThan(headerStyle.fontSize as number);
  });

  it('renders header and message white on any type', () => {
    const theme = getTheme('light');
    const tree = renderToast({ type: 'success' });

    const header = tree.root.findByProps({ children: 'Test header' });
    expect(textStyle(header).color).toBe(theme.colors.textOnAccent);

    const message = tree.root.findByProps({ children: 'Test message' });
    expect(textStyle(message).color).toBe(theme.colors.textOnAccent);
  });

  it('has accessibility role of alert', () => {
    const tree = renderToast({ testID: 'my-toast' });
    expect(tree.root.findByProps({ accessibilityRole: 'alert' })).toBeTruthy();
  });

  it('uses the solid success green palette', () => {
    const theme = getTheme('light');
    const tree = renderToast({ type: 'success', testID: 'my-toast' });
    const style = hostStyle(
      tree.root.findByProps({ accessibilityRole: 'alert' }),
    );
    expect(style.backgroundColor).toBe(theme.colors.success);
  });

  it('uses the solid error red palette', () => {
    const theme = getTheme('light');
    const tree = renderToast({ type: 'error', testID: 'my-toast' });
    const style = hostStyle(
      tree.root.findByProps({ accessibilityRole: 'alert' }),
    );
    expect(style.backgroundColor).toBe(theme.colors.error);
  });

  it('uses the neutral info palette', () => {
    const theme = getTheme('light');
    const tree = renderToast({ type: 'info', testID: 'my-toast' });
    const style = hostStyle(
      tree.root.findByProps({ accessibilityRole: 'alert' }),
    );
    expect(style.backgroundColor).toBe(theme.colors.toastInfo);
  });

  it('uses the amber warning palette', () => {
    const theme = getTheme('light');
    const tree = renderToast({ type: 'warning', testID: 'my-toast' });
    const style = hostStyle(
      tree.root.findByProps({ accessibilityRole: 'alert' }),
    );
    expect(style.backgroundColor).toBe(theme.colors.accent);
  });

  it('leaves equal space on both sides and keeps a fixed height', () => {
    const theme = getTheme('light');
    const tree = renderToast({ testID: 'my-toast' });
    const style = hostStyle(
      tree.root.findByProps({ accessibilityRole: 'alert' }),
    );
    expect(style.left).toBe(theme.spacing.sm);
    expect(style.right).toBe(theme.spacing.sm);
    expect(style.width).toBeUndefined();
    expect(style.height).toBe(88);
  });

  it('caps the header to one line and the message to two lines', () => {
    const tree = renderToast({ header: 'Saved', message: 'Long message' });

    const header = tree.root.findByProps({ children: 'Saved' });
    expect(header.props.numberOfLines).toBe(1);

    const message = tree.root.findByProps({ children: 'Long message' });
    expect(message.props.numberOfLines).toBe(2);
  });

  it('calls onDismiss after the hold duration plus the exit animation', async () => {
    jest.useFakeTimers();
    const onDismiss = jest.fn();
    renderToast({ onDismiss, duration: 1000, testID: 'my-toast' });

    await act(async () => {
      jest.advanceTimersByTime(1000 - 1);
    });
    expect(onDismiss).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(1 + TOAST_EXIT_DURATION_MS);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);

    jest.useRealTimers();
  });
});
