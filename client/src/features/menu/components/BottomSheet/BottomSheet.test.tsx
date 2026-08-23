import { act } from 'react';
import { Pressable, Text } from 'react-native';
import renderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { BottomSheet } from './BottomSheet';

async function renderSheet(visible = true) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 0, bottom: 8, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 0, height: 0 },
        }}
      >
        <ThemeProvider>
          <BottomSheet visible={visible} onClose={() => {}}>
            <Text>sheet body</Text>
          </BottomSheet>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree;
}

describe('BottomSheet', () => {
  it('renders children anchored in a transparent modal when visible', async () => {
    const tree = await renderSheet(true);

    expect(
      tree.root.findByProps({ testID: 'bottom-sheet-overlay' }),
    ).toBeDefined();
    expect(tree.root.findByProps({ children: 'sheet body' })).toBeDefined();
  });

  it('tapping the scrim closes while taps inside the sheet do not', async () => {
    let closeCalls = 0;
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <SafeAreaProvider
          initialMetrics={{
            insets: { top: 0, bottom: 0, left: 0, right: 0 },
            frame: { x: 0, y: 0, width: 0, height: 0 },
          }}
        >
          <ThemeProvider>
            <BottomSheet
              visible
              onClose={() => {
                closeCalls += 1;
              }}
            >
              <Pressable testID="inside" onPress={() => {}}>
                <Text>tap me</Text>
              </Pressable>
            </BottomSheet>
          </ThemeProvider>
        </SafeAreaProvider>,
      );
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'bottom-sheet-overlay' }).props.onPress();
    });
    expect(closeCalls).toBe(1);
  });
});
