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
        node.props.testID === 'service-status-dialog',
    ).length > 0
  );
}

describe('StatusToggle', () => {
  it('renders the open state with its check icon', async () => {
    const tree = await renderToggle('open', () => {});

    expect(
      tree.root.findByProps({ testID: 'status-icon-open' }).props.name,
    ).toBe('check');
    expect(
      tree.root.findAllByType(Text).map((node) => node.props.children),
    ).toContain(strings.menu.statusOpen);
  });

  it('renders the paused state with its pause icon', async () => {
    const tree = await renderToggle('paused', () => {});

    expect(
      tree.root.findByProps({ testID: 'status-icon-paused' }).props.name,
    ).toBe('pause');
    expect(
      tree.root.findAllByType(Text).map((node) => node.props.children),
    ).toContain(strings.menu.statusPaused);
  });

  it('describes the current status and the next action', async () => {
    const openTree = await renderToggle('open', () => {});
    expect(
      openTree.root.findByProps({ testID: 'status-toggle' }).props
        .accessibilityLabel,
    ).toBe(strings.menu.serviceToggleOpenAccessibilityLabel);

    const pausedTree = await renderToggle('paused', () => {});
    expect(
      pausedTree.root.findByProps({ testID: 'status-toggle' }).props
        .accessibilityLabel,
    ).toBe(strings.menu.serviceTogglePausedAccessibilityLabel);
  });

  it('asks for confirmation before pausing and only then flips the status', async () => {
    const onToggle = jest.fn();
    const tree = await renderToggle('open', onToggle);

    await press(tree, 'status-toggle');
    expect(onToggle).not.toHaveBeenCalled();
    expect(
      tree.root.findByProps({ testID: 'service-status-dialog' }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.menu.pauseConfirmTitle }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ children: strings.menu.pauseConfirmBody }),
    ).toBeDefined();

    await press(tree, 'service-dialog-confirm');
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
    expect(
      tree.root.findByProps({
        testID: 'service-dialog-confirm',
      }).props.accessibilityLabel,
    ).toBe(strings.menu.openDialogConfirm);
    expect(
      tree.root.findByProps({
        testID: 'service-dialog-cancel',
      }).props.accessibilityLabel,
    ).toBe(strings.menu.openDialogCancel);

    await press(tree, 'service-dialog-confirm');
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('offers mode-specific buttons on the confirmation', async () => {
    const tree = await renderToggle('open', () => {});

    await press(tree, 'status-toggle');

    expect(
      tree.root.findByProps({
        testID: 'service-dialog-confirm',
      }).props.accessibilityLabel,
    ).toBe(strings.menu.pauseDialogConfirm);
    expect(
      tree.root.findByProps({
        testID: 'service-dialog-cancel',
      }).props.accessibilityLabel,
    ).toBe(strings.menu.pauseDialogCancel);
  });

  it('closes without changing the status when the chef cancels', async () => {
    const onToggle = jest.fn();
    const tree = await renderToggle('open', onToggle);

    await press(tree, 'status-toggle');
    await press(tree, 'service-dialog-cancel');

    expect(onToggle).not.toHaveBeenCalled();
    expect(hasDialog(tree)).toBe(false);
    expect(tree.root.findByProps({ testID: 'status-icon-open' })).toBeDefined();
  });
});
