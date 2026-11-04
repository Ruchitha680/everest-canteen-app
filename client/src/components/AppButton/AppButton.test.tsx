import { act } from 'react';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import renderer from 'react-test-renderer';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { AppButton } from './AppButton';

describe('AppButton', () => {
  const label = 'Verify';
  const sendingLabel = 'Sending…';

  async function renderButton(
    props: Partial<ComponentProps<typeof AppButton>> = {},
  ) {
    const onPress = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider colorScheme="light">
          <AppButton label={label} onPress={onPress} {...props} />
        </ThemeProvider>,
      );
    });
    return { root: tree.root, onPress };
  }

  async function press(root: renderer.ReactTestInstance): Promise<void> {
    const pressable = root.findByProps({ accessibilityRole: 'button' });
    await act(async () => {
      pressable.props.onPress();
    });
  }

  it('renders its label from the label prop', async () => {
    const { root } = await renderButton();

    expect(root.findByProps({ children: label })).toBeTruthy();
  });

  it('applies an optional labelStyle override to the label', async () => {
    const { root } = await renderButton({ labelStyle: { fontSize: 18 } });

    const text = root.findByType(Text);
    expect(StyleSheet.flatten(text.props.style).fontSize).toBe(18);
  });

  it('fires onPress when enabled', async () => {
    const { root, onPress } = await renderButton();

    await press(root);

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('blocks onPress while disabled', async () => {
    const { root, onPress } = await renderButton({ disabled: true });

    const pressable = root.findByProps({ accessibilityRole: 'button' });
    expect(pressable.props.disabled).toBe(true);

    await press(root);

    expect(onPress).not.toHaveBeenCalled();
  });

  it('shows the loading label and ignores presses while loading', async () => {
    const { root, onPress } = await renderButton({
      loading: true,
      loadingLabel: sendingLabel,
    });

    const texts = root.findAllByType(Text).map((node) => node.props.children);
    expect(texts).toContain(sendingLabel);
    expect(texts).not.toContain(label);

    await press(root);

    expect(onPress).not.toHaveBeenCalled();
  });

  it('renders the destructive soft variant with the pink fill token', async () => {
    const { root } = await renderButton({ variant: 'destructiveSoft' });

    const pressable = root.findByProps({ accessibilityRole: 'button' });
    const flattened = Array.isArray(pressable.props.style)
      ? Object.assign({}, ...pressable.props.style.filter(Boolean))
      : pressable.props.style;
    expect(flattened.backgroundColor).toBe('#FBE4E1');
    expect(flattened.borderWidth).toBe(0);

    const text = root.findByType(Text);
    const textStyle = Array.isArray(text.props.style)
      ? Object.assign({}, ...text.props.style.filter(Boolean))
      : text.props.style;
    expect(textStyle.color).toBe('#B3261E');
  });

  it('uses the orange warning loader color for destructive variants while loading', async () => {
    const { root } = await renderButton({
      variant: 'destructiveOutline',
      loading: true,
      loadingLabel: sendingLabel,
    });

    const indicator = root.findByType(ActivityIndicator);
    expect(indicator.props.color).toBe('#ECA508');
  });

  it('renders the destructive outline variant with a border and no fill', async () => {
    const { root } = await renderButton({ variant: 'destructiveOutline' });

    const pressable = root.findByProps({ accessibilityRole: 'button' });
    const flattened = Array.isArray(pressable.props.style)
      ? Object.assign({}, ...pressable.props.style.filter(Boolean))
      : pressable.props.style;
    expect(flattened.backgroundColor).toBe('transparent');
    expect(flattened.borderColor).toBe('#B3261E');
    expect(flattened.borderWidth).toBe(1);
  });
});
