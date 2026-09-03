import { act } from 'react';
import renderer from 'react-test-renderer';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { AddCategoryModal } from './AddCategoryModal';

async function renderModal(
  onSave: (label: string, emoji?: string) => void,
  existingLabels: string[] = [],
) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <AddCategoryModal
          visible
          existingLabels={existingLabels}
          onSave={onSave}
          onClose={() => {}}
        />
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('AddCategoryModal', () => {
  it('saves a label with an emoji', async () => {
    let saved: { label: string; emoji?: string } | null = null;
    const tree = await renderModal((label, emoji) => {
      saved = { label, emoji };
    });

    await act(async () => {
      tree.root
        .findByProps({ testID: 'add-category-name' })
        .props.onChangeText('Desserts');
      tree.root
        .findByProps({ testID: 'add-category-emoji' })
        .props.onChangeText('🍩');
    });
    expect(
      tree.root.findByProps({ testID: 'add-category-save' }).props
        .accessibilityState.disabled,
    ).toBe(false);

    await act(async () => {
      tree.root.findByProps({ testID: 'add-category-save' }).props.onPress();
    });
    expect(saved).toEqual({ label: 'Desserts', emoji: '🍩' });
  });

  it('saves an undefined emoji when the field is blank', async () => {
    let saved: { label: string; emoji?: string } | null = null;
    const tree = await renderModal((label, emoji) => {
      saved = { label, emoji };
    });

    await act(async () => {
      tree.root
        .findByProps({ testID: 'add-category-name' })
        .props.onChangeText('Desserts');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'add-category-save' }).props.onPress();
    });
    expect(saved).toEqual({ label: 'Desserts', emoji: undefined });
  });

  it('disables save for an empty name', async () => {
    const tree = await renderModal(() => {});

    expect(
      tree.root.findByProps({ testID: 'add-category-save' }).props
        .accessibilityState.disabled,
    ).toBe(true);
  });

  it('shows a duplicate notice and disables save for an existing label', async () => {
    const tree = await renderModal(() => {}, ['Breakfast']);

    await act(async () => {
      tree.root
        .findByProps({ testID: 'add-category-name' })
        .props.onChangeText('breakfast');
    });

    expect(
      tree.root.findByProps({ testID: 'add-category-error' }),
    ).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'add-category-save' }).props
        .accessibilityState.disabled,
    ).toBe(true);
  });

  it('reports close through the cancel button', async () => {
    let closed = false;
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <AddCategoryModal
            visible
            existingLabels={[]}
            onSave={() => {}}
            onClose={() => {
              closed = true;
            }}
          />
        </ThemeProvider>,
      );
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'add-category-cancel' }).props.onPress();
    });
    expect(closed).toBe(true);
  });
});
