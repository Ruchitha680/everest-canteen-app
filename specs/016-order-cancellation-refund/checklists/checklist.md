# Specification Quality Checklist: Order Cancellation & Refund Processing

Reusable checks applied to `spec.md` before implementation ([_] unchecked /
[x] checked). Items marked _(N/A)_ do not apply to this feature and say why.

## Content Quality

- [x] No implementation details leaked into the requirements section (no file
      names, no function names, no library choices)
- [x] Focused on "what" and "why", not "how"
- [x] Written for a reader with no prior context on this codebase
- [x] All user scenarios have Given/When/Then structure
- [x] Each user story has a clear "Why this priority"
- [x] Each user story is independently testable
- [x] Edge cases are identified (unauthorized, non-owner, wrong status,
      already cancelled, provider outage, uncaptured payment, no payment id)

## Requirement Quality

- [x] FR-001 … FR-018 are numbered and unambiguous
- [x] Each FR names the actor ("the server", "the cancel dialog", "the sweep")
- [x] No FR is unverifiable (no "works well", "is fast", "is user friendly")
- [x] No contradictory FRs — FR-002 and FR-003 are read together as the
      accept/done-vs-cancel split
- [x] The two idempotency guards are both stated as requirements (FR-007)
- [x] Security requirements are explicit: authentication (FR-003),
      authorisation (FR-003), no secret leakage

## Completeness

- [x] No "TBD" or placeholder text
- [x] Acceptance criteria map to the user stories
- [x] Out-of-scope section is present and explicit
- [x] Dependencies are identified
- [x] Every clarification from the planning session is represented

## Domain Fit

- [x] Money-movement behaviour is specified precisely enough to test: exact
      amount, exact endpoint, exact status values, exact retry bound
- [x] The failure mode of a third-party outage is decided and specified, not
      left open (FR-006, FR-009)
- [x] "Standard refund" is interpreted as a full refund of the captured amount
      to the original payment method, and that interpretation is written down
      (FR-005) rather than assumed
- [x] The single clarification of scope — cancel only while `Placed` — is
      stated as FR-004 and reflected in the dialog copy (FR-014)

## Constitution Alignment

- [x] Client/server separation preserved; no business logic moved to the client
- [x] No new client dependency or state library
- [x] Strings centralised in `strings.json` (FR-015)
- [x] Server business logic in services, routes hold definitions only
- [x] TDD mandatory — `tasks.md` orders every RED before its GREEN
- [x] Existing API, auth, and payment-capture behaviour explicitly unchanged
- [x] No iOS work introduced
- [x] Android + Web only

## Notable Scope Call

- [x] FR-018 records a deliberate deviation worth reviewer attention: the new
      endpoints are **not** gated on `REFUND_FEATURE`, even though spec 015
      gated its client behaviour on that flag. Rationale is in `research.md` §7
      and `plan.md` decision 8. This is the one judgement call in the spec that
      a reviewer may want to overturn.
