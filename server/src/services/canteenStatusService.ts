import { getCanteenFirestore } from '../config/firebase';
import type { CanteenStatus } from '../types/menu';
import { CANTEEN_STATUSES } from '../types/menu';
import { emitCanteenStatusChange } from './canteenStatusEvents';
import { resolveStoreMode, warnInMemoryOnce } from './storeMode';
import { ValidationError, withFirestore } from './menuService';

/**
 * Service-level Open/Paused state for the canteen (spec 006 toggle made
 * durable by spec 007's shared store). One document drives every client:
 * the chef flips it, users see the paused screen without a reload.
 */

const STATUS_DOC_PATH = ['config', 'serviceStatus'] as const;

let memoryStatus: CanteenStatus = 'open';

/** Test-only: resets the dev-only in-memory status between scenarios. */
export function __resetCanteenStatusForTests(): void {
  memoryStatus = 'open';
}

export function validateCanteenStatus(
  value: unknown,
): asserts value is CanteenStatus {
  if (!CANTEEN_STATUSES.includes(value as CanteenStatus)) {
    throw new ValidationError('status must be either "open" or "paused"');
  }
}

export async function getCanteenStatus(): Promise<CanteenStatus> {
  if (resolveStoreMode() === 'inmemory') {
    warnInMemoryOnce('canteenStatusService');
    return memoryStatus;
  }
  return withFirestore(async () => {
    const snapshot = await getCanteenFirestore()
      .collection(STATUS_DOC_PATH[0])
      .doc(STATUS_DOC_PATH[1])
      .get();
    const stored = snapshot.data()?.status;
    return stored === 'paused' ? 'paused' : 'open';
  });
}

export async function setCanteenStatus(
  status: CanteenStatus,
): Promise<CanteenStatus> {
  if (resolveStoreMode() === 'inmemory') {
    warnInMemoryOnce('canteenStatusService');
    memoryStatus = status;
    emitCanteenStatusChange(status);
    return memoryStatus;
  }
  await withFirestore(async () => {
    await getCanteenFirestore()
      .collection(STATUS_DOC_PATH[0])
      .doc(STATUS_DOC_PATH[1])
      .set({ status, updatedAt: Date.now() }, { merge: true });
  });
  emitCanteenStatusChange(status);
  return status;
}
