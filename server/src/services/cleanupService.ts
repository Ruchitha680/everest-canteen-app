import { listDoneOrdersForDeletion } from '../models/orderModel';
import { getCanteenFirestore } from '../config/firebase';

const BATCH_SIZE = 500;

export interface CleanupResult {
  deleted: number;
}

/**
 * Deletes all orders with status 'Done' from Firestore in batches.
 * Returns the total number of documents deleted.
 * Partial batch failures are logged but do not abort the cleanup.
 */
export async function cleanupDoneOrders(): Promise<CleanupResult> {
  let totalDeleted = 0;

  while (true) {
    const refs = await listDoneOrdersForDeletion(BATCH_SIZE);
    if (refs.length === 0) {
      break;
    }

    const db = getCanteenFirestore();
    const batch = db.batch();
    for (const ref of refs) {
      batch.delete(ref);
    }

    try {
      await batch.commit();
      totalDeleted += refs.length;
    } catch (error) {
      console.error(`Cleanup batch failed: ${refs.length} documents`, error);
    }

    // If we got a full batch, there may be more — continue looping.
    // If we got less than BATCH_SIZE, we're done.
    if (refs.length < BATCH_SIZE) {
      break;
    }
  }

  return { deleted: totalDeleted };
}
