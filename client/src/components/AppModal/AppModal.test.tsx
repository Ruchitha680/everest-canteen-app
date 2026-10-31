import { act } from 'react';
import { Dimensions, Modal, Platform, StyleSheet, Text } from 'react-native';
import renderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { spacing } from '../../theme/spacing';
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

function panelOf(tree: renderer.ReactTestRenderer) {
  return tree.root.findByProps({ testID: 'bottom-sheet-panel' });
}

const PANEL_LAYOUT = { x: 0, y: 100, width: 400, height: 200 };

function pressOverlay(
  tree: renderer.ReactTestRenderer,
  locationX: number,
  locationY: number,
) {
  return act(async () => {
    overlayOf(tree).props.onPress({ nativeEvent: { locationX, locationY } });
  });
}

async function flushClose() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 260));
  });
}

async function renderPanelWithLayout(
  tree: renderer.ReactTestRenderer,
  layout = PANEL_LAYOUT,
) {
  await act(async () => {
    panelOf(tree).props.onLayout({
      nativeEvent: { layout, target: 1 },
    });
  });
  return tree;
}

async function settleAndroidSheet(tree: renderer.ReactTestRenderer) {
  await act(async () => {
    tree.root.findByProps({ testID: 'bottom-sheet-avoid' }).props.onLayout({
      nativeEvent: {
        layout: {
          x: 0,
          y: 0,
          width: 400,
          height: Dimensions.get('screen').height,
        },
      },
    });
  });
}

async function renderOnAndroid(
  overrides: Partial<React.ComponentProps<typeof AppModal>> = {},
) {
  const descriptor = Object.getOwnPropertyDescriptor(Platform, 'OS');
  Object.defineProperty(Platform, 'OS', {
    configurable: true,
    value: 'android',
  });
  try {
    return await renderModal(overrides, 400);
  } finally {
    if (descriptor) {
      Object.defineProperty(Platform, 'OS', descriptor);
    }
  }
}

describe('AppModal', () => {
  it('renders children over a dimmed scrim when visible', async () => {
    const tree = await renderModal();

    expect(overlayOf(tree)).toBeDefined();
    expect(tree.root.findByProps({ children: 'modal body' })).toBeDefined();
  });

  it('tapping the scrim outside the panel closes the modal', async () => {
    let closeCalls = 0;
    const tree = await renderModal({ onClose: () => (closeCalls += 1) });
    await renderPanelWithLayout(tree);

    await pressOverlay(tree, 200, 40);
    expect(closeCalls).toBe(0);
    await flushClose();

    expect(closeCalls).toBe(1);
  });

  it('does not close on scrim tap when closeOnOutsidePress is false', async () => {
    let closeCalls = 0;
    const tree = await renderModal({
      onClose: () => (closeCalls += 1),
      closeOnOutsidePress: false,
    });

    await pressOverlay(tree, 200, 40);
    expect(closeCalls).toBe(0);
  });

  it('does not close when the tap lands inside the panel', async () => {
    let closeCalls = 0;
    const tree = await renderModal({ onClose: () => (closeCalls += 1) });
    await renderPanelWithLayout(tree);

    await pressOverlay(tree, 200, 150);

    expect(closeCalls).toBe(0);
  });

  it('closes on overlay tap outside the panel after a panel interaction', async () => {
    let closeCalls = 0;
    const tree = await renderModal({ onClose: () => (closeCalls += 1) });
    await renderPanelWithLayout(tree);

    await pressOverlay(tree, 200, 150);
    expect(closeCalls).toBe(0);

    await pressOverlay(tree, 200, 40);
    expect(closeCalls).toBe(0);
    await flushClose();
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

  it('lets the Android sheet reach the screen bottom edge', async () => {
    const tree = await renderOnAndroid();

    const modal = tree.root.findByType(Modal);
    expect(modal.props.statusBarTranslucent).toBe(true);
    expect(modal.props.navigationBarTranslucent).toBe(true);
  });

  it('keeps the Android sheet anchored to the bottom with one bottom inset', async () => {
    const tree = await renderOnAndroid();
    await settleAndroidSheet(tree);

    expect(StyleSheet.flatten(panelOf(tree).props.style)?.paddingBottom).toBe(
      spacing.lg,
    );
    expect(
      tree.root.findByProps({ testID: 'bottom-sheet-avoid' }).props.style,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ justifyContent: 'flex-end' }),
      ]),
    );
  });

  it('waits for Android full-height layout before rendering the sheet', async () => {
    const tree = await renderOnAndroid();

    expect(
      tree.root.findAllByProps({ testID: 'bottom-sheet-slide' }),
    ).toHaveLength(0);
    await settleAndroidSheet(tree);
    expect(
      tree.root.findAllByProps({ testID: 'bottom-sheet-slide' }).length,
    ).toBeGreaterThan(0);
  });

  it('bounds the sheet slide so tall content can scroll', async () => {
    const tree = await renderModal({}, 400);

    expect(
      StyleSheet.flatten(
        tree.root.findByProps({ testID: 'bottom-sheet-slide' }).props.style,
      )?.maxHeight,
    ).toBe('100%');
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

  it('centres a requested dialog with edge gutters on a phone viewport', async () => {
    const originalWindow = Dimensions.get('window');
    const viewportWidth = 393;
    act(() => {
      Dimensions.set({
        window: { ...originalWindow, width: viewportWidth },
      });
    });
    try {
      const tree = await renderModal(
        { presentation: 'dialog', maxWidth: 420 },
        viewportWidth,
      );

      expect(
        tree.root.findByProps({ testID: 'bottom-sheet-avoid' }).props.style,
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ justifyContent: 'center' }),
        ]),
      );
      expect(panelOf(tree).props.style).toEqual(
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

  it('keeps an explicit dialog width inside the viewport gutters', async () => {
    const originalWindow = Dimensions.get('window');
    const originalOS = Platform.OS;
    const viewportWidth = 393;
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    act(() => {
      Dimensions.set({
        window: { ...originalWindow, width: viewportWidth },
      });
    });
    try {
      const tree = await renderModal({ maxWidth: 420 }, viewportWidth);

      expect(panelOf(tree).props.style).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            maxWidth: viewportWidth - spacing.xl * 2,
          }),
        ]),
      );
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: originalOS,
        configurable: true,
      });
      act(() => {
        Dimensions.set({ window: originalWindow });
      });
    }
  });
});
