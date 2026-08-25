import { act } from 'react';
import renderer from 'react-test-renderer';

import type { MenuItem } from '../../menu/types';
import { CartValidationResult, useCartValidation } from './useCartValidation';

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

const mockUseCart = jest.fn();
const mockUseMenuData = jest.fn();

jest.mock('../context/CartContext', () => ({
  useCart: () => mockUseCart(),
}));

jest.mock('../../menu/context/MenuDataContext', () => ({
  useMenuData: () => mockUseMenuData(),
}));

function setup(cartQuantities: Record<string, number>, menuItems: MenuItem[]) {
  mockUseCart.mockReturnValue({
    quantities: cartQuantities,
    quantityOf: (id: string) => Math.max(0, Math.floor(cartQuantities[id] ?? 0)),
    hasItems: Object.values(cartQuantities).some((qty) => qty > 0),
    increment: jest.fn(),
    decrement: jest.fn(),
    remove: jest.fn(),
    reset: jest.fn(),
    errorKey: null,
    dismissError: jest.fn(),
  });
  mockUseMenuData.mockReturnValue({
    items: menuItems,
    categories: [],
    status: 'open' as const,
    isSavingStatus: false,
    toggleStatus: jest.fn(),
    toggleItemAvailability: jest.fn(),
    saveItem: jest.fn(),
    deleteItem: jest.fn(),
  });
}

async function renderValidation() {
  let latest!: CartValidationResult;
  let tree!: renderer.ReactTestRenderer;
  function Probe() {
    latest = useCartValidation();
    return null;
  }
  await act(async () => {
    tree = renderer.create(<Probe />);
  });
  return { state: () => latest, tree: () => tree };
}

describe('useCartValidation', () => {
  beforeEach(() => {
    mockUseCart.mockReset();
    mockUseMenuData.mockReset();
  });

  it('returns empty result when cart is empty', async () => {
    setup({}, []);
    const hook = await renderValidation();
    expect(hook.state()).toEqual<CartValidationResult>({
      hasUnavailableItems: false,
      hasQuantityViolations: false,
      canPlaceOrder: false,
      itemValidations: [],
    });
  });

  it('marks canPlaceOrder true when cart has items and all are valid', async () => {
    setup(
      { 'item-1': 2, 'item-2': 1 },
      [
        makeMenuItem({ id: 'item-1', isAvailable: true, minQuantity: null }),
        makeMenuItem({ id: 'item-2', isAvailable: true, minQuantity: 1 }),
      ],
    );
    const hook = await renderValidation();
    expect(hook.state().hasUnavailableItems).toBe(false);
    expect(hook.state().hasQuantityViolations).toBe(false);
    expect(hook.state().canPlaceOrder).toBe(true);
  });

  it('detects unavailable items', async () => {
    setup(
      { 'item-1': 1, 'item-2': 2 },
      [
        makeMenuItem({ id: 'item-1', isAvailable: true }),
        makeMenuItem({ id: 'item-2', isAvailable: false }),
      ],
    );
    const hook = await renderValidation();
    expect(hook.state().hasUnavailableItems).toBe(true);
    expect(hook.state().canPlaceOrder).toBe(false);
    const validation = hook
      .state()
      .itemValidations.find((v) => v.itemId === 'item-2');
    expect(validation?.isUnavailable).toBe(true);
  });

  it('detects below-minimum quantity violations', async () => {
    setup(
      { 'item-1': 3 },
      [makeMenuItem({ id: 'item-1', isAvailable: true, minQuantity: 5 })],
    );
    const hook = await renderValidation();
    expect(hook.state().hasQuantityViolations).toBe(true);
    expect(hook.state().canPlaceOrder).toBe(false);
    const validation = hook
      .state()
      .itemValidations.find((v) => v.itemId === 'item-1');
    expect(validation?.isBelowMinimum).toBe(true);
    expect(validation?.requiredMinimum).toBe(5);
    expect(validation?.currentQuantity).toBe(3);
  });

  it('marks item valid when quantity meets minimum', async () => {
    setup(
      { 'item-1': 5 },
      [makeMenuItem({ id: 'item-1', isAvailable: true, minQuantity: 5 })],
    );
    const hook = await renderValidation();
    expect(hook.state().hasQuantityViolations).toBe(false);
    expect(hook.state().canPlaceOrder).toBe(true);
    const validation = hook
      .state()
      .itemValidations.find((v) => v.itemId === 'item-1');
    expect(validation?.isBelowMinimum).toBe(false);
  });

  it('treats cart items not in menu as unavailable', async () => {
    setup({ 'deleted-item': 1 }, []);
    const hook = await renderValidation();
    expect(hook.state().hasUnavailableItems).toBe(true);
    expect(hook.state().canPlaceOrder).toBe(false);
    const validation = hook
      .state()
      .itemValidations.find((v) => v.itemId === 'deleted-item');
    expect(validation?.isUnavailable).toBe(true);
  });

  it('recomputes when menu items change', async () => {
    setup(
      { 'item-1': 1 },
      [makeMenuItem({ id: 'item-1', isAvailable: true, minQuantity: null })],
    );
    const hook = await renderValidation();
    expect(hook.state().canPlaceOrder).toBe(true);

    setup(
      { 'item-1': 1 },
      [makeMenuItem({ id: 'item-1', isAvailable: false })],
    );
    let latest!: CartValidationResult;
    function Probe() {
      latest = useCartValidation();
      return null;
    }
    await act(async () => {
      hook.tree().update(<Probe />);
    });
    expect(latest.canPlaceOrder).toBe(false);
    expect(latest.hasUnavailableItems).toBe(true);
  });
});
