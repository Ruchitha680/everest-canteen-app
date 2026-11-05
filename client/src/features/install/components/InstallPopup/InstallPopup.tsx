import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'expo-router';

import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { getInstallInstructions } from '../../services/installInstructions';
import {
  hideInstallPrompt,
  isInstallPromptHidden,
} from '../../services/installPrompt';
import { InstallInstructionsModal } from '../InstallInstructionsModal/InstallInstructionsModal';

interface InstallPopupProps {
  uid: string | null;
}

export function InstallPopup({ uid }: InstallPopupProps) {
  const pathname = usePathname();
  const { isFirefox, isInstalled, isIOS, isIOSSafari, isSafariDesktop, isWeb } =
    useInstallPrompt();
  const [hidden, setHidden] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;

    if (!uid) {
      setHidden(true);
      return () => {
        cancelled = true;
      };
    }

    setHidden(null);
    void isInstallPromptHidden(uid).then((value) => {
      if (!cancelled) {
        setHidden(value);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [uid]);

  const visible =
    isWeb &&
    pathname === '/menu' &&
    uid !== null &&
    hidden === false &&
    !isInstalled;

  const handleDismiss = useCallback(async () => {
    setHidden(true);
    if (uid) {
      await hideInstallPrompt(uid);
    }
  }, [uid]);

  if (!visible) {
    return null;
  }

  return (
    <InstallInstructionsModal
      visible={visible}
      steps={getInstallInstructions({
        isIOS,
        isIOSSafari,
        isFirefox,
        isSafariDesktop,
      })}
      onClose={() => {
        void handleDismiss();
      }}
    />
  );
}
