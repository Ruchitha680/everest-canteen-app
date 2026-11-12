import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

import type { BeforeInstallPromptEvent } from './installPrompt';

function createPromptEvent(
  outcome: 'accepted' | 'dismissed',
): BeforeInstallPromptEvent {
  const event = new Event('beforeinstallprompt') as BeforeInstallPromptEvent;

  Object.assign(event, {
    platforms: ['web'],
    prompt: jest.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome, platform: 'web' }),
  });

  return event;
}

function loadModule(): typeof import('./installPrompt') {
  let module!: typeof import('./installPrompt');

  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    module = require('./installPrompt') as typeof import('./installPrompt');
  });

  return module;
}

async function flushAsync(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe('installPrompt', () => {
  beforeEach(async () => {
    jest.useFakeTimers();
    await AsyncStorage.clear();
    window.localStorage.clear();
    jest.resetModules();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('hides the install prompt per user', async () => {
    const { hideInstallPrompt, isInstallPromptHidden } = loadModule();

    await hideInstallPrompt('user-1');

    expect(await isInstallPromptHidden('user-1')).toBe(true);
    expect(await isInstallPromptHidden('user-2')).toBe(false);
  });

  it('registers the PWA service worker for installability', () => {
    const register = jest.fn().mockResolvedValue({});

    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register },
    });

    loadModule();

    expect(register).toHaveBeenCalledWith('/firebase-messaging-sw-v3.js');

    Reflect.deleteProperty(navigator, 'serviceWorker');
  });

  it('captures beforeinstallprompt and reports the prompt as available', async () => {
    const { getInstallPromptSnapshot } = loadModule();

    expect(getInstallPromptSnapshot().canInstall).toBe(false);

    window.dispatchEvent(createPromptEvent('accepted'));

    expect(getInstallPromptSnapshot().canInstall).toBe(true);
  });

  it('waits for the browser before reporting install as unavailable', () => {
    const { getInstallPromptSnapshot, INSTALL_PROMPT_GRACE_MS } = loadModule();

    expect(getInstallPromptSnapshot().promptStatus).toBe('checking');

    jest.advanceTimersByTime(INSTALL_PROMPT_GRACE_MS - 1);
    expect(getInstallPromptSnapshot().promptStatus).toBe('checking');

    jest.advanceTimersByTime(1);
    expect(getInstallPromptSnapshot().promptStatus).toBe('unavailable');
  });

  it('stays safe on native where window exists but has no location', () => {
    const locationDescriptor = Object.getOwnPropertyDescriptor(
      window,
      'location',
    );
    let module!: typeof import('./installPrompt');

    Object.defineProperty(window, 'location', {
      configurable: true,
      value: undefined,
    });

    try {
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const rn = require('react-native') as { Platform: { OS: string } };
        rn.Platform.OS = 'android';
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        module = require('./installPrompt') as typeof import('./installPrompt');
      });

      const snapshot = module.getInstallPromptSnapshot();

      expect(snapshot.isWeb).toBe(false);
      expect(snapshot.siteUrl).toBe('');
    } finally {
      if (locationDescriptor) {
        Object.defineProperty(window, 'location', locationDescriptor);
      }
    }
  });

  it('reports the current site host on web', () => {
    const { getInstallPromptSnapshot } = loadModule();

    expect(getInstallPromptSnapshot().siteUrl).toBe(window.location.host);
  });

  it('keeps the native prompt when the event arrives before the grace timer', () => {
    const { getInstallPromptSnapshot, INSTALL_PROMPT_GRACE_MS } = loadModule();

    window.dispatchEvent(createPromptEvent('accepted'));

    expect(getInstallPromptSnapshot().promptStatus).toBe('available');

    jest.advanceTimersByTime(INSTALL_PROMPT_GRACE_MS);
    expect(getInstallPromptSnapshot().promptStatus).toBe('available');
  });

  it('adopts an event captured before the service starts', () => {
    window.__eCanteenInstallPrompt = createPromptEvent('accepted');

    const { getInstallPromptSnapshot } = loadModule();

    expect(getInstallPromptSnapshot().promptStatus).toBe('available');
    expect(window.__eCanteenInstallPrompt).toBeUndefined();
  });

  it('reports install as unavailable on browsers without a native prompt', () => {
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value:
        'Mozilla/5.0 (X11; Linux x86_64; rv:120.0) Gecko/20100101 Firefox/120.0',
    });

    try {
      const { getInstallPromptSnapshot } = loadModule();

      expect(getInstallPromptSnapshot().promptStatus).toBe('unavailable');
    } finally {
      Reflect.deleteProperty(navigator, 'userAgent');
    }
  });

  it('returns unavailable when the browser has not offered a prompt', async () => {
    const { promptPWAInstall } = loadModule();

    expect(await promptPWAInstall()).toBe('unavailable');
  });

  it('keeps the prompt available until the browser prompt resolves', async () => {
    const { getInstallPromptSnapshot, promptPWAInstall } = loadModule();
    let resolveChoice!: (value: {
      outcome: 'accepted' | 'dismissed';
      platform: string;
    }) => void;
    const userChoice = new Promise<{
      outcome: 'accepted' | 'dismissed';
      platform: string;
    }>((resolve) => {
      resolveChoice = resolve;
    });
    const event = new Event('beforeinstallprompt') as BeforeInstallPromptEvent;

    Object.assign(event, {
      platforms: ['web'],
      prompt: jest.fn().mockResolvedValue(undefined),
      userChoice,
    });

    window.dispatchEvent(event);

    const result = promptPWAInstall();
    await Promise.resolve();

    expect(getInstallPromptSnapshot().canInstall).toBe(true);

    resolveChoice({ outcome: 'dismissed', platform: 'web' });

    await expect(result).resolves.toBe('dismissed');
    expect(getInstallPromptSnapshot().canInstall).toBe(false);
  });

  it('prompts the browser and marks the app installed after acceptance', async () => {
    const { getInstallPromptSnapshot, promptPWAInstall } = loadModule();
    const event = createPromptEvent('accepted');

    window.dispatchEvent(event);

    expect(await promptPWAInstall()).toBe('accepted');
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(getInstallPromptSnapshot().isInstalled).toBe(true);
    expect(getInstallPromptSnapshot().canInstall).toBe(false);
  });

  it('keeps the prompt available when the browser prompt is dismissed', async () => {
    const { getInstallPromptSnapshot, promptPWAInstall } = loadModule();

    window.dispatchEvent(createPromptEvent('dismissed'));

    expect(await promptPWAInstall()).toBe('dismissed');
    expect(getInstallPromptSnapshot().isInstalled).toBe(false);
    expect(getInstallPromptSnapshot().canInstall).toBe(false);
  });

  it('marks the app installed when the browser fires appinstalled', async () => {
    const { getInstallPromptSnapshot } = loadModule();

    window.dispatchEvent(new Event('appinstalled'));

    expect(getInstallPromptSnapshot().isInstalled).toBe(true);
  });

  it('remembers an installed app across reloads', () => {
    loadModule();

    window.dispatchEvent(new Event('appinstalled'));

    const { getInstallPromptSnapshot } = loadModule();

    expect(getInstallPromptSnapshot().isInstalled).toBe(true);
  });

  it('clears the remembered installation when the browser offers a prompt', () => {
    loadModule();

    window.dispatchEvent(new Event('appinstalled'));
    expect(loadModule().getInstallPromptSnapshot().isInstalled).toBe(true);

    window.dispatchEvent(createPromptEvent('accepted'));

    expect(loadModule().getInstallPromptSnapshot().isInstalled).toBe(false);
  });

  it('reports installable again when the browser offers a prompt after uninstall', () => {
    const { getInstallPromptSnapshot } = loadModule();

    window.dispatchEvent(new Event('appinstalled'));
    expect(getInstallPromptSnapshot().isInstalled).toBe(true);

    window.dispatchEvent(createPromptEvent('accepted'));

    expect(getInstallPromptSnapshot().isInstalled).toBe(false);
    expect(getInstallPromptSnapshot().canInstall).toBe(true);
  });

  it('tracks installed related web apps across focus changes', async () => {
    const getInstalledRelatedApps = jest.fn().mockResolvedValue([
      {
        platform: 'webapp',
        id: `${window.location.origin}/`,
      },
    ]);

    Object.defineProperty(navigator, 'getInstalledRelatedApps', {
      configurable: true,
      value: getInstalledRelatedApps,
    });

    const { getInstallPromptSnapshot } = loadModule();

    await flushAsync();
    expect(getInstallPromptSnapshot().isInstalled).toBe(true);

    getInstalledRelatedApps.mockResolvedValue([]);
    window.dispatchEvent(new Event('focus'));

    await flushAsync();
    expect(getInstallPromptSnapshot().isInstalled).toBe(false);

    Reflect.deleteProperty(navigator, 'getInstalledRelatedApps');
  });
});
