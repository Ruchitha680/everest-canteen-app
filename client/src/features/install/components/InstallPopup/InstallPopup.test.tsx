import { act } from 'react';
import renderer from 'react-test-renderer';

let mockPathname = '/menu';

jest.mock('expo-router', () => ({
  usePathname: () => mockPathname,
}));

import strings from '../../../../constants/strings.json';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import {
  hideInstallPrompt,
  isInstallPromptHidden,
} from '../../services/installPrompt';
import { InstallPopup } from './InstallPopup';

jest.mock('../../hooks/useInstallPrompt', () => ({
  useInstallPrompt: jest.fn(),
}));

jest.mock('../../services/installPrompt', () => ({
  hideInstallPrompt: jest.fn(),
  isInstallPromptHidden: jest.fn(),
}));

const mockUseInstallPrompt = useInstallPrompt as jest.MockedFunction<
  typeof useInstallPrompt
>;
const mockIsInstallPromptHidden = isInstallPromptHidden as jest.MockedFunction<
  typeof isInstallPromptHidden
>;
const mockHideInstallPrompt = hideInstallPrompt as jest.MockedFunction<
  typeof hideInstallPrompt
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

async function renderPopup(
  uid: string | null = 'user-1',
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;

  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <InstallPopup uid={uid} />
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

function stepTextCount(
  tree: renderer.ReactTestRenderer,
  steps: readonly string[],
): number {
  return steps.reduce((count, step) => count + textCount(tree, step), 0);
}

describe('InstallPopup', () => {
  beforeEach(() => {
    mockPathname = '/menu';
    install.mockReset();
    mockHideInstallPrompt.mockReset();
    mockIsInstallPromptHidden.mockReset();
    mockIsInstallPromptHidden.mockResolvedValue(false);
    mockHideInstallPrompt.mockResolvedValue(undefined);
  });

  it('shows the install popup when the browser can prompt', async () => {
    mockPrompt({ canInstall: true, promptStatus: 'available' });
    const tree = await renderPopup();

    expect(exists(tree, 'install-popup')).toBe(true);
    expect(exists(tree, 'install-popup-card')).toBe(true);
    expect(exists(tree, 'install-popup-install')).toBe(true);
    expect(exists(tree, 'install-popup-not-now')).toBe(true);
    expect(exists(tree, 'install-instructions-modal')).toBe(false);
  });

  it('waits for the native prompt before showing instructions', async () => {
    mockPrompt({ canInstall: false, promptStatus: 'checking' });
    const tree = await renderPopup('user-1');

    expect(exists(tree, 'install-popup')).toBe(false);
    expect(exists(tree, 'install-instructions-modal')).toBe(false);

    mockPrompt({ canInstall: true, promptStatus: 'available' });

    await act(async () => {
      tree.update(
        <ThemeProvider>
          <InstallPopup uid="user-1" />
        </ThemeProvider>,
      );
    });

    expect(exists(tree, 'install-popup')).toBe(true);
    expect(exists(tree, 'install-instructions-modal')).toBe(false);
  });

  it('shows the app name and install guidance in the install popup', async () => {
    mockPrompt({ canInstall: true, promptStatus: 'available' });
    const tree = await renderPopup();

    expect(textCount(tree, strings.install.bannerTitle)).toBeGreaterThanOrEqual(
      1,
    );
    expect(textCount(tree, strings.install.bannerBody)).toBeGreaterThanOrEqual(
      1,
    );
  });

  it('dismisses and remembers the install popup when Not now is pressed', async () => {
    mockPrompt({ canInstall: true, promptStatus: 'available' });
    const tree = await renderPopup('user-1');

    await act(async () => {
      tree.root
        .findByProps({ testID: 'install-popup-not-now' })
        .props.onPress();
    });

    expect(mockHideInstallPrompt).toHaveBeenCalledWith('user-1');
    expect(exists(tree, 'install-popup')).toBe(false);
  });

  it('hides the install popup after the browser prompt is accepted', async () => {
    install.mockResolvedValue('accepted');
    mockPrompt({ canInstall: true, promptStatus: 'available' });
    const tree = await renderPopup('user-1');

    await act(async () => {
      tree.root
        .findByProps({ testID: 'install-popup-install' })
        .props.onPress();
    });

    expect(install).toHaveBeenCalledTimes(1);
    expect(mockHideInstallPrompt).toHaveBeenCalledWith('user-1');
    expect(exists(tree, 'install-popup')).toBe(false);
  });

  it('hides the install popup when the browser prompt is dismissed', async () => {
    install.mockResolvedValue('dismissed');
    mockPrompt({ canInstall: true, promptStatus: 'available' });
    const tree = await renderPopup('user-1');

    await act(async () => {
      tree.root
        .findByProps({ testID: 'install-popup-install' })
        .props.onPress();
    });

    expect(mockHideInstallPrompt).toHaveBeenCalledWith('user-1');
    expect(exists(tree, 'install-popup')).toBe(false);
  });

  it('shows instructions when the browser prompt is unavailable', async () => {
    install.mockResolvedValue('unavailable');
    mockPrompt({ canInstall: true, promptStatus: 'available' });
    const tree = await renderPopup('user-1');

    await act(async () => {
      tree.root
        .findByProps({ testID: 'install-popup-install' })
        .props.onPress();
    });

    expect(exists(tree, 'install-popup')).toBe(false);
    expect(exists(tree, 'install-instructions-card')).toBe(true);
    expect(
      stepTextCount(tree, strings.install.browserSteps),
    ).toBeGreaterThanOrEqual(1);
  });

  it('shows the install instructions popup when the browser cannot prompt', async () => {
    mockPrompt();
    const tree = await renderPopup();

    expect(exists(tree, 'install-instructions-modal')).toBe(true);
    expect(exists(tree, 'install-instructions-card')).toBe(true);
    expect(exists(tree, 'install-instructions-ok')).toBe(true);
    expect(exists(tree, 'install-popup-install')).toBe(false);
    expect(exists(tree, 'install-popup-not-now')).toBe(false);
  });

  it('shows the app name and install guidance', async () => {
    mockPrompt();
    const tree = await renderPopup();

    expect(textCount(tree, strings.install.bannerTitle)).toBeGreaterThanOrEqual(
      1,
    );
    expect(
      stepTextCount(tree, strings.install.browserSteps),
    ).toBeGreaterThanOrEqual(1);
  });

  it('keeps the popup available until the user dismisses it', async () => {
    mockPrompt();
    await renderPopup('user-1');

    expect(mockHideInstallPrompt).not.toHaveBeenCalled();
  });

  it('does not show the popup after this user dismissed it', async () => {
    mockIsInstallPromptHidden.mockResolvedValue(true);
    mockPrompt();
    const tree = await renderPopup();

    expect(exists(tree, 'install-instructions-modal')).toBe(false);
  });

  it('does not show the popup once the app is installed', async () => {
    mockPrompt({ isInstalled: true });
    const tree = await renderPopup();

    expect(exists(tree, 'install-instructions-modal')).toBe(false);
  });

  it('does not show the popup outside the menu route', async () => {
    mockPathname = '/profile';
    mockPrompt();
    const tree = await renderPopup();

    expect(exists(tree, 'install-instructions-modal')).toBe(false);
  });

  it('does not show the popup outside the web build', async () => {
    mockPrompt({ isWeb: false, isIOS: true });
    const tree = await renderPopup();

    expect(exists(tree, 'install-instructions-modal')).toBe(false);
  });

  it('shows Add to Home Screen guidance on iPhone', async () => {
    mockPrompt({ isIOS: true, isIOSSafari: true });
    const tree = await renderPopup();

    expect(
      stepTextCount(tree, strings.install.iosSteps),
    ).toBeGreaterThanOrEqual(1);
  });

  it('shows Safari guidance in the popup on a non-Safari iPhone browser', async () => {
    mockPrompt({ isIOS: true, isIOSSafari: false });
    const tree = await renderPopup();

    expect(
      stepTextCount(tree, strings.install.iosOpenSafari),
    ).toBeGreaterThanOrEqual(1);
  });

  it('shows Safari guidance on desktop Safari', async () => {
    mockPrompt({ isSafariDesktop: true });
    const tree = await renderPopup();

    expect(
      stepTextCount(tree, strings.install.safariMacSteps),
    ).toBeGreaterThanOrEqual(1);
  });

  it('shows Firefox guidance in the popup', async () => {
    mockPrompt({ isFirefox: true });
    const tree = await renderPopup();

    expect(
      stepTextCount(tree, strings.install.firefoxSteps),
    ).toBeGreaterThanOrEqual(1);
  });

  it('dismisses and remembers the popup when OK is pressed', async () => {
    mockPrompt();
    const tree = await renderPopup('user-1');

    await act(async () => {
      tree.root
        .findByProps({ testID: 'install-instructions-ok' })
        .props.onPress();
    });

    expect(mockHideInstallPrompt).toHaveBeenCalledWith('user-1');
    expect(exists(tree, 'install-instructions-modal')).toBe(false);
  });

  it('renders nothing without a signed-in user', async () => {
    mockPrompt();
    const tree = await renderPopup(null);

    expect(exists(tree, 'install-instructions-modal')).toBe(false);
  });
});
