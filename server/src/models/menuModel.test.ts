import { getMenuItem } from './menuModel';

jest.mock('../config/firebase', () => {
  const doc = jest.fn();
  return { getCanteenFirestore: () => ({ doc }) };
});

import { getCanteenFirestore } from '../config/firebase';

const mockDoc = jest.mocked(getCanteenFirestore().doc as jest.Mock);

describe('menuModel.getMenuItem', () => {
  beforeEach(() => {
    mockDoc.mockReset();
  });

  it('maps an existing document to the menu item shape', async () => {
    const get = jest.fn().mockResolvedValue({
      exists: true,
      id: 'snacks-samosa',
      data: () => ({ name: 'Samosa', price: 15, available: true }),
    });
    mockDoc.mockReturnValue({ get });

    const item = await getMenuItem('snacks-samosa');

    expect(mockDoc).toHaveBeenCalledWith('menuItems/snacks-samosa');
    expect(item).toEqual({
      id: 'snacks-samosa',
      name: 'Samosa',
      price: 15,
      available: true,
      minQuantity: null,
      maxQuantity: null,
      categoryId: '',
    });
  });

  it('returns null when the document does not exist', async () => {
    mockDoc.mockReturnValue({
      get: jest.fn().mockResolvedValue({ exists: false }),
    });

    const item = await getMenuItem('ghost-item');

    expect(item).toBeNull();
  });

  it('propagates Firestore failures to the caller', async () => {
    mockDoc.mockReturnValue({
      get: jest.fn().mockRejectedValue(new Error('firestore down')),
    });

    await expect(getMenuItem('any')).rejects.toThrow('firestore down');
  });
});
