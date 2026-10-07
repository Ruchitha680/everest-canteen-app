import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { haptics, hapticsSupported } from './haptics';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
  },
  notificationAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: {
    Success: 'success',
    Warning: 'warning',
  },
}));

const ORIGINAL_OS = Platform.OS;

function setPlatform(os: typeof Platform.OS): void {
  Object.defineProperty(Platform, 'OS', {
    value: os,
    configurable: true,
    writable: true,
  });
}

describe('haptics', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setPlatform(ORIGINAL_OS);
  });

  afterAll(() => {
    setPlatform(ORIGINAL_OS);
  });

  it('fires a light impact on Android', () => {
    setPlatform('android');

    haptics.light();

    expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
  });

  it('fires a medium impact on Android', () => {
    setPlatform('android');

    haptics.medium();

    expect(Haptics.impactAsync).toHaveBeenCalledWith('medium');
  });

  it('fires notifications on Android', () => {
    setPlatform('android');

    haptics.success();
    haptics.warning();

    expect(Haptics.notificationAsync).toHaveBeenNthCalledWith(1, 'success');
    expect(Haptics.notificationAsync).toHaveBeenNthCalledWith(2, 'warning');
  });

  it('stays silent on Web, where there is no haptic hardware', () => {
    setPlatform('web');

    haptics.light();
    haptics.medium();
    haptics.success();
    haptics.warning();

    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
    expect(hapticsSupported()).toBe(false);
  });

  it('reports support on Android', () => {
    setPlatform('android');

    expect(hapticsSupported()).toBe(true);
  });
});
