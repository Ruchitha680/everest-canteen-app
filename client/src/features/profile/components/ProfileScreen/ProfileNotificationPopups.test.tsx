import { act } from 'react';
import { Platform } from 'react-native';
import renderer from 'react-test-renderer';

import strings from '../../../../constants/strings.json';
import { NotificationPermissionModal } from '../../../../components/NotificationPermissionModal/NotificationPermissionModal';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { NotificationPopup } from '../../hooks/useNotificationToggle';
import { ProfileNotificationPopups } from './ProfileNotificationPopups';

async function renderPopups(
  popup: NotificationPopup | null,
): Promise<{ tree: renderer.ReactTestRenderer; onClose: jest.Mock }> {
  const onClose = jest.fn();
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <ProfileNotificationPopups popup={popup} onClose={onClose} />
      </ThemeProvider>,
    );
  });
  return { tree, onClose };
}

function modals(
  tree: renderer.ReactTestRenderer,
): renderer.ReactTestInstance[] {
  return tree.root.findAllByType(NotificationPermissionModal);
}

describe('ProfileNotificationPopups on native', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    (Platform as { OS: string }).OS = 'android';
  });

  afterAll(() => {
    (Platform as { OS: string }).OS = originalOS;
  });

  it('renders nothing outside the web platform', async () => {
    const { tree } = await renderPopups('enable');

    expect(tree.toJSON()).toBeNull();
    expect(modals(tree)).toHaveLength(0);
  });
});

describe('ProfileNotificationPopups on web', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    (Platform as { OS: string }).OS = 'web';
  });

  afterAll(() => {
    (Platform as { OS: string }).OS = originalOS;
  });

  it('renders both popups closed when there is nothing to show', async () => {
    const { tree } = await renderPopups(null);

    const [enable, disable] = modals(tree);
    expect(enable?.props.visible).toBe(false);
    expect(disable?.props.visible).toBe(false);
  });

  it('opens only the enable popup', async () => {
    const { tree } = await renderPopups('enable');

    const [enable, disable] = modals(tree);
    expect(enable?.props.visible).toBe(true);
    expect(enable?.props.title).toBe(
      strings.profile.notificationEnablePopupTitle,
    );
    expect(enable?.props.body).toBe(
      strings.profile.notificationEnablePopupBody,
    );
    expect(disable?.props.visible).toBe(false);
  });

  it('opens only the disable popup', async () => {
    const { tree } = await renderPopups('disable');

    const [enable, disable] = modals(tree);
    expect(enable?.props.visible).toBe(false);
    expect(disable?.props.visible).toBe(true);
    expect(disable?.props.title).toBe(
      strings.profile.notificationDisablePopupTitle,
    );
    expect(disable?.props.body).toBe(
      strings.profile.notificationDisablePopupBody,
    );
  });

  it('closes the open popup through its close button', async () => {
    const { tree, onClose } = await renderPopups('enable');

    await act(async () => {
      tree.root
        .findByProps({ testID: 'notification-popup-close' })
        .props.onPress();
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
