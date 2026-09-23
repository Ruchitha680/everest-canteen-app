import { act } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../constants/strings.json';
import { getTheme } from '../../theme/theme';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { PasswordInputField } from './PasswordInputField';

type PasswordInputFieldProps = React.ComponentProps<typeof PasswordInputField>;

async function renderPassword(
  overrides: Partial<PasswordInputFieldProps> = {},
) {
  const props: PasswordInputFieldProps = {
    label: strings.auth.registration.passwordLabel,
    value: '',
    onChangeText: () => undefined,
    ...overrides,
  };

  let tree: renderer.ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <PasswordInputField {...props} />
      </ThemeProvider>,
    );
  });
  return tree!.root;
}

describe('PasswordInputField', () => {
  it('renders the centralized label', async () => {
    const root = await renderPassword();

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContain(strings.auth.registration.passwordLabel);
  });

  it('hides the entered text with secure entry', async () => {
    const root = await renderPassword({ value: 'MySecure#Pass1' });

    const input = root.findByType(TextInput);
    expect(input.props.secureTextEntry).toBe(true);
    expect(input.props.value).toBe('MySecure#Pass1');
  });

  it('reports text changes through the onChangeText callback', async () => {
    const onChangeText = jest.fn();
    const root = await renderPassword({ onChangeText });

    const input = root.findByType(TextInput);
    await act(async () => {
      input.props.onChangeText('MySecure#Pass1');
    });

    expect(onChangeText).toHaveBeenCalledWith('MySecure#Pass1');
  });

  it('shows the field-level error message under the field', async () => {
    const root = await renderPassword({
      error: strings.auth.registration.passwordRequired,
    });

    const errorText = root.findByProps({
      children: strings.auth.registration.passwordRequired,
    });
    expect(errorText).toBeTruthy();

    const style = StyleSheet.flatten(errorText.props.style);
    expect(style.color).toBe(getTheme('light').colors.error);
  });

  it('starts masked with a crossed-out eye and reveals on toggle', async () => {
    const root = await renderPassword({ value: 'MySecure#Pass1' });

    const input = () => root.findByType(TextInput);
    const findToggle = (label: string) =>
      root
        .findAllByProps({
          accessibilityRole: 'button',
          accessibilityLabel: label,
        })
        .filter((node) => typeof node.props.onPress === 'function')[0]!;

    expect(input().props.secureTextEntry).toBe(true);
    expect(findToggle(strings.auth.registration.showPassword)).toBeTruthy();

    await act(async () => {
      findToggle(strings.auth.registration.showPassword).props.onPress();
    });

    expect(input().props.secureTextEntry).toBe(false);
    expect(findToggle(strings.auth.registration.hidePassword)).toBeTruthy();

    await act(async () => {
      findToggle(strings.auth.registration.hidePassword).props.onPress();
    });

    expect(input().props.secureTextEntry).toBe(true);
  });

  it('does not wrap the eye toggle in a container that blocks its presses', async () => {
    const root = await renderPassword({ value: 'MySecure#Pass1' });

    const blockingNodes = root.findAll(
      (node) =>
        typeof node.props.pointerEvents === 'string' &&
        node.props.pointerEvents !== 'auto',
    );

    expect(blockingNodes).toEqual([]);
  });

  it('skips onBlur validation while the eye toggle is being pressed', async () => {
    const onBlur = jest.fn();
    const root = await renderPassword({ value: 'MySecure#Pass1', onBlur });

    const toggle = root.findAll(
      (node) => typeof node.props.onResponderGrant === 'function',
    )[0]!;
    const input = root.findByType(TextInput);
    const pressInEvent = {
      persist() {},
      nativeEvent: {},
      pointerType: 'touch',
    };
    const pressOutEvent = { persist() {}, nativeEvent: {} };

    await act(async () => {
      toggle.props.onResponderGrant(pressInEvent);
    });
    await act(async () => {
      input.props.onBlur?.();
    });
    expect(onBlur).not.toHaveBeenCalled();

    await act(async () => {
      toggle.props.onResponderRelease(pressOutEvent);
    });
    await act(async () => {
      input.props.onBlur?.();
    });
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it('defaults returnKeyType to "next" for keyboard navigation', async () => {
    const root = await renderPassword();

    const input = root.findByType(TextInput);
    expect(input.props.returnKeyType).toBe('next');
  });

  it('passes returnKeyType through to the inner TextInput', async () => {
    const root = await renderPassword({ returnKeyType: 'done' });

    const input = root.findByType(TextInput);
    expect(input.props.returnKeyType).toBe('done');
  });

  it('passes onSubmitEditing through to the inner TextInput', async () => {
    const onSubmitEditing = jest.fn();
    const root = await renderPassword({ onSubmitEditing });

    const input = root.findByType(TextInput);
    expect(input.props.onSubmitEditing).toBe(onSubmitEditing);
  });

  it('passes selectTextOnFocus through to the inner TextInput', async () => {
    const root = await renderPassword({ selectTextOnFocus: true });

    const input = root.findByType(TextInput);
    expect(input.props.selectTextOnFocus).toBe(true);
  });
});
