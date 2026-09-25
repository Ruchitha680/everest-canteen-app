import { act } from 'react';
import type * as React from 'react';
import renderer from 'react-test-renderer';
import { StyleSheet } from 'react-native';

import { getTheme } from '../../../../theme/theme';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { useResponsive, type Responsive } from '../../../../utils/responsive';
import { PaymentResultPopup } from './PaymentResultPopup';

jest.mock('../../../../utils/responsive', () => ({
  ...jest.requireActual('../../../../utils/responsive'),
  useResponsive: jest.fn(),
}));

const mockUseResponsive = jest.mocked(useResponsive);

const theme = getTheme('light');

const DEFAULT_RESPONSIVE: Responsive = {
  width: 480,
  height: 800,
  scale: (base: number) => base,
  isCompact: true,
  isPhone: true,
  isTablet: false,
  isDesktop: false,
};

function renderPopup(
  popup: React.ComponentProps<typeof PaymentResultPopup>['popup'],
  onClose = jest.fn(),
  responsive: Responsive = DEFAULT_RESPONSIVE,
) {
  mockUseResponsive.mockReturnValue(responsive);
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <ThemeProvider>
        <PaymentResultPopup popup={popup} onClose={onClose} />
      </ThemeProvider>,
    );
  });
  return tree;
}

function flatten(node: renderer.ReactTestInstance) {
  return StyleSheet.flatten(node.props.style as never) as Record<
    string,
    unknown
  >;
}

describe('PaymentResultPopup', () => {
  it('renders nothing when there is no popup state', () => {
    const tree = renderPopup(null);
    expect(() =>
      tree.root.findByProps({ testID: 'payment-result-popup' }),
    ).toThrow();
  });

  it('shows a centered, blocking modal overlay with the title and message', () => {
    const tree = renderPopup({
      variant: 'error',
      title: 'Payment Failed',
      message: 'Please try again.',
    });

    const modal = tree.root.findByProps({ testID: 'payment-result-modal' });
    expect(modal.props.visible).toBe(true);

    const overlay = tree.root.findByProps({ testID: 'payment-result-overlay' });
    expect(overlay.props.onPress).toBeDefined();

    const box = tree.root.findByProps({ testID: 'payment-result-popup' });
    const style = flatten(box);
    expect(style.backgroundColor).toBe(theme.colors.card);
    expect(style.borderRadius).toBe(theme.radius.card);
    expect(style.flexDirection).toBe('row');

    expect(tree.root.findByProps({ children: 'Payment Failed' })).toBeDefined();
    expect(
      tree.root.findByProps({ children: 'Please try again.' }),
    ).toBeDefined();
  });

  it('uses the success accent and a check icon for the success variant', () => {
    const tree = renderPopup({
      variant: 'success',
      title: 'Payment Successful',
      message: 'Payment successful. Order is confirmed.',
    });
    const icon = tree.root.findByProps({ testID: 'payment-result-icon' });
    expect(icon.props.name).toBe('check-circle');
    expect(icon.props.color).toBe(theme.colors.success);
  });

  it('hides the dismiss button for the success variant', () => {
    const tree = renderPopup({
      variant: 'success',
      title: 'Payment Successful',
      message: 'Your order is confirmed.',
    });

    expect(() =>
      tree.root.findByProps({ testID: 'payment-result-popup-dismiss' }),
    ).toThrow();
  });

  it('uses the delete accent and an error icon for the error variant', () => {
    const tree = renderPopup({
      variant: 'error',
      title: 'Payment Failed',
      message: 'Please try again.',
    });
    const icon = tree.root.findByProps({ testID: 'payment-result-icon' });
    expect(icon.props.name).toBe('error');
    expect(icon.props.color).toBe(theme.colors.delete);
  });

  it('calls onClose when the dismiss affordance is pressed', () => {
    const onClose = jest.fn();
    const tree = renderPopup(
      { variant: 'error', title: 'Payment Failed', message: 'Try again.' },
      onClose,
    );
    const dismiss = tree.root.findByProps({
      testID: 'payment-result-popup-dismiss',
    });
    act(() => {
      dismiss.props.onPress();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('auto-dismisses after 4 seconds for the success variant', async () => {
    jest.useFakeTimers();
    const onClose = jest.fn();
    renderPopup(
      { variant: 'success', title: 'Done', message: 'Order confirmed.' },
      onClose,
    );

    await act(async () => {
      jest.advanceTimersByTime(3999);
    });
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    jest.useRealTimers();
  });

  it('does not auto-dismiss for the error variant', async () => {
    jest.useFakeTimers();
    const onClose = jest.fn();
    renderPopup(
      { variant: 'error', title: 'Payment Failed', message: 'Try again.' },
      onClose,
    );

    await act(async () => {
      jest.advanceTimersByTime(6000);
    });
    expect(onClose).not.toHaveBeenCalled();

    jest.useRealTimers();
  });

  it('uses a wide horizontal card with tighter padding on compact (mobile) screens', () => {
    const tree = renderPopup(
      {
        variant: 'error',
        title: 'Payment Failed',
        message: 'Please try again.',
      },
      jest.fn(),
      DEFAULT_RESPONSIVE,
    );

    const box = tree.root.findByProps({ testID: 'payment-result-popup' });
    const style = flatten(box);
    expect(style.width).toBe('90%');
    expect(style.flexDirection).toBe('row');
    expect(style.paddingVertical).toBeGreaterThanOrEqual(16);
    expect(style.paddingHorizontal).toBeLessThan(16);
  });

  it('keeps the fixed wide card width and standard padding on wider (web) screens', () => {
    const tree = renderPopup(
      {
        variant: 'error',
        title: 'Payment Failed',
        message: 'Please try again.',
      },
      jest.fn(),
      {
        ...DEFAULT_RESPONSIVE,
        scale: (base: number) => base,
        isCompact: false,
        isPhone: false,
        isTablet: false,
        isDesktop: true,
      },
    );

    const box = tree.root.findByProps({ testID: 'payment-result-popup' });
    const style = flatten(box);
    expect(style.width).toBe(340);
    expect(style.flexDirection).toBe('row');
    expect(style.paddingVertical).toBe(theme.spacing.xl);
    expect(style.paddingHorizontal).toBe(theme.spacing.lg);
  });
});
