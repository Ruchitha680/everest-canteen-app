import { act } from 'react';
import { Dimensions } from 'react-native';
import renderer from 'react-test-renderer';

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { spacing } from '../../../../theme/spacing';
import { CustomizeOrderDialog } from './CustomizeOrderDialog';

interface RenderOverrides {
  visible?: boolean;
  initialValue?: string;
  onSave?: (request: string) => void;
  onCancel?: () => void;
}

async function renderDialog(overrides: RenderOverrides = {}) {
  const onSave = overrides.onSave ?? jest.fn();
  const onCancel = overrides.onCancel ?? jest.fn();
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <CustomizeOrderDialog
          visible
          initialValue=""
          onSave={onSave}
          onCancel={onCancel}
          {...overrides}
        />
      </ThemeProvider>,
    );
  });
  return { tree, onSave, onCancel };
}

function findInput(tree: renderer.ReactTestRenderer) {
  const input = tree.root
    .findAll((node) => node.props.testID === 'customize-order-input')
    .find((node) => typeof node.props.onChangeText === 'function');
  if (!input) {
    throw new Error('customize order input not found');
  }
  return input;
}

function findButton(tree: renderer.ReactTestRenderer, testID: string) {
  return tree.root.findByProps({ testID });
}

describe('CustomizeOrderDialog', () => {
  it('shows the dialog title without an order-level subtitle or close button', async () => {
    const { tree } = await renderDialog();

    expect(
      tree.root.findByProps({ children: strings.orders.customizeOrderTitle }),
    ).toBeDefined();
    expect(() =>
      tree.root.findByProps({ testID: 'customize-order-close' }),
    ).toThrow();
  });

  it('opens pre-filled with the existing request', async () => {
    const { tree } = await renderDialog({ initialValue: 'no onions' });

    expect(findInput(tree).props.value).toBe('no onions');
  });

  it('emits the trimmed text when Save is pressed', async () => {
    const { tree, onSave } = await renderDialog();

    await act(async () => {
      findInput(tree).props.onChangeText('  less spicy  ');
    });
    await act(async () => {
      findButton(tree, 'customize-order-save').props.onPress();
    });

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('less spicy');
  });

  it('emits an empty string when saving a blank request', async () => {
    const { tree, onSave } = await renderDialog({ initialValue: 'no onions' });

    await act(async () => {
      findInput(tree).props.onChangeText('   ');
    });
    await act(async () => {
      findButton(tree, 'customize-order-save').props.onPress();
    });

    expect(onSave).toHaveBeenCalledWith('');
  });

  it('closes without emitting when Cancel is pressed', async () => {
    const { tree, onSave, onCancel } = await renderDialog();

    await act(async () => {
      findInput(tree).props.onChangeText('less spicy');
    });
    await act(async () => {
      findButton(tree, 'customize-order-cancel').props.onPress();
    });

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('stays open on an outside tap so typing is never interrupted', async () => {
    const { tree, onSave, onCancel } = await renderDialog();

    await act(async () => {
      findInput(tree).props.onChangeText('less spicy');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'bottom-sheet-overlay' }).props.onPress();
    });

    expect(onCancel).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
    expect(findInput(tree).props.value).toBe('less spicy');
  });

  it('bounds the input at 200 characters with multiline entry', async () => {
    const { tree } = await renderDialog();

    const input = findInput(tree);
    expect(input.props.maxLength).toBe(200);
    expect(input.props.multiline).toBe(true);
  });

  it('renders the field without a cooking request label', async () => {
    const { tree } = await renderDialog();

    expect(findInput(tree).props.accessibilityLabel).toBeUndefined();
  });

  it('presents as an inset dialog on a phone-sized viewport', async () => {
    const originalWindow = Dimensions.get('window');
    const viewportWidth = 393;
    act(() => {
      Dimensions.set({
        window: { ...originalWindow, width: viewportWidth },
      });
    });
    try {
      const { tree } = await renderDialog();

      expect(
        tree.root.findByProps({ testID: 'bottom-sheet-avoid' }).props.style,
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ justifyContent: 'center' }),
        ]),
      );
      expect(
        tree.root.findByProps({ testID: 'bottom-sheet-panel' }).props.style,
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            maxWidth: viewportWidth - spacing.xl * 2,
          }),
        ]),
      );
    } finally {
      act(() => {
        Dimensions.set({ window: originalWindow });
      });
    }
  });
});
