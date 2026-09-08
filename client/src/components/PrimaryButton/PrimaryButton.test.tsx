import { act } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import renderer from 'react-test-renderer';
import strings from '../../constants/strings.json';
import { getTheme } from '../../theme/theme';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { PrimaryButton } from './PrimaryButton';

type PrimaryButtonProps = React.ComponentProps<typeof PrimaryButton>;

function findButton(root: renderer.ReactTestInstance): ReactTestInstance {
  const candidates = root
    .findAllByProps({ accessibilityRole: 'button' })
    .filter((node) => typeof node.props.onPress === 'function');
  expect(candidates.length).toBeGreaterThan(0);
  return candidates[0]!;
}

async function renderButton(overrides: Partial<PrimaryButtonProps> = {}) {
  const props: PrimaryButtonProps = {
    title: strings.auth.registration.createAccount,
    onPress: () => undefined,
    ...overrides,
  };

  let tree: renderer.ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <PrimaryButton {...props} />
      </ThemeProvider>,
    );
  });
  return tree!.root;
}

describe('PrimaryButton', () => {
  it('renders the centralized title', async () => {
    const root = await renderButton();

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContain(strings.auth.registration.createAccount);
  });

  it('renders the label in white on the accent fill in both modes', async () => {
    for (const scheme of [null, 'dark'] as const) {
      let tree: renderer.ReactTestRenderer | undefined;
      await act(async () => {
        tree = renderer.create(
          <ThemeProvider colorScheme={scheme}>
            <PrimaryButton
              title={strings.auth.registration.createAccount}
              onPress={() => undefined}
            />
          </ThemeProvider>,
        );
      });
      const title = tree!.root.findByType(Text);
      const style = StyleSheet.flatten(title.props.style);
      expect(style.color).toBe('#FFFFFF');
    }
  });

  it('applies an optional titleStyle override', async () => {
    const root = await renderButton({ titleStyle: { fontSize: 18 } });

    const title = root.findByType(Text);
    const style = StyleSheet.flatten(title.props.style);
    expect(style.fontSize).toBe(18);
  });

  it('invokes onPress when tapped', async () => {
    const onPress = jest.fn();
    const root = await renderButton({ onPress });

    const button = findButton(root);
    await act(async () => {
      button.props.onPress();
    });

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows a loading indicator and rejects taps while busy', async () => {
    const onPress = jest.fn();
    const root = await renderButton({ onPress, loading: true });

    expect(root.findAllByType(ActivityIndicator).length).toBeGreaterThan(0);

    const button = findButton(root);
    await act(async () => {
      button.props.onPress();
    });

    expect(onPress).not.toHaveBeenCalled();
  });

  it('rejects taps while disabled', async () => {
    const onPress = jest.fn();
    const root = await renderButton({ onPress, disabled: true });

    const button = findButton(root);
    expect(button.props.accessibilityState.disabled).toBe(true);

    await act(async () => {
      button.props.onPress();
    });

    expect(onPress).not.toHaveBeenCalled();
  });

  it('keeps the accent surface and dims like the sign-in submit while busy or disabled', async () => {
    const theme = getTheme('light');

    const activeRoot = await renderButton();
    const activeStyle = StyleSheet.flatten(findButton(activeRoot).props.style);
    expect(activeStyle.backgroundColor).toBe(theme.colors.accent);
    expect(activeStyle.opacity).toBeUndefined();

    const busyRoot = await renderButton({ loading: true });
    const busyStyle = StyleSheet.flatten(findButton(busyRoot).props.style);
    expect(busyStyle.backgroundColor).toBe(theme.colors.accent);
    expect(busyStyle.opacity).toBe(0.7);

    const disabledRoot = await renderButton({ disabled: true });
    const disabledStyle = StyleSheet.flatten(
      findButton(disabledRoot).props.style,
    );
    expect(disabledStyle.backgroundColor).toBe(theme.colors.accent);
    expect(disabledStyle.opacity).toBe(0.7);
  });

  it('exposes button semantics with busy/disabled accessibility state', async () => {
    const root = await renderButton({ loading: true, disabled: false });

    const button = findButton(root);
    expect(button.props.accessibilityState).toEqual({
      disabled: true,
      busy: true,
    });
  });
});
