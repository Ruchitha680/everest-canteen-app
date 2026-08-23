import { act } from 'react';
import renderer from 'react-test-renderer';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { SegmentedToggle } from './SegmentedToggle';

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
