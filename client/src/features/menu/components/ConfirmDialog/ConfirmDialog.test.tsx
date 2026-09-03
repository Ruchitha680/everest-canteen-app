import { act } from 'react';
import renderer from 'react-test-renderer';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { ConfirmDialog } from './ConfirmDialog';

async function renderDialog(
  overrides: Partial<{
    variant: 'delete' | 'resolve' | 'info';
    hideCancel: boolean;
    confirmLabel: string;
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
});
