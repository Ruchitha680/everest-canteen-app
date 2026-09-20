# Data Model & State Transitions: 014-offline-screen

Feature: App-wide Offline screen that gates all routes while there is no internet connection.
Spec: [spec.md](./spec.md) · Plan: [plan.md](./plan.md)

> This feature introduces **no persisted data**. The only data is a transient, in-memory connectivity state owned by the client feature. It has no server representation, no storage layer, and no history — but it does have a small state model and transition rules that tests must cover.

## Entity: Connectivity State (transient, in-memory, client-only)

| Field | Type | Description |
|-------|------|-------------|
| `isConnected` | `boolean \| null` | OS/browser link-level connectivity (NetInfo `isConnected`). `null` = unknown. |
| `isInternetReachable` | `boolean \| null` | Internet reachability probe (NetInfo `isInternetReachable`). `null` = unknown. |
| `requestFailedSticky` | `boolean` | Set true when a network-level API request fails; cleared only by a positive online signal. |

Derived public state (`OfflineState`):

| Field | Type | Description |
|-------|------|-------------|
| `isOffline` | `boolean` | The single gate flag driving the overlay. |
| `isChecking` | `boolean` | True while a Try Again re-check is in progress (button loading state). |

### Derivation rules

```
rawOffline = isConnected === false || isInternetReachable === false     // null/unknown → NOT offline
isOffline  = rawOffline (debounced ~1.5 s to settle) || requestFailedSticky
```

- `null`/unknown readings are treated optimistically as online (no false-positive blocking).
- A positive online event (isConnected true, or reachable) clears `requestFailedSticky` and re-derives immediately (no debounce on recovery — no flicker while reconnecting).

### State transitions

| # | Transition | Trigger | Effect |
|---|------------|---------|--------|
| T1 | online → offline | NetInfo reports disconnected/unreachable (debounced) OR a network-level request fails | `isOffline = true`; overlay shows; navigation blocked |
| T2 | offline → online | NetInfo reports connected+reachable | `isOffline = false`; overlay hides instantly, hidden stack intact |
| T3 | offline → checking | User taps Try Again | `isChecking = true`; run `NetInfo.refresh()` + reachability fetch |
| T4 | checking → online | Check resolves (NetInfo online or fetch resolves, any HTTP status) | `isOffline = false`; `isChecking = false` |
| T5 | checking → offline | Check times out (~4 s) or fetch rejects | `isOffline` stays true; `isChecking = false` |
| T6 | unknown/null | NetInfo reports `null` after app start | treated as online; no blocking |

### Non-goals (explicit)

- No persistence: connection state is never written to AsyncStorage, Firestore, or the server.
- No offline caching or offline-first mode: only the temporary offline window is gated.
- No server-side entity, endpoint, or schema introduced.