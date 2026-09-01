import { act } from 'react';
import renderer from 'react-test-renderer';
import type { MenuItem } from '../types';
import { useMenuSearch } from './useMenuSearch';

function item(
  id: string,
  name: string,
  overrides: Partial<MenuItem> = {},
): MenuItem {
  return {
    id,
    categoryId: 'drinks',
    name,
    description: `${name} description`,
    price: 10,
    imageUrl: null,
    isAvailable: true,
    minQuantity: null,
    ...overrides,
  };
}

const items: MenuItem[] = [
  item('1', 'Plain Maggi'),
  item('2', 'Masala Maggi'),
  item('3', 'Egg & Veggie Plate'),
  item('4', 'Veggie Egg Bowl'),
  item('5', 'Hidden Tea', { isAvailable: false }),
  item('6', 'Toast', { description: 'Comes with egg on top' }),
];

type SearchState = ReturnType<typeof useMenuSearch>;

async function renderHook(initialItems: MenuItem[]) {
  let latest!: SearchState;
  let tree!: renderer.ReactTestRenderer;
  function Probe() {
    const value = useMenuSearch(initialItems);
    latest = value;
    return null;
  }
  await act(async () => {
    tree = renderer.create(<Probe />);
  });
  return {
    tree,
    state: () => latest,
    async search(text: string) {
      await act(async () => {
        latest.setQuery(text);
      });
    },
  };
}

describe('useMenuSearch', () => {
  it.each(['   ', ''])('treats %j as an empty query', async (blank) => {
    const hook = await renderHook(items);
    await hook.search(blank);
    expect(hook.state().results).toHaveLength(items.length);
  });

  it('matches case-insensitively in every casing variant', async () => {
    for (const query of ['maggi', 'MAGGI', 'Maggi', 'MaGgI']) {
      const hook = await renderHook(items);
      await hook.search(query);
      expect(hook.state().results.map((entry) => entry.name)).toEqual([
        'Plain Maggi',
        'Masala Maggi',
      ]);
    }
  });

  it('matches partial names anywhere in the string', async () => {
    const hook = await renderHook(items);
    await hook.search('egg bowl');
    expect(hook.state().results.map((entry) => entry.name)).toEqual([
      'Veggie Egg Bowl',
    ]);
  });

  it('shows every partial-name variant of a query, e.g. "maggie"', async () => {
    const hook = await renderHook([
      item('1', 'Cheese Maggie'),
      item('2', 'Masala Maggie'),
      item('3', 'Steamed Momos'),
    ]);
    await hook.search('maggie');
    expect(hook.state().results.map((entry) => entry.name)).toEqual([
      'Cheese Maggie',
      'Masala Maggie',
    ]);
  });

  it('ranks name-prefix matches above substring-only matches', async () => {
    const hook = await renderHook([
      item('1', 'Cheese Maggi'),
      item('2', 'Instant Masala Maggi'),
      item('3', 'Maggi Classic'),
    ]);
    await hook.search('maggi');
    expect(hook.state().results.map((entry) => entry.name)).toEqual([
      'Maggi Classic',
      'Cheese Maggi',
      'Instant Masala Maggi',
    ]);
  });

  it('searches names only, never descriptions', async () => {
    const hook = await renderHook(items);
    await hook.search('egg');
    const names = hook.state().results.map((entry) => entry.name);
    expect(names).toContain('Egg & Veggie Plate');
    expect(names).not.toContain('Toast');
  });

  it('keeps unavailable items searchable', async () => {
    const hook = await renderHook(items);
    await hook.search('hidden');
    expect(hook.state().results.map((entry) => entry.id)).toEqual(['5']);
  });

  it('handles regex-meaningful queries without crashing', async () => {
    const hook = await renderHook(items);
    await hook.search('(*)+.|');
    expect(hook.state().results).toHaveLength(0);
    expect(() => hook.state()).not.toThrow();
  });

  it('degrades gracefully on very long pasted queries', async () => {
    const hook = await renderHook(items);
    await hook.search('a'.repeat(500));
    expect(hook.state().results).toHaveLength(0);
  });
});
