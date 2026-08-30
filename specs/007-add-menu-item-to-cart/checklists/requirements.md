# Specification Quality Checklist: Add Menu Item to Cart (Server Cart)

**Purpose**: Validate specification completeness and quality before planning
**Created**: 2026-08-23
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] Focus stays on cart behaviour; implementation names appear only where the
      repo already fixed them (Firestore, Express) and never drive requirements
- [x] Every requirement traces back to a line on the original card
- [x] Written so a new team member can read it without a walkthrough
- [x] All mandatory sections completed (stories, edge cases, FRs, decisions)

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain — clarification answers are recorded
      in "Decisions already taken"
- [x] Requirements are testable: each acceptance scenario maps to at least one
      automated test named in tasks.md
- [x] Success criteria measurable: one entry per item, qty sums, exact status codes
- [x] All acceptance scenarios defined for happy + unhappy paths
- [x] Edge cases identified (deleted item, network drop, expired token, concurrent
      taps, two devices, Firestore outage, malformed body)
- [x] Scope bounded: no UI changes, no decrement/remove, no summary screen, live
      auth wiring explicitly deferred to the other team's card

## Consistency & Dependencies

- [x] Depends only on things that exist today: QuantityStepper/CartContext (spec
      006), apiClient error envelope, firebase-admin config
- [x] Cross-team dependency flagged in spec (real sign-in) with graceful client
      behaviour defined for the interim (FR-6)
- [x] Error-code vocabulary matches the existing ApiErrorCode union — no new codes
      invented
- [x] Friendly-message inventory listed before any code (strings.json keys named)

## Feature Readiness

- [x] User scenarios cover primary flows
- [x] Each FR has acceptance criteria or an edge case exercising it
- [x] Review & Acceptance Checklist in spec.md is verifiable at review time
- [x] No implementation details leak into acceptance scenarios

## Notes

- Validated 2026-08-23 against spec.md first draft; no revisions required.
- The "optimistic update" choice is recorded as decision #1 because it changes what
  tests must prove (immediate count change before server round-trip).
- Flaky pre-existing act() warnings in useRegistration tests are out of scope here;
  noted so gate failures during this feature are not misread as regressions.
