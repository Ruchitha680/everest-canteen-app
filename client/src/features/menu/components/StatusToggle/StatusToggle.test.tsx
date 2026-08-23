import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { ServiceStatus } from '../../types';
import { StatusToggle } from './StatusToggle';

async function renderToggle(status: ServiceStatus, onToggle: () => void) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <StatusToggle status={status} onToggle={onToggle} />
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('StatusToggle', () => {
  it('renders the open state with its dot', async () => {
    const tree = await renderToggle('open', () => {});

    expect(tree.root.findByProps({ testID: 'status-dot-open' })).toBeDefined();
    expect(
      tree.root.findAllByType(Text).map((node) => node.props.children),
    ).toContain(strings.menu.statusOpen);
  });

  it('renders the paused state with its dot', async () => {
    const tree = await renderToggle('paused', () => {});

    expect(
      tree.root.findByProps({ testID: 'status-dot-paused' }),
    ).toBeDefined();
    expect(
      tree.root.findAllByType(Text).map((node) => node.props.children),
    ).toContain(strings.menu.statusPaused);
  });

  it('reports taps so the screen can flip the mock state', async () => {
    let toggled = false;
    const tree = await renderToggle('open', () => {
      toggled = true;
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'status-toggle' }).props.onPress();
    });
    expect(toggled).toBe(true);
  });
});
