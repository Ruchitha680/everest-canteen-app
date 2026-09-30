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

function press(tree: renderer.ReactTestRenderer, testID: string) {
  return act(async () => {
    tree.root.findByProps({ testID }).props.onPress();
  });
}

function hasDialog(tree: renderer.ReactTestRenderer) {
  return (
    tree.root.findAll(
      (node) =>
        typeof node.props.testID === 'string' &&
        node.props.testID === 'confirm-dialog',
    ).length > 0
  );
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

  it('asks for confirmation before pausing and only then flips the status', async () => {
    const onToggle = jest.fn();
    const tree = await renderToggle('open', onToggle);

    await press(tree, 'status-toggle');
    expect(onToggle).not.toHaveBeenCalled();
    expect(tree.root.findByProps({ testID: 'confirm-dialog' })).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.menu.pauseConfirmTitle }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.menu.pauseConfirmBody }),
    ).toBeDefined();

    await press(tree, 'confirm-delete-accept');
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(hasDialog(tree)).toBe(false);
  });

  it('asks for confirmation before opening and only then flips the status', async () => {
    const onToggle = jest.fn();
    const tree = await renderToggle('paused', onToggle);

    await press(tree, 'status-toggle');
    expect(onToggle).not.toHaveBeenCalled();
    expect(
      tree.root.findByProps({ children: strings.menu.openConfirmTitle }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.menu.openConfirmBody }),
    ).toBeDefined();

    await press(tree, 'confirm-delete-accept');
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('offers Confirm and Cancel buttons on the confirmation', async () => {
    const tree = await renderToggle('open', () => {});

    await press(tree, 'status-toggle');

    expect(
      tree.root.findByProps({
        testID: 'confirm-delete-accept',
      }).props.accessibilityLabel,
    ).toBe(strings.menu.confirm);
    expect(
      tree.root.findByProps({
        testID: 'confirm-delete-cancel',
      }).props.accessibilityLabel,
    ).toBe(strings.menu.cancel);
  });

  it('closes without changing the status when the chef cancels', async () => {
    const onToggle = jest.fn();
    const tree = await renderToggle('open', onToggle);

    await press(tree, 'status-toggle');
    await press(tree, 'confirm-delete-cancel');

    expect(onToggle).not.toHaveBeenCalled();
    expect(hasDialog(tree)).toBe(false);
    expect(tree.root.findByProps({ testID: 'status-dot-open' })).toBeDefined();
  });
});
