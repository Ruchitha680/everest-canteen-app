import { act } from 'react';
import type { ComponentProps } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';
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
        <AppButton label={label} onPress={onPress} {...props} />,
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
});
