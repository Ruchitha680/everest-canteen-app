jest.mock('../../../profile/hooks/useProfile', () => ({
  useProfile: () => ({ state: { status: 'loading' }, retry: jest.fn() }),
}));

import { act } from 'react';
import { Pressable, Text } from 'react-native';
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
import { MENU_ITEMS } from '../../data/menuData';
import { MenuScreen } from './MenuScreen';
import { pressSelectTrigger } from '../../../../components/AppSelect/testing';

// The first render compiles the full screen (providers, icons, lists) and
// can exceed Jest's 5s default on a loaded machine.
jest.setTimeout(20000);

jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    navigate: mockNavigate,
  }),
  useNavigation: () => ({ addListener: jest.fn(() => jest.fn()) }),
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    navigate: jest.fn(),
  },
}));

jest.mock('../../../cart/services/cartApi', () => ({
  addItemToCart: jest.fn().mockResolvedValue({ ok: true, synced: true }),
  getCart: jest.fn().mockResolvedValue(null),
  setItemQuantity: jest.fn().mockResolvedValue({ ok: true, synced: false }),
  removeItemFromCart: jest.fn().mockResolvedValue({ ok: true, synced: false }),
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
  loadCartQuantities: jest.fn().mockResolvedValue({}),
  saveCartQuantities: jest.fn().mockResolvedValue(undefined),
  clearCartQuantities: jest.fn().mockResolvedValue(undefined),
}));

const mockPush = router.push as jest.Mock;
const mockNavigate = jest.fn();

/** Sibling probe that flips the shared service status inside one provider. */
function StatusFlipper() {
  const { toggleStatus } = useMenuData();
  return (
    <Pressable testID="flip-status" onPress={toggleStatus}>
      <Text>flip</Text>
    </Pressable>
  );
}

/** Sibling probe that adds a custom category for chef-management tests. */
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

/** Sibling probe that removes a seed item, simulating a realtime sync overwrite. */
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
          <CartProvider>
            <MenuDataProvider>
              <TicketsDataProvider>
                <MenuScreen role={role} isCompact={isCompact} />
                {withFlipper ? <StatusFlipper /> : null}
              </TicketsDataProvider>
            </MenuDataProvider>
          </CartProvider>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree;
}

const renderMenu = (role: 'chef' | 'user', isCompact = false) =>
  renderTree(role, isCompact);

/** Chef and user screens sharing ONE data source, for cross-role assertions. */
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
          <CartProvider>
            <MenuDataProvider>
              <TicketsDataProvider>
                <MenuScreen role="chef" isCompact={false} />
                <MenuScreen role="user" isCompact={false} />
              </TicketsDataProvider>
            </MenuDataProvider>
          </CartProvider>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree;
}

/** Chef screen with an ItemRemover probe for simulating sync overwrites. */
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
          <CartProvider>
            <MenuDataProvider>
              <TicketsDataProvider>
                <MenuScreen role={role} isCompact={false} />
                <ItemRemover />
              </TicketsDataProvider>
            </MenuDataProvider>
          </CartProvider>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree;
}

function texts(tree: renderer.ReactTestRenderer) {
  return tree.root.findAllByType(Text).map((node) => node.props.children);
}

/**
 * The jest-expo ScrollView mock double-renders children in the renderer
 * tree, so lookups dedupe by testID before asserting.
 */
function findOne(tree: renderer.ReactTestRenderer, testID: string) {
  const all = tree.root.findAll((node) => node.props.testID === testID);
  if (all.length === 0) {
    throw new Error(`No node with testID ${testID}`);
  }
  return all[0]!;
}

function exists(tree: renderer.ReactTestRenderer, testID: string): boolean {
  return tree.root.findAll((node) => node.props.testID === testID).length > 0;
}

/** Distinct card ids, deduped against the ScrollView mock double-render. */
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

/** Every rendered copy of one card (duplicated by the ScrollView mock). */
function cardsById(tree: renderer.ReactTestRenderer, id: string) {
  return tree.root.findAll((node) => node.props.testID === `menu-item-${id}`);
}

describe('MenuScreen', () => {
  beforeEach(async () => {
    mockPush.mockClear();
    await AsyncStorage.clear();
  });

  it('exposes chef management controls', async () => {
    const tree = await renderMenu('chef');

    expect(exists(tree, 'fab-add-item')).toBe(true);
    expect(distinctCardIds(tree).length).toBeGreaterThan(0);
  });

  it('shows no chef-only controls for a user', async () => {
    const tree = await renderMenu('user');

    expect(exists(tree, 'status-toggle')).toBe(false);
    expect(exists(tree, 'fab-add-item')).toBe(false);
  });

  it('shows the floating add button for chefs only', async () => {
    const compactTree = await renderMenu('chef', true);
    expect(exists(compactTree, 'fab-add-item')).toBe(true);

    const desktopTree = await renderMenu('chef', false);
    expect(exists(desktopTree, 'fab-add-item')).toBe(true);

    const userTree = await renderMenu('user');
    expect(exists(userTree, 'fab-add-item')).toBe(false);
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
      findOne(tree, 'quantity-stepper-increment').props.onPress();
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
      // The button stays mounted while it animates out; run the animation to
      // completion so it unmounts.
      await act(async () => {
        jest.advanceTimersByTime(400);
      });
      expect(exists(tree, 'view-cart-button')).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });

  it('takes the user to the cart/checkout flow when View Cart is tapped', async () => {
    mockNavigate.mockClear();
    const tree = await renderMenu('user');

    await act(async () => {
      findOne(tree, 'quantity-stepper-increment').props.onPress();
    });
    await act(async () => {
      findOne(tree, 'view-cart-button').props.onPress();
    });

    expect(mockNavigate).toHaveBeenCalledWith('/orders?role=user&tab=ongoing');
  });

  it('adds a new item through the form modal under the chosen category', async () => {
    const tree = await renderMenu('chef');

    await act(async () => {
      findOne(tree, 'category-pill-drinks').props.onPress('drinks');
    });

    await act(async () => {
      findOne(tree, 'fab-add-item').props.onPress();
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
      findOne(tree, 'form-item-min-qty-increment').props.onPress();
    });

    await pressSelectTrigger(tree, 'form-category');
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
    const breakfastIds = distinctCardIds(tree);
    expect(breakfastIds.some((id) => id.startsWith('menu-item-custom-'))).toBe(
      true,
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

    // Simulate a realtime sync overwrite removing the item from context
    await act(async () => {
      findOne(tree, 'remove-item').props.onPress();
    });

    // isEdit is derived from formItem state, not the items lookup — must
    // still say Save, never fall back to Add Item.
    expect(
      tree.root.findAllByProps({ children: strings.menu.saveItem }).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ children: strings.menu.createItem }).length,
    ).toBe(0);
  });

  it('replaces the user browsing area with the paused message and restores it', async () => {
    const tree = await renderTree('user', false, true);

    // Put something in the cart first; pausing must not wipe it.
    await act(async () => {
      findOne(tree, 'quantity-stepper-increment').props.onPress();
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
      expect(
        texts(tree).some((child) =>
          String(child).includes("Sorry, we're unavailable right now"),
        ),
      ).toBe(true);
      expect(distinctCardIds(tree)).toHaveLength(0);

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
    expect(distinctCardIds(tree)).toHaveLength(breakfastCount);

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
    const breakfastCount = MENU_ITEMS.filter(
      (entry) => entry.categoryId === 'breakfast',
    ).length;
    expect(distinctCardIds(tree)).toHaveLength(breakfastCount);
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
      card.findAllByProps({ children: strings.menu.unavailableBadge }).length,
    ).toBeGreaterThan(0);
  });

  it('marks unavailable items with a badge and disabled stepper for users', async () => {
    const tree = await renderMenu('user');

    await act(async () => {
      findOne(tree, 'category-pill-lunch').props.onPress('lunch');
    });

    const eggBiryani = MENU_ITEMS.find((item) => item.name === 'Egg Biryani')!;
    const card = findOne(tree, `menu-item-${eggBiryani.id}`);
    expect(
      card.findAllByProps({ children: strings.menu.unavailableBadge }).length,
    ).toBeGreaterThan(0);
    expect(
      card.findAll(
        (node) => node.props.testID === 'quantity-stepper-increment',
      )[0]!.props.disabled,
    ).toBe(true);
  });

  it('deletes the last item of a category after confirmation', async () => {
    const tree = await renderMenu('chef');

    await act(async () => {
      findOne(tree, 'category-pill-drinks').props.onPress('drinks');
    });

    const drinks = MENU_ITEMS.filter((item) => item.categoryId === 'drinks');

    // Remove every drink one by one; the final deletion empties the category.
    for (const drink of [...drinks].reverse()) {
      await act(async () => {
        findOne(tree, `delete-${drink.id}`).props.onPress();
      });
      await act(async () => {
        findOne(tree, 'confirm-delete-accept').props.onPress();
      });
    }

    expect(exists(tree, 'empty-category-state')).toBe(true);
  });

  it('hides an item into the unavailable treatment and reflects it for users', async () => {
    const target = MENU_ITEMS.find(
      (item) => item.categoryId === 'breakfast' && item.isAvailable,
    )!;
    // One provider feeds both screens; a change on one must reach the other.
    const tree = await renderBothRoles();

    const chefCopies = () =>
      cardsById(tree, target.id).filter(
        (card) =>
          card.findAll((node) => node.props.testID === 'chef-actions').length >
          0,
      );
    const userCopies = () =>
      cardsById(tree, target.id).filter(
        (card) =>
          card.findAll(
            (node) => node.props.testID === 'quantity-stepper-increment',
          ).length > 0,
      );
    const stepperOf = (card: renderer.ReactTestInstance) =>
      card.findAll(
        (node) => node.props.testID === 'quantity-stepper-increment',
      )[0]!;

    expect(chefCopies().length).toBeGreaterThan(0);
    expect(userCopies().length).toBeGreaterThan(0);
    expect(userCopies().every((card) => !stepperOf(card).props.disabled)).toBe(
      true,
    );

    // Chef hides: both screens gain badge, chef gains Show, stepper locks.
    await act(async () => {
      findOne(tree, `hide-${target.id}`).props.onPress();
    });

    for (const card of [...chefCopies(), ...userCopies()]) {
      expect(
        card.findAllByProps({ children: strings.menu.unavailableBadge }).length,
      ).toBeGreaterThan(0);
    }
    expect(
      chefCopies().every(
        (card) =>
          card.findAllByProps({ children: strings.menu.showItem }).length > 0,
      ),
    ).toBe(true);
    expect(userCopies().every((card) => stepperOf(card).props.disabled)).toBe(
      true,
    );

    // Chef shows it again; everything reverts on both screens.
    await act(async () => {
      findOne(tree, `hide-${target.id}`).props.onPress();
    });

    expect(
      chefCopies().every((card) => {
        const badges = card.findAllByProps({
          testID: 'item-unavailable-badge',
        });
        return badges.length === 0;
      }),
    ).toBe(true);
    expect(userCopies().every((card) => !stepperOf(card).props.disabled)).toBe(
      true,
    );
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
            <CartProvider>
              <MenuDataProvider>
                <TicketsDataProvider>
                  <MenuScreen role="chef" isCompact={false} />
                  <CategoryAdder />
                </TicketsDataProvider>
              </MenuDataProvider>
            </CartProvider>
          </ThemeProvider>
        </SafeAreaProvider>,
      );
    });
    return tree;
  }

  /** Finds the first dynamic custom-category pill testID suffix. */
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

  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('does not show a delete button for default categories', async () => {
    const tree = await renderChefWithAdder();

    expect(exists(tree, 'category-add')).toBe(true);
    // "All" is the initial selection and is never deletable.
    expect(exists(tree, 'category-heading-delete')).toBe(false);
  });

  it('does not surface category controls for a user', async () => {
    const tree = await renderMenu('user');

    expect(exists(tree, 'category-add')).toBe(false);
  });

  it('adds a category through the modal and shows its delete button', async () => {
    const tree = await renderChefWithAdder();

    await act(async () => {
      findOne(tree, 'category-add').props.onPress();
    });
    expect(exists(tree, 'add-category-modal')).toBe(true);

    await act(async () => {
      findOne(tree, 'add-category-name').props.onChangeText('Desserts');
    });
    await act(async () => {
      findOne(tree, 'add-category-save').props.onPress();
    });
    expect(exists(tree, 'add-category-modal')).toBe(false);

    // The new custom category now exists as a pill; select it to surface the
    // heading delete button.
    const customId = customCategoryId(tree);
    expect(customId).not.toBeNull();
    await act(async () => {
      findOne(tree, `category-pill-${customId}`).props.onPress(customId);
    });
    expect(exists(tree, 'category-heading-delete')).toBe(true);

    // Default selection still never surfaces the delete affordance.
    await act(async () => {
      findOne(tree, 'category-pill-breakfast').props.onPress('breakfast');
    });
    expect(exists(tree, 'category-heading-delete')).toBe(false);
  });

  it('does not flag a brand-new category as an existing duplicate when adding', async () => {
    const tree = await renderChefWithAdder();

    await act(async () => {
      findOne(tree, 'category-add').props.onPress();
    });
    // A fresh setup never sustains a sticky error before saving.
    expect(exists(tree, 'add-category-error')).toBe(false);

    await act(async () => {
      findOne(tree, 'add-category-name').props.onChangeText('Snacks');
    });
    // Before saving, no validation error surfaces.
    expect(exists(tree, 'add-category-error')).toBe(false);

    await act(async () => {
      findOne(tree, 'add-category-save').props.onPress();
    });
    // "Snacks" already exists — the duplicate surfaces only after saving.
    expect(exists(tree, 'add-category-error')).toBe(true);

    // Replace with a genuinely new name; the stale duplicate clears and no
    // flash persists for the name being created.
    await act(async () => {
      findOne(tree, 'add-category-name').props.onChangeText('Desserts');
    });
    expect(exists(tree, 'add-category-error')).toBe(false);

    // Clicking Add inserts "Desserts" optimistically but must not make the
    // just-created category count as its own duplicate.
    await act(async () => {
      findOne(tree, 'add-category-save').props.onPress();
    });
    expect(exists(tree, 'add-category-error')).toBe(false);
  });

  it('deletes an empty custom category after confirmation', async () => {
    const tree = await renderChefWithAdder();

    // Add an empty custom category ("Empty" has no items).
    await act(async () => {
      findOne(tree, 'category-add').props.onPress();
    });
    await act(async () => {
      findOne(tree, 'add-category-name').props.onChangeText('Empty');
    });
    await act(async () => {
      findOne(tree, 'add-category-save').props.onPress();
    });

    // Select the custom category so its heading delete button appears.
    const targetId = customCategoryId(tree)!;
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

    // Add an empty custom category and make it the active tab.
    await act(async () => {
      findOne(tree, 'category-add').props.onPress();
    });
    await act(async () => {
      findOne(tree, 'add-category-name').props.onChangeText('Empty');
    });
    await act(async () => {
      findOne(tree, 'add-category-save').props.onPress();
    });

    const targetId = customCategoryId(tree)!;
    await act(async () => {
      findOne(tree, `category-pill-${targetId}`).props.onPress(targetId);
    });

    // The freshly added custom tab is now selected.
    expect(
      findOne(tree, `category-pill-${targetId}`).props.accessibilityState
        .selected,
    ).toBe(true);

    // Deleting it via the heading delete button must reset to "All".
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
