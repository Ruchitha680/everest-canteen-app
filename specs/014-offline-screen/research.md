# Research: Offline Screen — Connectivity Detection & Gating

Feature: 014-offline-screen · Spec: [spec.md](./spec.md) · Plan: [plan.md](./plan.md)

## R-001: Which connectivity library to use

- **Decision**: `@react-native-community/netinfo`, installed with `npx expo install @react-native-community/netinfo` (Expo-managed version).
- **Rationale**: The de-facto community standard; supports Android, Web and works inside Expo Go. Nothing else is installed today — the codebase has no connectivity detection at all. It is an operating-system-level native + web (`navigator.onLine`/`offline` events) signal provider, not a UI or state-management library, so it does not violate constitution scoping.
- **Alternatives considered**:
  - Home-grown `navigator.onLine` listener only on Web + platform module on Android — would duplicate well-tested native work and diverge behavior between platforms.
  - `expo-network` — provides Network but its reachability/`isInternetReachable` semantics are weaker than NetInfo's; NetInfo is the more established, Expo-blessed choice for connectivity *changes*.

## R-002: Deriving a single `isOffline` boolean (Android + Web)

- **Decision**: `isOffline = isConnected === false || isInternetReachable === false`, treating `null`/`unknown` optimistically as online. Augment with two extra signals:
  1. **Request-failure signal** — when `apiClient` throws `ApiError(0, 'NETWORK', …)`, emit `networkRequestFailed`; this sets a sticky "offline" flag that is cleared only by a positive online event or a successful Try Again check. This catches the "connected to Wi-Fi but no internet" case the OS signal misses.
  2. **Debounce** — before believing an offline reading, hold it for ~1.5 s settle window; clear instantly on a positive online event. Prevents flicker on transient drops (spec edge case).
- **Rationale**:
  - On Web, `isConnected` maps to `navigator.onLine` (link-level). A device/browser can report "connected" while being unable to reach the internet, so the request-failure signal is the reliable detection path there.
  - On Android, `isInternetReachable` performs a real reachability probe; it is the correct signal for "Wi-Fi but no internet". Known caveat: it can transiently report `false` when it shouldn't (react-native-netinfo#615), which the debounce + optimistic `null` handling + Try Again mitigate.
  - `null` means "unknown yet", not "offline" — showing a blocking screen while the signal is undetermined would be a false positive.
- **Alternatives considered**:
  - React on `isConnected` only — misses the "no internet reachability" case on both platforms.
  - Poll a reachability ping periodically — unnecessary network chatter; request failures already provide passive coverage.

## R-003: Try Again re-check behavior

- **Decision**: Try Again (a) sets the button to its loading state, (b) runs `NetInfo.refresh()` (forces a fresh native connectivity + reachability probe on Android; re-reads `navigator.onLine` on Web), and (c) runs a direct reachability `fetch` to the app's own API origin with a ~4 s timeout. If the fetch resolves (any HTTP response, regardless of status) or NetInfo reports online → clear `isOffline`. Otherwise stay offline. Spec: "not HTTP error responses like 500" — a reachable server returns *some* HTTP response, so the connection-level outcome is read from the fetch resolving vs. rejecting, never from the status code.
- **Rationale**:
  - `NetInfo.refresh()` is the documented "force-refresh" API; a raw `fetch` is the ultimate connection-level probe.
  - Using the app's own API origin avoids cross-origin/CORS failures: `mode: 'no-cors'` makes even opaque responses resolve on receipt (network reachable) and only rejects/rejects the network layer.
- **Alternatives considered**:
  - Ping a third-party URL (e.g. `generate_204` endpoints) — adds an external dependency and a potential CORS blocker on Web; the app's API origin is already the thing the app needs to reach.
  - Try Again only re-reads the NetInfo hook — on Web this re-reads `navigator.onLine` which does not improve on the link-level truth.

## R-004: How to block access while preserving the user's place

- **Decision**: Render an absolutely positioned, full-screen `OfflineScreen` overlay above the router `<Stack/>` inside a `flex: 1` container; keep the `<Stack/>` mounted underneath. While offline, additionally swallow the Android hardware back press (`BackHandler`) inside the overlay so the hidden stack cannot change underneath the gate.
- **Rationale**:
  - An overlay (vs. unmounting the Stack) preserves the navigation stack in memory and the current URL on Web, so on reconnection the user returns exactly to the screen they were on (spec: "normal app access … exactly where expected"). No re-entry/orientation reset, no re-mount flash of fresh data.
  - Swallowing hardware back prevents silent stack mutation that would move the user elsewhere on reconnect.
- **Alternatives considered**:
  - Conditionally render `<OfflineScreen/>` **instead of** `<Stack/>` — simpler but unmounts the navigator and loses the native back-stack; reconnection would land on the right route but with lost history, violating the "exactly where expected" acceptance scenario.
  - Global navigation guard in every route (AuthGuard-style) — tedious, easy to miss routes (legal pages, session screens), and does not stop deep-link/URL changes.

## R-005: Reusing the design system (Light/Dark, Mobile/Web)

- **Decision**: `OfflineScreen` is a themed full-screen component mirroring the existing `SplashScreen`/`PausedState` patterns:
  - Colors/typography from `useTheme().colors`/`typography` (`surface`, `text`, `textSecondary`, `heading`, `accent`), status bar via `useActiveColorScheme()`.
  - `useResponsive()` from `client/src/utils/responsive.ts` for Web layout (compact vs. desktop padding).
  - Reuse the existing `AppButton` (variant `primary`) for the Try Again action — it already supports `loading`/`loadingLabel` for the in-progress state (FR-009 subtext rendered as a `textSecondary` caption under the button).
  - User-facing copy centralized under a new `"offline"` group in `strings.json`.
- **Rationale**: The design system is built to be theme- and platform-adaptive; reusing it keeps the Offline screen consistent with the rest of the app with zero new palette entries.
- **Alternatives considered**: A bespoke screen with hard-coded colors — violates Principle VIII; a standalone web-only page — violates the single-app platform principle.

## R-006: Test strategy

- **Decision**: Follow existing conventions — `jest-expo` + `react-test-renderer`, `<ThemeProvider colorScheme="light|dark">` wrappers, behavior-focused assertions. Add the official NetInfo jest mock (`@react-native-community/netinfo/jest/netinfo-mock.js`) globally in `jest.client.setup.js` so existing and new tests are unaffected by the native module.
  - `useConnectivity` / `OfflineContext` tests: drive the NetInfo listener callback with simulated states (offline, online, `null`, flapping), assert derived `isOffline` and sticky request-failure behavior.
  - `OfflineScreen.test.tsx`: renders title/message/subtext/Try Again in both themes; Try Again press callback; loading state.
  - `networkEvents.test.ts`: subscribe → emit → unsubscribe.
  - `apiClient` (extended): fetch rejection → `ApiError` `NETWORK` **and** `networkRequestFailed` emitted; success paths emit nothing.
- **Rationale**: NetInfo's native module cannot run under jsdom; the official mock makes behavior deterministic. Existing `apiClient` tests already assert the `NETWORK` error path, so asserting the additive emission is a natural extension.
- **Alternatives considered**: Mocking NetInfo per-test file with `jest.mock` — the global setup is simpler and consistent with the existing global mocks (AsyncStorage, lucide, safe-area-context).