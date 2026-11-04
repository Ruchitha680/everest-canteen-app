import { act } from 'react';
import renderer from 'react-test-renderer';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { MENU_CATEGORIES } from '../../data/menuData';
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
  it('does not render the removed add-category affordance', async () => {
    const tree = await renderBar('breakfast', () => {});

    expect(
      tree.root.findAll((node) => node.props.testID === 'category-add').length,
    ).toBe(0);
  });
});
