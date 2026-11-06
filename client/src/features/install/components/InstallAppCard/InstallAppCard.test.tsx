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
    promptStatus: 'unavailable',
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

function exists(tree: renderer.ReactTestRenderer, testID: string): boolean {
  return tree.root.findAllByProps({ testID }).length > 0;
}

function expectSteps(
  tree: renderer.ReactTestRenderer,
  steps: readonly string[],
): void {
  steps.forEach((step, index) => {
    expect(textCount(tree, step)).toBeGreaterThanOrEqual(1);
    expect(exists(tree, `install-instructions-step-${index + 1}`)).toBe(true);
  });
}

describe('InstallAppCard', () => {
  beforeEach(() => {
    install.mockReset();
  });

  it('renders nothing outside the web build', async () => {
    mockPrompt({ isWeb: false });
    const tree = await renderCard();

    expect(exists(tree, 'profile-card-install')).toBe(false);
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
    expect(exists(tree, 'install-app-icon')).toBe(false);
  });

  it('uses the native prompt when the browser offers one', async () => {
    install.mockResolvedValue('accepted');
    mockPrompt({ canInstall: true });
    const tree = await renderCard();

    expect(exists(tree, 'profile-install-app')).toBe(true);
    expect(
      textCount(tree, strings.install.installAction),
    ).toBeGreaterThanOrEqual(1);

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(install).toHaveBeenCalledTimes(1);
    expect(exists(tree, 'install-instructions-card')).toBe(false);
  });

  it('opens instructions when the native prompt becomes unavailable', async () => {
    install.mockResolvedValue('unavailable');
    mockPrompt({ canInstall: true });
    const tree = await renderCard();

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(install).toHaveBeenCalledTimes(1);
    expect(exists(tree, 'install-instructions-card')).toBe(true);
    expectSteps(tree, strings.install.browserSteps);
  });

  it('opens Safari desktop instructions after tapping Install App', async () => {
    mockPrompt({ isSafariDesktop: true });
    const tree = await renderCard();

    expect(textCount(tree, strings.install.cardBody)).toBeGreaterThanOrEqual(1);
    expect(exists(tree, 'install-instructions-card')).toBe(false);

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(exists(tree, 'install-instructions-card')).toBe(true);
    expect(
      textCount(tree, strings.install.instructionsLead),
    ).toBeGreaterThanOrEqual(1);
    expectSteps(tree, strings.install.safariMacSteps);
  });

  it('opens Firefox instructions after tapping Install App', async () => {
    mockPrompt({ isFirefox: true });
    const tree = await renderCard();

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(exists(tree, 'install-instructions-card')).toBe(true);
    expectSteps(tree, strings.install.firefoxSteps);
  });

  it('opens Add to Home Screen steps on iPhone Safari', async () => {
    mockPrompt({ isIOS: true, isIOSSafari: true });
    const tree = await renderCard();

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(exists(tree, 'install-instructions-card')).toBe(true);
    expectSteps(tree, strings.install.iosSteps);
    expect(install).not.toHaveBeenCalled();
  });

  it('closes the iPhone instructions with OK', async () => {
    mockPrompt({ isIOS: true, isIOSSafari: true });
    const tree = await renderCard();

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(exists(tree, 'install-instructions-card')).toBe(true);

    await act(async () => {
      tree.root
        .findByProps({ testID: 'install-instructions-ok' })
        .props.onPress();
    });

    expect(exists(tree, 'install-instructions-card')).toBe(false);
  });

  it('asks iPhone users to open Safari when needed', async () => {
    mockPrompt({ isIOS: true, isIOSSafari: false });
    const tree = await renderCard();

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(exists(tree, 'install-instructions-card')).toBe(true);
    expectSteps(tree, strings.install.iosOpenSafari);
  });

  it('opens browser guidance when no prompt is available', async () => {
    mockPrompt();
    const tree = await renderCard();

    expect(textCount(tree, strings.install.cardBody)).toBeGreaterThanOrEqual(1);
    expect(exists(tree, 'profile-install-app')).toBe(true);

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(exists(tree, 'install-instructions-card')).toBe(true);
    expectSteps(tree, strings.install.browserSteps);
  });

  it('waits for the native prompt before showing instructions', async () => {
    mockPrompt({ canInstall: false, promptStatus: 'checking' });
    const tree = await renderCard();

    await act(async () => {
      tree.root.findByProps({ testID: 'profile-install-app' }).props.onPress();
    });

    expect(exists(tree, 'install-instructions-card')).toBe(false);
    expect(install).not.toHaveBeenCalled();
  });

  it('does not render after the app is installed', async () => {
    mockPrompt({ isInstalled: true });
    const tree = await renderCard();

    expect(exists(tree, 'profile-card-install')).toBe(false);
  });
});
