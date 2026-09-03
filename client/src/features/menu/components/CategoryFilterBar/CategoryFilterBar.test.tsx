import { act } from 'react';
import renderer from 'react-test-renderer';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { MENU_CATEGORIES } from '../../data/menuData';
import type { MenuCategory } from '../../types';
import { CategoryFilterBar } from './CategoryFilterBar';

async function renderBar(selectedId: string, onSelect: (id: string) => void) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <CategoryFilterBar
          categories={MENU_CATEGORIES}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('CategoryFilterBar', () => {
  it('renders one pill per category', async () => {
    const tree = await renderBar('breakfast', () => {});

    for (const category of MENU_CATEGORIES) {
      expect(
        tree.root.findByProps({ testID: `category-pill-${category.id}` }),
      ).toBeDefined();
    }
  });

  it('marks only the selected pill as selected', async () => {
    const tree = await renderBar('lunch', () => {});

    expect(
      tree.root.findByProps({ testID: 'category-pill-lunch' }).props
        .accessibilityState,
    ).toMatchObject({ selected: true });
    expect(
      tree.root.findByProps({ testID: 'category-pill-breakfast' }).props
        .accessibilityState,
    ).toMatchObject({ selected: false });
  });

  it('reports the chosen category upward', async () => {
    let selected = '';
    const tree = await renderBar('breakfast', (id) => {
      selected = id;
    });

    await act(async () => {
      tree.root
        .findByProps({ testID: 'category-pill-snacks' })
        .props.onPress('snacks');
    });
    expect(selected).toBe('snacks');
  });
});

describe('CategoryFilterBar chef controls', () => {
  const CUSTOM_CATEGORIES: MenuCategory[] = [
    ...MENU_CATEGORIES,
    { id: 'custom-desserts', label: 'Desserts', emoji: '🍩', isDefault: false },
  ];

  async function renderChefBar(
    onAddCategory?: () => void,
    onDeleteCategory?: (id: string) => void,
  ) {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <CategoryFilterBar
            categories={CUSTOM_CATEGORIES}
            selectedId="breakfast"
            onSelect={() => {}}
            isChef
            onAddCategory={onAddCategory}
            onDeleteCategory={onDeleteCategory}
          />
        </ThemeProvider>,
      );
    });
    return tree;
  }

  it('shows the add-category affordance for the chef', async () => {
    const tree = await renderChefBar();
    expect(tree.root.findByProps({ testID: 'category-add' })).toBeDefined();
  });

  it('shows a delete button only on custom (non-default) categories', async () => {
    const tree = await renderChefBar();

    expect(
      tree.root.findByProps({ testID: 'category-delete-custom-desserts' }),
    ).toBeDefined();

    // Defaults never get a delete button.
    for (const category of MENU_CATEGORIES) {
      expect(
        tree.root.findAll(
          (node) => node.props.testID === `category-delete-${category.id}`,
        ).length,
      ).toBe(0);
    }
  });

  it('reports custom category deletion upward', async () => {
    let deleted = '';
    const tree = await renderChefBar(undefined, (id) => {
      deleted = id;
    });

    await act(async () => {
      tree.root
        .findByProps({ testID: 'category-delete-custom-desserts' })
        .props.onPress();
    });
    expect(deleted).toBe('custom-desserts');
  });

  it('reports the add affordance upward', async () => {
    let added = false;
    const tree = await renderChefBar(() => {
      added = true;
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'category-add' }).props.onPress();
    });
    expect(added).toBe(true);
  });

  it('hides chef controls for a non-chef user', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <CategoryFilterBar
            categories={CUSTOM_CATEGORIES}
            selectedId="breakfast"
            onSelect={() => {}}
          />
        </ThemeProvider>,
      );
    });

    expect(
      tree.root.findAll((node) => node.props.testID === 'category-add').length,
    ).toBe(0);
    expect(
      tree.root.findAll(
        (node) => node.props.testID === 'category-delete-custom-desserts',
      ).length,
    ).toBe(0);
  });
});
