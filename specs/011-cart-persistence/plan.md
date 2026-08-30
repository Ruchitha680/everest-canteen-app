# Implementation Plan: Cart Persistence

**Branch**: `011-cart-persistence` | **Date**: 2026-08-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/011-cart-persistence/spec.md`

## Summary

Add local persistence to the in-memory cart context so items survive app restarts,
page refreshes, and hot reloads. A new `cartStorage.ts` module provides
AsyncStorage-based `load`/`save` functions following the project's established
pattern. The `CartProvider` is modified to hydrate from storage on mount and
persist on every mutation with debounced writes, without changing the `CartValue`
interface exposed to consuming screens.

## Technical Context

**Language/Version**: TypeScript 6.x (React Native 0.86 + Expo SDK 57)

**Primary Dependencies**: React 19, React Native, Expo, `@react-native-async-storage/async-storage` 2.2.0

**Storage**: AsyncStorage (local device storage, key-value)

**Testing**: Jest 29 + `react-test-renderer` (existing cart test suite in `CartContext.test.tsx`)

**Target Platform**: Android + Web (via React Native Web)

**Project Type**: Mobile app (React Native + Expo)

**Performance Goals**: Cart hydration from AsyncStorage in < 50ms; debounced writes at 300ms; zero regressions on existing screen render performance

**Constraints**: CartValue interface MUST NOT change; no new state management libraries; must follow existing `*Storage.ts` pattern; all user-facing strings from `strings.json`

**Scale/Scope**: Single feature addition touching 2 source files (new `cartStorage.ts`, modified `CartContext.tsx`) and 1 test file

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. Client/Server Separation | PASS | No server changes; persistence is purely client-side |
| II. Platform Scope (Android + Web) | PASS | AsyncStorage works on both platforms |
| III. Expo Router / app/ | PASS | No route changes; CartProvider already in _layout.tsx |
| IV. Feature-Based Architecture | PASS | New file goes in `features/cart/services/` |
| V. Component Structure | PASS | No new components; existing component structure unchanged |
| VI. TypeScript Strictness | PASS | Strong typing with existing `CartQuantities` type |
| VII. Centralized Strings | PASS | No new user-facing strings needed |
| VIII. Styling / Theming | PASS | No UI changes |
| IX. Backend Layered Architecture | PASS | No server changes |
| X. TDD | PASS | Existing test file will be extended; persistence tests written first |
| XI. Testing Standards | PASS | Behavior-focused tests for hydration, persistence, validation |
| XII. Code Quality | PASS | Follows existing patterns; no unnecessary abstractions |
| XIII. Security | PASS | No secrets; cart data is non-sensitive item IDs and quantities |

**Gate Result**: PASS — no violations.

## Project Structure

### Documentation (this feature)

```text
specs/011-cart-persistence/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output (internal interfaces)
└── tasks.md             # Phase 2 output (/speckit.tasks)
```

### Source Code (repository root)

```text
client/src/features/cart/
├── context/
│   ├── CartContext.tsx           # Modified: add hydration + persistence wiring
│   └── CartContext.test.tsx      # Modified: add persistence tests
└── services/
    ├── cartApi.ts                # Unchanged
    ├── cartApi.test.ts           # Unchanged
    └── cartStorage.ts            # NEW: AsyncStorage load/save/validate
```

**Structure Decision**: The new `cartStorage.ts` file follows the established pattern in `features/cart/services/`, colocated with `cartApi.ts`. `CartContext.tsx` is modified to import and use the storage module. No new directories, components, or external files are created.

## Complexity Tracking

No constitution violations. No complexity justifications needed.
