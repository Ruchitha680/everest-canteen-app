import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import {
  isFirefoxWeb,
  isIOSSafariWeb,
  isIOSWeb,
  isSafariDesktopWeb,
  isStandalonePWA,
} from '../../../utils/browserDetection';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt: () => Promise<void>;
}

export type InstallPromptStatus = 'checking' | 'available' | 'unavailable';

export interface InstallPromptSnapshot {
  canInstall: boolean;
  isInstalled: boolean;
  isFirefox: boolean;
  isIOS: boolean;
  isIOSSafari: boolean;
  isSafariDesktop: boolean;
  isWeb: boolean;
  promptStatus: InstallPromptStatus;
  siteUrl: string;
}

export type InstallPromptOutcome = 'accepted' | 'dismissed' | 'unavailable';

declare global {
  interface Window {
    __eCanteenInstallPrompt?: BeforeInstallPromptEvent;
  }
}

type Listener = () => void;

interface InstalledRelatedApp {
  id?: string;
  platform: string;
  url?: string;
}

interface NavigatorWithInstalledRelatedApps {
  getInstalledRelatedApps?: () => Promise<InstalledRelatedApp[]>;
}

const HIDDEN_KEY_PREFIX = 'install.prompt-hidden.v1.';
const INSTALLED_KEY = 'install.installed.v1';
const APPINSTALLED_GRACE_MS = 5000;

export const INSTALL_PROMPT_GRACE_MS = 2000;

function readInstalledFromStorage(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    return window.localStorage.getItem(INSTALLED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeInstalledToStorage(value: boolean): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    if (value) {
      window.localStorage.setItem(INSTALLED_KEY, '1');
    } else {
      window.localStorage.removeItem(INSTALLED_KEY);
    }
  } catch {
    // Storage is optional; in-memory state still reflects the session.
  }
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = readInstalledFromStorage();
let installedAt = 0;
let initialized = false;
let installedCheckInFlight = false;
let promptInFlight = false;
let promptStatus: InstallPromptStatus = initialPromptStatus();
let availabilityTimer: ReturnType<typeof setTimeout> | null = null;
let snapshot: InstallPromptSnapshot = buildSnapshot();

const listeners = new Set<Listener>();

function initialPromptStatus(): InstallPromptStatus {
  const hasWindow = typeof window !== 'undefined';
  const isWeb = Platform.OS === 'web' && hasWindow;

  if (!isWeb) {
    return 'unavailable';
  }

  return isIOSWeb() || isFirefoxWeb() || isSafariDesktopWeb()
    ? 'unavailable'
    : 'checking';
}

/**
 * React Native aliases `global.window = global`, so `typeof window` is defined
 * on native even though there is no `window.location`. Every DOM read below
 * must therefore be guarded by the platform check, not just by `window`.
 */
function hasBrowserLocation(): boolean {
  return (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    typeof window.location !== 'undefined'
  );
}

function buildSnapshot(): InstallPromptSnapshot {
  const hasWindow = typeof window !== 'undefined';
  const isWeb = Platform.OS === 'web' && hasWindow;
  const isIOS = isWeb && isIOSWeb();

  return {
    canInstall: deferredPrompt !== null,
    isInstalled: installed || (isWeb && isStandalonePWA()),
    isFirefox: isWeb && isFirefoxWeb(),
    isIOS,
    isIOSSafari: isIOS && isIOSSafariWeb(),
    isSafariDesktop: isWeb && isSafariDesktopWeb(),
    isWeb,
    promptStatus,
    siteUrl: hasBrowserLocation() ? window.location.host : '',
  };
}

function refresh(): void {
  snapshot = buildSnapshot();
  listeners.forEach((listener) => listener());
}

function clearAvailabilityTimer(): void {
  if (availabilityTimer !== null) {
    clearTimeout(availabilityTimer);
    availabilityTimer = null;
  }
}

function markUnavailableIfStillChecking(): void {
  availabilityTimer = null;

  if (promptStatus === 'checking' && deferredPrompt === null) {
    promptStatus = 'unavailable';
    refresh();
  }
}

function scheduleAvailabilityCheck(): void {
  if (
    promptStatus !== 'checking' ||
    availabilityTimer !== null ||
    typeof window === 'undefined'
  ) {
    return;
  }

  const start = () => {
    clearAvailabilityTimer();
    const timer = setTimeout(
      markUnavailableIfStillChecking,
      INSTALL_PROMPT_GRACE_MS,
    );
    const unrefable = timer as unknown as { unref?: () => void };
    unrefable.unref?.();
    availabilityTimer = timer;
  };

  if (typeof document === 'undefined' || document.readyState !== 'loading') {
    start();
    return;
  }

  window.addEventListener('load', start, { once: true });
}

function adoptEarlyInstallPrompt(): void {
  if (typeof window === 'undefined') {
    return;
  }

  const earlyEvent = window.__eCanteenInstallPrompt;

  if (!earlyEvent || deferredPrompt !== null) {
    return;
  }

  delete window.__eCanteenInstallPrompt;
  handleBeforeInstallPrompt(earlyEvent);
}

function expectedRelatedAppId(): string {
  if (!hasBrowserLocation()) {
    return '/';
  }
  return `${window.location.origin}/`;
}

async function detectRelatedAppInstalled(): Promise<boolean | null> {
  if (typeof navigator === 'undefined') {
    return null;
  }

  const relatedNavigator = navigator as Navigator &
    NavigatorWithInstalledRelatedApps;
  const getRelatedApps = relatedNavigator.getInstalledRelatedApps;

  if (typeof getRelatedApps !== 'function') {
    return null;
  }

  try {
    const apps = await getRelatedApps.call(navigator);
    const expectedId = expectedRelatedAppId();

    return apps.some(
      (app) => app.platform === 'webapp' && app.id === expectedId,
    );
  } catch {
    return null;
  }
}

async function refreshInstalledState(): Promise<void> {
  if (installedCheckInFlight) {
    return;
  }

  installedCheckInFlight = true;

  try {
    const standalone = isStandalonePWA();
    const related = standalone ? null : await detectRelatedAppInstalled();
    const withinInstallGrace =
      installed && Date.now() - installedAt < APPINSTALLED_GRACE_MS;
    const nextInstalled = standalone || related === true || withinInstallGrace;

    if (installed !== nextInstalled) {
      installed = nextInstalled;
      if (installed) {
        deferredPrompt = null;
        promptStatus = 'unavailable';
        clearAvailabilityTimer();
      }
      writeInstalledToStorage(installed);
      refresh();
    }
  } finally {
    installedCheckInFlight = false;
  }
}

function handleBeforeInstallPrompt(event: Event): void {
  event.preventDefault();
  deferredPrompt = event as BeforeInstallPromptEvent;
  installed = false;
  installedAt = 0;
  promptStatus = 'available';
  clearAvailabilityTimer();
  writeInstalledToStorage(false);
  refresh();
}

function handleAppInstalled(): void {
  installed = true;
  installedAt = Date.now();
  deferredPrompt = null;
  promptStatus = 'unavailable';
  clearAvailabilityTimer();
  writeInstalledToStorage(true);
  refresh();
  void refreshInstalledState();
}

function handleDisplayModeChange(): void {
  if (isStandalonePWA()) {
    installed = true;
    installedAt = Date.now();
    deferredPrompt = null;
    promptStatus = 'unavailable';
    clearAvailabilityTimer();
    writeInstalledToStorage(true);
    refresh();
    return;
  }

  void refreshInstalledState();
}

function handlePageVisible(): void {
  if (
    typeof document !== 'undefined' &&
    document.visibilityState !== 'visible'
  ) {
    return;
  }

  void refreshInstalledState();
}

function ensurePwaServiceWorker(): void {
  if (
    Platform.OS !== 'web' ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return;
  }

  try {
    navigator.serviceWorker
      .register('/firebase-messaging-sw-v3.js')
      .catch(() => {});
  } catch {
    // Older browsers can throw synchronously; installability is optional.
  }
}

export function ensureInstallPromptCapture(): void {
  if (initialized || Platform.OS !== 'web' || typeof window === 'undefined') {
    return;
  }

  if (typeof window.addEventListener !== 'function') {
    return;
  }

  initialized = true;
  installed = isStandalonePWA() || readInstalledFromStorage();
  ensurePwaServiceWorker();

  if (installed) {
    promptStatus = 'unavailable';
  }

  adoptEarlyInstallPrompt();

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);
  window.addEventListener('focus', handlePageVisible);
  window.addEventListener('pageshow', handlePageVisible);

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handlePageVisible);
  }

  try {
    const media = window.matchMedia?.('(display-mode: standalone)');
    media?.addEventListener?.('change', handleDisplayModeChange);
  } catch {
    // matchMedia is optional; appinstalled still updates the state.
  }

  scheduleAvailabilityCheck();
  refresh();
  void refreshInstalledState();
}

export function getInstallPromptSnapshot(): InstallPromptSnapshot {
  ensureInstallPromptCapture();
  return snapshot;
}

export function subscribeInstallPrompt(listener: Listener): () => void {
  ensureInstallPromptCapture();
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export async function promptPWAInstall(): Promise<InstallPromptOutcome> {
  ensureInstallPromptCapture();

  const promptEvent = deferredPrompt;
  if (promptEvent === null || promptInFlight) {
    return 'unavailable';
  }

  promptInFlight = true;

  try {
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;

    deferredPrompt = null;
    promptStatus = 'unavailable';
    clearAvailabilityTimer();

    if (choice.outcome === 'accepted') {
      installed = true;
      installedAt = Date.now();
      writeInstalledToStorage(true);
    }

    refresh();
    return choice.outcome;
  } catch {
    deferredPrompt = null;
    promptStatus = 'unavailable';
    clearAvailabilityTimer();
    refresh();
    return 'unavailable';
  } finally {
    promptInFlight = false;
  }
}

function installPromptHiddenKey(uid: string): string {
  return `${HIDDEN_KEY_PREFIX}${encodeURIComponent(uid)}`;
}

export async function isInstallPromptHidden(uid: string): Promise<boolean> {
  const raw = await AsyncStorage.getItem(installPromptHiddenKey(uid)).catch(
    () => null,
  );
  return raw === '1';
}

export async function hideInstallPrompt(uid: string): Promise<void> {
  await AsyncStorage.setItem(installPromptHiddenKey(uid), '1').catch(() => {});
}

if (typeof window !== 'undefined') {
  ensureInstallPromptCapture();
}
