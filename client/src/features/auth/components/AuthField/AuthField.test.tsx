import { act } from 'react';
import { Pressable, StyleSheet, Text, TextInput } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../../../constants/strings.json';
import { getTheme } from '../../../../theme/theme';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { radius } from '../../../../theme/radius';
import type { AuthFieldProps } from './AuthField';
import { AuthField } from './AuthField';

const theme = getTheme('light');
const PLACEHOLDER = 'Enter email';

async function renderAuthField(
  overrides: Partial<AuthFieldProps> = {},
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  const props: AuthFieldProps = {
    label: strings.auth.emailLabel,
    placeholder: PLACEHOLDER,
    value: '',
    onChangeText: () => {},
    ...overrides,
  };
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <AuthField {...props} />
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('AuthField', () => {
  it('renders its label, placeholder and controlled value', async () => {
    const tree = await renderAuthField({
      value: 'chaitanya@everest.engineering',
    });

    expect(
      tree.root.findByProps({ children: strings.auth.emailLabel }),
    ).toBeDefined();

    const input = tree.root.findByType(TextInput);
    expect(input.props.placeholder).toBe(PLACEHOLDER);
    expect(input.props.value).toBe('chaitanya@everest.engineering');
  });

  it('reports typed text through onChangeText', async () => {
    const onChangeText = jest.fn();
    const tree = await renderAuthField({ onChangeText });

    tree.root.findByType(TextInput).props.onChangeText('typed-value');

    expect(onChangeText).toHaveBeenCalledWith('typed-value');
  });

  it('passes the keyboard type through for touch devices', async () => {
    const tree = await renderAuthField({ keyboardType: 'email-address' });

    expect(tree.root.findByType(TextInput).props.keyboardType).toBe(
      'email-address',
    );
  });

  it('masks input when secure without rendering a toggle yet', async () => {
    const tree = await renderAuthField({ secure: true });

    expect(tree.root.findByType(TextInput).props.secureTextEntry).toBe(true);
  });

  it('shows an eye-icon toggle for secure fields that flips masking and keeps the value', async () => {
    const tree = await renderAuthField({ secure: true, value: 'secret-123' });
    const input = () => tree.root.findByType(TextInput);

    expect(input().props.secureTextEntry).toBe(true);

    const maskedEye = tree.root.findByProps({ testID: 'eye-off' });
    expect(maskedEye.findByProps({ name: 'eye-off' })).toBeDefined();
    const toggle = tree.root.findByProps({
      accessibilityLabel: strings.auth.showPasswordAccessibilityLabel,
    });
    await act(async () => {
      toggle.props.onPress();
    });

    expect(input().props.secureTextEntry).toBe(false);
    expect(input().props.value).toBe('secret-123');
    tree.root.findByProps({ testID: 'eye' });

    const toggleAfterShow = tree.root.findByProps({
      accessibilityLabel: strings.auth.hidePasswordAccessibilityLabel,
    });
    await act(async () => {
      toggleAfterShow.props.onPress();
    });

    expect(input().props.secureTextEntry).toBe(true);
    expect(input().props.value).toBe('secret-123');
  });

  it('strips the native focus rectangle and underline from the input', async () => {
    const tree = await renderAuthField();

    const style = StyleSheet.flatten(
      tree.root.findByType(TextInput).props.style,
    );

    expect(style.outlineWidth).toBe(0);
    expect(style.outlineColor).toBe('transparent');
    expect(tree.root.findByType(TextInput).props.underlineColorAndroid).toBe(
      'transparent',
    );
  });

  it('exposes no visibility toggle for plain fields', async () => {
    const tree = await renderAuthField();

    const pressables = tree.root.findAllByType(Pressable);

    expect(pressables.length).toBe(0);
  });

  it('renders the error message below the field when provided', async () => {
    const tree = await renderAuthField({
      error: strings.auth.errors.emailInvalid,
    });

    expect(
      tree.root.findByProps({ children: strings.auth.errors.emailInvalid }),
    ).toBeDefined();
  });

  it('omits the error message when none is provided', async () => {
    const tree = await renderAuthField();

    const texts = tree.root.findAllByType(Text);
    const renderedTexts = texts.map((node) =>
      StyleSheet.flatten(node.props.style),
    );

    expect(
      renderedTexts.some((style) => style?.color === theme.colors.error),
    ).toBe(false);
  });

  it('uses a compact field height at wide viewports with themed radius and colors', async () => {
    const tree = await renderAuthField();

    const style = StyleSheet.flatten(
      tree.root.findByType(TextInput).props.style,
    );

    expect(style.height).toBe(
      Math.round(theme.dimensions.authInputHeight * 0.8),
    );
    expect(style.borderRadius).toBe(radius.formControl);
    expect(style.backgroundColor).toBe(theme.colors.surface);
    expect(style.borderColor).toBe(theme.colors.inputBorder);
  });

  it('labels the field in the medium Outfit weight using the heading color', async () => {
    const tree = await renderAuthField();

    const labelStyle = StyleSheet.flatten(
      tree.root.findByProps({ children: strings.auth.emailLabel }).props.style,
    );

    expect(labelStyle.fontFamily).toBe(theme.typography.family.medium);
    expect(labelStyle.color).toBe(theme.colors.heading);
  });

  it('defaults returnKeyType to "next" for keyboard navigation', async () => {
    const tree = await renderAuthField();

    const input = tree.root.findByType(TextInput);
    expect(input.props.returnKeyType).toBe('next');
  });

  it('allows overriding returnKeyType to "done" for the last field', async () => {
    const tree = await renderAuthField({ returnKeyType: 'done' });

    const input = tree.root.findByType(TextInput);
    expect(input.props.returnKeyType).toBe('done');
  });

  it('passes onSubmitEditing to the TextInput for Enter key submission', async () => {
    const onSubmitEditing = jest.fn();
    const tree = await renderAuthField({ onSubmitEditing });

    const input = tree.root.findByType(TextInput);
    expect(input.props.onSubmitEditing).toBe(onSubmitEditing);
  });

  it('passes selectTextOnFocus to the TextInput for quick replacement', async () => {
    const tree = await renderAuthField({ selectTextOnFocus: true });

    const input = tree.root.findByType(TextInput);
    expect(input.props.selectTextOnFocus).toBe(true);
  });
});
