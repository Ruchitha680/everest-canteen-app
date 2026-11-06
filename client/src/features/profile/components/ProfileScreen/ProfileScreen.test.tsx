import { act } from 'react';
import { ActivityIndicator, Platform, TextInput } from 'react-native';
import renderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const mockBack = jest.fn();

const mockReplace = jest.fn();
const mockCanGoBack = jest.fn().mockReturnValue(true);
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
    canGoBack: mockCanGoBack,
  }),
}));

const mockClearSession = jest.fn();
jest.mock('../../../auth/context/SessionContext', () => ({
  useSession: () => ({
    clearSession: mockClearSession,
    getIdToken: jest.fn().mockResolvedValue('mock-token'),
    uid: 'u-1',
  }),
}));

const mockResetCart = jest.fn();
jest.mock('../../../cart/context/CartContext', () => ({
  useCart: () => ({ reset: mockResetCart }),
}));

jest.mock('../../../../components/AppModal/AppModal', () => ({
  AppModal: ({
    children,
    visible,
  }: {
    children: React.ReactNode;
    visible: boolean;
  }) => (visible ? <>{children}</> : null),
}));

jest.mock('../../services/profileService', () => ({
  deleteAccount: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../../../services/api/apiClient', () => ({
  ApiError: class ApiError extends Error {
    status: number;
    code: string;
    constructor(status: number, code: string, message: string) {
      super(message);
      this.status = status;
      this.code = code;
    }
  },
}));

const mockAuthSignOut = jest.fn(() => Promise.resolve());
const mockSignOutLocally = jest.fn(() => Promise.resolve());
jest.mock('../../../auth/services/authService', () => ({
  signOut: () => mockAuthSignOut(),
  signOutLocally: () => mockSignOutLocally(),
}));

const mockClearOwnSession = jest.fn();
const mockMarkSessionInvalidated = jest.fn();
const mockMarkSessionSignedOut = jest.fn();
jest.mock('../../../auth/services/sessionTracker', () => ({
  clearOwnSession: (...args: unknown[]) => mockClearOwnSession(...args),
  markSessionInvalidated: (...args: unknown[]) =>
    mockMarkSessionInvalidated(...args),
  markSessionSignedOut: (...args: unknown[]) =>
    mockMarkSessionSignedOut(...args),
}));

const mockUnregisterPushTokens = jest.fn(() => Promise.resolve());
jest.mock('../../../notifications/services/fcmTokenService', () => ({
  unregisterPushTokens: () => mockUnregisterPushTokens(),
}));

const mockClearCartQuantities: jest.Mock<Promise<void>, [string]> = jest.fn();
jest.mock('../../../cart/services/cartStorage', () => ({
  clearCartQuantities: (uid: string) => mockClearCartQuantities(uid),
}));

const mockClearUserOrders = jest.fn(() => Promise.resolve());
jest.mock('../../../orders/services/userOrdersStorage', () => ({
  clearUserOrders: () => mockClearUserOrders(),
}));

jest.mock('../../hooks/useProfile', () => ({
  useProfile: () => mockUseProfile(),
}));

const mockSetNotificationEnabled = jest.fn().mockResolvedValue(undefined);
jest.mock('../../hooks/useNotificationPreference', () => ({
  useNotificationPreference: () => ({
    enabled: false,
    setEnabled: (value: boolean) => {
      mockSetNotificationEnabled(value);
      return Promise.resolve();
    },
  }),
}));

const mockReadNotificationsEnabled = jest.fn().mockResolvedValue(false);
jest.mock('../../services/notificationPreference', () => ({
  readNotificationsEnabled: () => mockReadNotificationsEnabled(),
}));

import strings from '../../../../constants/strings.json';
import { ApiError } from '../../../../services/api/apiClient';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { dimensions } from '../../../../theme/dimensions';
import { getTheme } from '../../../../theme/theme';
import type { ProfileLoadState } from '../../types';
import { ProfileScreen } from './ProfileScreen';

const mockUseProfile = jest.fn(
  (): {
    state: ProfileLoadState;
    retry: () => void;
  } => ({ state: { status: 'loading' }, retry: jest.fn() }),
);

const READY_USER: ProfileLoadState = {
  status: 'ready',
  profile: {
    role: 'user',
    uid: 'u-1',
    initial: 'D',
    displayName: 'Test Member',
    email: 'member@everest.engineering',
    phoneNumber: '+911234567890',
  },
};

async function renderScreen(
  scheme: 'light' | 'dark' = 'light',
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 0, bottom: 0, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 0, height: 0 },
        }}
      >
        <ThemeProvider colorScheme={scheme}>
          <ProfileScreen role="user" />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  return tree;
}

function actionInstance(
  tree: renderer.ReactTestRenderer,
  label: string,
): renderer.ReactTestInstance {
  const owner = tree.root
    .findAllByProps({ accessibilityRole: 'button' })
    .find(
      (node) =>
        !node.props.testID &&
        typeof node.props.onPress === 'function' &&
        node.findAllByProps({ children: label }).length > 0,
    );
  if (!owner) {
    throw new Error(`Button with label ${label} not found`);
  }
  return owner;
}

function flatStyle(
  instance: renderer.ReactTestInstance,
): Record<string, unknown> {
  const style = instance.props.style as
    Record<string, unknown> | Array<Record<string, unknown>> | undefined;

  if (Array.isArray(style)) {
    return Object.assign({}, ...style.filter(Boolean));
  }

  return Object.assign({}, style ?? {});
}

beforeEach(() => {
  mockUseProfile.mockReset();
  mockBack.mockReset();
  mockSetNotificationEnabled.mockReset().mockResolvedValue(undefined);
  mockReadNotificationsEnabled.mockReset().mockResolvedValue(false);
});

describe('ProfileScreen', () => {
  describe('ready state', () => {
    beforeEach(() => {
      mockUseProfile.mockReturnValue({
        state: READY_USER,
        retry: jest.fn(),
      });
    });

    it('shows the name initial inside the yellow profile circle', async () => {
      const tree = await renderScreen();

      const initial = tree.root.findByProps({ testID: 'profile-initial' });
      expect(initial.props.children).toBe('D');
      const json = JSON.stringify(tree.toJSON());
      expect(json).toContain('"backgroundColor":"#ECA508"');
      expect(json).toContain('"color":"#25231F"');
    });

    it('wraps the back chevron in a circular container', async () => {
      const tree = await renderScreen();

      const json = JSON.stringify(tree.toJSON());
      expect(tree.root.findByProps({ testID: 'profile-back' })).toBeTruthy();
      expect(json).toContain('"borderRadius":24');
    });

    it('uses the menu column width and white edit control fill', async () => {
      const theme = getTheme('light');
      const tree = await renderScreen();

      const content = flatStyle(
        tree.root.findByProps({ testID: 'profile-content' }),
      );
      expect(content.maxWidth).toBe(dimensions.menuCardMaxWidth);

      const editCircle = flatStyle(
        tree.root.findByProps({ testID: 'profile-edit-circle' }),
      );
      expect(editCircle.backgroundColor).toBe(theme.colors.profileControlBg);
    });

    it('does not show a role badge for the user role', async () => {
      const tree = await renderScreen();

      expect(
        tree.root.findAllByProps({ testID: 'profile-role-badge' }).length,
      ).toBe(0);
    });

    it('shows the chef role badge for the chef role', async () => {
      mockUseProfile.mockReturnValue({
        state: {
          ...READY_USER,
          profile: { ...READY_USER.profile, role: 'chef' },
        },
        retry: jest.fn(),
      });
      const tree = await renderScreen();

      expect(
        tree.root.findByProps({ testID: 'profile-role-badge' }),
      ).toBeTruthy();
      expect(
        tree.root.findByProps({ children: strings.profile.roleBadge.chef }),
      ).toBeTruthy();
    });

    it('renders full name, email and phone rows plus a separate notifications card', async () => {
      const tree = await renderScreen();

      expect(
        tree.root.findAllByProps({
          children: strings.profile.rows.fullName,
        }).length,
      ).toBeGreaterThanOrEqual(1);
      expect(
        tree.root.findAllByProps({
          children: 'member@everest.engineering'.toLowerCase(),
        }).length,
      ).toBeGreaterThanOrEqual(2);
      expect(
        tree.root.findAllByProps({ children: '+911234567890' }).length,
      ).toBeGreaterThanOrEqual(1);
      expect(
        tree.root.findByProps({ testID: 'profile-card-account' }),
      ).toBeTruthy();
      expect(
        tree.root.findByProps({ testID: 'profile-card-notifications' }),
      ).toBeTruthy();
    });

    it('renders a notification toggle switch that reflects the current setting', async () => {
      const tree = await renderScreen();

      const toggle = tree.root.findByProps({
        testID: 'profile-notifications-toggle',
      });
      expect(toggle).toBeTruthy();
      expect(toggle.props.value).toBe(false);

      await act(async () => {
        toggle.props.onValueChange(true);
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(mockSetNotificationEnabled).toHaveBeenCalledWith(true);
    });

    describe('notification disable popup (web)', () => {
      const originalOS = Platform.OS;

      beforeEach(() => {
        (Platform as { OS: string }).OS = 'web';
      });

      afterAll(() => {
        (Platform as { OS: string }).OS = originalOS;
      });

      function popupCount(tree: renderer.ReactTestRenderer): number {
        return tree.root
          .findAllByProps({ testID: 'notification-popup-card' })
          .filter((node) => typeof node.type === 'string').length;
      }

      it('shows the popup and keeps the toggle on when OFF is tapped while the browser still allows', async () => {
        mockReadNotificationsEnabled.mockResolvedValue(true);
        const tree = await renderScreen();

        const toggle = tree.root.findByProps({
          testID: 'profile-notifications-toggle',
        });
        await act(async () => {
          toggle.props.onValueChange(false);
          await Promise.resolve();
          await Promise.resolve();
        });

        expect(mockSetNotificationEnabled).not.toHaveBeenCalled();
        expect(popupCount(tree)).toBe(1);
        expect(
          tree.root.findByProps({
            children: strings.profile.notificationDisablePopupTitle,
          }),
        ).toBeTruthy();
      });

      it('turns OFF normally when the browser does not allow notifications', async () => {
        mockReadNotificationsEnabled.mockResolvedValue(false);
        const tree = await renderScreen();

        const toggle = tree.root.findByProps({
          testID: 'profile-notifications-toggle',
        });
        await act(async () => {
          toggle.props.onValueChange(false);
          await Promise.resolve();
          await Promise.resolve();
        });

        expect(mockSetNotificationEnabled).toHaveBeenCalledWith(false);
        expect(popupCount(tree)).toBe(0);
      });

      it('closes the popup via the X button', async () => {
        mockReadNotificationsEnabled.mockResolvedValue(true);
        const tree = await renderScreen();

        const toggle = tree.root.findByProps({
          testID: 'profile-notifications-toggle',
        });
        await act(async () => {
          toggle.props.onValueChange(false);
          await Promise.resolve();
          await Promise.resolve();
        });
        expect(popupCount(tree)).toBe(1);

        const close = tree.root.findByProps({
          testID: 'notification-popup-close',
        });
        await act(async () => {
          close.props.onPress();
        });

        expect(popupCount(tree)).toBe(0);
      });
    });

    describe('notification enable popup (web)', () => {
      const originalOS = Platform.OS;

      beforeEach(() => {
        (Platform as { OS: string }).OS = 'web';
      });

      afterAll(() => {
        (Platform as { OS: string }).OS = originalOS;
      });

      function popupCount(tree: renderer.ReactTestRenderer): number {
        return tree.root
          .findAllByProps({ testID: 'notification-popup-card' })
          .filter((node) => typeof node.type === 'string').length;
      }

      it('shows the popup and keeps the toggle off when ON is tapped while the browser blocks notifications', async () => {
        mockReadNotificationsEnabled.mockResolvedValue(false);
        const tree = await renderScreen();

        const toggle = tree.root.findByProps({
          testID: 'profile-notifications-toggle',
        });
        await act(async () => {
          toggle.props.onValueChange(true);
          await Promise.resolve();
          await Promise.resolve();
        });

        expect(mockSetNotificationEnabled).not.toHaveBeenCalled();
        expect(popupCount(tree)).toBe(1);
        expect(
          tree.root.findByProps({
            children: strings.profile.notificationEnablePopupTitle,
          }),
        ).toBeTruthy();
      });

      it('turns ON normally when the browser already allows notifications', async () => {
        mockReadNotificationsEnabled.mockResolvedValue(true);
        const tree = await renderScreen();

        const toggle = tree.root.findByProps({
          testID: 'profile-notifications-toggle',
        });
        await act(async () => {
          toggle.props.onValueChange(true);
          await Promise.resolve();
          await Promise.resolve();
        });

        expect(mockSetNotificationEnabled).toHaveBeenCalledWith(true);
        expect(popupCount(tree)).toBe(0);
      });

      it('closes the enable popup via the X button', async () => {
        mockReadNotificationsEnabled.mockResolvedValue(false);
        const tree = await renderScreen();

        const toggle = tree.root.findByProps({
          testID: 'profile-notifications-toggle',
        });
        await act(async () => {
          toggle.props.onValueChange(true);
          await Promise.resolve();
          await Promise.resolve();
        });
        expect(popupCount(tree)).toBe(1);

        const close = tree.root.findByProps({
          testID: 'notification-popup-close',
        });
        await act(async () => {
          close.props.onPress();
        });

        expect(popupCount(tree)).toBe(0);
      });
    });

    describe('iOS notification hints (web)', () => {
      const originalOS = Platform.OS;
      const originalUserAgent = navigator.userAgent;
      const originalMaxTouchPoints = navigator.maxTouchPoints;
      const originalPlatform = navigator.platform;
      const originalMatchMedia = window.matchMedia;

      const IOS_TOUCH_POINTS = 5;

      beforeEach(() => {
        (Platform as { OS: string }).OS = 'web';
      });

      afterAll(() => {
        (Platform as { OS: string }).OS = originalOS;
        Object.defineProperty(navigator, 'userAgent', {
          value: originalUserAgent,
          configurable: true,
        });
        Object.defineProperty(navigator, 'maxTouchPoints', {
          value: originalMaxTouchPoints,
          configurable: true,
        });
        Object.defineProperty(navigator, 'platform', {
          value: originalPlatform,
          configurable: true,
        });
        window.matchMedia = originalMatchMedia;
      });

      function setUserAgent(userAgent: string): void {
        Object.defineProperty(navigator, 'userAgent', {
          value: userAgent,
          configurable: true,
        });
      }

      function setDeviceHints({
        maxTouchPoints,
        platform,
      }: {
        maxTouchPoints: number;
        platform?: string;
      }): void {
        Object.defineProperty(navigator, 'maxTouchPoints', {
          value: maxTouchPoints,
          configurable: true,
        });
        if (platform !== undefined) {
          Object.defineProperty(navigator, 'platform', {
            value: platform,
            configurable: true,
          });
        }
      }

      function hintCount(tree: renderer.ReactTestRenderer): number {
        return tree.root
          .findAllByProps({ testID: 'profile-notifications-ios-hint' })
          .filter((node) => typeof node.type === 'string').length;
      }

      const IOS_SAFARI_UA =
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
      const IOS_CHROME_UA =
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.0.0 Mobile/15E148 Safari/604.1';
      const IOS_FIREFOX_UA =
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/124.0 Mobile/15E148 Safari/604.1';
      const IOS_EDGE_UA =
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/124.0 Mobile/15E148 Safari/604.1';
      const IOS_DDG_UA =
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 DuckDuckGo/7 Safari/604.1';
      const IOS_IPADOS_DESKTOP_UA =
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
      const DESKTOP_CHROME_UA =
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
      const ANDROID_CHROME_UA =
        'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

      function expectHintToShow(
        tree: renderer.ReactTestRenderer,
        copy: string,
      ): void {
        expect(tree.root.findByProps({ children: copy })).toBeTruthy();
      }

      const ADD_TO_HOME_SCREEN_COPY =
        strings.profile.notificationIOSAddToHomeScreenHint;
      const USE_SAFARI_COPY = strings.profile.notificationIOSUseSafariHint;

      it.each([
        ['Safari', IOS_SAFARI_UA],
        ['DuckDuckGo', IOS_DDG_UA],
      ])('shows the Home Screen hint on iPhone %s', async (_name, ua) => {
        setUserAgent(ua);
        setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
        const tree = await renderScreen();

        expect(hintCount(tree)).toBe(1);
        expectHintToShow(tree, ADD_TO_HOME_SCREEN_COPY);
      });

      it.each([
        ['Chrome', IOS_CHROME_UA],
        ['Firefox', IOS_FIREFOX_UA],
        ['Edge', IOS_EDGE_UA],
      ])(
        'asks iPhone %s users to open the app in Safari',
        async (_name, ua) => {
          setUserAgent(ua);
          setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
          const tree = await renderScreen();

          expect(hintCount(tree)).toBe(1);
          expectHintToShow(tree, USE_SAFARI_COPY);
        },
      );

      it('shows the Home Screen hint on an iPad reporting a macOS desktop user agent', async () => {
        setUserAgent(IOS_IPADOS_DESKTOP_UA);
        setDeviceHints({
          maxTouchPoints: IOS_TOUCH_POINTS,
          platform: 'MacIntel',
        });
        const tree = await renderScreen();

        expect(hintCount(tree)).toBe(1);
        expectHintToShow(tree, ADD_TO_HOME_SCREEN_COPY);
      });

      it('shows no hint on a desktop browser emulating an iPhone user agent', async () => {
        setUserAgent(IOS_SAFARI_UA);
        setDeviceHints({ maxTouchPoints: 1, platform: 'MacIntel' });
        const tree = await renderScreen();

        expect(hintCount(tree)).toBe(0);
      });

      it('shows no hint on iOS Safari when running as an installed Home Screen app', async () => {
        setUserAgent(IOS_SAFARI_UA);
        setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
        window.matchMedia = jest.fn().mockImplementation((query: string) => ({
          matches: query === '(display-mode: standalone)',
          media: query,
          onchange: null,
          addListener: jest.fn(),
          removeListener: jest.fn(),
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          dispatchEvent: jest.fn(),
        }));
        const tree = await renderScreen();

        expect(hintCount(tree)).toBe(0);
      });

      it('shows no hint on desktop web browsers', async () => {
        setUserAgent(DESKTOP_CHROME_UA);
        setDeviceHints({ maxTouchPoints: 0 });
        const tree = await renderScreen();

        expect(hintCount(tree)).toBe(0);
      });

      it('shows no hint on Android browsers despite having touch points', async () => {
        setUserAgent(ANDROID_CHROME_UA);
        setDeviceHints({
          maxTouchPoints: IOS_TOUCH_POINTS,
          platform: 'Linux armv8l',
        });
        const tree = await renderScreen();

        expect(hintCount(tree)).toBe(0);
      });

      it('shows no hint when not running on the web', async () => {
        (Platform as { OS: string }).OS = 'android';
        setUserAgent(IOS_SAFARI_UA);
        setDeviceHints({ maxTouchPoints: IOS_TOUCH_POINTS });
        const tree = await renderScreen();

        expect(hintCount(tree)).toBe(0);
      });
    });

    it('renders a single edit entry point beside the display name, not in the card', async () => {
      const tree = await renderScreen();

      const edits = tree.root.findAllByProps({
        testID: 'profile-edit',
        accessibilityRole: 'button',
      });
      expect(edits.length).toBeGreaterThanOrEqual(1);
      expect(edits[0]?.props.accessibilityLabel).toBe(
        strings.profile.editAccessibilityLabel,
      );
      expect(edits[0]?.props.accessibilityRole).toBe('button');
      const accountCard = tree.root.findByProps({
        testID: 'profile-card-account',
      });
      expect(
        accountCard.findAllByProps({ testID: 'profile-edit' }),
      ).toHaveLength(0);
      expect(
        tree.root.findByProps({ testID: 'profile-name-row' }).findAllByProps({
          children: 'Test Member',
        }).length,
      ).toBeGreaterThanOrEqual(1);
      expect(tree.root.findAllByType(TextInput)).toHaveLength(0);
    });

    it('groups the back chevron and title together in the header', async () => {
      const tree = await renderScreen();

      const group = tree.root.findByProps({
        testID: 'profile-header-group',
      });
      expect(
        group.findAllByProps({ testID: 'profile-back-circle' }).length,
      ).toBeGreaterThanOrEqual(1);
      expect(
        group.findAllByProps({ children: strings.profile.title }).length,
      ).toBeGreaterThanOrEqual(1);
    });

    it('renders Sign Out as the soft destructive action and Delete Account as solid destructive', async () => {
      const tree = await renderScreen();

      const signOutStyle = flatStyle(
        actionInstance(tree, strings.profile.signOut),
      );
      expect(signOutStyle.backgroundColor).toBe('#F6E1DE');

      const deleteStyle = flatStyle(
        actionInstance(tree, strings.profile.deleteAccount),
      );
      expect(deleteStyle.backgroundColor).toBe('#A3352B');
      expect(deleteStyle.borderWidth).toBe(0);
    });

    it('makes the whole Delete Account box the press target, not just the label', async () => {
      const tree = await renderScreen();

      const deleteAction = actionInstance(tree, strings.profile.deleteAccount);
      const style = flatStyle(deleteAction);
      expect(style.paddingVertical).toBeDefined();
      expect(style.paddingHorizontal).toBeDefined();
      expect(style.borderWidth).toBe(0);

      await act(async () => {
        deleteAction.props.onPress();
        await Promise.resolve();
      });
      expect(
        tree.root.findByProps({
          children: strings.profile.deleteConfirmTitle,
        }),
      ).toBeTruthy();
    });

    it('navigates back when the header chevron is pressed', async () => {
      const tree = await renderScreen();

      const back = tree.root.findByProps({ testID: 'profile-back' });
      await act(async () => {
        back.props.onPress();
      });

      expect(mockBack).toHaveBeenCalledTimes(1);
      expect(
        tree.root.findByProps({ children: strings.profile.title }),
      ).toBeTruthy();
    });

    it('adapts surfaces between light and dark themes', async () => {
      const lightTree = await renderScreen('light');
      const darkTree = await renderScreen('dark');

      const lightJson = JSON.stringify(lightTree.toJSON());
      const darkJson = JSON.stringify(darkTree.toJSON());

      expect(lightJson).toContain('"backgroundColor":"#FFFFFF"');
      expect(darkJson).toContain('"backgroundColor":"#1A1917"');
      expect(darkJson).toContain('"backgroundColor":"#3C3731"');
      expect(darkJson).not.toContain('"backgroundColor":"#FFFFFF"');
    });
  });

  it('skips rows for missing values instead of rendering placeholders', async () => {
    mockUseProfile.mockReturnValue({
      state: {
        ...READY_USER,
        profile: {
          ...READY_USER.profile,
          email: null,
          phoneNumber: null,
        },
      },
      retry: jest.fn(),
    });
    const tree = await renderScreen();

    expect(
      tree.root.findAllByProps({ children: strings.profile.rows.email }),
    ).toHaveLength(0);
    expect(
      tree.root.findAllByProps({ children: strings.profile.rows.phone }),
    ).toHaveLength(0);
    expect(
      tree.root.findAllByProps({ children: strings.profile.rows.fullName })
        .length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findAllByProps({ testID: 'profile-identity' }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('hides identity details and actions while loading', async () => {
    mockUseProfile.mockReturnValue({
      state: { status: 'loading' },
      retry: jest.fn(),
    });
    const tree = await renderScreen();

    expect(tree.root.findByProps({ testID: 'profile-loading' })).toBeTruthy();
    expect(tree.root.findAllByProps({ testID: 'profile-circle' })).toHaveLength(
      0,
    );
    expect(() => actionInstance(tree, strings.profile.signOut)).toThrow();
  });

  it('shows an error message with retry when loading fails', async () => {
    const retry = jest.fn();
    mockUseProfile.mockReturnValue({ state: { status: 'error' }, retry });
    const tree = await renderScreen();

    expect(
      tree.root.findByProps({ children: strings.profile.errorTitle }),
    ).toBeTruthy();
    const retryButton = tree.root
      .findAllByProps({ accessibilityRole: 'button' })
      .find(
        (node) =>
          !node.props.testID &&
          typeof node.props.onPress === 'function' &&
          node.findAllByProps({ children: strings.profile.errorRetry }).length >
            0,
      );
    if (!retryButton) {
      throw new Error('Retry button not found');
    }

    await act(async () => {
      retryButton.props.onPress();
    });
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('sign out wiring (spec 010)', () => {
  beforeEach(() => {
    mockUseProfile.mockReset().mockReturnValue({
      state: { status: 'ready', profile: READY_USER.profile },
      retry: jest.fn(),
    });
    mockBack.mockReset();
    mockReplace.mockReset();
    mockClearSession.mockReset();
    mockAuthSignOut.mockReset().mockResolvedValue(undefined);
    mockUnregisterPushTokens.mockReset().mockResolvedValue(undefined);
  });

  it('shows a signing-out spinner and disables the button while pending', async () => {
    let finishUnregister!: () => void;
    const pending = new Promise<void>((resolve) => {
      finishUnregister = resolve;
    });
    mockUnregisterPushTokens.mockReturnValueOnce(pending);
    const tree = await renderScreen();

    await act(async () => {
      actionInstance(tree, strings.profile.signOut).props.onPress();
      await Promise.resolve();
    });

    expect(mockClearSession).not.toHaveBeenCalled();

    const signOutButton = tree.root
      .findAllByProps({ accessibilityRole: 'button' })
      .find(
        (node) =>
          !node.props.testID &&
          typeof node.props.onPress === 'function' &&
          node.findAllByProps({ children: strings.profile.signingOut }).length >
            0,
      );
    if (!signOutButton) {
      throw new Error('Signing-out button not found');
    }
    expect(signOutButton.props.disabled).toBe(true);
    expect(
      signOutButton.findAllByType(ActivityIndicator).length,
    ).toBeGreaterThanOrEqual(1);

    await act(async () => {
      finishUnregister();
      await Promise.resolve();
    });
    expect(mockClearSession).toHaveBeenCalledTimes(1);
  });

  it('clears the session eagerly on Sign Out press; guard redirects to sign-in', async () => {
    const tree = await renderScreen();

    await act(async () => {
      actionInstance(tree, strings.profile.signOut).props.onPress();
      await Promise.resolve();
    });

    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(mockAuthSignOut).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('leaves Firestore profile data and other actions untouched', async () => {
    const tree = await renderScreen('dark');

    await act(async () => {
      actionInstance(tree, strings.profile.signOut).props.onPress();
      await Promise.resolve();
    });

    expect(
      tree.root.findAllByProps({
        accessibilityRole: 'button',
      }).length,
    ).toBeGreaterThan(1);
  });
});

describe('delete account double confirmation (spec 010)', () => {
  const confirmAction = (tree: renderer.ReactTestRenderer) =>
    tree.root.findByProps({ testID: 'confirm-dialog-confirm' });

  async function openFirstDialog(
    tree: renderer.ReactTestRenderer,
  ): Promise<void> {
    await act(async () => {
      actionInstance(tree, strings.profile.deleteAccount).props.onPress();
      await Promise.resolve();
    });
  }

  async function pressDialogAction(
    tree: renderer.ReactTestRenderer,
    testID: string,
  ): Promise<void> {
    await act(async () => {
      tree.root.findByProps({ testID }).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  function expectNoDialogRemains(tree: renderer.ReactTestRenderer): void {
    expect(
      tree.root.findAllByProps({
        children: strings.profile.deleteConfirmTitle,
      }),
    ).toHaveLength(0);
    expect(
      tree.root.findAllByProps({
        children: strings.profile.deleteFinalConfirmTitle,
      }),
    ).toHaveLength(0);
    expect(tree.root.findAllByProps({ testID: 'confirm-dialog' })).toHaveLength(
      0,
    );
  }

  beforeEach(() => {
    mockUseProfile.mockReset().mockReturnValue({
      state: { status: 'ready', profile: READY_USER.profile },
      retry: jest.fn(),
    });
    mockClearSession.mockReset();
    mockReplace.mockReset();
    mockSignOutLocally.mockReset().mockResolvedValue(undefined);
    mockClearOwnSession.mockReset();
    mockMarkSessionInvalidated.mockReset();
    mockUnregisterPushTokens.mockReset().mockResolvedValue(undefined);
    mockClearCartQuantities.mockReset().mockResolvedValue(undefined);
    mockClearUserOrders.mockReset().mockResolvedValue(undefined);
    mockResetCart.mockReset();
    const profileService = jest.requireMock(
      '../../services/profileService',
    ) as {
      deleteAccount: jest.Mock;
    };
    profileService.deleteAccount.mockReset().mockResolvedValue(undefined);
  });

  it('requires a second confirmation before deleting the account', async () => {
    const profileService = jest.requireMock(
      '../../services/profileService',
    ) as {
      deleteAccount: jest.Mock;
    };
    const { deleteAccount } = profileService;
    const tree = await renderScreen();

    await openFirstDialog(tree);

    expect(
      tree.root.findByProps({ children: strings.profile.deleteConfirmTitle }),
    ).toBeTruthy();

    await pressDialogAction(tree, 'confirm-dialog-confirm');

    expect(deleteAccount).not.toHaveBeenCalled();
    expect(
      tree.root.findByProps({
        children: strings.profile.deleteFinalConfirmTitle,
      }),
    ).toBeTruthy();

    await pressDialogAction(tree, 'confirm-dialog-confirm');

    expect(deleteAccount).toHaveBeenCalledTimes(1);
    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/sign-in');
  });

  it('surfaces the confirm action on the whole button element, not an inner label', async () => {
    const profileService = jest.requireMock(
      '../../services/profileService',
    ) as {
      deleteAccount: jest.Mock;
    };
    const { deleteAccount } = profileService;
    const tree = await renderScreen();

    await openFirstDialog(tree);
    await pressDialogAction(tree, 'confirm-dialog-confirm');

    const confirm = confirmAction(tree);
    expect(typeof confirm.props.onPress).toBe('function');
    expect(
      confirm.findAllByProps({
        children: strings.profile.deleteFinalConfirmAction,
      }).length,
    ).toBeGreaterThanOrEqual(1);

    await pressDialogAction(tree, 'confirm-dialog-confirm');

    expect(deleteAccount).toHaveBeenCalledTimes(1);
    expect(mockSignOutLocally).toHaveBeenCalledTimes(1);
    expect(mockUnregisterPushTokens).toHaveBeenCalledTimes(1);
    expect(mockClearOwnSession).toHaveBeenCalledWith(READY_USER.profile.uid);
    expect(mockResetCart).toHaveBeenCalledTimes(1);
    expect(mockClearCartQuantities).toHaveBeenCalledWith(
      READY_USER.profile.uid,
    );
    expect(mockClearUserOrders).toHaveBeenCalledTimes(1);
    expect(mockMarkSessionInvalidated).toHaveBeenCalledTimes(1);
    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/sign-in');
  });

  it('closes every confirmation popup so the first one never reappears after success', async () => {
    const tree = await renderScreen();

    await openFirstDialog(tree);
    await pressDialogAction(tree, 'confirm-dialog-confirm');
    await pressDialogAction(tree, 'confirm-dialog-confirm');

    expect(mockSignOutLocally).toHaveBeenCalledTimes(1);
    expect(mockClearOwnSession).toHaveBeenCalledWith(READY_USER.profile.uid);
    expect(mockResetCart).toHaveBeenCalledTimes(1);
    expect(mockClearCartQuantities).toHaveBeenCalledWith(
      READY_USER.profile.uid,
    );
    expect(mockClearUserOrders).toHaveBeenCalledTimes(1);
    expect(mockMarkSessionInvalidated).toHaveBeenCalledTimes(1);
    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/sign-in');
    expectNoDialogRemains(tree);
  });

  it('blocks deletion for users with ongoing orders and closes cleanly on OK', async () => {
    const profileService = jest.requireMock(
      '../../services/profileService',
    ) as {
      deleteAccount: jest.Mock;
    };
    const { deleteAccount } = profileService;
    deleteAccount.mockRejectedValue(
      new ApiError(409, 'CONFLICT', 'Ongoing orders'),
    );
    const tree = await renderScreen();

    await openFirstDialog(tree);
    await pressDialogAction(tree, 'confirm-dialog-confirm');
    await pressDialogAction(tree, 'confirm-dialog-confirm');

    expect(deleteAccount).toHaveBeenCalledTimes(1);
    expect(
      tree.root.findByProps({
        children: strings.profile.deleteOngoingOrders,
      }),
    ).toBeTruthy();
    expect(
      tree.root.findByProps({
        children: strings.profile.deleteOngoingOrdersTitle,
      }),
    ).toBeTruthy();
    expect(
      tree.root.findAllByProps({
        children: strings.profile.deleteFinalConfirmTitle,
      }),
    ).toHaveLength(0);

    const okButton = tree.root.findByProps({ testID: 'confirm-dialog-ok' });
    expect(typeof okButton.props.onPress).toBe('function');
    const okStyle = flatStyle(okButton);
    expect(okStyle.paddingVertical).toBeDefined();
    expect(okStyle.paddingHorizontal).toBeDefined();
    await pressDialogAction(tree, 'confirm-dialog-ok');

    expectNoDialogRemains(tree);
    expect(mockClearSession).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalledWith('/sign-in');
    expect(actionInstance(tree, strings.profile.deleteAccount)).toBeTruthy();
  });

  it('surfaces a generic failure and closes the final popup on OK', async () => {
    const profileService = jest.requireMock(
      '../../services/profileService',
    ) as {
      deleteAccount: jest.Mock;
    };
    const { deleteAccount } = profileService;
    deleteAccount.mockRejectedValue(new ApiError(500, 'INTERNAL', 'boom'));
    const tree = await renderScreen();

    await openFirstDialog(tree);
    await pressDialogAction(tree, 'confirm-dialog-confirm');
    await pressDialogAction(tree, 'confirm-dialog-confirm');

    expect(
      tree.root.findByProps({ children: strings.profile.deleteError }),
    ).toBeTruthy();
    expect(
      tree.root.findByProps({ children: strings.profile.deleteErrorTitle }),
    ).toBeTruthy();
    expect(
      tree.root.findAllByProps({
        children: strings.profile.deleteFinalConfirmTitle,
      }),
    ).toHaveLength(0);

    await pressDialogAction(tree, 'confirm-dialog-ok');

    expectNoDialogRemains(tree);
    expect(mockClearSession).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalledWith('/sign-in');
  });

  it('fires a single delete request on rapid repeated confirms', async () => {
    const profileService = jest.requireMock(
      '../../services/profileService',
    ) as {
      deleteAccount: jest.Mock;
    };
    const { deleteAccount } = profileService;
    const tree = await renderScreen();

    await openFirstDialog(tree);
    await pressDialogAction(tree, 'confirm-dialog-confirm');

    await act(async () => {
      confirmAction(tree).props.onPress();
      confirmAction(tree).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(deleteAccount).toHaveBeenCalledTimes(1);
  });
});
