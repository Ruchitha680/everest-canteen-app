# Quickstart & Validation Guide: 014-offline-screen

## Purpose

Prove that (a) the Offline screen appears and blocks all routes when there is no internet, (b) Try Again re-checks the connection, and (c) normal access resumes on reconnect — on both Android and Web, in Light and Dark themes.

## One-time dependency install

```bash
cd client && npx expo install @react-native-community/netinfo
```

NetInfo works in Expo Go on Android and on Web (uses `navigator.onLine` + `offline`/`online` events on Web, native probes on Android). No native build step or permissions required.

## Test setup note

The official NetInfo jest mock is registered globally in `jest.client.setup.js`:

```js
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);
```

## Automated validation

From repo root:

```bash
npm run test:client
npm run typecheck
npm run lint:client
npm run format:check:client
```

Covered behaviors (tests written first, per constitution TDD):

- OfflineScreen renders title/message/subtext + Try Again in Light and Dark; Try Again press fires `retry()`.
- OfflineState transitions: offline on NetInfo offline reading (debounced), instantaneous recovery on online reading, sticky offline on network-request failure, `null` readings → online.
- Try Again checking → resolves to online (NetInfo or reachability fetch success) / stays offline (timeout/rejection).
- `apiClient` fetch rejection still throws `ApiError` `NETWORK` AND emits `networkRequestFailed`; success paths emit nothing.

## Manual validation

### Web

1. `npm run dev` (or the existing web start script) and open the app.
2. DevTools → Network → toggle **Offline**, or disable Wi-Fi.
3. **Expect**: within ~2 s the full-screen Offline screen appears with title, message, subtext near the Try Again button ("We'll take you back as soon as your connection is restored."), and Try Again. No other screen is reachable; clicking underlying UI is blocked.
4. Re-enable the connection.
5. **Expect one of**: pressing **Try Again** shows the button's "Checking…" state briefly, then the app is restored; or the Offline screen dismisses automatically within moments and you are exactly where you left off (navigation history intact).
6. Toggle the theme (Light/Dark) and repeat — the Offline screen follows the theme with no hard-coded colors.
7. Resize the browser window — the layout stays responsive (compact phone padding vs. wider centered column).
8. Edge: connect to a Wi-Fi network that has no internet (or simulate with DevTools offline while `navigator.onLine` stays true) and trigger a data fetch — the request-failure signal shows the Offline screen.

### Android (Expo Go or dev build)

1. Open the app with a working connection.
2. Turn on Airplane Mode (or disable Wi-Fi + mobile data).
3. **Expect**: the Offline screen appears; the Android hardware back button does not navigate away underneath it.
4. Re-enable the connection and tap **Try Again** (or wait for auto-recovery).
5. **Expect**: return to the exact screen you were on; repeat at root level to confirm the whole app is gated.

## Verified during implementation

- Automated: all offline suites green — 68 tests across `types`, `networkEvents`, `apiClient` emission, `reachability`, `useConnectivity`, `OfflineContext`, `OfflineScreen` (base + US2 subtext/checking + US3 theme/responsive + T025 a11y), `OfflineGate` (mechanics + US2 journeys), and `OfflineJourney` (real NetInfo listener end-to-end). Full repo gates `npm run test:client`, `npm run test:server`, `npm run typecheck`, `npm run typecheck:server`, `npm run lint:client`, `npm run format:check:client` pass.
- Manual: **pending** — run the Web and Android flows above on the target branch and check them off (T028, T036).

## Known caveats

- Android's `isInternetReachable` can transiently read `false` while actually online (upstream react-native-netinfo issue). Since T031 this no longer implies offline: `classifyNetInfoState` maps `isConnected === false` alone to `offline`, and every other negative reading is confirmed against the backend before the gate appears. The ~1.5 s debounce still prevents flicker.
- The gate now depends on the backend being reachable, so a backend outage with working internet also presents the Offline screen. This matches the pre-existing **Try Again** behaviour and is intentional — the app is unusable in that state.
- If `EXPO_PUBLIC_API_BASE_URL` is unset in a given build, verification cannot probe and falls back to a NetInfo-only verdict (T030). Confirm the variable is present in the deployed environments.
- Captive portals that answer every request with a success response will pass verification and show the app rather than the Offline screen.

- Web `navigator.onLine` is link-level only; genuine internet reachability is confirmed via request failures and the Try Again reachability ping to the app's own API origin.