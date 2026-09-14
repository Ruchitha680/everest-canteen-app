import {
  deleteOrderById,
  listDoneOrdersPastRetention,
} from '../models/orderModel';
import { emitOrdersChange } from './ordersEvents';

export async function purgeExpiredDoneOrders(): Promise<number> {
  const candidates = await listDoneOrdersPastRetention();
  let deleted = 0;
  const affectedUids = new Set<string>();
  for (const candidate of candidates) {
    await deleteOrderById(candidate.id);
    deleted += 1;
    affectedUids.add(candidate.uid);
  }
  for (const uid of affectedUids) {
    emitOrdersChange({ uid });
  }
  return deleted;
}
