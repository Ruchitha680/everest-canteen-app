import { listDoneOrdersForDeletion } from '../models/orderModel';
import { getCanteenFirestore } from '../config/firebase';

jest.mock('../models/orderModel', () => ({
  listDoneOrdersForDeletion: jest.fn(),
}));
jest.mock('../config/firebase', () => ({
  getCanteenFirestore: jest.fn(),
}));

import { cleanupDoneOrders } from './cleanupService';

const mockListDone = jest.mocked(listDoneOrdersForDeletion);
const mockGetDb = jest.mocked(getCanteenFirestore);

function setupBatchMock() {
  const deleteFn = jest.fn();
  const commit = jest.fn().mockResolvedValue(undefined);
  const batch = jest.fn(() => ({ delete: deleteFn, commit }));
  mockGetDb.mockReturnValue({ batch } as never);
  return { deleteFn, commit, batch };
}

describe('cleanupService', () => {
  beforeEach(() => {
    mockListDone.mockReset();
    mockGetDb.mockReset();
  });

  it('returns deleted: 0 when no Done orders exist', async () => {
    mockListDone.mockResolvedValue([]);
    setupBatchMock();

    const result = await cleanupDoneOrders();

    expect(result).toStrictEqual({ deleted: 0 });
    expect(mockListDone).toHaveBeenCalledWith(500);
  });

  it('deletes Done orders in a single batch and returns the count', async () => {
    const refs = [{ id: 'doc-1' }, { id: 'doc-2' }, { id: 'doc-3' }];
    mockListDone.mockResolvedValueOnce(refs as never);
    // Second call returns empty (no more batches)
    mockListDone.mockResolvedValueOnce([]);
    const { deleteFn, commit } = setupBatchMock();

    const result = await cleanupDoneOrders();

    expect(result).toStrictEqual({ deleted: 3 });
    expect(deleteFn).toHaveBeenCalledTimes(3);
    expect(deleteFn).toHaveBeenCalledWith(refs[0]);
    expect(deleteFn).toHaveBeenCalledWith(refs[1]);
    expect(deleteFn).toHaveBeenCalledWith(refs[2]);
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('processes multiple batches when more than 500 Done orders exist', async () => {
    const batch1 = Array.from({ length: 500 }, (_, i) => ({ id: `doc-${i}` }));
    const batch2 = [{ id: 'doc-500' }];
    mockListDone.mockResolvedValueOnce(batch1 as never);
    mockListDone.mockResolvedValueOnce(batch2 as never);
    const { commit } = setupBatchMock();

    const result = await cleanupDoneOrders();

    expect(result).toStrictEqual({ deleted: 501 });
    expect(commit).toHaveBeenCalledTimes(2);
    expect(mockListDone).toHaveBeenCalledTimes(2);
  });

  it('continues processing remaining batches when one batch fails', async () => {
    const batch1 = Array.from({ length: 500 }, (_, i) => ({
      id: `doc-fail-${i}`,
    }));
    const batch2 = [{ id: 'doc-ok-1' }];
    mockListDone.mockResolvedValueOnce(batch1 as never);
    mockListDone.mockResolvedValueOnce(batch2 as never);
    mockListDone.mockResolvedValueOnce([]);

    const deleteFn = jest.fn();
    const failCommit = jest
      .fn()
      .mockRejectedValueOnce(new Error('batch 1 failed'));
    const successCommit = jest.fn().mockResolvedValue(undefined);
    const batch = jest
      .fn()
      .mockReturnValueOnce({ delete: deleteFn, commit: failCommit })
      .mockReturnValueOnce({ delete: deleteFn, commit: successCommit });
    mockGetDb.mockReturnValue({ batch } as never);

    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    const result = await cleanupDoneOrders();

    expect(result).toStrictEqual({ deleted: 1 });
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('Cleanup batch failed'),
      expect.any(Error),
    );
    consoleSpy.mockRestore();
  });

  it('handles the case where a batch has zero refs gracefully', async () => {
    // Edge case: query returns docs but refs array is empty (shouldn't happen but defensive)
    mockListDone.mockResolvedValueOnce([]);
    setupBatchMock();

    const result = await cleanupDoneOrders();

    expect(result).toStrictEqual({ deleted: 0 });
  });
});
