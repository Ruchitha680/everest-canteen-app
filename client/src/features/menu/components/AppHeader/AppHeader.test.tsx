import { act } from 'react';
import { StyleSheet } from 'react-native';
import renderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const mockPush = jest.fn();
const mockPathname = jest.fn(() => '/menu');
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => mockPathname(),
}));

jest.mock('../../../profile/services/profileDisplayCache', () => ({
  peekCachedDisplayName: () => null,
  subscribeProfileDisplay: () => () => {},
}));

const mockUseProfile = jest.fn();
jest.mock('../../../profile/hooks/useProfile', () => ({
  useProfile: () => mockUseProfile(),
}));

import strings from '../../../../constants/strings.json';
import { darkColors, lightColors } from '../../../../theme/colors';
import { dimensions } from '../../../../theme/dimensions';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { spacing } from '../../../../theme/spacing';
import type { Role } from '../../../auth/types';
import { AppHeader } from './AppHeader';

const READY = {
  role: 'user',
  uid: 'u-1',
  initial: 'D',
  displayName: 'Test Member',
  email: 'member@everest.engineering',
  phoneNumber: null,
};

let now = 1_000_000;

async function renderHeader(
  role: Role = 'user',
  overrides: Record<string, unknown> = {},
  colorScheme: 'light' | 'dark' = 'light',
): Promise<renderer.ReactTestRenderer> {
  return renderElement(<AppHeader role={role} {...overrides} />, colorScheme);
}

async function renderElement(
  element: React.ReactElement,
  colorScheme: 'light' | 'dark' = 'light',
): Promise<renderer.ReactTestRenderer> {
  const wrapped = (
    <SafeAreaProvider
      initialMetrics={{
        insets: { top: 0, bottom: 0, left: 0, right: 0 },
        frame: { x: 0, y: 0, width: 0, height: 0 },
      }}
    >
      <ThemeProvider colorScheme={colorScheme}>{element}</ThemeProvider>
    </SafeAreaProvider>
  );
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(wrapped);
  });
  return tree;
}

function avatarStep(
  tree: renderer.ReactTestRenderer,
): renderer.ReactTestInstance {
  return tree.root.findByProps({ testID: 'header-profile-avatar' });
}

beforeEach(() => {
  now = 1_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  mockPush.mockReset();
  mockPathname.mockReset().mockReturnValue('/menu');
  mockUseProfile.mockReset().mockReturnValue({
    state: { status: 'ready', profile: READY },
    retry: jest.fn(),
  });
});

afterAll(() => {
  jest.restoreAllMocks();
});

describe('AppHeader layout', () => {
  it.each([
    ['menu', true, spacing.sm],
    ['menu', false, spacing.sm],
    ['tickets', true, spacing.sm],
    ['tickets', false, spacing.sm],
    ['orders', true, spacing.sm],
    ['orders', false, spacing.sm],
  ] as const)(
    'uses the expected bottom spacing for %s at compact=%s',
    async (activeTab, isCompact, expectedPaddingBottom) => {
      const tree = await renderHeader('user', { activeTab, isCompact });
      const header = tree.root.findByProps({ testID: 'app-header' });

      expect(StyleSheet.flatten(header.props.style).paddingBottom).toBe(
        expectedPaddingBottom,
      );
    },
  );
});

describe('AppHeader service subtitle', () => {
  it('shows the paused subtitle to users while the menu is paused', async () => {
    const tree = await renderHeader('user', { status: 'paused' });

    expect(
      tree.root.findAllByProps({ children: strings.menu.userPausedSubtitle })
        .length,
    ).toBeGreaterThan(0);
  });

  it('keeps the normal user subtitle while the menu is open', async () => {
    const tree = await renderHeader('user', { status: 'open' });

    expect(
      tree.root.findAllByProps({ children: strings.menu.userGreetingSubtitle })
        .length,
    ).toBeGreaterThan(0);
  });

  it('shows the orders subtitle on the orders tab', async () => {
    const tree = await renderHeader('user', { activeTab: 'orders' });

    expect(
      tree.root.findAllByProps({ children: strings.menu.userOrdersSubtitle })
        .length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ children: strings.menu.userGreetingSubtitle }),
    ).toHaveLength(0);
  });

  it('shows the tickets subtitle on the tickets tab', async () => {
    const tree = await renderHeader('user', { activeTab: 'tickets' });

    expect(
      tree.root.findAllByProps({ children: strings.menu.userTicketsSubtitle })
        .length,
    ).toBeGreaterThan(0);
  });

  it('keeps the orders subtitle even while the menu is paused', async () => {
    const tree = await renderHeader('user', {
      activeTab: 'orders',
      status: 'paused',
    });

    expect(
      tree.root.findAllByProps({ children: strings.menu.userOrdersSubtitle })
        .length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ children: strings.menu.userPausedSubtitle }),
    ).toHaveLength(0);
  });

  it('keeps the chef subtitle even while the menu is paused', async () => {
    const tree = await renderHeader('chef', { status: 'paused' });

    expect(
      tree.root.findAllByProps({ children: strings.menu.chefGreetingSubtitle })
        .length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAllByProps({ children: strings.menu.userPausedSubtitle }),
    ).toHaveLength(0);
  });
});

describe('AppHeader avatar navigation', () => {
  it('pushes /profile exactly once on a rapid double-tap', async () => {
    const tree = await renderHeader();

    await act(async () => {
      avatarStep(tree).props.onPress();
      avatarStep(tree).props.onPress();
      avatarStep(tree).props.onPress();
    });

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/profile?role=user');
  });

  it('pushes again once the duplicate-press window has elapsed', async () => {
    const tree = await renderHeader();

    await act(async () => {
      avatarStep(tree).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledTimes(1);

    now = 1_000_801;
    await act(async () => {
      avatarStep(tree).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledTimes(2);
    expect(mockPush).toHaveBeenLastCalledWith('/profile?role=user');
  });

  it('re-arms the latch when the tabs re-enter after a profile visit', async () => {
    const tree = await renderElement(<AppHeader role="user" />);
    const update = async () => {
      await act(async () => {
        tree.update(
          <SafeAreaProvider
            initialMetrics={{
              insets: { top: 0, bottom: 0, left: 0, right: 0 },
              frame: { x: 0, y: 0, width: 0, height: 0 },
            }}
          >
            <ThemeProvider colorScheme="light">
              <AppHeader role="user" />
            </ThemeProvider>
          </SafeAreaProvider>,
        );
      });
    };

    await act(async () => {
      avatarStep(tree).props.onPress();
    });
    expect(mockPush).toHaveBeenCalledTimes(1);

    mockPathname.mockReturnValue('/profile');
    await update();
    mockPathname.mockReturnValue('/menu');
    await update();
    await act(async () => {
      avatarStep(tree).props.onPress();
    });

    expect(mockPush).toHaveBeenCalledTimes(2);
  });

  it('guards chef double-taps and targets the chef profile route', async () => {
    const tree = await renderHeader('chef');

    await act(async () => {
      avatarStep(tree).props.onPress();
      avatarStep(tree).props.onPress();
    });

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/profile?role=chef');
  });

  it('does not navigate when the header is disabled', async () => {
    const tree = await renderHeader('user', { disabled: true });

    const avatar = avatarStep(tree);
    expect(avatar.props.onPress).toBeUndefined();
    expect(mockPush).not.toHaveBeenCalled();
  });
});

describe('AppHeader order count', () => {
  it('renders the ongoing order count on the Orders nav pill', async () => {
    const tree = await renderHeader('user', { ordersCount: 2 });
    const badge = tree.root.findByProps({ testID: 'nav-orders-badge' });

    expect(badge.findByProps({ children: '2' })).toBeDefined();
    expect(badge.props.accessibilityLabel).toBe(
      strings.menu.navOrdersBadgeLabel.replace('{count}', '2'),
    );
    expect(StyleSheet.flatten(badge.props.style).boxShadow[0].color).toBe(
      lightColors.navBadgeRing,
    );
    expect(StyleSheet.flatten(badge.props.style).top).toBe(
      dimensions.bottomTabBarBadgeTopOffset,
    );
    expect(StyleSheet.flatten(badge.props.style).right).toBe(
      dimensions.bottomTabBarBadgeRightInset,
    );
    expect(StyleSheet.flatten(badge.props.style).top).toBeLessThan(0);
    expect(StyleSheet.flatten(badge.props.style).right).toBeLessThan(
      dimensions.bottomTabBarBadgeRingWidth,
    );
  });

  it('uses the dark theme ring in wide navigation', async () => {
    const tree = await renderHeader('user', { ordersCount: 2 }, 'dark');
    const badge = tree.root.findByProps({ testID: 'nav-orders-badge' });

    expect(StyleSheet.flatten(badge.props.style).boxShadow[0].color).toBe(
      darkColors.navBadgeRing,
    );
  });

  it('keeps wide navigation badge counts readable and capped at 99+', async () => {
    const tree = await renderHeader('user', { ordersCount: 120 });
    const badge = tree.root.findByProps({ testID: 'nav-orders-badge' });

    expect(badge.findByProps({ children: '99+' })).toBeDefined();
    expect(badge.findByProps({ children: '99+' }).props.numberOfLines).toBe(1);
    expect(StyleSheet.flatten(badge.props.style).flexShrink).toBe(0);
  });

  it('hides the count when it is zero', async () => {
    const tree = await renderHeader('user', { ordersCount: 0 });

    expect(() =>
      tree.root.findByProps({ testID: 'nav-orders-badge' }),
    ).toThrow();
  });
});
