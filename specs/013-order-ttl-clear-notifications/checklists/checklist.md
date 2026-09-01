# Validation Checklist: 013-order-ttl-clear-notifications

## Cleanup (FR-001..005)

- [ ] TTL policy ACTIVE on `orders.expireAt` (script output)
- [ ] Done transition writes `completedAt` + `expireAt` (+48h)
- [ ] Confirmed orders have no `expireAt`
- [ ] Legacy Done orders backfilled
- [ ] `scheduledCleanup` removed from functions + deployed list

## Notifications (FR-006..010)

- [ ] User sees "Order is Confirmed" / "Your order is confirmed · ..." (web)
- [ ] Chef sees "New order placed" / "<name> ordered: ..." (web)
- [ ] Android user/chef receive the same over FCM (dev build + device)
- [ ] Order flow never blocked by notification failure

## Console / back (FR-011..012)

- [ ] No console output during web login (token registration)
- [ ] No console output on logout token cleanup
- [ ] Web legal back → Profile, no `GO_BACK not handled`
- [ ] Web SW v3 push path untouched

## Gates

- [ ] `npm run test:server` green
- [ ] `npm run test:client` green
- [ ] `npm run typecheck` + `npm run typecheck:server` green
- [ ] `npm run lint:client` + `npm run lint:server` green
- [ ] `npm run format:check:client` + `npm run format:check:server` green