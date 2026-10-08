import { act } from 'react';
import { ActivityIndicator } from 'react-native';
import renderer from 'react-test-renderer';

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { ProfileActions } from './ProfileActions';

interface RenderOptions {
  signOutPending?: boolean;
  onSignOut?: () => void;
  onDeleteAccount?: () => void;
}

async function renderActions(
  options: RenderOptions = {},
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <ProfileActions
          signOutPending={options.signOutPending ?? false}
          onSignOut={options.onSignOut ?? jest.fn()}
          onDeleteAccount={options.onDeleteAccount ?? jest.fn()}
        />
      </ThemeProvider>,
    );
  });
  return tree;
}

function buttonByLabel(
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

async function press(
  tree: renderer.ReactTestRenderer,
  label: string,
): Promise<void> {
  await act(async () => {
    buttonByLabel(tree, label).props.onPress();
  });
}

describe('ProfileActions', () => {
  it('renders the sign-out and delete-account actions', async () => {
    const tree = await renderActions();

    expect(buttonByLabel(tree, strings.profile.signOut)).toBeTruthy();
    expect(buttonByLabel(tree, strings.profile.deleteAccount)).toBeTruthy();
  });

  it('wires each action to its own callback', async () => {
    const onSignOut = jest.fn();
    const onDeleteAccount = jest.fn();
    const tree = await renderActions({ onSignOut, onDeleteAccount });

    await press(tree, strings.profile.signOut);
    expect(onSignOut).toHaveBeenCalledTimes(1);
    expect(onDeleteAccount).not.toHaveBeenCalled();

    await press(tree, strings.profile.deleteAccount);
    expect(onDeleteAccount).toHaveBeenCalledTimes(1);
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('shows the signing-out label and spinner while pending', async () => {
    const tree = await renderActions({ signOutPending: true });

    expect(buttonByLabel(tree, strings.profile.signingOut)).toBeTruthy();
    expect(
      buttonByLabel(tree, strings.profile.signingOut).findAllByType(
        ActivityIndicator,
      ).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findAllByProps({ children: strings.profile.signOut }),
    ).toHaveLength(0);
  });

  it('ignores sign-out presses while a sign-out is pending', async () => {
    const onSignOut = jest.fn();
    const tree = await renderActions({ signOutPending: true, onSignOut });

    await press(tree, strings.profile.signingOut);

    expect(onSignOut).not.toHaveBeenCalled();
  });

  it('keeps delete account available while signing out', async () => {
    const onDeleteAccount = jest.fn();
    const tree = await renderActions({
      signOutPending: true,
      onDeleteAccount,
    });

    await press(tree, strings.profile.deleteAccount);

    expect(onDeleteAccount).toHaveBeenCalledTimes(1);
  });
});
