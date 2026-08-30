# Implementation Plan: Ticket Resolved Notification

**Branch**: `012-ticket-resolved-notification` | **Date**: 2026-08-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/012-ticket-resolved-notification/spec.md`

## Summary

When a chef resolves a support ticket, send an FCM push notification to exactly the user who raised that ticket, informing them the ticket has been resolved and carrying relevant ticket information. The feature reuses the existing server-side FCM notification infrastructure (specs 010/011) and triggers the notification inside the existing resolve flow only on the first successful `Open → Resolved` transition. Notification failures never roll back the resolution and never produce duplicate notifications.

## Technical Context

**Language/Version**: TypeScript 6.0.3 (server), TypeScript (client via Expo)

**Primary Dependencies**:
- Server: `firebase-admin` (12.7.0), `express` (5.1.0) — FCM via `messaging().sendEach()`
- Client: none new (existing push handlers already display incoming FCM messages)

**Storage**: Firestore (named database `canteen`) — existing `tickets` and `users` collections; no new collections

**Testing**: Jest 29.7 (server) — `notificationService.test.ts` and `ticketService.test.ts` templates exist

**Target Platform**: Android + Web (via React Native Web); iOS out of scope

**Project Type**: Mobile + API (React Native client + Express server on Firebase Functions)

**Performance Goals**: Notification dispatched within ~5 seconds of a successful resolution (before the resolve response returns), matching existing order-notification expectations.

**Constraints**: Reuse the existing FCM notification code (clarification 2026-08-29). Notification failures must not affect ticket resolution (FR-008). No duplicate notifications for the same resolution (FR-007). Only the reporter is notified (FR-003). No new Firestore schema or environment variables.

**Scale/Scope**: Single-app small user base; tickets carry at most the existing fields; notifications reuse existing token storage (max 5 tokens per user).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Client/Server Separation | ✅ PASS | FCM token storage and sending remain server-side; the client only receives pushes through existing handlers |
| II. Platform Scope (Android + Web) | ✅ PASS | No iOS-specific code; existing web/Android handlers are reused |
| III. Expo Router | ✅ PASS | No routing changes; `client/app/` untouched |
| IV. Feature-Based Architecture | ✅ PASS | Server-side change lives in existing `services/`; no new client feature folders needed |
| V. Component Structure | ✅ PASS | No new UI components; no changes to client components |
| VI. TypeScript Strictness | ✅ PASS | New types added to existing `server/src/types/` files, reusing existing patterns |
| VII. Centralized Strings | ✅ PASS | Notification title/body reused/added consistently with existing push strings; no hardcoded user-facing strings in logic |
| VIII. Styling & Theming | ✅ PASS | No style/theme changes |
| IX. Backend Layered Architecture | ✅ PASS | Route → Controller → Service → Model chain preserved; notification is a service-layer side effect |
| X. Test-Driven Development | ✅ PASS | New tests written first (RED), then implementation (GREEN) |
| XI. Testing Standards | ✅ PASS | Behavior-focused tests covering happy/error/no-duplicate paths for both service and notification layers |
| XII. Code Quality | ✅ PASS | Reuses existing notification service; no unnecessary duplication |
| XIII. Security | ✅ PASS | No secrets exposed; FCM tokens never leave the server |

**Post-Phase 1 Re-check**: ✅ All principles still satisfied after design.

## Project Structure

### Documentation (this feature)

```text
specs/012-ticket-resolved-notification/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
└── tasks.md             # /speckit.tasks command output (not created by /speckit.plan)
```

### Source Code (repository root)

This is a server-only extension of existing features. No new top-level projects or folders.

```text
server/src/
├── services/
│   ├── notificationService.ts   # MODIFY: add sendTicketResolvedNotification + payload builder
│   ├── ticketService.ts         # MODIFY: call notification after applied resolve outcome
│   └── fcmTokenService.ts       # REUSE (unchanged): getTokensByUid
├── types/
│   └── notification.ts          # MODIFY: add TicketResolvedNotificationData
└── services/
    ├── notificationService.test.ts   # MODIFY: tests for ticket-resolved payload + sending
    └── ticketService.test.ts         # MODIFY: resolve-triggers-notification tests
```

**Structure Decision**: Mobile + API — the change is entirely server-side (service + types + tests). The client requires no code change because existing web/Android FCM handlers already display incoming pushes; only optional display strings may be referenced. The resolve flow's endpoint contract is unchanged (side-effect only).

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

No constitution violations; every gate passes. This field is intentionally empty.
