import { addItemAtomic } from './cartModel';

jest.mock('../config/firebase', () => {
  const runTransaction = jest.fn();
  const doc = jest.fn();
  return { getCanteenFirestore: () => ({ runTransaction, doc }) };
});

import { getCanteenFirestore } from '../config/firebase';

const mockRunTransaction = jest.mocked(
  getCanteenFirestore().runTransaction as jest.Mock,
);
const mockDoc = jest.mocked(getCanteenFirestore().doc as jest.Mock);

const ENTRY = { itemId: 'snacks-samosa', name: 'Samosa', unitPrice: 15 };

function setupTx(cartSnapshot: { exists: boolean; data?: () => unknown }) {
  const set = jest.fn();
  mockRunTransaction.mockImplementation(async (mutator) => {
    return mutator({
      get: jest.fn().mockResolvedValue(cartSnapshot),
      set,
    });
  });
  mockDoc.mockReturnValue({});
  return { set };
}

describe('cartModel.addItemAtomic', () => {
  beforeEach(() => {
    mockRunTransaction.mockReset();
    mockDoc.mockReset();
  });

  it('creates a one-entry cart when no cart document exists yet', async () => {
    const { set } = setupTx({ exists: false });

    const cart = await addItemAtomic('user-1', ENTRY);

    expect(mockDoc).toHaveBeenCalledWith('carts/user-1');
    expect(cart.items).toEqual([{ ...ENTRY, qty: 1 }]);
    expect(typeof cart.updatedAt).toBe('number');
    expect(set).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ items: cart.items, updatedAt: cart.updatedAt }),
      { merge: true },
    );
  });

  it('increments qty for an existing entry and leaves siblings alone', async () => {
    const existing = {
      items: [
        { itemId: 'drinks-lassi', name: 'Lassi', unitPrice: 30, qty: 2 },
        { ...ENTRY, qty: 1 },
      ],
      updatedAt: 1,
    };
    const { set } = setupTx({ exists: true, data: () => existing });

    const cart = await addItemAtomic('user-1', ENTRY);

    expect(cart.items[0]).toEqual(existing.items[0]);
    expect(cart.items[1]?.qty).toBe(2);
    expect(cart.items).toHaveLength(2);
    expect(set).toHaveBeenCalled();
  });

  it('propagates transaction failures so the controller can map them', async () => {
    mockRunTransaction.mockRejectedValue(new Error('contention'));

    await expect(addItemAtomic('user-1', ENTRY)).rejects.toThrow('contention');
  });
});
