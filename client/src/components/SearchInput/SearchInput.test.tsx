import { act } from 'react';
import renderer from 'react-test-renderer';
import strings from '../../constants/strings.json';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { SearchInput } from './SearchInput';

async function renderSearch(value = '') {
  let tree!: renderer.ReactTestRenderer;
  const changes: string[] = [];
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <SearchInput value={value} onChangeText={(t) => changes.push(t)} />
      </ThemeProvider>,
    );
  });
  return {
    tree,
    changes,
  };
}

describe('SearchInput', () => {
  it('renders the field with the shared placeholder', async () => {
    const { tree } = await renderSearch();

    expect(tree.root.findByProps({ testID: 'menu-search' })).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'menu-search-input' }).props.placeholder,
    ).toBe(strings.menu.searchPlaceholder);
  });

  it('supports a screen-specific test id prefix', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <SearchInput
            value=""
            onChangeText={jest.fn()}
            testIDPrefix="tickets-search"
          />
        </ThemeProvider>,
      );
    });

    expect(tree.root.findByProps({ testID: 'tickets-search' })).toBeDefined();
    expect(
      tree.root.findByProps({ testID: 'tickets-search-input' }),
    ).toBeDefined();
  });

  it('caps the query at a reasonable length', async () => {
    const { tree } = await renderSearch();
    expect(
      tree.root.findByProps({ testID: 'menu-search-input' }).props.maxLength,
    ).toBe(100);
  });

  it('reports edits live', async () => {
    const { tree, changes } = await renderSearch();
    await act(async () => {
      tree.root
        .findByProps({ testID: 'menu-search-input' })
        .props.onChangeText('mag');
    });
    expect(changes).toEqual(['mag']);
  });

  it('shows the clear button only when text is present', async () => {
    const emptyTree = await renderSearch();
    expect(() =>
      emptyTree.tree.root.findByProps({ testID: 'menu-search-clear' }),
    ).toThrow();

    const filledTree = await renderSearch('mag');
    expect(() =>
      filledTree.tree.root.findByProps({ testID: 'menu-search-clear' }),
    ).not.toThrow();
  });

  it('clears the query via the clear button', async () => {
    const { tree, changes } = await renderSearch('maggi');
    await act(async () => {
      tree.root.findByProps({ testID: 'menu-search-clear' }).props.onPress();
    });
    expect(changes).toEqual(['']);
  });

  it('selects the query text on focus for quick replacement', async () => {
    const { tree } = await renderSearch();
    expect(
      tree.root.findByProps({ testID: 'menu-search-input' }).props
        .selectTextOnFocus,
    ).toBe(true);
  });
});
