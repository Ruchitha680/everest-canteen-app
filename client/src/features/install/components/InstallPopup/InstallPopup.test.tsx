import { act } from 'react';
import renderer from 'react-test-renderer';

const mockPush = jest.fn();
let mockPathname = '/menu';

jest.mock('expo-router', () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: mockPush }),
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

function instructionsText(steps: readonly string[]): string {
  return steps.map((step, index) => `${index + 1}. ${step}`).join('\n');
}

describe('InstallPopup', () => {
  beforeEach(() => {
    mockPathname = '/menu';
    install.mockReset();
    mockPush.mockReset();
    mockHideInstallPrompt.mockReset();
    mockIsInstallPromptHidden.mockReset();
    mockIsInstallPromptHidden.mockResolvedValue(false);
    mockHideInstallPrompt.mockResolvedValue(undefined);
  });

  it('shows the install popup when the browser can prompt', async () => {
    mockPrompt({ canInstall: true });
    const tree = await renderPopup();

    expect(exists(tree, 'install-popup')).toBe(true);
    expect(exists(tree, 'install-popup-card')).toBe(true);
    expect(exists(tree, 'install-popup-install')).toBe(true);
    expect(exists(tree, 'install-popup-not-now')).toBe(true);
  });

  it('shows the app name and install guidance', async () => {
    mockPrompt({ canInstall: true });
    const tree = await renderPopup();

    expect(textCount(tree, strings.install.bannerTitle)).toBeGreaterThanOrEqual(
      1,
    );
    expect(
      textCount(tree, instructionsText(strings.install.browserSteps)),
    ).toBeGreaterThanOrEqual(1);
  });

  it('keeps the popup available until the user dismisses it', async () => {
    mockPrompt({ canInstall: true });
    await renderPopup('user-1');

    expect(mockHideInstallPrompt).not.toHaveBeenCalled();
  });

  it('does not show the popup after this user dismissed it', async () => {
    mockIsInstallPromptHidden.mockResolvedValue(true);
    mockPrompt({ canInstall: true });
    const tree = await renderPopup();

    expect(exists(tree, 'install-popup')).toBe(false);
  });

  it('does not show the popup once the app is installed', async () => {
    mockPrompt({ canInstall: true, isInstalled: true });
    const tree = await renderPopup();

    expect(exists(tree, 'install-popup')).toBe(false);
  });

  it('does not show the popup when the browser cannot prompt', async () => {
    mockPrompt();
    const tree = await renderPopup();

    expect(exists(tree, 'install-popup')).toBe(false);
  });

  it('does not show the popup outside the menu route', async () => {
    mockPathname = '/profile';
    mockPrompt({ canInstall: true });
    const tree = await renderPopup();

    expect(exists(tree, 'install-popup')).toBe(false);
  });

  it('shows Add to Home Screen guidance on iPhone', async () => {
    mockPrompt({ isIOS: true, isIOSSafari: true });
    const tree = await renderPopup();

    expect(
      textCount(tree, instructionsText(strings.install.iosSteps)),
    ).toBeGreaterThanOrEqual(1);
    expect(exists(tree, 'install-popup-install')).toBe(true);
  });

  it('shows Safari guidance in the popup on a non-Safari iPhone browser', async () => {
    mockPrompt({ isIOS: true, isIOSSafari: false });
    const tree = await renderPopup();

    expect(
      textCount(tree, instructionsText(strings.install.iosOpenSafari)),
    ).toBeGreaterThanOrEqual(1);
  });

  it('shows Firefox guidance in the popup', async () => {
    mockPrompt({ canInstall: true, isFirefox: true });
    const tree = await renderPopup();

    expect(exists(tree, 'install-popup')).toBe(true);
    expect(
      textCount(tree, instructionsText(strings.install.firefoxSteps)),
    ).toBeGreaterThanOrEqual(1);
  });

  it('opens Profile install steps from the iPhone popup', async () => {
    mockPrompt({ isIOS: true, isIOSSafari: true });
    const tree = await renderPopup();

    await act(async () => {
      tree.root
        .findByProps({ testID: 'install-popup-install' })
        .props.onPress();
    });

    expect(mockPush).toHaveBeenCalledWith('/profile');
    expect(mockHideInstallPrompt).toHaveBeenCalledWith('user-1');
    expect(install).not.toHaveBeenCalled();
    expect(exists(tree, 'install-popup')).toBe(false);
  });

  it('remembers a dismissal for the signed-in user', async () => {
    mockPrompt({ canInstall: true });
    const tree = await renderPopup('user-1');

    await act(async () => {
      tree.root
        .findByProps({ testID: 'install-popup-not-now' })
        .props.onPress();
    });

    expect(mockHideInstallPrompt).toHaveBeenCalledWith('user-1');
    expect(exists(tree, 'install-popup')).toBe(false);
  });

  it('hides the popup after the browser prompt is accepted', async () => {
    install.mockResolvedValue('accepted');
    mockPrompt({ canInstall: true });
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

  it('renders nothing without a signed-in user', async () => {
    mockPrompt({ canInstall: true });
    const tree = await renderPopup(null);

    expect(exists(tree, 'install-popup')).toBe(false);
  });
});
