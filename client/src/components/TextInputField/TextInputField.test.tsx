import { act } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../constants/strings.json';
import { getTheme } from '../../theme/theme';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { Tooltip } from '../Tooltip/Tooltip';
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

  it('shows a character counter when charCount and maxLength are set', async () => {
    const root = await renderField({ maxLength: 50, charCount: true });

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContain('0/50');
  });

  it('reflects the current value length in the character counter', async () => {
    const root = await renderField({
      maxLength: 50,
      charCount: true,
      value: 'AC leaking',
    });

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContain(`10/50`);
  });

  it('right-aligns the character counter with a muted color', async () => {
    const theme = getTheme('light');
    const root = await renderField({ maxLength: 50, charCount: true });

    const counter = root.findByProps({ children: '0/50' });
    const style = StyleSheet.flatten(counter.props.style);
    expect(style.color).toBe(theme.colors.muted);
    expect(style.marginLeft).toBe('auto');

    const row = counter.parent;
    const rowStyle = StyleSheet.flatten(row?.props.style);
    expect(rowStyle.flexDirection).toBe('row');
  });

  it('hides the character counter when charCount is off', async () => {
    const root = await renderField({ maxLength: 50 });

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).not.toContain('0/50');
  });

  it('gives the tooltip the limit message when the max length is reached', async () => {
    const root = await renderField({
      maxLength: 50,
      charCount: true,
      charLimitMessage: 'Only 50 characters are allowed',
      value: 'A'.repeat(50),
    });

    const tooltip = root.findByType(Tooltip);
    expect(tooltip.props.content).toBe('Only 50 characters are allowed');
  });

  it('withholds the limit message from the tooltip while below the max length', async () => {
    const root = await renderField({
      maxLength: 50,
      charCount: true,
      charLimitMessage: 'Character limit reached',
      value: 'Shorter',
    });

    const tooltip = root.findByType(Tooltip);
    expect(tooltip.props.content).toBe('');
  });

  it('colors the tooltip message with the accent (submit) color', async () => {
    const theme = getTheme('light');
    const root = await renderField({
      maxLength: 50,
      charCount: true,
      charLimitMessage: 'Character limit reached',
      value: 'A'.repeat(50),
    });

    const tooltip = root.findByType(Tooltip);
    expect(tooltip.props.content).toBe('Character limit reached');
    expect(StyleSheet.flatten(tooltip.props.textStyle).color).toBe(
      theme.colors.accent,
    );
  });

  it('keeps the tooltip visible while focused at the limit until blur', async () => {
    const props: TextInputFieldProps = {
      label: strings.auth.registration.fullNameLabel,
      value: 'A'.repeat(50),
      onChangeText: () => undefined,
      maxLength: 50,
      charCount: true,
      charLimitMessage: 'Character limit reached',
    };

    const root = await renderField(props);

    const tooltip = root.findByType(Tooltip);
    expect(tooltip.props.visible).toBe(false);

    const input = root.findByType(TextInput);
    await act(async () => {
      input.props.onFocus();
    });
    expect(root.findByType(Tooltip).props.visible).toBe(true);

    await act(async () => {
      input.props.onBlur();
    });
    expect(root.findByType(Tooltip).props.visible).toBe(false);
  });

  it('omits the tooltip entirely when no charLimitMessage is provided', async () => {
    const root = await renderField({ maxLength: 50, charCount: true });

    expect(root.findAllByType(Tooltip)).toHaveLength(0);
  });

  it('keeps the input full-width inside the tooltip wrapper', async () => {
    const root = await renderField({
      maxLength: 50,
      charCount: true,
      charLimitMessage: 'Only 50 characters are allowed',
      value: 'A'.repeat(50),
    });

    const tooltip = root.findByType(Tooltip);
    const wrapperStyle = StyleSheet.flatten(tooltip.props.wrapperStyle);
    expect(wrapperStyle.alignItems).toBe('stretch');
    expect(wrapperStyle.width).toBe('100%');

    expect(root.findByProps({ testID: 'text-inputfield-shell' })).toBeTruthy();
    expect(root.findByProps({ children: '50/50' })).toBeTruthy();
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

  it('merges shell and input style overrides and keeps the focus cue on top', async () => {
    const theme = getTheme('light');
    const root = await renderField({
      shellStyle: { height: 46, justifyContent: 'center' },
      inputStyle: { paddingVertical: 0 },
    });

    const shellStyle = StyleSheet.flatten(
      root.findByProps({ testID: 'text-inputfield-shell' }).props.style,
    );
    expect(shellStyle.height).toBe(46);
    expect(shellStyle.justifyContent).toBe('center');
    expect(shellStyle.borderColor).toBe(theme.colors.inputBorder);

    const inputStyle = StyleSheet.flatten(
      root.findByType(TextInput).props.style,
    );
    expect(inputStyle.paddingVertical).toBe(0);
    expect(inputStyle.color).toBe(theme.colors.text);

    await act(async () => {
      root.findByType(TextInput).props.onFocus();
    });

    const focusedStyle = StyleSheet.flatten(
      root.findByProps({ testID: 'text-inputfield-shell' }).props.style,
    );
    expect(focusedStyle.height).toBe(46);
    expect(focusedStyle.borderColor).toBe(theme.colors.inputFocus);
  });
});
