import { act } from 'react';
import { Dimensions, Text } from 'react-native';
import renderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { AppModal } from './AppModal';

async function renderModal(
  overrides: Partial<React.ComponentProps<typeof AppModal>> = {},
  frameWidth = 400,
) {
  let tree!: renderer.ReactTestRenderer;
  const onClose = overrides.onClose ?? (() => {});
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 0, bottom: 8, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: frameWidth, height: 800 },
        }}
      >
        <ThemeProvider>
          <AppModal visible onClose={onClose} {...overrides}>
            <Text>modal body</Text>
          </AppModal>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree;
}

function overlayOf(tree: renderer.ReactTestRenderer) {
  return tree.root.findByProps({ testID: 'bottom-sheet-overlay' });
}

function innerPanelOf(tree: renderer.ReactTestRenderer) {
  return tree.root.findAll((node) => {
    const onPressIn = node.props.onPressIn;
    return typeof onPressIn === 'function';
  })[0]!;
}

describe('AppModal', () => {
  it('renders children over a dimmed scrim when visible', async () => {
    const tree = await renderModal();

    expect(overlayOf(tree)).toBeDefined();
    expect(tree.root.findByProps({ children: 'modal body' })).toBeDefined();
  });

  it('tapping the scrim closes while taps inside the panel do not', async () => {
    let closeCalls = 0;
    const tree = await renderModal({ onClose: () => (closeCalls += 1) });

    await act(async () => {
      overlayOf(tree).props.onPress();
    });
    expect(closeCalls).toBe(1);
  });

  it('does not close on scrim tap when closeOnOutsidePress is false', async () => {
    let closeCalls = 0;
    const tree = await renderModal({
      onClose: () => (closeCalls += 1),
      closeOnOutsidePress: false,
    });

    await act(async () => {
      overlayOf(tree).props.onPress();
    });
    expect(closeCalls).toBe(0);
  });

  it('does not close when the press started inside the panel', async () => {
    let closeCalls = 0;
    const tree = await renderModal({ onClose: () => (closeCalls += 1) });

    const innerPanel = innerPanelOf(tree);
    await act(async () => {
      innerPanel.props.onPressIn();
    });
    await act(async () => {
      overlayOf(tree).props.onPress();
    });

    expect(closeCalls).toBe(0);
  });

  it('closes on overlay tap after a completed panel interaction', async () => {
    let closeCalls = 0;
    const tree = await renderModal({ onClose: () => (closeCalls += 1) });

    const innerPanel = innerPanelOf(tree);
    await act(async () => {
      innerPanel.props.onPressIn();
      innerPanel.props.onPress({ stopPropagation: jest.fn() });
    });

    await act(async () => {
      overlayOf(tree).props.onPress();
    });

    expect(closeCalls).toBe(1);
  });

  it('presents as a bottom sheet under the mobile breakpoint', async () => {
    const tree = await renderModal({}, 400);

    expect(
      tree.root.findByProps({ testID: 'bottom-sheet-avoid' }).props.style,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ justifyContent: 'flex-end' }),
      ]),
    );
  });

  it('presents as a centered dialog above the mobile breakpoint', async () => {
    const original = Dimensions.get('window');
    act(() => {
      Dimensions.set({ window: { ...original, width: 1200 } });
    });
    try {
      const tree = await renderModal({}, 1200);

      expect(
        tree.root.findByProps({ testID: 'bottom-sheet-avoid' }).props.style,
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ justifyContent: 'center' }),
        ]),
      );
    } finally {
      act(() => {
        Dimensions.set({ window: original });
      });
    }
  });
});
