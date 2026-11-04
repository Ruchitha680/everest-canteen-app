import { act } from 'react';
import renderer from 'react-test-renderer';

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { InstallAppCard } from './InstallAppCard';

jest.mock('../../hooks/useInstallPrompt', () => ({
  useInstallPrompt: jest.fn(),
}));

const mockUseInstallPrompt = useInstallPrompt as jest.MockedFunction<
  typeof useInstallPrompt
>;

const install = jest.fn();

function mockPrompt(
  overrides: Partial<ReturnType<typeof useInstallPrompt>> = {},
): void {
  mockUseInstallPrompt.mockReturnValue({
    canInstall: false,
    isInstalled: false,
    isFirefox: false,
    isIOS: false,
    isIOSSafari: false,
    isSafariDesktop: false,
    isWeb: true,
    siteUrl: 'everest-canteen-71e5a.web.app',
    install,
    ...overrides,
  });
}

async function renderCard(): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;

  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <InstallAppCard />
      </ThemeProvider>,
    );
  });

  return tree;
}

function textCount(tree: renderer.ReactTestRenderer, text: string): number {
  return tree.root.findAllByProps({ children: text }).length;
}

describe('InstallAppCard', () => {
  beforeEach(() => {
    install.mockReset();
  });

  it('renders nothing outside the web build', async () => {
    mockPrompt({ isWeb: false });
    const tree = await renderCard();

    expect(
      tree.root.findAllByProps({ testID: 'profile-card-install' }),
    ).toHaveLength(0);
  });

  it('shows the App Settings heading and instruction copy', async () => {
    mockPrompt({ canInstall: true });
    const tree = await renderCard();

    expect(
      textCount(tree, strings.install.appSettingsTitle),
    ).toBeGreaterThanOrEqual(1);
    expect(textCount(tree, strings.install.cardTitle)).toBeGreaterThanOrEqual(
      1,
    );
    expect(textCount(tree, strings.install.cardBody)).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findAllByProps({ testID: 'install-app-icon' }),
    ).toHaveLength(0);
  });

  it('shows the install button when the browser offers a prompt', async () => {
    install.mockResolvedValue('accepted');
    mockPrompt({ canInstall: true });
    const tree = await renderCard();

    expect(
      tree.root.findByProps({ testID: 'profile-install-app' }),
    ).toBeTruthy();
    expect(
      textCount(tree, strings.install.installAction),
    ).toBeGreaterThanOrEqual(1);

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(install).toHaveBeenCalledTimes(1);
  });

  it('shows Safari desktop instructions after tapping Install App', async () => {
    mockPrompt({ isSafariDesktop: true });
    const tree = await renderCard();

    expect(textCount(tree, strings.install.cardBody)).toBeGreaterThanOrEqual(1);
    expect(textCount(tree, strings.install.safariMacSteps)).toBe(0);

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(
      textCount(tree, strings.install.safariMacSteps),
    ).toBeGreaterThanOrEqual(1);
  });

  it('shows the limited-support note on Firefox after tapping Install App', async () => {
    mockPrompt({ isFirefox: true });
    const tree = await renderCard();

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(
      textCount(tree, strings.install.firefoxSteps),
    ).toBeGreaterThanOrEqual(1);
  });

  it('shows Add to Home Screen steps on iPhone after tapping Install App', async () => {
    mockPrompt({ isIOS: true, isIOSSafari: true });
    const tree = await renderCard();

    expect(
      tree.root.findByProps({ testID: 'profile-install-app' }),
    ).toBeTruthy();

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(textCount(tree, strings.install.iosSteps)).toBeGreaterThanOrEqual(1);
  });

  it('asks iPhone users to open Safari when needed', async () => {
    mockPrompt({ isIOS: true, isIOSSafari: false });
    const tree = await renderCard();

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(
      textCount(tree, strings.install.iosOpenSafari),
    ).toBeGreaterThanOrEqual(1);
  });

  it('shows browser guidance after tapping Install App when no prompt is available', async () => {
    mockPrompt();
    const tree = await renderCard();

    expect(textCount(tree, strings.install.cardBody)).toBeGreaterThanOrEqual(1);
    expect(
      tree.root.findByProps({ testID: 'profile-install-app' }),
    ).toBeTruthy();

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(
      textCount(tree, strings.install.browserSteps),
    ).toBeGreaterThanOrEqual(1);
  });

  it('does not render after the app is installed', async () => {
    mockPrompt({ isInstalled: true });
    const tree = await renderCard();

    expect(
      tree.root.findAllByProps({ testID: 'profile-card-install' }),
    ).toHaveLength(0);
  });
});
