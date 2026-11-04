import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { ConfirmDialog } from './ConfirmDialog';

async function renderDialog(
  overrides: Partial<{
    variant: 'delete' | 'resolve' | 'info' | 'open' | 'pause';
    hideCancel: boolean;
    confirmLabel: string;
    cancelLabel: string;
  }> = {},
) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <ConfirmDialog
          visible
          onCancel={() => {}}
          onConfirm={() => {}}
          title="Title"
          body="Body"
          {...overrides}
        />
      </ThemeProvider>,
    );
  });
  return tree;
}

function dismissLabelTexts(tree: renderer.ReactTestRenderer): string[] {
  return tree.root
    .findByProps({ testID: 'confirm-delete-cancel' })
    .findAllByType(Text)
    .flatMap((node) =>
      Array.isArray(node.props.children)
        ? node.props.children
        : [node.props.children],
    )
    .filter((child): child is string => typeof child === 'string');
}

describe('ConfirmDialog', () => {
  it('shows a cancel and a confirm button by default', async () => {
    const tree = await renderDialog();

    expect(
      tree.root.findAll((n) => n.props.testID === 'confirm-delete-cancel')
        .length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAll((n) => n.props.testID === 'confirm-delete-accept')
        .length,
    ).toBeGreaterThan(0);
  });

  it('hides the cancel button when hideCancel is set (info notice)', async () => {
    const tree = await renderDialog({ variant: 'info', hideCancel: true });

    expect(
      tree.root.findAll((n) => n.props.testID === 'confirm-delete-cancel')
        .length,
    ).toBe(0);
    expect(
      tree.root.findAll((n) => n.props.testID === 'confirm-delete-accept')
        .length,
    ).toBeGreaterThan(0);
  });

  it('renders an info icon for the info variant', async () => {
    const tree = await renderDialog({ variant: 'info' });

    const icons = tree.root.findAllByProps({ name: 'info' });
    expect(icons.length).toBeGreaterThan(0);
  });

  it('renders a trash icon for the default delete variant', async () => {
    const tree = await renderDialog();

    const icons = tree.root.findAllByProps({ name: 'trash-2' });
    expect(icons.length).toBeGreaterThan(0);
  });

  it('renders service action icons for open and pause variants', async () => {
    const openTree = await renderDialog({ variant: 'open' });
    const pauseTree = await renderDialog({ variant: 'pause' });

    expect(
      openTree.root.findAllByProps({ name: 'play-circle' }).length,
    ).toBeGreaterThan(0);
    expect(
      pauseTree.root.findAllByProps({ name: 'pause' }).length,
    ).toBeGreaterThan(0);
  });

  it('uses the cancelLabel prop for the dismiss button when provided', async () => {
    const tree = await renderDialog({ cancelLabel: 'Keep order' });

    expect(
      tree.root.findByProps({ testID: 'confirm-delete-cancel' }).props
        .accessibilityLabel,
    ).toBe('Keep order');
    expect(dismissLabelTexts(tree)).toContain('Keep order');
  });

  it('falls back to the shared cancel label when cancelLabel is omitted', async () => {
    const tree = await renderDialog();

    expect(
      tree.root.findByProps({ testID: 'confirm-delete-cancel' }).props
        .accessibilityLabel,
    ).toBe(strings.menu.cancel);
    expect(dismissLabelTexts(tree)).toContain(strings.menu.cancel);
  });
});
