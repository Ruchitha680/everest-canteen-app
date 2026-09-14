import { act } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../constants/strings.json';
import { getTheme } from '../../theme/theme';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { TextInputField } from './TextInputField';

type TextInputFieldProps = React.ComponentProps<typeof TextInputField>;

async function renderField(overrides: Partial<TextInputFieldProps> = {}) {
  const props: TextInputFieldProps = {
    label: strings.auth.registration.fullNameLabel,
    value: '',
    onChangeText: () => undefined,
    ...overrides,
  };

  let tree: renderer.ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <TextInputField {...props} />
      </ThemeProvider>,
    );
  });
  return tree!.root;
}

describe('TextInputField', () => {
  it('renders the centralized label above the input', async () => {
    const root = await renderField();

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContain(strings.auth.registration.fullNameLabel);

    expect(root.findByType(TextInput)).toBeTruthy();
  });

  it('renders the placeholder when provided', async () => {
    const root = await renderField({
      placeholder: strings.auth.registration.fullNameLabel,
    });

    const input = root.findByType(TextInput);
    expect(input.props.placeholder).toBe(
      strings.auth.registration.fullNameLabel,
    );
  });

  it('reports text changes through the onChangeText callback', async () => {
    const onChangeText = jest.fn();
    const root = await renderField({ onChangeText });

    const input = root.findByType(TextInput);
    await act(async () => {
      input.props.onChangeText('Aayush');
    });

    expect(onChangeText).toHaveBeenCalledWith('Aayush');
  });

  it('reports blur through the onBlur callback when provided', async () => {
    const onBlur = jest.fn();
    const root = await renderField({ onBlur });

    await act(async () => {
      root.findByType(TextInput).props.onBlur();
    });

    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it('reports focus through the onFocus callback when provided', async () => {
    const onFocus = jest.fn();
    const root = await renderField({ onFocus });

    await act(async () => {
      root.findByType(TextInput).props.onFocus();
    });

    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  it('passes a maxLength through to the native TextInput', async () => {
    const root = await renderField({ maxLength: 30 });

    expect(root.findByType(TextInput).props.maxLength).toBe(30);
  });

  it('passes selectTextOnFocus through to the native TextInput', async () => {
    const root = await renderField({ selectTextOnFocus: true });

    expect(root.findByType(TextInput).props.selectTextOnFocus).toBe(true);
  });

  it('forwards a testID to the native TextInput', async () => {
    const root = await renderField({ testID: 'form-item-name' });

    expect(root.findByType(TextInput).props.testID).toBe('form-item-name');
  });

  it('forwards an errorTestID to the error message text', async () => {
    const root = await renderField({
      error: strings.auth.registration.fullNameRequired,
      errorTestID: 'form-error-name',
    });

    expect(
      root.findByProps({ children: strings.auth.registration.fullNameRequired })
        .props.testID,
    ).toBe('form-error-name');
  });

  it('renders multiline inputs with top-aligned text', async () => {
    const root = await renderField({ multiline: true });

    const input = root.findByType(TextInput);
    expect(input.props.multiline).toBe(true);
    expect(StyleSheet.flatten(input.props.style).textAlignVertical).toBe('top');
  });

  it('passes a numeric keyboard type through to the native TextInput', async () => {
    const root = await renderField({ keyboardType: 'number-pad' });

    expect(root.findByType(TextInput).props.keyboardType).toBe('number-pad');
  });

  it('shows the field-level error message only when provided', async () => {
    const clean = await renderField();
    const cleanTexts = clean
      .findAllByType(Text)
      .map((node) => node.props.children);
    expect(cleanTexts).not.toContain(
      strings.auth.registration.fullNameRequired,
    );

    const failing = await renderField({
      error: strings.auth.registration.fullNameRequired,
    });
    const failingTexts = failing
      .findAllByType(Text)
      .map((node) => node.props.children);
    expect(failingTexts).toContain(strings.auth.registration.fullNameRequired);
  });

  it('styles surfaces and text with theme tokens', async () => {
    const theme = getTheme('light');
    const root = await renderField();

    const label = root.findByProps({
      children: strings.auth.registration.fullNameLabel,
    });
    const labelStyle = StyleSheet.flatten(label.props.style);
    expect(labelStyle.color).toBe(theme.colors.heading);

    const shellStyle = StyleSheet.flatten(
      root.findByProps({ testID: 'text-inputfield-shell' }).props.style,
    );
    expect(shellStyle.backgroundColor).toBe(theme.colors.card);
    expect(shellStyle.borderWidth).toBe(1);
    expect(shellStyle.borderColor).toBe(theme.colors.inputBorder);
    expect(shellStyle.borderRadius).toBe(theme.radius.field);

    const inputStyle = StyleSheet.flatten(
      root.findByType(TextInput).props.style,
    );
    expect(inputStyle.color).toBe(theme.colors.text);
  });

  it('keeps the default surface regardless of the value', async () => {
    const theme = getTheme('light');

    const emptyRoot = await renderField();
    const emptyStyle = StyleSheet.flatten(
      emptyRoot.findByProps({ testID: 'text-inputfield-shell' }).props.style,
    );
    expect(emptyStyle.backgroundColor).toBe(theme.colors.card);

    const typedRoot = await renderField({ value: 'aayush@example.com' });
    const typedStyle = StyleSheet.flatten(
      typedRoot.findByProps({ testID: 'text-inputfield-shell' }).props.style,
    );
    expect(typedStyle.backgroundColor).toBe(theme.colors.card);
  });

  it('colors the error message with the theme error token', async () => {
    const theme = getTheme('light');
    const root = await renderField({
      error: strings.auth.registration.fullNameRequired,
    });

    const errorText = root.findByProps({
      children: strings.auth.registration.fullNameRequired,
    });
    const style = StyleSheet.flatten(errorText.props.style);
    expect(style.color).toBe(theme.colors.error);
  });

  it('highlights the input border with the error color when invalid', async () => {
    const theme = getTheme('light');
    const root = await renderField({
      error: strings.auth.registration.fullNameRequired,
    });

    const shellStyle = StyleSheet.flatten(
      root.findByProps({ testID: 'text-inputfield-shell' }).props.style,
    );
    expect(shellStyle.borderColor).toBe(theme.colors.error);
  });

  it('highlights the input border blue while focused and clears it on blur', async () => {
    const theme = getTheme('light');
    const root = await renderField();

    const input = root.findByType(TextInput);
    await act(async () => {
      input.props.onFocus();
    });

    let shellStyle = StyleSheet.flatten(
      root.findByProps({ testID: 'text-inputfield-shell' }).props.style,
    );
    expect(shellStyle.borderColor).toBe(theme.colors.inputFocus);

    await act(async () => {
      input.props.onBlur();
    });

    shellStyle = StyleSheet.flatten(
      root.findByProps({ testID: 'text-inputfield-shell' }).props.style,
    );
    expect(shellStyle.borderColor).toBe(theme.colors.inputBorder);
    expect(shellStyle.borderWidth).toBe(1);
  });
});
