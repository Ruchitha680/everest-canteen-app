import { act } from 'react';
import { StyleSheet } from 'react-native';
import renderer from 'react-test-renderer';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { getTheme } from '../../theme/theme';
import { SegmentedToggle } from './SegmentedToggle';
import { createSegmentOverrides } from './SegmentedToggle.styles';

const OPTIONS = [
  { key: 'ongoing', label: 'On going' },
  { key: 'delivered', label: 'Delivered' },
];

async function renderToggle(onChange: (key: string) => void) {
  let tree: renderer.ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <SegmentedToggle
          options={OPTIONS}
          activeKey="ongoing"
          onChange={onChange}
          testIDPrefix="status-tab"
        />
      </ThemeProvider>,
    );
  });
  return tree!.root;
}

describe('SegmentedToggle', () => {
  it('renders every option label and testID-prefixed pressable', async () => {
    const root = await renderToggle(jest.fn());

    expect(root.findByProps({ testID: 'status-tab-ongoing' })).toBeDefined();
    expect(root.findByProps({ testID: 'status-tab-delivered' })).toBeDefined();
    expect(root.findByProps({ children: 'On going' })).toBeDefined();
    expect(root.findByProps({ children: 'Delivered' })).toBeDefined();
  });

  it('reports the pressed option key through onChange', async () => {
    const onChange = jest.fn();
    const root = await renderToggle(onChange);

    await act(async () => {
      root.findByProps({ testID: 'status-tab-delivered' }).props.onPress();
    });

    expect(onChange).toHaveBeenCalledWith('delivered');
  });
});

describe('createSegmentOverrides', () => {
  it('paints the active segment with the brand accent', () => {
    const theme = getTheme('light');
    const overrides = createSegmentOverrides(theme);
    const active = StyleSheet.flatten(overrides.segmentActive);
    const track = StyleSheet.flatten(overrides.track);

    expect(active.backgroundColor).toBe(theme.colors.accent);
    expect(active.borderRadius).toBe(theme.radius.pillControl);
    expect(track.borderRadius).toBe(theme.radius.pillControl);
    expect(track.borderWidth).toBe(1);
    expect(track.borderColor).toBe(theme.colors.textOnSurface);
    expect(active.shadowOpacity).toBeUndefined();
    expect(StyleSheet.flatten(overrides.labelActive).color).toBe(
      theme.colors.onPrimary,
    );
  });

  it('keeps the accent active segment readable in dark mode', () => {
    const theme = getTheme('dark');
    const overrides = createSegmentOverrides(theme);

    expect(StyleSheet.flatten(overrides.track).borderColor).toBe(
      theme.colors.textOnSurface,
    );
    expect(StyleSheet.flatten(overrides.segmentActive).backgroundColor).toBe(
      theme.colors.accent,
    );
    expect(StyleSheet.flatten(overrides.labelActive).color).toBe(
      theme.colors.onPrimary,
    );
  });
});
