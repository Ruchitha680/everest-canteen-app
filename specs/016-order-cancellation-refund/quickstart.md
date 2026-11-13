# Quickstart: Verifying Order Cancellation & Refund Processing

## Prerequisites

```bash
npm install
```

Set the flag so the client renders the cancel affordances:

```bash
# .env
REFUND_FEATURE=on
```

Restart the client after changing it — the flag is resolved from the server at
`GET /api/v1/config/features` and cached, with a revalidation on app
foreground.

## 1. Gate baseline

```bash
npm run typecheck && npm run typecheck:server
npm run lint:server && npm run lint:client
npm run format:check:server && npm run format:check:client
```

## 2. Automated suites

```bash
npm run test:server
npm run test:client
```

## 3. Targeted tests while iterating

```bash
# refund orchestration and retry
npx jest --config server/jest.config.js src/services/refundService.test.ts

# status transitions, including the double-cancel guard
npx jest --config server/jest.config.js src/models/orderModel.test.ts

# cancel endpoint contract
npx jest --config server/jest.config.js src/orders.contract.test.ts

# client dialog copy and endpoint
cd client && npx jest src/features/orders/components/OrdersScreen/OrdersScreen.customerCancel.test.tsx
```

## 4. Manual end-to-end (needs Razorpay test keys)

1. Sign in as a customer, place an order, complete a **test-mode** payment.
2. Open **On going** and confirm the card shows a `Placed` badge and a
   **Cancel** pill.
3. Tap **Cancel**.
   - Expect a dialog naming the exact amount, with a **Cancel & Refund**
     confirm button and a **Keep order** style cancel button.
4. Tap the cancel (dismiss) button.
   - Expect no network request, order still `Placed`.
5. Reopen and confirm with **Cancel & Refund**.
   - Expect a `Cancelled` badge and a notice naming the refunded amount.
6. Verify in the Razorpay dashboard (test mode) that a refund exists against
   the payment, and that its id appears on the order document.
7. Repeat from the chef account. The dialog should say the *customer* is
   refunded, and the order should leave the chef's On going list and appear on
   the Cancelled tab.

## 5. Manual resilience check

Simulate a provider outage by pointing `RAZORPAY_KEY_SECRET` at an invalid value
so the refund call fails while the order cancel still succeeds.

- Expect: order becomes `Cancelled`, HTTP `200`, a notice naming the amount,
  and the order document shows `refundStatus: 'failed'` with `refundAttempts: 1`.
- Restore the secret and wait for the next sweep (or invoke the function
  directly) and confirm the refund completes and the status becomes `processed`.
- Confirm only **one** refund appears in the Razorpay dashboard for that
  payment, even after several sweeps.

## 6. Verifying the double-refund guard

Cancel the same order from the chef and the customer simultaneously (or fire
two requests at once from a script). Exactly one should return `200`; the other
must return `409 CONFLICT`. The Razorpay dashboard must show a single refund.
