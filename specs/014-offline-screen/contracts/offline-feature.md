# Contract: Offline Feature Interface

Feature: 014-offline-screen · Spec: [../spec.md](../spec.md) · Plan: [../plan.md](../plan.md)

Scope: internal client contracts for the offline gate. No external API or server contract is changed.

## 1. OfflineProvider / useOffline() (context contract)

Public surface exposed by `client/src/features/offline/context/OfflineContext.tsx`:

```ts
interface OfflineState {
  isOffline: boolean;   // true → app is/becomes offline; gate overlays the app
  isChecking: boolean;  // true while a Try Again re-check is running
  retry(): void;        // Try Again: force NetInfo.refresh() + reachability ping, re-derive state
}
const useOffline: () => OfflineState
```

Guarantees:

- `isOffline` is derived per `data-model.md` (optimistic `null`, ~1.5 s debounce on loss, instant recovery, sticky request-failure flag).
- `retry()` always terminates: it sets `isChecking`, and settles (online or still offline) within the ~4 s reachability timeout.
- `<OfflineProvider>` must be mounted above any consumer (root layout).

## 2. OfflineGate (layout contract)

Component consumed by the root layout only:

```tsx
<OfflineGate>{children}</OfflineGate>
```

- Renders `children` in a `flex: 1` container and conditionally overlays `<OfflineScreen/>` when `useOffline().isOffline` is true.
- While offline, swallows Android hardware back so the hidden navigation stack cannot change.
- Must be rendered inside `<OfflineProvider>`; must wrap the router `<Stack/>` and `<StatusBar/>`.

## 3. OfflineScreen (UI contract)

Props: none (all data from context/strings/theme).

Rendered content (all strings from the `"offline"` group in `strings.json`):

| Element | Source | Notes |
|---------|--------|-------|
| Icon | `lucide-react-native` `WifiOff` | themed via `colors.textSecondary` |
| Title | `strings.offline.title` | e.g. "You're offline" |
| Message | `strings.offline.message` | explains the lack of connection |
| Subtext | `strings.offline.subtext` | FR-009 caption near the button |
| Try Again | `AppButton` (primary) | `onPress = retry()`, `loading = isChecking`, `loadingLabel = strings.offline.checking` |

Theme/platform guarantees: Light/Dark via `useTheme()`; responsive Web via `useResponsive()`; status bar via `useActiveColorScheme()`.

## 4. Connectivity event emitter (service contract)

`client/src/services/api/networkEvents.ts`:

```ts
emitNetworkRequestFailed(): void          // called by apiClient on connection-level fetch failure
onNetworkRequestFailed(cb: () => void): () => void  // returns unsubscribe
```

- Emits nothing when there are no subscribers (additive, no behavior change).
- `apiClient` continues to throw `ApiError(0, 'NETWORK', …)` exactly as before (contract unchanged).

## 5. Strings contract (strings.json `"offline"` group)

```json
"offline": {
  "title": "You're offline",
  "message": "Check your internet connection and try again.",
  "subtext": "We'll take you back as soon as your connection is restored.",
  "tryAgain": "Try Again",
  "checking": "Checking…"
}
```

Single source of truth (Principle VII); no dynamic or secret values.