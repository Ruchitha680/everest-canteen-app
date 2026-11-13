import { act } from 'react';
import * as React from 'react';
import renderer from 'react-test-renderer';
import { StyleSheet } from 'react-native';

import { getTheme } from '../../../../theme/theme';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import type { Responsive } from '../../../../utils/responsive';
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
  gutter: 16,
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
    expect(style.borderRadius).toBe(DEFAULT_RESPONSIVE.scale(18));

    expect(tree.root.findByProps({ children: 'Payment failed' })).toBeDefined();
    expect(
      tree.root.findByProps({
        children:
          "Your payment didn't go through. Your cart is saved, so you can try again.",
      }),
    ).toBeDefined();
  });

  it('uses the success accent and a check icon for the success variant', () => {
    const tree = renderPopup({
      variant: 'success',
      title: 'Payment Successful',
      message: 'Payment successful. Order is confirmed.',
    });
    const icon = tree.root.findByProps({ testID: 'payment-result-icon' });
    expect(icon.props.name).toBe('check');
    expect(icon.props.color).toBe(theme.colors.success);
  });

  it('shows the amount row and both actions for the success variant', () => {
    const tree = renderPopup({
      variant: 'success',
      title: 'Payment Successful',
      message: 'Your order is confirmed.',
    });

    expect(tree.root.findByProps({ children: 'Amount paid' })).toBeDefined();
    expect(
      tree.root.findByProps({
        testID: 'payment-result-popup-secondary-action',
      }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'payment-result-popup-primary-action' }),
    ).toBeDefined();
  });

  it('uses shared dialog spacing and action layout for the success variant', () => {
    const tree = renderPopup({
      variant: 'success',
      title: 'Payment Successful',
      message: 'Your order is confirmed.',
    });

    const box = tree.root.findByProps({ testID: 'payment-result-popup' });
    const style = flatten(box);
    expect(style.borderRadius).toBe(theme.radius.card);
    expect(style.paddingVertical).toBe(theme.spacing.xl);
    expect(style.paddingHorizontal).toBe(theme.spacing.xl);

    const actions = tree.root.findByProps({ testID: 'payment-result-actions' });
    const actionsStyle = flatten(actions);
    expect(actionsStyle.gap).toBe(theme.spacing.sm);
    expect(actionsStyle.width).toBe('100%');
  });

  it('uses the delete accent and an error icon for the error variant', () => {
    const tree = renderPopup({
      variant: 'error',
      title: 'Payment Failed',
      message: 'Please try again.',
    });
    const icon = tree.root.findByProps({ testID: 'payment-result-icon' });
    expect(icon.props.name).toBe('error-outline');
    expect(icon.props.color).toBe(theme.colors.delete);
  });

  it('uses the reference failure title and copy for not-completed payments', () => {
    const tree = renderPopup({
      variant: 'error',
      title: 'Payment Not Completed',
      message: 'Provider-specific failure details.',
    });

    expect(tree.root.findByProps({ children: 'Payment failed' })).toBeDefined();
    expect(
      tree.root.findByProps({
        children:
          "Your payment didn't go through. Your cart is saved, so you can try again.",
      }),
    ).toBeDefined();
  });

  it('calls onClose when the dismiss affordance is pressed', () => {
    const onClose = jest.fn();
    const tree = renderPopup(
      { variant: 'error', title: 'Payment Failed', message: 'Try again.' },
      onClose,
    );
    const dismiss = tree.root.findByProps({
      testID: 'payment-result-popup-secondary-action',
    });
    act(() => {
      dismiss.props.onPress();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps the success popup open until the user dismisses it', async () => {
    jest.useFakeTimers();
    const onClose = jest.fn();
    renderPopup(
      { variant: 'success', title: 'Done', message: 'Order confirmed.' },
      onClose,
    );

    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(onClose).not.toHaveBeenCalled();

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

  it('uses a reference-width card with compact padding on mobile screens', () => {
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
    expect(style.width).toBe('88%');
    expect(style.maxWidth).toBe(340);
    expect(style.paddingVertical).toBe(24);
    expect(style.paddingHorizontal).toBe(20);
  });

  it('limits the dialog width and uses spacious padding on wider screens', () => {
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
    expect(style.width).toBe('88%');
    expect(style.maxWidth).toBe(340);
    expect(style.paddingVertical).toBe(24);
    expect(style.paddingHorizontal).toBe(20);
  });
});
