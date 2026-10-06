# Quickstart: Custom Cooking Requests on Orders

Verification guide for the implemented feature (for `/speckit.tasks` and reviewers).

## Quality gates (run before done)

```bash
npm run test:client
npm run test:server
npm run typecheck
npm run typecheck:server
npm run lint:client && npm run lint:server
npm run format:check:client && npm run format:check:server
```

## TDD cycle reminder (constitution X)

Write the listed tests first, confirm RED for the right reason, implement, confirm GREEN,
refactor. Test files are listed in `plan.md` → Project Structure.

## Manual smoke path (Android or Web)

1. **Capture**: Sign in as customer → menu → add items → open Orders tab (cart review).
   Under a cart line tap **Customize Order** → popup opens with a text field.
2. **Save**: type `less spicy, no onions` → **Save** → text appears below that line; the
   popup closes. Reopen → text pre-filled (edit works).
3. **Cancel**: change text → **Cancel** (or tap outside) → stored text unchanged.
4. **Empty**: clear the field → **Save** → request disappears; no placeholder remains.
5. **Persistence**: kill/reopen the app (or navigate away and back) before placing →
   request still shown.
6. **Place order** (with a request on one item, none on another) → pay → success popup.
   - Verify charged amount equals the same cart without requests (SC-005).
7. **Chef view**: sign in as chef → Orders tab → open the queue → the request renders
   highlighted under its item; the other item shows nothing; no push-notification content
   changed (Q5).
8. **Customer view**: customer's On going list shows the request under its item.
9. **Legacy/no-request regression**: existing orders and a request-free checkout behave
   exactly as before (SC-004).

## Key code entry points

| Area | Path |
|------|------|
| Request state | `client/src/features/cart/context/CartContext.tsx` |
| Local persistence | `client/src/features/cart/services/cartStorage.ts` |
| Cart line UI + option | `client/src/features/orders/components/CartLineRow/` |
| Popup | `client/src/features/orders/components/CustomizeOrderDialog/` |
| Checkout payload | `client/src/features/orders/hooks/useCheckout.ts` → `paymentsApi.ts` |
| Server validation | `server/src/services/paymentsService.ts` |
| Order construction | `server/src/services/orderService.ts` (`createOrderForPaidIntent`) |
| Chef/customer render | `client/src/features/orders/components/OrderCard/` |
| Strings | `client/src/constants/strings.json` → `orders.*` |

## Rollback note

The feature is additive and flag-free: reverting the branch restores prior behaviour; no
data migration exists to undo (local key `cartRequests:*` and Firestore optional fields
are inert when code is absent).
