import { act } from 'react';
import renderer from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { MenuItem } from '../../menu/types';
import { CartMenuSync } from './CartMenuSync';
import { CartWarningProvider } from './CartWarningContext';
import { useCartWarning } from './CartWarningContext';

const mockUseCart = jest.fn();
const mockUseMenuData = jest.fn();
const mockRemove = jest.fn();
let mockUid: string | null = null;

jest.mock('../context/CartContext', () => ({
  useCart: () => mockUseCart(),
}));

jest.mock('../../auth/context/SessionContext', () => ({
  useSession: () => ({ uid: mockUid }),
}));

jest.mock('../../menu/context/MenuDataContext', () => ({
  useMenuData: () => mockUseMenuData(),
}));

jest.mock('../../toast/context/ToastContext', () => ({
  useToast: () => ({
    show: jest.fn(),
    dismiss: jest.fn(),
    isActive: () => false,
  }),
}));

function makeMenuItem(overrides: Partial<MenuItem> = {}): MenuItem {
  return {
    id: 'item-1',
    categoryId: 'lunch',
    name: 'Vada Pav',
    description: 'Spicy vada pav',
    price: 20,
    imageUrl: null,
    isAvailable: true,
    minQuantity: null,
    ...overrides,
  };
}

let capturedEntries: { id: string; name: string }[] = [];

function WarningCapture() {
  const { pendingRemovals } = useCartWarning();
  capturedEntries = pendingRemovals;
  return null;
}

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <CartWarningProvider>
      {children}
      <WarningCapture />
    </CartWarningProvider>
  );
}

function setup(cartQuantities: Record<string, number>, menuItems: MenuItem[]) {
  mockUseCart.mockReturnValue({
    quantities: cartQuantities,
    quantityOf: (id: string) =>
      Math.max(0, Math.floor(cartQuantities[id] ?? 0)),
    hasItems: Object.values(cartQuantities).some((qty) => qty > 0),
    hydrated: true,
    increment: jest.fn(),
    decrement: jest.fn(),
    remove: mockRemove,
    reset: jest.fn(),
    errorKey: null,
    dismissError: jest.fn(),
  });
  mockUseMenuData.mockReturnValue({
    items: menuItems,
    categories: [],
    status: 'open' as const,
    isMenuReady: true,
    isSavingStatus: false,
    toggleStatus: jest.fn(),
    toggleItemAvailability: jest.fn(),
    saveItem: jest.fn(),
    deleteItem: jest.fn(),
  });
  mockRemove.mockReset();
  capturedEntries = [];
}

describe('CartMenuSync', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    capturedEntries = [];
    mockUid = null;
    await AsyncStorage.clear();
  });

  it('renders without crashing', async () => {
    setup({}, []);
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <Wrapper>
          <CartMenuSync />
        </Wrapper>,
      );
    });
    expect(tree.toJSON()).toBeNull();
  });

  it('records removal but keeps item in cart when it becomes unavailable', async () => {
    const items = [makeMenuItem({ id: 'item-1', isAvailable: true })];
    setup({ 'item-1': 2 }, items);

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <Wrapper>
          <CartMenuSync />
        </Wrapper>,
      );
    });

    await act(async () => {
      mockUseMenuData.mockReturnValue({
        items: [makeMenuItem({ id: 'item-1', isAvailable: false })],
        categories: [],
        status: 'open' as const,
        isMenuReady: true,
        isSavingStatus: false,
        toggleStatus: jest.fn(),
        toggleItemAvailability: jest.fn(),
        saveItem: jest.fn(),
        deleteItem: jest.fn(),
      });
      tree.update(
        <Wrapper>
          <CartMenuSync />
        </Wrapper>,
      );
    });

    expect(mockRemove).not.toHaveBeenCalled();
    expect(capturedEntries).toEqual([{ id: 'item-1', name: 'Vada Pav' }]);
  });

  it('removes item from cart when deleted from menu', async () => {
    const items = [makeMenuItem({ id: 'item-1' })];
    setup({ 'item-1': 1 }, items);

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <Wrapper>
          <CartMenuSync />
        </Wrapper>,
      );
    });

    await act(async () => {
      mockUseMenuData.mockReturnValue({
        items: [],
        categories: [],
        status: 'open' as const,
        isMenuReady: true,
        isSavingStatus: false,
        toggleStatus: jest.fn(),
        toggleItemAvailability: jest.fn(),
        saveItem: jest.fn(),
        deleteItem: jest.fn(),
      });
      tree.update(
        <Wrapper>
          <CartMenuSync />
        </Wrapper>,
      );
    });

    expect(mockRemove).toHaveBeenCalledWith('item-1');
    expect(capturedEntries).toEqual([{ id: 'item-1', name: 'Vada Pav' }]);
  });

  it('does not remove items that remain available', async () => {
    const items = [makeMenuItem({ id: 'item-1', isAvailable: true })];
    setup({ 'item-1': 2 }, items);

    await act(async () => {
      renderer.create(
        <Wrapper>
          <CartMenuSync />
        </Wrapper>,
      );
    });

    expect(mockRemove).not.toHaveBeenCalled();
    expect(capturedEntries).toEqual([]);
  });

  it('records multiple removals when multiple items are removed', async () => {
    const items = [
      makeMenuItem({ id: 'item-1', name: 'Vada Pav' }),
      makeMenuItem({ id: 'item-2', name: 'Samosa' }),
    ];
    setup({ 'item-1': 1, 'item-2': 1 }, items);

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <Wrapper>
          <CartMenuSync />
        </Wrapper>,
      );
    });

    await act(async () => {
      mockUseMenuData.mockReturnValue({
        items: [],
        categories: [],
        status: 'open' as const,
        isMenuReady: true,
        isSavingStatus: false,
        toggleStatus: jest.fn(),
        toggleItemAvailability: jest.fn(),
        saveItem: jest.fn(),
        deleteItem: jest.fn(),
      });
      tree.update(
        <Wrapper>
          <CartMenuSync />
        </Wrapper>,
      );
    });

    expect(mockRemove).toHaveBeenCalledTimes(2);
    expect(capturedEntries).toEqual([
      { id: 'item-1', name: 'Vada Pav' },
      { id: 'item-2', name: 'Samosa' },
    ]);
  });

  describe('one-time seeded sweep', () => {
    async function renderSync() {
      let tree!: renderer.ReactTestRenderer;
      await act(async () => {
        tree = renderer.create(
          <Wrapper>
            <CartMenuSync />
          </Wrapper>,
        );
      });
      return tree;
    }

    it('removes auto-seeded min-quantity items once on first run', async () => {
      const items = [
        makeMenuItem({ id: 'item-min', minQuantity: 2 }),
        makeMenuItem({ id: 'item-1', minQuantity: null }),
      ];
      setup({ 'item-min': 2, 'item-1': 3 }, items);

      await renderSync();

      // Flush the async flag check + removals.
      await act(async () => {});
      expect(mockRemove).toHaveBeenCalledWith('item-min');
      expect(mockRemove).not.toHaveBeenCalledWith('item-1');
    });

    it('does not re-strip after the migration flag is set', async () => {
      const items = [makeMenuItem({ id: 'item-min', minQuantity: 2 })];
      setup({ 'item-min': 2 }, items);

      await renderSync();
      await act(async () => {});

      // First run strips the seeded entry and persists the flag.
      mockRemove.mockClear();

      // Remount (fresh session): the flag now stops the sweep.
      setup({ 'item-min': 2 }, items);
      await renderSync();
      await act(async () => {});
      expect(mockRemove).not.toHaveBeenCalled();
    });

    it('waits until the live menu and hydrated cart settle', async () => {
      const items = [makeMenuItem({ id: 'item-min', minQuantity: 2 })];
      setup({ 'item-min': 2 }, items);
      mockUseMenuData.mockReturnValue({
        items,
        categories: [],
        status: 'open' as const,
        isMenuReady: false,
        isSavingStatus: false,
        toggleStatus: jest.fn(),
        toggleItemAvailability: jest.fn(),
        saveItem: jest.fn(),
        deleteItem: jest.fn(),
      });

      await renderSync();
      await act(async () => {});
      expect(mockRemove).not.toHaveBeenCalled();
    });
  });
});
