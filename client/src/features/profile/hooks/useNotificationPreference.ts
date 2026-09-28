import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { enableWebNotifications } from '../../notifications/hooks/useFCMToken';
import { setNotificationsEnabled as persistNotificationsEnabled } from '../services/profileService';
import {
  getNotificationsEnabledSync,
  markNotificationSettingsTrip,
  readNotificationChoice,
  readNotificationsEnabled,
  requestNotificationPermission,
  setNotificationPreference,
  subscribeNotificationsEnabled,
  writeNotificationChoice,
} from '../services/notificationPreference';

export function useNotificationPreference(
  getIdToken: () => Promise<string | null>,
): {
  enabled: boolean;
  optedOut: boolean;
  setEnabled: (value: boolean) => Promise<void>;
} {
  const [enabled, setEnabledState] = useState(getNotificationsEnabledSync);
  const [optedOut, setOptedOut] = useState(false);
  const resampleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);
  const userChoiceRef = useRef<boolean | null>(null);
  const lastDeviceRef = useRef<boolean | null>(null);
  const lastPersistedRef = useRef<boolean | null>(null);

  const recordChoice = useCallback(async (value: boolean) => {
    userChoiceRef.current = value;
    setOptedOut(!value);
    await writeNotificationChoice(value).catch(() => undefined);
  }, []);

  const persistToServer = useCallback(
    async (value: boolean) => {
      const idToken = await getIdToken().catch(() => null);
      if (!idToken) {
        return;
      }
      await persistNotificationsEnabled(value, idToken).catch(() => undefined);
      lastPersistedRef.current = value;
    },
    [getIdToken],
  );

  const applyDeviceSample = useCallback(
    async (persist: boolean) => {
      const device = await readNotificationsEnabled();
      const previousDevice = lastDeviceRef.current;
      lastDeviceRef.current = device;

      if (previousDevice === false && device === true) {
        await recordChoice(true);
        await setNotificationPreference(true);
        if (persist) {
          await persistToServer(true);
        }
        return;
      }

      const choice = userChoiceRef.current;
      const effective = choice === null ? device : choice && device;
      if (effective !== getNotificationsEnabledSync()) {
        await setNotificationPreference(effective);
      }
      if (!device && choice !== false) {
        await recordChoice(false);
      }
      if (persist) {
        if (effective) {
          if (lastPersistedRef.current !== true) {
            await persistToServer(true);
          }
        } else if (lastPersistedRef.current === true) {
          await persistToServer(false);
        }
      }
    },
    [persistToServer, recordChoice],
  );

  useEffect(() => {
    let active = true;
    void readNotificationChoice()
      .then((choice) => {
        userChoiceRef.current = choice;
        setOptedOut(choice === false);
        return active ? applyDeviceSample(true) : undefined;
      })
      .catch(() => undefined);
    const unsubscribe = subscribeNotificationsEnabled((value) => {
      setEnabledState(value);
    });
    let appStateSubscription: { remove: () => void } | null = null;
    if (Platform.OS !== 'web') {
      appStateSubscription = AppState.addEventListener('change', () => {
        if (!active) {
          return;
        }
        if (resampleTimer.current !== null) {
          clearTimeout(resampleTimer.current);
        }
        resampleTimer.current = setTimeout(() => {
          resampleTimer.current = null;
          void applyDeviceSample(true);
        }, 300);
      });
    }
    return () => {
      active = false;
      unsubscribe();
      appStateSubscription?.remove();
      if (resampleTimer.current !== null) {
        clearTimeout(resampleTimer.current);
        resampleTimer.current = null;
      }
    };
  }, [applyDeviceSample]);

  const setEnabled = useCallback(
    async (value: boolean) => {
      if (inFlight.current) {
        return inFlight.current;
      }
      const run = async () => {
        if (Platform.OS === 'android' && !value) {
          await markNotificationSettingsTrip();
          Linking.openSettings().catch(() => undefined);
          return;
        }
        if (value) {
          const granted = await requestNotificationPermission();
          if (!granted) {
            if (
              Platform.OS === 'android' &&
              !(await readNotificationsEnabled().catch(() => false))
            ) {
              Linking.openSettings().catch(() => undefined);
            }
            return;
          }
          // On mobile browsers the prompt is only honored from this user gesture
          // (a tap). Register the browser's FCM token now so a granted permission
          // actually delivers pushes instead of waiting for a hook re-register.
          if (Platform.OS === 'web') {
            await enableWebNotifications(getIdToken).catch(() => undefined);
          }
        }
        await recordChoice(value);
        if (Platform.OS !== 'web') {
          lastDeviceRef.current = await readNotificationsEnabled().catch(
            () => lastDeviceRef.current,
          );
        }
        await setNotificationPreference(value);
        await persistToServer(value);
      };
      const pending = run().finally(() => {
        inFlight.current = null;
      });
      inFlight.current = pending;
      await pending;
    },
    [getIdToken, persistToServer, recordChoice],
  );

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    let inFlight = false;
    const syncWithBrowserPermission = async () => {
      if (document.visibilityState === 'hidden' || inFlight) {
        return;
      }
      inFlight = true;
      try {
        const permission = await readNotificationsEnabled();
        if (permission !== getNotificationsEnabledSync()) {
          await setEnabled(permission);
        }
      } finally {
        inFlight = false;
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void syncWithBrowserPermission();
      }
    };
    const onFocus = () => {
      void syncWithBrowserPermission();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
    };
  }, [setEnabled]);

  return { enabled, optedOut, setEnabled };
}
