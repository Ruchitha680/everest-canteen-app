import { act } from 'react';
import { ActivityIndicator, StyleSheet, type ViewStyle } from 'react-native';
import renderer from 'react-test-renderer';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { getTheme } from '../../../../theme/theme';
import type { ProfileLoadState, ProfileView } from '../../types';
import { ProfileContent } from './ProfileContent';

const PROFILE_VIEW: ProfileView = {
  role: 'user',
  uid: 'u-1',
  initial: 'D',
  displayName: 'Divya Swarupa',
  email: 'divya@everest.engineering',
  phoneNumber: '+911234567890',
};

const PROFILE: ProfileLoadState = {
  status: 'ready',
  profile: PROFILE_VIEW,
};

interface RenderOptions {
  state?: ProfileLoadState;
  retry?: () => void;
  notificationsEnabled?: boolean;
  onToggleNotifications?: (value: boolean) => void;
  onEditProfile?: () => void;
}

async function renderContent(
  options: RenderOptions = {},
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <ProfileContent
          state={options.state ?? { status: 'loading' }}
          retry={options.retry ?? jest.fn()}
          notificationsEnabled={options.notificationsEnabled ?? false}
          onToggleNotifications={options.onToggleNotifications ?? jest.fn()}
          onEditProfile={options.onEditProfile ?? jest.fn()}
        />
      </ThemeProvider>,
    );
  });
  return tree;
}

function pressableByLabel(
  tree: renderer.ReactTestRenderer,
  label: string,
): renderer.ReactTestInstance {
  const owner = tree.root
    .findAllByProps({ accessibilityRole: 'button' })
    .find(
      (node) =>
        typeof node.props.onPress === 'function' &&
        node.findAllByProps({ children: label }).length > 0,
    );
  if (!owner) {
    throw new Error(`Button with label ${label} not found`);
  }
  return owner;
}

function styleForTestId(
  tree: renderer.ReactTestRenderer,
  testID: string,
): ViewStyle {
  const node = tree.root
    .findAllByProps({ testID })
    .find((instance) => Boolean(instance.props.style));
  if (!node) {
    throw new Error(`Styled node with testID ${testID} not found`);
  }
  return (StyleSheet.flatten(node.props.style) ?? {}) as ViewStyle;
}

const DEV_BUILD = typeof __DEV__ !== 'undefined' ? Boolean(__DEV__) : false;

describe('ProfileContent', () => {
  it('shows a spinner while the profile is loading', async () => {
    const tree = await renderContent({ state: { status: 'loading' } });

    expect(tree.root.findByProps({ testID: 'profile-loading' })).toBeTruthy();
    expect(
      tree.root.findAllByType(ActivityIndicator).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findAllByProps({ testID: 'profile-identity' }),
    ).toHaveLength(0);
    expect(
      tree.root.findAllByProps({ testID: 'profile-card-account' }),
    ).toHaveLength(0);
  });

  it('shows the same spinner for an idle profile', async () => {
    const tree = await renderContent({ state: { status: 'idle' } });

    expect(tree.root.findByProps({ testID: 'profile-loading' })).toBeTruthy();
  });

  it('uses the profile card radius for loading and error cards', async () => {
    const expectedRadius = getTheme('light').profile.cardRadius;

    const loading = await renderContent({ state: { status: 'loading' } });
    expect(styleForTestId(loading, 'profile-loading')?.borderRadius).toBe(
      expectedRadius,
    );

    const error = await renderContent({ state: { status: 'error' } });
    expect(styleForTestId(error, 'profile-card-error')?.borderRadius).toBe(
      expectedRadius,
    );
  });

  it('shows the error card and retries on press', async () => {
    const retry = jest.fn();
    const tree = await renderContent({ state: { status: 'error' }, retry });

    expect(
      tree.root.findByProps({ testID: 'profile-card-error' }),
    ).toBeTruthy();
    expect(
      tree.root.findAllByProps({ children: strings.profile.errorTitle }).length,
    ).toBeGreaterThanOrEqual(1);

    await act(async () => {
      pressableByLabel(tree, strings.profile.errorRetry).props.onPress();
    });

    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('hides the failure detail outside dev builds', async () => {
    const tree = await renderContent({
      state: { status: 'error', message: 'boom' },
    });

    const showsDetail =
      tree.root.findAllByProps({ children: 'boom' }).length > 0;
    expect(showsDetail).toBe(DEV_BUILD);
  });

  it('renders every card of the loaded profile', async () => {
    const tree = await renderContent({ state: PROFILE });

    expect(tree.root.findByProps({ testID: 'profile-identity' })).toBeTruthy();
    expect(
      tree.root.findByProps({ testID: 'profile-card-account' }),
    ).toBeTruthy();
    expect(
      tree.root.findByProps({ testID: 'profile-card-notifications' }),
    ).toBeTruthy();
    expect(
      tree.root.findAllByProps({ children: strings.profile.rows.fullName })
        .length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('reflects the current notification setting on the toggle', async () => {
    const off = await renderContent({
      state: PROFILE,
      notificationsEnabled: false,
    });
    expect(
      off.root.findByProps({ testID: 'profile-notifications-toggle' }).props
        .value,
    ).toBe(false);

    const on = await renderContent({
      state: PROFILE,
      notificationsEnabled: true,
    });
    expect(
      on.root.findByProps({ testID: 'profile-notifications-toggle' }).props
        .value,
    ).toBe(true);
  });

  it('forwards toggle changes to the caller', async () => {
    const onToggleNotifications = jest.fn();
    const tree = await renderContent({
      state: PROFILE,
      onToggleNotifications,
    });

    await act(async () => {
      tree.root
        .findByProps({ testID: 'profile-notifications-toggle' })
        .props.onValueChange(true);
    });

    expect(onToggleNotifications).toHaveBeenCalledWith(true);
  });

  it('opens the edit sheet from the identity block', async () => {
    const onEditProfile = jest.fn();
    const tree = await renderContent({ state: PROFILE, onEditProfile });

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-edit' }).props.onPress();
    });

    expect(onEditProfile).toHaveBeenCalledTimes(1);
  });

  it('offers no edit entry point when the profile has no uid', async () => {
    const onEditProfile = jest.fn();
    const tree = await renderContent({
      state: {
        status: 'ready',
        profile: { ...PROFILE_VIEW, uid: null },
      },
      onEditProfile,
    });

    expect(tree.root.findAllByProps({ testID: 'profile-edit' })).toHaveLength(
      0,
    );
    expect(onEditProfile).not.toHaveBeenCalled();
  });
});
