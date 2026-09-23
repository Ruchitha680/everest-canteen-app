import { act } from 'react';
import renderer from 'react-test-renderer';

import strings from '../../constants/strings.json';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { NotificationPermissionModal } from './NotificationPermissionModal';

function renderPopup(
  visible: boolean,
  onClose = () => undefined,
  props: Partial<React.ComponentProps<typeof NotificationPermissionModal>> = {},
) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <ThemeProvider>
        <NotificationPermissionModal
          visible={visible}
          onClose={onClose}
          {...props}
        />
      </ThemeProvider>,
    );
  });
  return tree;
}

function countNodes(tree: renderer.ReactTestRenderer, testID: string): number {
  return tree.root
    .findAllByProps({ testID })
    .filter((node) => typeof node.type === 'string').length;
}

describe('NotificationPermissionModal', () => {
  it('renders nothing while hidden', () => {
    const tree = renderPopup(false);
    expect(countNodes(tree, 'notification-popup-card')).toBe(0);
    expect(countNodes(tree, 'notification-popup-title')).toBe(0);
  });

  it('renders the exact heading and body copy when visible', () => {
    const tree = renderPopup(true);

    const title = tree.root.findByProps({ children: 'Enable Notifications' });
    const body = tree.root.findByProps({
      children:
        'Please allow notifications in the browser settings for this site.',
    });

    expect(title).toBeTruthy();
    expect(body).toBeTruthy();
  });

  it('renders custom title and body copy when provided', () => {
    const tree = renderPopup(true, () => undefined, {
      title: 'Custom Title',
      body: 'Custom body text.',
    });

    expect(tree.root.findByProps({ children: 'Custom Title' })).toBeTruthy();
    expect(
      tree.root.findByProps({ children: 'Custom body text.' }),
    ).toBeTruthy();
  });

  it('defaults to the Orders enable copy', () => {
    const tree = renderPopup(true);

    expect(
      tree.root.findByProps({
        children: strings.orders.notificationPopupTitle,
      }),
    ).toBeTruthy();
  });

  it('closes via the X button', () => {
    const onClose = jest.fn();
    const tree = renderPopup(true, onClose);

    const close = tree.root.findByProps({
      testID: 'notification-popup-close',
    });
    act(() => {
      close.props.onPress();
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
