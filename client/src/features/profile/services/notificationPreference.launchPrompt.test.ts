import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import {
  claimAndroidNotificationLaunchPrompt,
  resetNotificationPermissionLatch,
  writeNotificationChoice,
} from './notificationPreference';

const LAUNCH_PROMPT_STORAGE_KEY = 'profile.notifications-launch-prompt.v1';

const originalOS = Platform.OS;

describe('claimAndroidNotificationLaunchPrompt', () => {
  beforeEach(async () => {
    Platform.OS = 'android';
    await AsyncStorage.clear();
    resetNotificationPermissionLatch();
  });

  afterAll(() => {
    Platform.OS = originalOS;
  });

  it('claims the prompt once, then never again in the same process', async () => {
    await expect(claimAndroidNotificationLaunchPrompt()).resolves.toBe(true);
    await expect(claimAndroidNotificationLaunchPrompt()).resolves.toBe(false);
  });

  it('does not re-claim on a later launch after a previous prompt', async () => {
    await expect(claimAndroidNotificationLaunchPrompt()).resolves.toBe(true);

    // Simulate an app restart: memory latch cleared, storage kept.
    resetNotificationPermissionLatch();

    await expect(claimAndroidNotificationLaunchPrompt()).resolves.toBe(false);
  });

  it('persists the claim so the dialog is not reopened', async () => {
    await expect(claimAndroidNotificationLaunchPrompt()).resolves.toBe(true);

    await expect(AsyncStorage.getItem(LAUNCH_PROMPT_STORAGE_KEY)).resolves.toBe(
      '1',
    );
  });

  it('respects an explicit opt-out instead of overriding it', async () => {
    await writeNotificationChoice(false);

    await expect(claimAndroidNotificationLaunchPrompt()).resolves.toBe(false);
    await expect(
      AsyncStorage.getItem(LAUNCH_PROMPT_STORAGE_KEY),
    ).resolves.toBeNull();
  });

  it('skips the claim on non-Android platforms', async () => {
    Platform.OS = 'web';

    await expect(claimAndroidNotificationLaunchPrompt()).resolves.toBe(false);
  });
});
