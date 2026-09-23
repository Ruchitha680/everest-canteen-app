import { act } from 'react';
import renderer from 'react-test-renderer';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import strings from '../../../../constants/strings.json';
import { AddCategoryModal } from './AddCategoryModal';
import { CATEGORY_ICONS } from './categoryIcons';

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
  it('saves a label with the default icon preselected', async () => {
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
    expect(saved).toEqual({ label: 'Desserts', emoji: CATEGORY_ICONS[0] });
  });

  it('saves the chosen icon when a tile is selected', async () => {
    let saved: { label: string; emoji?: string } | null = null;
    const tree = await renderModal((label, emoji) => {
      saved = { label, emoji };
    });

    const chosen = CATEGORY_ICONS[3];
    await act(async () => {
      tree.root
        .findByProps({ testID: 'add-category-name' })
        .props.onChangeText('Desserts');
      tree.root
        .findByProps({ testID: `add-category-icon-${chosen}` })
        .props.onPress();
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'add-category-save' }).props.onPress();
    });
    expect(saved).toEqual({ label: 'Desserts', emoji: chosen });
  });

  it('shows required error and does not save when name is empty', async () => {
    let saved: { label: string; emoji?: string } | null = null;
    const tree = await renderModal((label, emoji) => {
      saved = { label, emoji };
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'add-category-save' }).props.onPress();
    });
    expect(saved).toBeNull();
    expect(
      tree.root.findByProps({ testID: 'add-category-error' }).props.children,
    ).toBe(strings.menu.categoryNameRequired);
  });

  it('shows an invalid-name error and does not save when name begins with a digit', async () => {
    let saved: { label: string; emoji?: string } | null = null;
    const tree = await renderModal((label, emoji) => {
      saved = { label, emoji };
    });

    await act(async () => {
      tree.root
        .findByProps({ testID: 'add-category-name' })
        .props.onChangeText('1 Dosa');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'add-category-save' }).props.onPress();
    });
    expect(saved).toBeNull();
    expect(
      tree.root.findByProps({ testID: 'add-category-error' }).props.children,
    ).toBe(strings.menu.categoryNameInvalid);
  });

  it('saves a name with spaces and numbers when it starts with a letter', async () => {
    let saved: { label: string; emoji?: string } | null = null;
    const tree = await renderModal((label, emoji) => {
      saved = { label, emoji };
    });

    await act(async () => {
      tree.root
        .findByProps({ testID: 'add-category-name' })
        .props.onChangeText('Dosa 2');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'add-category-save' }).props.onPress();
    });
    expect(saved).toEqual({ label: 'Dosa 2', emoji: CATEGORY_ICONS[0] });
  });

  it('saves a name with special characters when it starts with a letter', async () => {
    let saved: { label: string; emoji?: string } | null = null;
    const tree = await renderModal((label, emoji) => {
      saved = { label, emoji };
    });

    await act(async () => {
      tree.root
        .findByProps({ testID: 'add-category-name' })
        .props.onChangeText('Dosa!');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'add-category-save' }).props.onPress();
    });
    expect(saved).toEqual({ label: 'Dosa!', emoji: CATEGORY_ICONS[0] });
  });

  it('shows an invalid-name error and does not save when name begins with a special character', async () => {
    let saved: { label: string; emoji?: string } | null = null;
    const tree = await renderModal((label, emoji) => {
      saved = { label, emoji };
    });

    await act(async () => {
      tree.root
        .findByProps({ testID: 'add-category-name' })
        .props.onChangeText('!Dosa');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'add-category-save' }).props.onPress();
    });
    expect(saved).toBeNull();
    expect(
      tree.root.findByProps({ testID: 'add-category-error' }).props.children,
    ).toBe(strings.menu.categoryNameInvalid);
  });

  it('shows a duplicate notice for an existing label', async () => {
    const tree = await renderModal(() => {}, ['Breakfast']);

    await act(async () => {
      tree.root
        .findByProps({ testID: 'add-category-name' })
        .props.onChangeText('breakfast');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'add-category-save' }).props.onPress();
    });

    expect(
      tree.root.findByProps({ testID: 'add-category-error' }),
    ).toBeDefined();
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

  it('uses a "done" return key and submits on Enter in the name field', async () => {
    let saved: { label: string; emoji?: string } | null = null;
    const tree = await renderModal((label, emoji) => {
      saved = { label, emoji };
    });

    const nameInput = tree.root.findByProps({ testID: 'add-category-name' });
    expect(nameInput.props.returnKeyType).toBe('done');
    expect(nameInput.props.selectTextOnFocus).toBe(true);

    await act(async () => {
      nameInput.props.onChangeText('Desserts');
    });
    await act(async () => {
      nameInput.props.onSubmitEditing();
    });
    expect(saved).toEqual({ label: 'Desserts', emoji: CATEGORY_ICONS[0] });
  });
});
