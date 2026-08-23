import { getMenuItem } from './menuModel';

jest.mock('firebase-admin/firestore', () => {
  const doc = jest.fn();
  return { getFirestore: () => ({ doc }) };
});

import { getFirestore } from 'firebase-admin/firestore';

const mockDoc = jest.mocked(getFirestore().doc as jest.Mock);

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
