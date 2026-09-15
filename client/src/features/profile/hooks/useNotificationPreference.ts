import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { setNotificationsEnabled as persistNotificationsEnabled } from '../services/profileService';
import {
  getNotificationsEnabledSync,
  readNotificationPreference,
  refreshNotificationPreference,
  requestNotificationPermission,
  setNotificationPreference,
  subscribeNotificationsEnabled,
  watchWebNotificationPermissionChanges,
} from '../services/notificationPreference';

/**
 * React binding to the user's notification toggle preference.
 * - `enabled` is the effective state: the stored toggle combined with the
 *   real device/browser permission, re-synced whenever the app resumes, so
 *   changes made in the OS Settings or the browser's site-settings menu are
 *   reflected here and vice-versa.
 * - `setEnabled(true)` requests the OS/browser permission before persisting,
 *   so an ON toggle implies notifications will really be delivered. A denied
 *   prompt leaves the preference OFF and resolves `false` so the UI can tell
 *   the user why nothing changed.
 * - `setEnabled(false)` keeps the device permission but mutes delivery, and is
 *   persisted server-side so the backend stops sending when disabled —
 *   gating delivery in every app state, not just the foreground. On Android
 *   the device's notification settings page is opened so the user can also
 *   flip the OS switch.
 * - Device↔app sync is two-way: OS/browser permission changes are re-read on
 *   resume, and on Android a re-grant is mirrored to the server gate so the
 *   shown toggle always matches what the backend will actually deliver.
 */
export function useNotificationPreference(
  getIdToken: () => Promise<string | null>,
): {
  enabled: boolean;
  setEnabled: (value: boolean) => Promise<boolean>;
} {
  // Start from the in-memory preference so remounting never flips the toggle.
  const [enabled, setEnabledState] = useState(getNotificationsEnabledSync);
  const resampleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleResample = useCallback(() => {
    if (resampleTimer.current !== null) {
      clearTimeout(resampleTimer.current);
    }
    resampleTimer.current = setTimeout(() => {
      resampleTimer.current = null;
      void refreshNotificationPreference();
    }, 300);
  }, []);

  useEffect(() => {
    let active = true;
    void readNotificationPreference().then((value) => {
      if (active) {
        setEnabledState(value);
      }
    });
    const unsubscribe = subscribeNotificationsEnabled((value) => {
      setEnabledState(value);
      // Mirror an Android device re-grant to the server gate so the toggle and actual delivery match.
      if (Platform.OS === 'android' && value) {
        void getIdToken()
          .then((idToken) => {
            if (idToken) {
              return persistNotificationsEnabled(true, idToken);
            }
          })
          .catch(() => undefined);
      }
    });
    // Reflect notification-settings changes made while the app was
    // backgrounded (OS Settings, browser site settings) as soon as the app
    // comes back to the foreground.
    const appStateSubscription = AppState.addEventListener(
      'change',
      (state) => {
        if (state === 'active') {
          void refreshNotificationPreference();
          scheduleResample();
        }
      },
    );
    // On the web, React Native Web's AppState only fires on the document's
    // `visibilitychange`; a `window` focus listener additionally catches the
    // user returning to the tab after editing the browser's site-settings
    // (chrome://settings/content/siteDetails) for notifications.
    const onFocus = () => {
      void refreshNotificationPreference();
      scheduleResample();
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('focus', onFocus);
    }
    // Also re-sync when the document becomes visible again (e.g. the user
    // was in chrome://settings and switched back to the app tab).
    const onVisibilityChange = () => {
      if (
        Platform.OS === 'web' &&
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible'
      ) {
        onFocus();
      }
    };
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    // The browser pushes live notification-permission changes through the
    // Permissions API, so the toggle updates even while this tab is open and
    // without needing a visibility/focus event.
    const stopWatchingWebPermission = watchWebNotificationPermissionChanges();
    return () => {
      active = false;
      unsubscribe();
      appStateSubscription.remove();
      stopWatchingWebPermission();
      if (resampleTimer.current !== null) {
        clearTimeout(resampleTimer.current);
        resampleTimer.current = null;
      }
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('focus', onFocus);
      }
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }, [scheduleResample]);

  const setEnabled = useCallback(
    async (value: boolean): Promise<boolean> => {
      if (value) {
        const granted = await requestNotificationPermission();
        if (!granted) {
          // vivo (and other OEMs) fix the verdict after the first denial, so
          // the OS dialog can't appear again — the ONLY path to granted is the
          // device settings page. Same deep-link as the OFF path; AppState
          // resume re-reads the OS switch and mirrors a re-grant back to ON.
          if (Platform.OS === 'android') {
            Linking.openSettings().catch(() => {});
          }
          return false;
        }
      }
      // Local first so the UI updates instantly, then mirror to the server.
      await setNotificationPreference(value);
      const idToken = await getIdToken().catch(() => null);
      if (idToken) {
        // Best-effort: server gating is important but must not block the UI.
        await persistNotificationsEnabled(value, idToken).catch(
          () => undefined,
        );
      }
      // Android cannot revoke the OS notification permission programmatically,
      // so opening the device's notification settings lets the user flip the
      // OS switch (and the app re-syncs on return via AppState).
      if (Platform.OS === 'android' && !value) {
        Linking.openSettings().catch(() => {});
      }
      return true;
    },
    [getIdToken],
  );

  return { enabled, setEnabled };
}
