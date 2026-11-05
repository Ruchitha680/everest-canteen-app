import strings from '../../../constants/strings.json';
import type { InstallPromptSnapshot } from './installPrompt';

type BrowserHints = Pick<
  InstallPromptSnapshot,
  'isIOS' | 'isIOSSafari' | 'isFirefox' | 'isSafariDesktop'
>;

export function getInstallInstructions({
  isIOS,
  isIOSSafari,
  isFirefox,
  isSafariDesktop,
}: BrowserHints): string[] {
  if (isIOS) {
    return isIOSSafari
      ? strings.install.iosSteps
      : strings.install.iosOpenSafari;
  }

  if (isFirefox) {
    return strings.install.firefoxSteps;
  }

  if (isSafariDesktop) {
    return strings.install.safariMacSteps;
  }

  return strings.install.browserSteps;
}
