# Implementation Plan: Offline Screen

**Branch**: `feature/offline-screen` | **Date**: 2026-09-18 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/014-offline-screen/spec.md`

## Summary

While the user has no internet connection, the app shows a full-screen Offline screen and blocks access to every other screen. Access restores automatically when the connection returns, or after the user taps the **Try Again** button, which forces a fresh connectivity + reachability check. The feature is client-only (Android + Web), theme-aware (Light/Dark), uses the existing design system, and adds no persistent data.

Implementation is an app-level connectivity gate in the root layout: a new `OfflineProvider` subscribes to `@react-native-community/netinfo` (new Expo-managed dependency; Android + Web supported, works in Expo Go) and to a new network-request-failure signal emitted by the existing `apiClient`. An absolutely positioned `OfflineScreen` overlay renders above the router `<Stack/>` while offline, preserving the hidden navigation stack so the user returns exactly where they were.

## Technical Context

**Language/Version**: TypeScript (strict); React Native 0.86; Expo SDK 57; React 19.2 (client only, no server changes)

**Primary Dependencies**: `expo-router` ^57 (existing); `@react-native-community/netinfo` (NEW — add via `npx expo install`); `lucide-react-native` (icons, existing); `AppButton` and `useResponsive` (existing, reused)

**Storage**: N/A — connection state is transient in-memory only; nothing is persisted

**Testing**: `jest-expo` + `react-test-renderer` (monorepo root `jest.config.js`, project `client`); run via `npm run test:client`; NetInfo mocked with the library's official mock in `jest.client.setup.js`

**Target Platform**: Android + Web (Expo Go compatible); iOS explicitly out of scope

**Project Type**: Mobile + Web application (single Expo client)

**Performance Goals**: Offline screen reflects within ~2 s of connection loss; Try Again check resolves within a ~4 s fetch timeout; no measurable impact on the online experience

**Constraints**:
- No new state-management or UI libraries (NetInfo is an Expo-managed native module, not a state/UI lib).
- Light and Dark themes driven by `useTheme().colors`; no hard-coded colors.
- Web layout responsive via `useResponsive()`.
- Android + Web only; no `.ios.tsx` files.
- Existing screens, providers, navigation, and API behavior unchanged.

**Scale/Scope**: Single boolean gate applied to the entire app across all routes (auth, tabs, legal, splash). Full-screen overlay pattern; ~5 new feature files + 1 dependency + 1 layout wiring edit + 1 additive apiClient hook.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I (Client/Server Separation)**: PASS — feature is entirely client-side; connectivity detection, gating, and reachability ping use the client. Server has zero involvement.
- **II (Platform Scope)**: PASS — NetInfo supports Android, Web (and Expo Go); no iOS artifacts planned.
- **III (Expo Router / `app/` routing-only)**: PASS — the only `app/` change is provider+wrapper composition in `client/app/_layout.tsx`; all logic lives in `src/features/offline/`.
- **IV (Feature-Based Frontend)**: PASS — new `features/offline/` owns context/hook/components/types; infra-level network signal lives in `src/services/api/` (existing layering).
- **V (Component Structure)**: PASS — `OfflineScreen.tsx` / `.styles.ts` / `.test.tsx` beside each other, no `index.ts`, reuses `AppButton`.
- **VI (TypeScript Strictness)**: PASS — feature types local (`features/offline/types.ts`), reuses `Theme` type; no `any`.
- **VII (Centralized Strings)**: PASS — all user-facing strings added to `client/src/constants/strings.json` under a new `offline` group.
- **VIII (Styling/Theming/Responsive)**: PASS — colors/typography from `useTheme()`, responsive via `useResponsive()`, no new palette entries.
- **IX (Backend Layered Architecture)**: N/A — no backend changes.
- **X (TDD)**: PASS — connectivity hook, overlay UI, emitter, and apiClient emission are all written test-first (RED→GREEN→REFACTOR).
- **XI (Testing Standards)**: PASS — behavior-focused tests for happy/error/edge paths; official NetInfo jest mock; matches existing test conventions.
- **XII (Code Quality)**: PASS — reuses existing components/hooks (`AppButton`, `useResponsive`, existing theme tokens); no unrelated refactoring.
- **XIII (Security)**: PASS — no secrets; reachability ping targets the app's own API origin; no new stored data.

**Out-of-scope guard**: No new server work, no navigation restructuring, no changes to screens/colors/branding for connected users, no new state/UI libraries. The only additive change to existing code is an event emission on network-level request failure in `apiClient` (no behavior change).

## Project Structure

### Documentation (this feature)

```text
specs/014-offline-screen/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output — decisions & alternatives
├── data-model.md        # Phase 1 output — transient connection-state model
├── quickstart.md        # Phase 1 output — setup + platform validation steps
├── contracts/           # Phase 1 output — offline feature interface contract
│   └── offline-feature.md
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
# Client — new feature  (Android + Web)
client/src/features/offline/
├── context/
│   └── OfflineContext.tsx        # OfflineProvider + useOffline(); isOffline state, retry()
│   └── OfflineContext.test.tsx   # behavior tests (drives NetInfo mock + emitter)
├── components/
│   └── OfflineGate/
│       ├── OfflineGate.tsx       # flex wrapper: <children> + OfflineScreen overlay when offline
│       ├── OfflineGate.styles.ts
│       └── OfflineGate.test.tsx
│   └── OfflineScreen/
│       ├── OfflineScreen.tsx     # full-screen themed UI: icon, title, message, subtext, Try Again
│       ├── OfflineScreen.styles.ts
│       └── OfflineScreen.test.tsx
├── hooks/
│   └── useConnectivity.ts        # NetInfo subscription → derived isOffline (+ debounce, optimistic null)
├── services/
│   ├── reachability.ts           # reachabilityPing(): NetInfo.refresh() + timeout-guarded fetch to API origin
│   └── reachability.test.ts
└── types.ts                      # OfflineState, ConnectivitySnapshot types

# Client — infra/service change (additive)
client/src/services/api/
├── networkEvents.ts              # emitNetworkRequestFailed() / onNetworkRequestFailed(cb) small subscriber
├── networkEvents.test.ts
└── apiClient.ts                  # (edited) emit networkRequestFailed in the existing fetch-catch path

# Client — wiring
client/app/_layout.tsx            # (edited) add <OfflineProvider> + wrap inner tree with <OfflineGate>
client/src/constants/strings.json # (edited) add top-level "offline" group

# Test infrastructure
jest.client.setup.js              # (edited) add official NetInfo jest mock globally
```

**Structure Decision**: Feature-based architecture under `client/src/features/offline/` per Principle IV; the existing `client/src/services/api/` owns the infra-level network event (already the home of `apiClient.ts`); the root layout only composes the provider and gate (Principle III). No server files, no shared-component promotion (OfflineScreen is used in exactly one place — the root gate).

## Complexity Tracking

> None. No constitution violations: the single new dependency (NetInfo) is an Expo-managed, cross-platform native module — not a state-management or UI library — and is the standard community solution for connectivity detection on Android + Web. All other work reuses existing infrastructure.