/**
 * Orders a list newest-first: descending by `createdAt`, then descending by
 * `orderId` so orders created within the same timestamp keep a stable, total
 * order. `createdAt` is an ISO-8601 string, so lexicographic comparison is
 * chronological and avoids `Date.parse` entirely.
 *
 * Mirrors the server-side comparator in `server/src/models/orderModel.ts` and
 * the Firestore `orderBy('createdAt', 'desc'), orderBy('orderId', 'desc')`
 * queries, so client, server and realtime all agree on the same ordering.
 */
export function compareNewestFirst(
  a: { createdAt: string; orderId: string },
  b: { createdAt: string; orderId: string },
): number {
  if (a.createdAt !== b.createdAt) {
    return a.createdAt < b.createdAt ? 1 : -1;
  }
  return a.orderId < b.orderId ? 1 : a.orderId > b.orderId ? -1 : 0;
}
