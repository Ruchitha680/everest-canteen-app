import { act } from 'react';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import renderer from 'react-test-renderer';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { getTheme } from '../../theme/theme';
import { AppTextInput } from './AppTextInput';

describe('AppTextInput', () => {
  const label = 'Enter your email';
  const errorMessage = 'Email is required.';

  async function renderInput(
    props: Partial<ComponentProps<typeof AppTextInput>> = {},
  ) {
    const onChangeText = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider colorScheme="light">
          <AppTextInput
            label={label}
            value="alice@everest.engineering"
            onChangeText={onChangeText}
            {...props}
          />
        </ThemeProvider>,
      );
    });
    return { root: tree.root, onChangeText };
  }

  it('renders the label and the current value', async () => {
    const { root } = await renderInput();

    expect(root.findByProps({ children: label })).toBeTruthy();

    const input = root.findByType(TextInput);
    expect(input.props.value).toBe('alice@everest.engineering');
  });

  it('forwards typed characters through onChangeText', async () => {
    const { root, onChangeText } = await renderInput({ value: '' });
    const input = root.findByType(TextInput);

    await act(async () => {
      input.props.onChangeText('bob@everest.engineering');
    });

    expect(onChangeText).toHaveBeenCalledWith('bob@everest.engineering');
  });

  it('shows the provided error message below the input', async () => {
    const { root } = await renderInput({ error: errorMessage });

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContain(errorMessage);
  });

  it('renders no error message when none is provided', async () => {
    const { root } = await renderInput();

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).not.toContain(errorMessage);
  });

  it('uses the shared form-control radius for the email field', async () => {
    const { root } = await renderInput();

    const style = StyleSheet.flatten(root.findByType(TextInput).props.style);
    expect(style.borderRadius).toBe(getTheme('light').radius.control);
  });

  it('passes returnKeyType through to the native TextInput', async () => {
    const { root } = await renderInput({ returnKeyType: 'done' });

    expect(root.findByType(TextInput).props.returnKeyType).toBe('done');
  });

  it('passes onSubmitEditing through to the native TextInput', async () => {
    const onSubmitEditing = jest.fn();
    const { root } = await renderInput({ onSubmitEditing });

    expect(root.findByType(TextInput).props.onSubmitEditing).toBe(
      onSubmitEditing,
    );
  });

  it('passes selectTextOnFocus through to the native TextInput', async () => {
    const { root } = await renderInput({ selectTextOnFocus: true });

    expect(root.findByType(TextInput).props.selectTextOnFocus).toBe(true);
  });

  it('passes maxLength through to the native TextInput', async () => {
    const { root } = await renderInput({ maxLength: 40 });

    expect(root.findByType(TextInput).props.maxLength).toBe(40);
  });

  it('passes editable through to the native TextInput', async () => {
    const { root } = await renderInput({ editable: false });

    expect(root.findByType(TextInput).props.editable).toBe(false);
  });
});
