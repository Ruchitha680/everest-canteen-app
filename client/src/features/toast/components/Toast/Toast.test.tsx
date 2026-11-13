import { act } from 'react';
import { StyleSheet } from 'react-native';
import renderer from 'react-test-renderer';

import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { getTheme } from '../../../../theme/theme';
import { TOAST_EXIT_DURATION_MS } from '../../constants';
import { Toast } from './Toast';
import { getToastMetrics } from './Toast.styles';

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
  it('renders a clear header and a smaller message subtitle', () => {
    const tree = renderToast({ header: 'Saved', message: 'Item removed' });

    const header = tree.root.findByProps({ children: 'Saved' });
    expect(header).toBeTruthy();
    const headerStyle = textStyle(header);
    expect(headerStyle.textTransform).toBeUndefined();
    expect(headerStyle.fontFamily).toBe(
      getTheme('light').typography.family.semibold,
    );

    const message = tree.root.findByProps({ children: 'Item removed' });
    expect(message).toBeTruthy();
    const messageStyle = textStyle(message);
    expect(messageStyle.fontFamily).toBe(
      getTheme('light').typography.family.regular,
    );
    expect(messageStyle.fontSize).toBeLessThan(headerStyle.fontSize as number);
  });

  it('uses theme text colors for the header and message', () => {
    const theme = getTheme('light');
    const tree = renderToast({ type: 'success' });

    const header = tree.root.findByProps({ children: 'Test header' });
    expect(textStyle(header).color).toBe(theme.colors.toastText);

    const message = tree.root.findByProps({ children: 'Test message' });
    expect(textStyle(message).color).toBe(theme.colors.toastMessage);
  });

  it('has accessibility role of alert', () => {
    const tree = renderToast({ testID: 'my-toast' });
    expect(tree.root.findByProps({ accessibilityRole: 'alert' })).toBeTruthy();
  });

  it('uses a themed card with the success accent', () => {
    const theme = getTheme('light');
    const tree = renderToast({ type: 'success', testID: 'my-toast' });
    const style = hostStyle(
      tree.root.findByProps({ accessibilityRole: 'alert' }),
    );
    expect(style.backgroundColor).toBe(theme.colors.toastSurface);
    expect(style.borderLeftColor).toBe(theme.colors.toastSuccessAccent);
  });

  it('uses the themed error accent', () => {
    const theme = getTheme('light');
    const tree = renderToast({ type: 'error', testID: 'my-toast' });
    const style = hostStyle(
      tree.root.findByProps({ accessibilityRole: 'alert' }),
    );
    expect(style.backgroundColor).toBe(theme.colors.toastSurface);
    expect(style.borderLeftColor).toBe(theme.colors.toastErrorAccent);
  });

  it('uses the neutral info palette', () => {
    const theme = getTheme('light');
    const tree = renderToast({ type: 'info', testID: 'my-toast' });
    const style = hostStyle(
      tree.root.findByProps({ accessibilityRole: 'alert' }),
    );
    expect(style.backgroundColor).toBe(theme.colors.toastSurface);
    expect(style.borderLeftColor).toBe(theme.colors.toastInfoAccent);
  });

  it('uses the amber warning palette', () => {
    const theme = getTheme('light');
    const tree = renderToast({ type: 'warning', testID: 'my-toast' });
    const style = hostStyle(
      tree.root.findByProps({ accessibilityRole: 'alert' }),
    );
    expect(style.backgroundColor).toBe(theme.colors.toastSurface);
    expect(style.borderLeftColor).toBe(theme.colors.toastWarningAccent);
  });

  it('keeps mobile insets and grows to fit its content', () => {
    const theme = getTheme('light');
    const tree = renderToast({ testID: 'my-toast' });
    const style = hostStyle(
      tree.root.findByProps({ accessibilityRole: 'alert' }),
    );
    expect(style.left).toBe(theme.spacing.sm);
    expect(style.right).toBe(theme.spacing.sm);
    expect(style.width).toBeUndefined();
    expect(style.height).toBeUndefined();
    expect([
      theme.dimensions.toastMinHeight,
      theme.dimensions.toastMinHeightPhone,
      theme.dimensions.toastMinHeightCompact,
    ]).toContain(style.minHeight);
  });

  it('allows headers to wrap and messages to use their full text', () => {
    const tree = renderToast({ header: 'Saved', message: 'Long message' });

    const header = tree.root.findByProps({ children: 'Saved' });
    expect(header.props.numberOfLines).toBe(2);

    const message = tree.root.findByProps({ children: 'Long message' });
    expect(message.props.numberOfLines).toBeUndefined();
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

describe('getToastMetrics', () => {
  const theme = getTheme('light');

  it('uses compact sizing on short viewports', () => {
    const metrics = getToastMetrics(theme, 393, 640);
    expect(metrics.compact).toBe(true);
    expect(metrics.minHeight).toBe(theme.dimensions.toastMinHeightCompact);
    expect(metrics.iconWrapSize).toBe(
      theme.dimensions.toastIconWrapSizeCompact,
    );
  });

  it('uses phone sizing on standard phones', () => {
    const metrics = getToastMetrics(theme, 393, 852);
    expect(metrics.compact).toBe(false);
    expect(metrics.phone).toBe(true);
    expect(metrics.minHeight).toBe(theme.dimensions.toastMinHeightPhone);
    expect(metrics.iconGlyphSize).toBe(
      Math.round(
        theme.dimensions.toastIconWrapSizePhone *
          theme.dimensions.toastIconGlyphScale,
      ),
    );
  });

  it('uses default sizing on larger screens', () => {
    const metrics = getToastMetrics(theme, 1024, 900);
    expect(metrics.compact).toBe(false);
    expect(metrics.phone).toBe(false);
    expect(metrics.minHeight).toBe(theme.dimensions.toastMinHeight);
    expect(metrics.iconGlyphSize).toBe(
      Math.round(
        theme.dimensions.toastIconWrapSize *
          theme.dimensions.toastIconGlyphScale,
      ),
    );
  });

  it('keeps short-screen toasts small relative to the viewport', () => {
    const viewportHeight = 640;
    const metrics = getToastMetrics(theme, 393, viewportHeight);
    expect(metrics.minHeight / viewportHeight).toBeLessThan(0.12);
    expect(metrics.minHeight).toBeLessThan(
      getToastMetrics(theme, 393, 852).minHeight,
    );
  });

  it('shrinks the icons with the toast on smaller screens', () => {
    const compact = getToastMetrics(theme, 393, 640);
    const phone = getToastMetrics(theme, 393, 852);
    const large = getToastMetrics(theme, 1024, 900);

    expect(compact.iconWrapSize).toBeLessThan(phone.iconWrapSize);
    expect(phone.iconWrapSize).toBeLessThan(large.iconWrapSize);
    expect(compact.iconGlyphSize).toBeLessThan(phone.iconGlyphSize);
    expect(phone.iconGlyphSize).toBeLessThan(large.iconGlyphSize);
    expect(compact.dismissButtonSize).toBeLessThan(phone.dismissButtonSize);
    expect(phone.dismissButtonSize).toBeLessThan(large.dismissButtonSize);
    expect(compact.dismissGlyphSize).toBeLessThan(phone.dismissGlyphSize);
    expect(phone.dismissGlyphSize).toBeLessThan(large.dismissGlyphSize);

    for (const metrics of [compact, phone, large]) {
      expect(metrics.iconGlyphSize).toBe(
        Math.round(metrics.iconWrapSize * theme.dimensions.toastIconGlyphScale),
      );
      expect(metrics.dismissGlyphSize).toBe(
        Math.round(
          metrics.dismissButtonSize * theme.dimensions.toastDismissGlyphScale,
        ),
      );
    }
  });
});
