jest.mock('../../../profile/hooks/useProfile', () => ({
  useProfile: () => ({ state: { status: 'loading' }, retry: jest.fn() }),
}));

import { act, type ReactElement } from 'react';
import { Platform, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import renderer from 'react-test-renderer';

import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { MenuItemCard } from '../MenuItemCard/MenuItemCard';
import type { MenuItem } from '../../types';
import {
  MenuDataProvider,
  STATUS_SAVE_LATENCY_MS,
  useMenuData,
} from '../../context/MenuDataContext';

/** A real seeded item so both roles observe the same shared record. */
const CHEF_ITEM: MenuItem = {
  id: 'lunch-veg-biryani',
  categoryId: 'lunch',
  name: 'Veg Biryani',
  description: 'Aromatic biryani with garden vegetables.',
  price: 70,
  imageUrl: '/images/food/lunch-veg-biryani.jpg',
  isAvailable: true,
  minQuantity: null,
};

function ChefDriver({ item }: { item: MenuItem }) {
  const { saveItem, deleteItem, toggleItemAvailability } = useMenuData();
  return (
    <>
      <Text
        onPress={() =>
          saveItem(
            {
              name: 'Veg Biryani Special',
              description: item.description,
              price: 75,
              minQuantity: null,
              categoryId: 'lunch',
            },
            item.id,
          )
        }
      >
        driver-edit
      </Text>
      <Text onPress={() => toggleItemAvailability(item.id)}>driver-hide</Text>
      <Text onPress={() => deleteItem(item.id)}>driver-delete</Text>
      <Text
        onPress={() =>
          saveItem({
            name: 'Chef Special Paneer',
            description: 'Fresh paneer tossed in spices.',
            price: 90,
            minQuantity: null,
            categoryId: 'lunch',
          })
        }
      >
        driver-add
      </Text>
    </>
  );
}

function UserView() {
  const { items } = useMenuData();
  const target = items.find((entry) => entry.id === CHEF_ITEM.id);
  const created = items.filter((entry) => entry.id.startsWith('custom-'));
  return (
    <>
      <Text testID="user-view">
        {target
          ? `${target.name}|${target.price}|${
              target.isAvailable ? 'available' : 'unavailable'
            }`
          : 'missing'}
      </Text>
      {created.map((entry) => (
        <MenuItemCard key={entry.id} item={entry} role="user" />
      ))}
    </>
  );
}

function userState(tree: renderer.ReactTestRenderer): string {
  return String(tree.root.findByProps({ testID: 'user-view' }).props.children);
}

/** Adds a brand-new custom item, then exposes per-item edit/delete controls. */
function CustomCrudDriver() {
  const { items, saveItem, deleteItem } = useMenuData();
  return (
    <>
      <Text
        onPress={() =>
          saveItem({
            name: 'Chef Special Paneer',
            description: 'Fresh paneer tossed in spices.',
            price: 90,
            minQuantity: null,
            categoryId: 'lunch',
          })
        }
      >
        driver-custom-add
      </Text>
      {items
        .filter((entry) => entry.id.startsWith('custom-'))
        .map((entry) => (
          <Text
            key={entry.id}
            onPress={() =>
              saveItem(
                {
                  name: 'Edited Paneer',
                  description: entry.description,
                  price: 95,
                  minQuantity: null,
                  categoryId: entry.categoryId,
                },
                entry.id,
              )
            }
          >
            {`driver-custom-edit-${entry.id}`}
          </Text>
        ))}
      {items
        .filter((entry) => entry.id.startsWith('custom-'))
        .map((entry) => (
          <Text key={entry.id} onPress={() => deleteItem(entry.id)}>
            {`driver-custom-delete-${entry.id}`}
          </Text>
        ))}
    </>
  );
}

/** Minimal shape of react-test-renderer's serialized output tree. */
interface RenderNode {
  props?: Record<string, unknown>;
  children?: unknown[];
}

function isRenderNode(value: unknown): value is RenderNode {
  return typeof value === 'object' && value !== null;
}

function testIdOf(node: RenderNode): string | null {
  const id = node.props?.testID;
  return typeof id === 'string' ? id : null;
}

function findNodeByTestID(
  node: unknown,
  match: (id: string) => boolean,
): RenderNode | null {
  // A fragment root serializes as an array of sibling nodes.
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findNodeByTestID(child, match);
      if (found !== null) {
        return found;
      }
    }
    return null;
  }
  if (!isRenderNode(node)) {
    return null;
  }
  const id = testIdOf(node);
  if (id !== null && match(id)) {
    return node;
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      const found = findNodeByTestID(child, match);
      if (found !== null) {
        return found;
      }
    }
  }
  return null;
}

function countByTestID(node: unknown, testID: string): number {
  if (Array.isArray(node)) {
    return node.reduce((sum, child) => sum + countByTestID(child, testID), 0);
  }
  if (!isRenderNode(node)) {
    return 0;
  }
  let count = testIdOf(node) === testID ? 1 : 0;
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      count += countByTestID(child, testID);
    }
  }
  return count;
}

describe('chef edits reflect on the user view (same session)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  async function renderBothRoles(): Promise<renderer.ReactTestRenderer> {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <MenuDataProvider>
            <ChefDriver item={CHEF_ITEM} />
            <UserView />
          </MenuDataProvider>
        </ThemeProvider>,
      );
      // Let the storage-restore effect settle before any interaction.
      await Promise.resolve();
      await Promise.resolve();
    });
    return tree;
  }

  it('starts from the shared seeded list', async () => {
    const tree = await renderBothRoles();

    expect(userState(tree)).toBe('Veg Biryani|70|available');
    await act(async () => {
      tree.unmount();
    });
  });

  it('reflects chef edits on the user view immediately', async () => {
    const tree = await renderBothRoles();

    await act(async () => {
      tree.root.findByProps({ children: 'driver-edit' }).props.onPress();
    });

    expect(userState(tree)).toBe('Veg Biryani Special|75|available');
    await act(async () => {
      tree.unmount();
    });
  });

  it('marks the item unavailable for the user when the chef hides it', async () => {
    const tree = await renderBothRoles();

    await act(async () => {
      tree.root.findByProps({ children: 'driver-hide' }).props.onPress();
    });

    expect(userState(tree)).toBe('Veg Biryani|70|unavailable');
    await act(async () => {
      tree.unmount();
    });
  });

  it('removes the item from the user view when the chef deletes it', async () => {
    const tree = await renderBothRoles();

    await act(async () => {
      tree.root.findByProps({ children: 'driver-delete' }).props.onPress();
    });

    expect(userState(tree)).toBe('missing');
    await act(async () => {
      tree.unmount();
    });
  });

  it('shows the skeleton placeholder for a newly added item without a photo', async () => {
    const tree = await renderBothRoles();

    await act(async () => {
      tree.root.findByProps({ children: 'driver-add' }).props.onPress();
    });

    const card = findNodeByTestID(tree.toJSON(), (id) =>
      id.startsWith('menu-item-custom-'),
    );
    expect(card).not.toBeNull();
    expect(countByTestID(card, 'skeleton-image')).toBe(1);
    expect(countByTestID(card, 'food-image')).toBe(0);
    await act(async () => {
      tree.unmount();
    });
  });
});

/**
 * Mirrors two browser tabs: each mounts its own MenuDataProvider over the
 * same persisted store, and the only bridge between them is the `storage`
 * event the browser delivers to every tab except the writer.
 */
describe('chef changes reach an independent user tab via storage events', () => {
  const originalOS = Platform.OS;

  // The bridged-tab contract only exists on web; jest-expo defaults to ios.
  beforeAll(() => {
    Platform.OS = 'web';
  });

  afterAll(() => {
    Platform.OS = originalOS;
  });

  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  async function renderTab(
    ui: ReactElement,
  ): Promise<renderer.ReactTestRenderer> {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<ThemeProvider>{ui}</ThemeProvider>);
      await Promise.resolve();
      await Promise.resolve();
    });
    return tree;
  }

  /** Stands in for the browser notifying other tabs about a storage write. */
  async function deliverStorageEvent(): Promise<void> {
    await act(async () => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'menu.items.v1' }),
      );
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  it('shows a newly added item in the other tab without a reload', async () => {
    const chefTab = await renderTab(
      <MenuDataProvider>
        <ChefDriver item={CHEF_ITEM} />
      </MenuDataProvider>,
    );
    const userTab = await renderTab(
      <MenuDataProvider>
        <UserView />
      </MenuDataProvider>,
    );

    await act(async () => {
      chefTab.root.findByProps({ children: 'driver-add' }).props.onPress();
    });
    await deliverStorageEvent();

    expect(
      findNodeByTestID(userTab.toJSON(), (id) =>
        id.startsWith('menu-item-custom-'),
      ),
    ).not.toBeNull();
    await act(async () => {
      chefTab.unmount();
      userTab.unmount();
    });
  });

  it('removes a newly added item from the user tab when the chef deletes it', async () => {
    const chefTab = await renderTab(
      <MenuDataProvider>
        <CustomCrudDriver />
      </MenuDataProvider>,
    );
    const userTab = await renderTab(
      <MenuDataProvider>
        <UserView />
      </MenuDataProvider>,
    );

    await act(async () => {
      chefTab.root
        .findByProps({ children: 'driver-custom-add' })
        .props.onPress();
    });
    await deliverStorageEvent();
    expect(
      findNodeByTestID(userTab.toJSON(), (id) =>
        id.startsWith('menu-item-custom-'),
      ),
    ).not.toBeNull();

    const deleteControl = chefTab.root.findAll((node) =>
      String(node.props.children ?? '').startsWith('driver-custom-delete-'),
    )[0]!;
    const customId = String(deleteControl.props.children).replace(
      'driver-custom-delete-',
      '',
    );
    await act(async () => {
      deleteControl.props.onPress();
    });
    await deliverStorageEvent();

    expect(
      findNodeByTestID(userTab.toJSON(), (id) =>
        id.startsWith('menu-item-custom-'),
      ),
    ).toBeNull();
    expect(
      findNodeByTestID(
        chefTab.toJSON(),
        (id) => id === `menu-item-${customId}`,
      ),
    ).toBeNull();
    await act(async () => {
      chefTab.unmount();
      userTab.unmount();
    });
  });

  it('reflects an edit of a newly added custom item on the user tab', async () => {
    const chefTab = await renderTab(
      <MenuDataProvider>
        <CustomCrudDriver />
      </MenuDataProvider>,
    );
    const userTab = await renderTab(
      <MenuDataProvider>
        <UserView />
      </MenuDataProvider>,
    );

    await act(async () => {
      chefTab.root
        .findByProps({ children: 'driver-custom-add' })
        .props.onPress();
    });
    await deliverStorageEvent();
    expect(
      findNodeByTestID(userTab.toJSON(), (id) =>
        id.startsWith('menu-item-custom-'),
      ),
    ).not.toBeNull();

    const editControl = chefTab.root.findAll((node) =>
      String(node.props.children ?? '').startsWith('driver-custom-edit-'),
    )[0]!;
    await act(async () => {
      editControl.props.onPress();
    });
    await deliverStorageEvent();

    const customCard = findNodeByTestID(userTab.toJSON(), (id) =>
      id.startsWith('menu-item-custom-'),
    );
    expect(customCard).not.toBeNull();
    expect((customCard as { children?: unknown[] })?.children).toBeDefined();
    const cardText = JSON.stringify(customCard).includes('Edited Paneer');
    expect(cardText).toBe(true);
    await act(async () => {
      chefTab.unmount();
      userTab.unmount();
    });
  });

  it('reflects an edit made in the chef tab on the user tab', async () => {
    const chefTab = await renderTab(
      <MenuDataProvider>
        <ChefDriver item={CHEF_ITEM} />
      </MenuDataProvider>,
    );
    const userTab = await renderTab(
      <MenuDataProvider>
        <UserView />
      </MenuDataProvider>,
    );

    await act(async () => {
      chefTab.root.findByProps({ children: 'driver-edit' }).props.onPress();
    });
    await deliverStorageEvent();

    expect(userState(userTab)).toBe('Veg Biryani Special|75|available');
    await act(async () => {
      chefTab.unmount();
      userTab.unmount();
    });
  });

  it('reflects hide and delete from the chef tab on the user tab', async () => {
    const chefTab = await renderTab(
      <MenuDataProvider>
        <ChefDriver item={CHEF_ITEM} />
      </MenuDataProvider>,
    );
    const userTab = await renderTab(
      <MenuDataProvider>
        <UserView />
      </MenuDataProvider>,
    );

    await act(async () => {
      chefTab.root.findByProps({ children: 'driver-hide' }).props.onPress();
    });
    await deliverStorageEvent();
    expect(userState(userTab)).toBe('Veg Biryani|70|unavailable');

    await act(async () => {
      chefTab.root.findByProps({ children: 'driver-delete' }).props.onPress();
    });
    await deliverStorageEvent();
    expect(userState(userTab)).toBe('missing');

    await act(async () => {
      chefTab.unmount();
      userTab.unmount();
    });
  });

  it('restores chef-created items after the user tab fully reloads', async () => {
    const chefTab = await renderTab(
      <MenuDataProvider>
        <ChefDriver item={CHEF_ITEM} />
      </MenuDataProvider>,
    );
    await act(async () => {
      chefTab.root.findByProps({ children: 'driver-add' }).props.onPress();
    });

    // A reload discards all JS state; the replacement tab rebuilds purely
    // from persisted storage.
    await act(async () => {
      chefTab.unmount();
    });
    const freshTab = await renderTab(
      <MenuDataProvider>
        <UserView />
      </MenuDataProvider>,
    );

    expect(
      findNodeByTestID(freshTab.toJSON(), (id) =>
        id.startsWith('menu-item-custom-'),
      ),
    ).not.toBeNull();
    await act(async () => {
      freshTab.unmount();
    });
  });
});

function StatusChefDriver() {
  const { toggleStatus } = useMenuData();
  return <Text onPress={toggleStatus}>driver-toggle-status</Text>;
}

function StatusUserView() {
  const { status } = useMenuData();
  return <Text testID="user-status-view">{status}</Text>;
}

/**
 * The Open/Paused toggle follows the same bridged-tab contract: the chef
 * flips it in one tab, every other tab lands on the paused state without a
 * reload (and resumes just as instantly).
 */
describe('the chef Open/Paused toggle reaches an independent user tab', () => {
  const originalOS = Platform.OS;

  beforeAll(() => {
    Platform.OS = 'web';
  });

  afterAll(() => {
    Platform.OS = originalOS;
  });

  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  async function renderStatusTab(
    ui: ReactElement,
  ): Promise<renderer.ReactTestRenderer> {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<ThemeProvider>{ui}</ThemeProvider>);
      await Promise.resolve();
      await Promise.resolve();
    });
    return tree;
  }

  async function deliverStatusStorageEvent(): Promise<void> {
    await act(async () => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'canteen.status.v1' }),
      );
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  it('pauses the user tab when the chef toggles off and resumes on toggle on', async () => {
    const chefTab = await renderStatusTab(
      <MenuDataProvider>
        <StatusChefDriver />
      </MenuDataProvider>,
    );
    const userTab = await renderStatusTab(
      <MenuDataProvider>
        <StatusUserView />
      </MenuDataProvider>,
    );

    function shownStatus(tree: renderer.ReactTestRenderer): string {
      return String(
        tree.root.findByProps({ testID: 'user-status-view' }).props.children,
      );
    }
    expect(shownStatus(userTab)).toBe('open');

    jest.useFakeTimers();
    await act(async () => {
      chefTab.root
        .findByProps({ children: 'driver-toggle-status' })
        .props.onPress();
      jest.advanceTimersByTime(STATUS_SAVE_LATENCY_MS);
    });
    jest.useRealTimers();

    await deliverStatusStorageEvent();
    expect(shownStatus(userTab)).toBe('paused');

    // Toggling back on restores normal browsing everywhere.
    jest.useFakeTimers();
    await act(async () => {
      chefTab.root
        .findByProps({ children: 'driver-toggle-status' })
        .props.onPress();
      jest.advanceTimersByTime(STATUS_SAVE_LATENCY_MS);
    });
    jest.useRealTimers();

    await deliverStatusStorageEvent();
    expect(shownStatus(userTab)).toBe('open');

    await act(async () => {
      chefTab.unmount();
      userTab.unmount();
    });
  });
});
