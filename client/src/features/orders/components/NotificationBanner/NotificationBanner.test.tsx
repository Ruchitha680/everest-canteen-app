import { act } from 'react';
import renderer from 'react-test-renderer';

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { NotificationBanner } from './NotificationBanner';

describe('NotificationBanner', () => {
  it('renders the heading and body copy', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ThemeProvider>
          <NotificationBanner
            onEnable={() => undefined}
            onDismiss={() => undefined}
          />
        </ThemeProvider>,
      );
    });

    expect(
      tree.root.findByProps({ testID: 'notification-banner-title' }).props
        .children,
    ).toBe(strings.orders.notificationBannerTitle);
    expect(
      tree.root.findByProps({ testID: 'notification-banner-body' }).props
        .children,
    ).toBe(strings.orders.notificationBannerBody);
  });

  it('calls onEnable when Enable is pressed', () => {
    const onEnable = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ThemeProvider>
          <NotificationBanner onEnable={onEnable} onDismiss={() => undefined} />
        </ThemeProvider>,
      );
    });

    const button = tree.root.findByProps({
      testID: 'notification-banner-enable',
    });
    act(() => {
      button.props.onPress();
    });
    expect(onEnable).toHaveBeenCalledTimes(1);
  });

  it('calls onDismiss when the close button is pressed', () => {
    const onDismiss = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ThemeProvider>
          <NotificationBanner
            onEnable={() => undefined}
            onDismiss={onDismiss}
          />
        </ThemeProvider>,
      );
    });

    const close = tree.root.findByProps({
      testID: 'notification-banner-close',
    });
    act(() => {
      close.props.onPress();
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('renders the centered letter i inside the info circle', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ThemeProvider>
          <NotificationBanner
            testID="banner"
            onEnable={() => undefined}
            onDismiss={() => undefined}
          />
        </ThemeProvider>,
      );
    });

    const letter = tree.root.findByProps({ children: 'i' });
    expect(letter).toBeTruthy();
  });

  it('shows a spinner instead of the label and disables Enable while enabling', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ThemeProvider>
          <NotificationBanner
            onEnable={() => undefined}
            onDismiss={() => undefined}
            enabling
          />
        </ThemeProvider>,
      );
    });

    const button = tree.root.findByProps({
      testID: 'notification-banner-enable',
    });
    expect(button.props.disabled).toBe(true);
    expect(
      tree.root.findByProps({ testID: 'notification-banner-enable-loading' }),
    ).toBeTruthy();
    expect(
      tree.root.findAllByProps({
        children: strings.orders.notificationBannerEnable,
      }).length,
    ).toBe(0);
  });
});
