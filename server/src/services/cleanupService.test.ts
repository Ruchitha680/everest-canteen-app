import {
  deleteOrderById,
  listDoneOrdersPastRetention,
} from '../models/orderModel';
import { emitOrdersChange } from './ordersEvents';

jest.mock('../models/orderModel', () => ({
  deleteOrderById: jest.fn(),
  listDoneOrdersPastRetention: jest.fn(),
}));
jest.mock('./ordersEvents', () => ({
  emitOrdersChange: jest.fn(),
}));

import { purgeExpiredDoneOrders } from './cleanupService';

const mockDelete = jest.mocked(deleteOrderById);
const mockList = jest.mocked(listDoneOrdersPastRetention);
const mockEmit = jest.mocked(emitOrdersChange);

describe('cleanupService.purgeExpiredDoneOrders', () => {
  beforeEach(() => {
    mockDelete.mockReset();
    mockList.mockReset();
    mockEmit.mockReset();
  });

  it('deletes every expired Done order and counts them', async () => {
    mockList.mockResolvedValue([
      { id: 'doc-1', uid: 'user-1' },
      { id: 'doc-2', uid: 'user-2' },
      { id: 'doc-3', uid: 'user-1' },
    ]);

    await expect(purgeExpiredDoneOrders()).resolves.toBe(3);

    expect(mockDelete).toHaveBeenCalledTimes(3);
    expect(mockDelete).toHaveBeenNthCalledWith(1, 'doc-1');
    expect(mockDelete).toHaveBeenNthCalledWith(2, 'doc-2');
    expect(mockDelete).toHaveBeenNthCalledWith(3, 'doc-3');
  });

  it('emits an orders change once per affected user', async () => {
    mockList.mockResolvedValue([
      { id: 'doc-1', uid: 'user-1' },
      { id: 'doc-2', uid: 'user-2' },
      { id: 'doc-3', uid: 'user-1' },
    ]);

    await purgeExpiredDoneOrders();

    expect(mockEmit).toHaveBeenCalledTimes(2);
    expect(mockEmit).toHaveBeenCalledWith({ uid: 'user-1' });
    expect(mockEmit).toHaveBeenCalledWith({ uid: 'user-2' });
  });

  it('is a no-op with zero expired candidates', async () => {
    mockList.mockResolvedValue([]);

    await expect(purgeExpiredDoneOrders()).resolves.toBe(0);
    expect(mockDelete).not.toHaveBeenCalled();
    expect(mockEmit).not.toHaveBeenCalled();
  });
});
