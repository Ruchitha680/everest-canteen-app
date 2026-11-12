jest.mock('../../../profile/hooks/useProfile', () => ({
  useProfile: () => ({ state: { status: 'loading' }, retry: jest.fn() }),
}));

import { act } from 'react';
import { FlatList, Pressable, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import renderer from 'react-test-renderer';
import { router } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { CartProvider } from '../../../cart/context/CartContext';
import {
  MenuDataProvider,
  STATUS_SAVE_LATENCY_MS,
  useMenuData,
} from '../../context/MenuDataContext';
import { TicketsDataProvider } from '../../../tickets/context/TicketsDataContext';
import { ToastProvider } from '../../../toast/context/ToastContext';
import { MENU_ITEMS } from '../../data/menuData';
import * as menuStorage from '../../services/menuStorage';
import * as categoryStorage from '../../services/categoryStorage';
import * as canteenStatusStorage from '../../services/canteenStatusStorage';
import { saveMenuItems } from '../../services/menuStorage';
import { MenuScreen } from './MenuScreen';

jest.setTimeout(20000);

jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    navigate: jest.fn(),
  }),
  useNavigation: () => ({ addListener: jest.fn(() => jest.fn()) }),
  usePathname: () => '/menu',
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    navigate: jest.fn(),
  },
}));

jest.mock('../../../cart/services/cartApi', () => ({
  addItemToCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
  getCart: jest.fn().mockResolvedValue(null),
  removeCartItemLocally: jest
    .fn()
    .mockResolvedValue({ ok: true, synced: false }),
  setCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
}));

jest.mock('../../../auth/context/SessionContext', () => ({
  useSession: () => ({
    user: null,
    uid: null,
    role: null,
    isLoading: false,
    isAuthenticated: false,
    sessionEndedReason: null,
    setRole: jest.fn(),
    getIdToken: jest.fn(),
    clearSession: jest.fn(),
    dismissSessionEndedNotice: jest.fn(),
    retryRestore: jest.fn(),
  }),
}));

jest.mock('../../../cart/services/cartStorage', () => ({
  subscribeToCartStorage: jest.fn(() => jest.fn()),
  loadCartQuantities: jest.fn().mockResolvedValue({}),
  saveCartQuantities: jest.fn().mockResolvedValue(undefined),
  clearCartQuantities: jest.fn().mockResolvedValue(undefined),
  loadCookingRequest: jest.fn().mockResolvedValue(''),
  saveCookingRequest: jest.fn().mockResolvedValue(undefined),
}));

const mockRenderCounts: Record<string, number> = {};

jest.mock('../MenuItemCard/MenuItemCard', () => {
  const actual = jest.requireActual(
    '../MenuItemCard/MenuItemCard',
  ) as typeof import('../MenuItemCard/MenuItemCard');
  const ReactModule = jest.requireActual('react') as typeof import('react');
  const CountingMenuItemCard = ReactModule.memo(function CountingMenuItemCard(
    props: import('react').ComponentProps<typeof actual.MenuItemCard>,
  ) {
    mockRenderCounts[props.item.id] =
      (mockRenderCounts[props.item.id] ?? 0) + 1;
    return ReactModule.createElement(actual.MenuItemCard, props);
  });
  return { MenuItemCard: CountingMenuItemCard };
});

const mockPush = router.push as jest.Mock;

function StatusFlipper() {
  const { toggleStatus } = useMenuData();
  return (
    <Pressable testID="flip-status" onPress={toggleStatus}>
      <Text>flip</Text>
    </Pressable>
  );
}

function CategoryAdder() {
  const { addCategory } = useMenuData();
  return (
    <Pressable
      testID="category-adder"
      onPress={() => {
        addCategory('Desserts');
      }}
    >
      <Text>add category</Text>
    </Pressable>
  );
}

function ItemRemover() {
  const { deleteItem } = useMenuData();
  return (
    <Pressable
      testID="remove-item"
      onPress={() => deleteItem('breakfast-aloo-paratha')}
    >
      <Text>remove</Text>
    </Pressable>
  );
}

async function renderTree(
  role: 'chef' | 'user',
  isCompact = false,
  withFlipper = false,
) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 0, bottom: 0, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 0, height: 0 },
        }}
      >
        <ThemeProvider>
          <ToastProvider>
            <CartProvider>
              <MenuDataProvider>
                <TicketsDataProvider>
                  <MenuScreen role={role} isCompact={isCompact} />
                  {withFlipper ? <StatusFlipper /> : null}
                </TicketsDataProvider>
              </MenuDataProvider>
            </CartProvider>
          </ToastProvider>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree;
}

const renderMenu = (role: 'chef' | 'user', isCompact = false) =>
  renderTree(role, isCompact);

async function renderBothRoles() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 0, bottom: 0, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 0, height: 0 },
        }}
      >
        <ThemeProvider>
          <ToastProvider>
            <CartProvider>
              <MenuDataProvider>
                <TicketsDataProvider>
                  <MenuScreen role="chef" isCompact={false} />
                  <MenuScreen role="user" isCompact={false} />
                </TicketsDataProvider>
              </MenuDataProvider>
            </CartProvider>
          </ToastProvider>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree;
}

async function renderWithRemover(role: 'chef' | 'user' = 'chef') {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 0, bottom: 0, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 0, height: 0 },
        }}
      >
        <ThemeProvider>
          <ToastProvider>
            <CartProvider>
              <MenuDataProvider>
                <TicketsDataProvider>
                  <MenuScreen role={role} isCompact={false} />
                  <ItemRemover />
                </TicketsDataProvider>
              </MenuDataProvider>
            </CartProvider>
          </ToastProvider>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree;
}

function texts(tree: renderer.ReactTestRenderer) {
  return tree.root.findAllByType(Text).map((node) => node.props.children);
}

function findOne(tree: renderer.ReactTestRenderer, testID: string) {
  const all = tree.root.findAll((node) => node.props.testID === testID);
  if (all.length === 0) {
    throw new Error(`No node with testID ${testID}`);
  }
  return all[0]!;
}

function findFirstAddButton(tree: renderer.ReactTestRenderer) {
  const all = tree.root.findAll(
    (node) =>
      typeof node.props.testID === 'string' &&
      node.props.testID.startsWith('add-to-cart-'),
  );
  if (all.length === 0) {
    throw new Error('No Add button found');
  }
  return all[0]!;
}

function exists(tree: renderer.ReactTestRenderer, testID: string): boolean {
  return tree.root.findAll((node) => node.props.testID === testID).length > 0;
}

function distinctCardIds(tree: renderer.ReactTestRenderer): string[] {
  const ids = tree.root
    .findAll(
      (node) =>
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('menu-item-'),
    )
    .map((node) => node.props.testID as string);
  return [...new Set(ids)];
}

const RENDER_WINDOW = 10;

function expectedWindow(categoryId: string): Set<string> {
  return new Set(
    MENU_ITEMS.filter((item) => item.categoryId === categoryId)
      .map((item) => `menu-item-${item.id}`)
      .slice(0, RENDER_WINDOW),
  );
}

function cardsById(tree: renderer.ReactTestRenderer, id: string) {
  return tree.root.findAll((node) => node.props.testID === `menu-item-${id}`);
}

async function fillNewItem(
  tree: renderer.ReactTestRenderer,
  name: string,
  price: string,
) {
  await act(async () => {
    findOne(tree, 'form-item-name').props.onChangeText(name);
  });
  await act(async () => {
    findOne(tree, 'form-item-description').props.onChangeText(
      `${name} description`,
    );
  });
  await act(async () => {
    findOne(tree, 'form-item-price').props.onChangeText(price);
  });
}

function skeletonsInCard(tree: renderer.ReactTestRenderer, id: string): number {
  const card = cardsById(tree, id)[0];
  return card
    ? card.findAll((node) => node.props.testID === 'skeleton-image').length
    : -1;
}

describe('MenuScreen', () => {
  beforeEach(async () => {
    mockPush.mockClear();
    for (const key of Object.keys(mockRenderCounts)) {
      delete mockRenderCounts[key];
    }
    await AsyncStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('exposes chef management controls', async () => {
    const tree = await renderMenu('chef');

    expect(exists(tree, 'section-add-item')).toBe(true);
    expect(distinctCardIds(tree).length).toBeGreaterThan(0);
  });

  it('keeps menu heading, search, and categories visible during the initial remote load', async () => {
    jest
      .spyOn(menuStorage, 'seedRemoteMenuIfFirstRun')
      .mockResolvedValue(undefined);
    jest
      .spyOn(menuStorage, 'fetchAndCacheRemoteItems')
      .mockImplementation(() => new Promise<never>(() => {}));
    jest
      .spyOn(categoryStorage, 'fetchAndCacheRemoteCategories')
      .mockImplementation(() => new Promise<never>(() => {}));
    jest
      .spyOn(canteenStatusStorage, 'fetchAndCacheRemoteCanteenStatus')
      .mockImplementation(() => new Promise<never>(() => {}));

    const tree = await renderTree('user');
    const list = tree.root.findByType(FlatList);

    expect(exists(tree, 'menu-search')).toBe(true);
    expect(exists(tree, 'category-filter-bar')).toBe(true);
    expect(exists(tree, 'category-heading')).toBe(true);
    expect(list.props.data).toHaveLength(0);
    expect(list.props.ListHeaderComponent).not.toBeNull();
    expect(exists(tree, 'menu-loading')).toBe(true);

    await act(async () => tree.unmount());
  });

  it('shows no chef-only controls for a user', async () => {
    const tree = await renderMenu('user');

    expect(exists(tree, 'status-toggle')).toBe(false);
    expect(exists(tree, 'section-add-item')).toBe(false);
  });

  it('shows the section add button for chefs only', async () => {
    const compactTree = await renderMenu('chef', true);
    expect(exists(compactTree, 'section-add-item')).toBe(true);

    const desktopTree = await renderMenu('chef', false);
    expect(exists(desktopTree, 'section-add-item')).toBe(true);

    const userTree = await renderMenu('user');
    expect(exists(userTree, 'section-add-item')).toBe(false);
  });

  it('hides the View Cart button for users when the cart is empty', async () => {
    const tree = await renderMenu('user');
    expect(exists(tree, 'view-cart-button')).toBe(false);
  });

  it('never shows the View Cart button for chefs', async () => {
    const tree = await renderMenu('chef');
    expect(exists(tree, 'view-cart-button')).toBe(false);
  });

  it('shows the View Cart button for users once an item is added and hides it when emptied', async () => {
    const tree = await renderMenu('user');

    await act(async () => {
      findFirstAddButton(tree).props.onPress();
    });
    expect(exists(tree, 'view-cart-button')).toBe(true);

    const cartIcon = tree.root.findAll(
      (node) =>
        node.props &&
        typeof node.props.name === 'string' &&
        node.props.name.startsWith('shopping-cart'),
    );
    expect(cartIcon.length).toBeGreaterThan(0);

    jest.useFakeTimers();
    try {
      await act(async () => {
        findOne(tree, 'quantity-stepper-decrement').props.onPress();
      });
      await act(async () => {
        jest.advanceTimersByTime(400);
      });
      expect(exists(tree, 'view-cart-button')).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });

  it('disables the View Cart button as soon as the cart is emptied', async () => {
    const tree = await renderMenu('user');

    await act(async () => {
      findFirstAddButton(tree).props.onPress();
    });

    jest.useFakeTimers();
    try {
      await act(async () => {
        findOne(tree, 'quantity-stepper-decrement').props.onPress();
      });
      expect(findOne(tree, 'view-cart-anim').props.pointerEvents).toBe('none');
    } finally {
      jest.useRealTimers();
    }
  });

  it('updates cart quantity without showing an add-to-cart toast', async () => {
    const tree = await renderMenu('user');

    await act(async () => {
      findFirstAddButton(tree).props.onPress();
    });
    expect(findOne(tree, 'quantity-stepper-count').props.children).toBe(1);
    expect(tree.root.findAllByProps({ testID: 'global-toast' })).toHaveLength(
      0,
    );

    jest.useFakeTimers();
    try {
      await act(async () => {
        jest.advanceTimersByTime(5000);
      });
      await act(async () => {
        findOne(tree, 'quantity-stepper-increment').props.onPress();
      });

      expect(findOne(tree, 'quantity-stepper-count').props.children).toBe(2);
      expect(tree.root.findAllByProps({ testID: 'global-toast' })).toHaveLength(
        0,
      );
    } finally {
      jest.useRealTimers();
    }
  });

  it('takes the user to the cart/checkout flow when View Cart is tapped', async () => {
    mockPush.mockClear();
    const tree = await renderMenu('user');

    await act(async () => {
      findFirstAddButton(tree).props.onPress();
    });
    await act(async () => {
      findOne(tree, 'view-cart-button').props.onPress();
    });

    expect(mockPush).toHaveBeenCalledWith('/checkout?role=user');
  });

  it('adds a new item through the form modal under the chosen category', async () => {
    const tree = await renderMenu('chef');

    await act(async () => {
      findOne(tree, 'category-pill-drinks').props.onPress('drinks');
    });

    await act(async () => {
      findOne(tree, 'section-add-item').props.onPress();
    });
    expect(exists(tree, 'item-form-modal')).toBe(true);

    const typeInto = (testID: string, text: string) => {
      const node = findOne(tree, testID);
      return act(async () => {
        node.props.onChangeText(text);
      });
    };
    await typeInto('form-item-name', 'Honey Tea');
    await typeInto('form-item-description', 'Warm honey lemon tea');
    await typeInto('form-item-price', '45');
    await act(async () => {
      findOne(tree, 'form-item-qty-increment').props.onPress();
    });

    await act(async () => {
      findOne(tree, 'form-category-option-breakfast').props.onPress();
    });

    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });

    expect(exists(tree, 'item-form-modal')).toBe(false);
    await act(async () => {
      findOne(tree, 'category-pill-breakfast').props.onPress('breakfast');
    });
    await act(async () => {
      findOne(tree, 'menu-search-input').props.onChangeText('Honey Tea');
    });
    const breakfastIds = distinctCardIds(tree);
    expect(breakfastIds).toHaveLength(1);
    expect(breakfastIds[0]).toMatch(/^menu-item-custom-/);
  });

  it('shows the newly added card as soon as the popup closes', async () => {
    const tree = await renderMenu('chef');

    await act(async () => {
      findOne(tree, 'category-pill-lunch').props.onPress('lunch');
    });
    const before = distinctCardIds(tree);
    expect(before.length).toBeGreaterThan(0);

    await act(async () => {
      findOne(tree, 'section-add-item').props.onPress();
    });
    await fillNewItem(tree, 'Sweet Lassi', '60');

    const countsBeforeSave = { ...mockRenderCounts };

    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });

    expect(exists(tree, 'item-form-modal')).toBe(false);

    const after = distinctCardIds(tree);
    const added = after.filter((id) => !before.includes(id));
    expect(added).toHaveLength(1);
    expect(added[0]).toMatch(/^menu-item-custom-/);
    for (const id of before) {
      expect(after).toContain(id);
    }

    const data = tree.root.findByType(FlatList).props.data as Array<{
      id: string;
    }>;
    expect(data.some((entry) => entry.id.startsWith('custom-'))).toBe(true);

    const reRendered = Object.entries(countsBeforeSave).filter(
      ([id, count]) => mockRenderCounts[id] !== count,
    );
    expect(reRendered).toEqual([]);
  });

  it('shows the edited card as soon as the popup closes', async () => {
    const tree = await renderMenu('chef');

    await act(async () => {
      findOne(tree, 'category-pill-lunch').props.onPress('lunch');
    });
    const before = distinctCardIds(tree);

    await act(async () => {
      findOne(tree, 'edit-lunch-curd-rice').props.onPress();
    });
    await act(async () => {
      findOne(tree, 'form-item-name').props.onChangeText('Curd Rice Special');
    });

    const countsBeforeSave = { ...mockRenderCounts };

    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });

    expect(exists(tree, 'item-form-modal')).toBe(false);
    expect(
      tree.root.findAllByProps({ children: 'Curd Rice Special' }).length,
    ).toBeGreaterThan(0);
    expect(distinctCardIds(tree)).toEqual(before);

    const reRendered = Object.entries(countsBeforeSave).filter(
      ([id, count]) => mockRenderCounts[id] !== count,
    );
    expect(reRendered.map(([id]) => id)).toEqual(['lunch-curd-rice']);
  });

  it('leaves untouched cards exactly as they were when the popup closes', async () => {
    const untouchedId = 'breakfast-aloo-paratha';
    const storedPhotoUrl = `https://cdn.example.com/menu-items%2F${untouchedId}.jpg?alt=media`;
    await saveMenuItems(
      MENU_ITEMS.map((entry) =>
        entry.id === untouchedId
          ? { ...entry, imageUrl: storedPhotoUrl }
          : entry,
      ),
    );
    const tree = await renderMenu('chef');

    expect(skeletonsInCard(tree, untouchedId)).toBeGreaterThan(0);
    await act(async () => {
      const card = cardsById(tree, untouchedId)[0]!;
      const image = card.findAll(
        (node) => node.props.testID === 'food-image',
      )[0]!;
      image.props.onLoad();
    });
    expect(skeletonsInCard(tree, untouchedId)).toBe(0);

    await act(async () => {
      findOne(tree, 'section-add-item').props.onPress();
    });
    expect(exists(tree, 'item-form-modal')).toBe(true);
    await act(async () => {
      findOne(tree, 'form-cancel').props.onPress();
    });
    expect(exists(tree, 'item-form-modal')).toBe(false);
    expect(skeletonsInCard(tree, untouchedId)).toBe(0);

    await act(async () => {
      findOne(tree, 'section-add-item').props.onPress();
    });
    await fillNewItem(tree, 'Sweet Lassi', '60');
    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });

    expect(exists(tree, 'item-form-modal')).toBe(false);
    expect(skeletonsInCard(tree, untouchedId)).toBe(0);
    expect(exists(tree, `menu-item-${untouchedId}`)).toBe(true);
  });

  it('scrolls the freshly added card into view after the popup closes', async () => {
    const tree = await renderMenu('chef');

    await act(async () => {
      findOne(tree, 'category-pill-lunch').props.onPress('lunch');
    });

    const list = tree.root.findByType(FlatList);
    const scrollToIndexSpy = jest.fn();
    (
      list.instance as unknown as { scrollToIndex: (params: unknown) => void }
    ).scrollToIndex = scrollToIndexSpy;

    await act(async () => {
      findOne(tree, 'section-add-item').props.onPress();
    });
    await act(async () => {
      findOne(tree, 'form-cancel').props.onPress();
    });
    expect(scrollToIndexSpy).not.toHaveBeenCalled();

    await act(async () => {
      findOne(tree, 'section-add-item').props.onPress();
    });
    await fillNewItem(tree, 'Sweet Lassi', '60');
    await act(async () => {
      findOne(tree, 'form-save').props.onPress();
    });

    const data = tree.root.findByType(FlatList).props.data as Array<{
      id: string;
    }>;
    const newIndex = data.findIndex((entry) => entry.id.startsWith('custom-'));
    expect(newIndex).toBeGreaterThan(0);
    expect(scrollToIndexSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        index: newIndex,
        animated: true,
        viewPosition: 0.5,
      }),
    );
  });

  it('shows Save button when opening the edit modal via the card pill', async () => {
    const tree = await renderMenu('chef');

    await act(async () => {
      findOne(tree, 'edit-breakfast-aloo-paratha').props.onPress();
    });

    expect(exists(tree, 'item-form-modal')).toBe(true);
    expect(
      tree.root.findAllByProps({ children: strings.menu.editItemTitle }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ children: strings.menu.saveItem }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ children: strings.menu.createItem }).length,
    ).toBe(0);
  });

  it('keeps Save label after the edited item is removed from the list', async () => {
    const tree = await renderWithRemover();

    await act(async () => {
      findOne(tree, 'edit-breakfast-aloo-paratha').props.onPress();
    });

    expect(exists(tree, 'item-form-modal')).toBe(true);
    expect(
      tree.root.findAllByProps({ children: strings.menu.saveItem }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      findOne(tree, 'remove-item').props.onPress();
    });

    expect(
      tree.root.findAllByProps({ children: strings.menu.saveItem }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ children: strings.menu.createItem }).length,
    ).toBe(0);
  });

  it('replaces the user browsing area with the paused message and restores it', async () => {
    const tree = await renderTree('user', false, true);

    await act(async () => {
      findFirstAddButton(tree).props.onPress();
    });
    expect(findOne(tree, 'quantity-stepper-count').props.children).toBe(1);

    jest.useFakeTimers();
    try {
      await act(async () => {
        findOne(tree, 'flip-status').props.onPress();
      });
      await act(async () => {
        jest.advanceTimersByTime(STATUS_SAVE_LATENCY_MS);
      });

      expect(exists(tree, 'service-paused-state')).toBe(true);
      expect(texts(tree)).toContain(strings.menu.pausedStateTitle);
      expect(texts(tree)).toContain(strings.menu.pausedStateBody);
      expect(distinctCardIds(tree)).toHaveLength(0);
      expect(findOne(tree, 'view-cart-anim').props.pointerEvents).toBe('none');

      await act(async () => {
        findOne(tree, 'flip-status').props.onPress();
      });
      await act(async () => {
        jest.advanceTimersByTime(STATUS_SAVE_LATENCY_MS);
      });

      expect(exists(tree, 'service-paused-state')).toBe(false);
      expect(distinctCardIds(tree).length).toBeGreaterThan(0);
      expect(findOne(tree, 'quantity-stepper-count').props.children).toBe(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps the chef browsing area intact while paused', async () => {
    const tree = await renderTree('user', false, true);
    jest.useFakeTimers();
    try {
      await act(async () => {
        findOne(tree, 'flip-status').props.onPress();
      });
      await act(async () => {
        jest.advanceTimersByTime(STATUS_SAVE_LATENCY_MS);
      });
      const userPausedCards = distinctCardIds(tree).length;
      expect(userPausedCards).toBe(0);
    } finally {
      jest.useRealTimers();
    }

    const chefTree = await renderMenu('chef');
    expect(exists(chefTree, 'category-filter-bar')).toBe(true);
    expect(distinctCardIds(chefTree).length).toBeGreaterThan(0);
  });

  it('filters items by the selected category', async () => {
    const tree = await renderMenu('user');

    await act(async () => {
      findOne(tree, 'category-pill-breakfast').props.onPress('breakfast');
    });

    const breakfastCount = MENU_ITEMS.filter(
      (item) => item.categoryId === 'breakfast',
    ).length;
    expect(breakfastCount).toBeGreaterThan(RENDER_WINDOW);
    expect(new Set(distinctCardIds(tree))).toEqual(expectedWindow('breakfast'));

    await act(async () => {
      findOne(tree, 'category-pill-lunch').props.onPress('lunch');
    });

    const lunchIds = new Set(
      MENU_ITEMS.filter((item) => item.categoryId === 'lunch').map(
        (item) => `menu-item-${item.id}`,
      ),
    );
    expect(new Set(distinctCardIds(tree))).toEqual(lunchIds);
  });

  it('mounts only the first window of cards and keeps the chrome mounted', async () => {
    const tree = await renderMenu('chef');

    const ordered = MENU_ITEMS.map((item) => `menu-item-${item.id}`);
    expect(ordered.length).toBeGreaterThan(RENDER_WINDOW);
    expect(distinctCardIds(tree)).toEqual(ordered.slice(0, RENDER_WINDOW));
    expect(exists(tree, `menu-item-${ordered[ordered.length - 1]}`)).toBe(
      false,
    );

    expect(exists(tree, 'category-filter-bar')).toBe(true);
    expect(exists(tree, 'category-heading')).toBe(true);
  });

  it('labels the all-category heading and exposes the same-row add action', async () => {
    const tree = await renderMenu('chef');

    expect(exists(tree, 'section-add-item')).toBe(true);
    expect(texts(tree)).toContain(strings.menu.allItems);
  });

  it('renders the empty state for a category with zero items', async () => {
    const tree = await renderMenu('chef');

    await act(async () => {
      findOne(tree, 'category-pill-specials').props.onPress('specials');
    });

    expect(exists(tree, 'empty-category-state')).toBe(true);
  });

  it('filters items live from the search bar within the category', async () => {
    const tree = await renderMenu('user');

    await act(async () => {
      findOne(tree, 'category-pill-breakfast').props.onPress('breakfast');
    });

    await act(async () => {
      findOne(tree, 'menu-search-input').props.onChangeText('EGG');
    });
    const expectedIds = MENU_ITEMS.filter(
      (entry) =>
        entry.categoryId === 'breakfast' &&
        entry.name.toLowerCase().includes('egg'),
    ).map((entry) => `menu-item-${entry.id}`);
    expect(new Set(distinctCardIds(tree))).toEqual(new Set(expectedIds));

    // A whitespace-only query counts as empty and restores everything.
    await act(async () => {
      findOne(tree, 'menu-search-input').props.onChangeText('   ');
    });
    expect(new Set(distinctCardIds(tree))).toEqual(expectedWindow('breakfast'));
  });

  it('shows a dedicated state when no item matches the search', async () => {
    const tree = await renderMenu('user');

    await act(async () => {
      findOne(tree, 'menu-search-input').props.onChangeText('zzzz');
    });
    expect(exists(tree, 'search-empty-state')).toBe(true);

    await act(async () => {
      findOne(tree, 'menu-search-clear').props.onPress();
    });
    expect(exists(tree, 'search-empty-state')).toBe(false);
  });

  it('keeps the search query when switching category tabs', async () => {
    const tree = await renderMenu('user');

    await act(async () => {
      findOne(tree, 'menu-search-input').props.onChangeText('egg');
    });
    await act(async () => {
      findOne(tree, 'category-pill-lunch').props.onPress('lunch');
    });

    expect(findOne(tree, 'menu-search-input').props.value).toBe('egg');
  });

  it('keeps chef-hidden items searchable for management', async () => {
    const target = MENU_ITEMS.find(
      (item) => item.categoryId === 'breakfast' && item.isAvailable,
    )!;
    const tree = await renderMenu('chef');

    await act(async () => {
      findOne(tree, `hide-${target.id}`).props.onPress();
    });
    await act(async () => {
      findOne(tree, 'menu-search-input').props.onChangeText(
        target.name.toLowerCase(),
      );
    });

    const card = findOne(tree, `menu-item-${target.id}`);
    expect(
      card.findAllByProps({ testID: 'item-unavailable-badge' }),
    ).toHaveLength(0);
    expect(
      card.findAllByProps({ children: strings.menu.hideItem }).length,
    ).toBeGreaterThan(0);
  });

  it('marks unavailable items without an image badge and disables the Add action for users', async () => {
    const tree = await renderMenu('user');

    await act(async () => {
      findOne(tree, 'category-pill-lunch').props.onPress('lunch');
    });

    const eggBiryani = MENU_ITEMS.find((item) => item.name === 'Egg Biryani')!;
    const card = findOne(tree, `menu-item-${eggBiryani.id}`);
    expect(
      card.findAllByProps({ testID: 'item-unavailable-badge' }),
    ).toHaveLength(0);
    expect(
      card.findAllByProps({ children: strings.menu.unavailableToday }).length,
    ).toBeGreaterThan(0);
    expect(
      card.findAll(
        (node) => node.props.testID === `add-to-cart-${eggBiryani.id}`,
      )[0]!.props.disabled,
    ).toBe(true);
  });

  it('deletes the last item of a category after confirmation', async () => {
    const tree = await renderMenu('chef');

    await act(async () => {
      findOne(tree, 'category-pill-drinks').props.onPress('drinks');
    });

    const drinks = MENU_ITEMS.filter((item) => item.categoryId === 'drinks');
    const lastDrink = drinks[drinks.length - 1]!;
    expect(drinks.length).toBeGreaterThan(RENDER_WINDOW);

    await act(async () => {
      findOne(tree, 'menu-search-input').props.onChangeText(lastDrink.name);
    });
    expect(distinctCardIds(tree)).toEqual([`menu-item-${lastDrink.id}`]);

    await act(async () => {
      findOne(tree, `delete-${lastDrink.id}`).props.onPress();
    });
    await act(async () => {
      findOne(tree, 'confirm-delete-accept').props.onPress();
    });

    expect(exists(tree, `menu-item-${lastDrink.id}`)).toBe(false);
    expect(exists(tree, 'search-empty-state')).toBe(true);
  });

  it('hides an item into the unavailable treatment and reflects it for users', async () => {
    const target = MENU_ITEMS.find(
      (item) => item.categoryId === 'breakfast' && item.isAvailable,
    )!;
    const tree = await renderBothRoles();

    const chefCopies = () =>
      cardsById(tree, target.id).filter(
        (card) =>
          card.findAll((node) => node.props.testID === 'chef-actions').length >
          0,
      );
    const userActionOf = (card: renderer.ReactTestInstance) =>
      card.findAll(
        (node) =>
          node.props.testID === `add-to-cart-${target.id}` ||
          node.props.testID === 'quantity-stepper-increment',
      )[0]!;
    const userCopies = () =>
      cardsById(tree, target.id).filter(
        (card) =>
          card.findAll(
            (node) =>
              node.props.testID === `add-to-cart-${target.id}` ||
              node.props.testID === 'quantity-stepper-increment',
          ).length > 0,
      );

    expect(chefCopies().length).toBeGreaterThan(0);
    expect(userCopies().length).toBeGreaterThan(0);
    expect(
      userCopies().every((card) => !userActionOf(card).props.disabled),
    ).toBe(true);

    await act(async () => {
      findOne(tree, `hide-${target.id}`).props.onPress();
    });

    for (const card of [...chefCopies(), ...userCopies()]) {
      expect(
        card.findAllByProps({ testID: 'item-unavailable-badge' }),
      ).toHaveLength(0);
    }
    expect(
      userCopies().every(
        (card) =>
          card.findAllByProps({ children: strings.menu.unavailableToday })
            .length > 0,
      ),
    ).toBe(true);
    expect(
      chefCopies().every(
        (card) =>
          card.findAllByProps({ children: strings.menu.hideItem }).length > 0,
      ),
    ).toBe(true);
    expect(
      userCopies().every((card) => userActionOf(card).props.disabled),
    ).toBe(true);

    await act(async () => {
      findOne(tree, `hide-${target.id}`).props.onPress();
    });

    expect(
      userCopies().every(
        (card) =>
          card.findAllByProps({ children: strings.menu.unavailableToday })
            .length === 0,
      ),
    ).toBe(true);
    expect(
      userCopies().every((card) => !userActionOf(card).props.disabled),
    ).toBe(true);
  });
});

describe('MenuScreen category management', () => {
  async function renderChefWithAdder() {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <SafeAreaProvider
          initialMetrics={{
            insets: { top: 0, bottom: 0, left: 0, right: 0 },
            frame: { x: 0, y: 0, width: 0, height: 0 },
          }}
        >
          <ThemeProvider>
            <ToastProvider>
              <CartProvider>
                <MenuDataProvider>
                  <TicketsDataProvider>
                    <MenuScreen role="chef" isCompact={false} />
                    <CategoryAdder />
                  </TicketsDataProvider>
                </MenuDataProvider>
              </CartProvider>
            </ToastProvider>
          </ThemeProvider>
        </SafeAreaProvider>,
      );
    });
    return tree;
  }

  function customCategoryId(tree: renderer.ReactTestRenderer): string | null {
    const node = tree.root.findAll(
      (n) =>
        typeof n.props.testID === 'string' &&
        n.props.testID.startsWith('category-pill-custom-'),
    )[0];
    if (!node) {
      return null;
    }
    return String(node.props.testID).replace('category-pill-', '');
  }

  async function addCustomCategory(
    tree: renderer.ReactTestRenderer,
  ): Promise<string> {
    await act(async () => {
      findOne(tree, 'category-adder').props.onPress();
    });
    const customId = customCategoryId(tree);
    expect(customId).not.toBeNull();
    return customId!;
  }

  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('does not show the add-category affordance for chefs', async () => {
    const tree = await renderChefWithAdder();

    expect(exists(tree, 'category-add')).toBe(false);
    expect(exists(tree, 'section-add-item')).toBe(true);
  });

  it('does not show a delete button for default categories', async () => {
    const tree = await renderChefWithAdder();

    expect(exists(tree, 'category-heading-delete')).toBe(false);
  });

  it('does not surface category controls for a user', async () => {
    const tree = await renderMenu('user');

    expect(exists(tree, 'category-add')).toBe(false);
    expect(exists(tree, 'section-add-item')).toBe(false);
  });

  it('shows a delete button once a custom category is selected', async () => {
    const tree = await renderChefWithAdder();

    const customId = await addCustomCategory(tree);
    await act(async () => {
      findOne(tree, `category-pill-${customId}`).props.onPress(customId);
    });
    expect(exists(tree, 'category-heading-delete')).toBe(true);

    await act(async () => {
      findOne(tree, 'category-pill-breakfast').props.onPress('breakfast');
    });
    expect(exists(tree, 'category-heading-delete')).toBe(false);
  });

  it('deletes an empty custom category after confirmation', async () => {
    const tree = await renderChefWithAdder();

    const targetId = await addCustomCategory(tree);
    await act(async () => {
      findOne(tree, `category-pill-${targetId}`).props.onPress(targetId);
    });
    await act(async () => {
      findOne(tree, 'category-heading-delete').props.onPress();
    });

    expect(
      texts(tree).some((child) => String(child).includes('Delete category?')),
    ).toBe(true);
    await act(async () => {
      findOne(tree, 'confirm-delete-accept').props.onPress();
    });

    expect(exists(tree, `category-pill-${targetId}`)).toBe(false);
  });

  it('returns to the All tab when the selected category is deleted', async () => {
    const tree = await renderChefWithAdder();

    const targetId = await addCustomCategory(tree);
    await act(async () => {
      findOne(tree, `category-pill-${targetId}`).props.onPress(targetId);
    });

    expect(
      findOne(tree, `category-pill-${targetId}`).props.accessibilityState
        .selected,
    ).toBe(true);

    await act(async () => {
      findOne(tree, 'category-heading-delete').props.onPress();
    });
    await act(async () => {
      findOne(tree, 'confirm-delete-accept').props.onPress();
    });

    expect(
      findOne(tree, 'category-pill-all').props.accessibilityState.selected,
    ).toBe(true);
  });
});
