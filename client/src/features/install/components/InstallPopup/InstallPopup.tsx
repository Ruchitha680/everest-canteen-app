import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, View } from 'react-native';
import { usePathname } from 'expo-router';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { getInstallInstructions } from '../../services/installInstructions';
import {
  hideInstallPrompt,
  isInstallPromptHidden,
} from '../../services/installPrompt';
import { InstallAppIcon } from '../InstallAppIcon/InstallAppIcon';
import { InstallInstructionsModal } from '../InstallInstructionsModal/InstallInstructionsModal';
import { createStyles } from './InstallPopup.styles';

interface InstallPopupProps {
  uid: string | null;
}

export function InstallPopup({ uid }: InstallPopupProps) {
  const theme = useTheme();
  const pathname = usePathname();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const {
    canInstall,
    isFirefox,
    isInstalled,
    isIOS,
    isIOSSafari,
    isSafariDesktop,
    isWeb,
    promptStatus,
    install,
  } = useInstallPrompt();
  const [hidden, setHidden] = useState<boolean | null>(null);
  const [installing, setInstalling] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);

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

  const handleInstall = useCallback(async () => {
    if (!canInstall) {
      setShowInstructions(true);
      return;
    }

    setInstalling(true);
    const outcome = await install();
    setInstalling(false);

    if (outcome === 'unavailable') {
      setShowInstructions(true);
      return;
    }

    await handleDismiss();
  }, [canInstall, handleDismiss, install]);

  if (!visible || promptStatus === 'checking') {
    return null;
  }

  if (promptStatus === 'unavailable' || showInstructions) {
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

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={() => {
        void handleDismiss();
      }}
      testID="install-popup"
    >
      <View style={styles.overlay} testID="install-popup-overlay">
        <View style={styles.card} testID="install-popup-card">
          <InstallAppIcon size={80} />

          <AppText style={styles.title}>{strings.install.bannerTitle}</AppText>
          <AppText style={styles.body} testID="install-popup-body">
            {strings.install.bannerBody}
          </AppText>

          <Pressable
            onPress={() => {
              void handleInstall();
            }}
            disabled={installing}
            accessibilityRole="button"
            accessibilityLabel={strings.install.bannerInstall}
            accessibilityState={{ disabled: installing }}
            testID="install-popup-install"
            style={[
              styles.primaryButton,
              installing ? styles.primaryButtonBusy : null,
            ]}
          >
            {installing ? (
              <ActivityIndicator size="small" color={theme.colors.onPrimary} />
            ) : (
              <AppText style={styles.primaryLabel}>
                {strings.install.bannerInstall}
              </AppText>
            )}
          </Pressable>

          <Pressable
            onPress={() => {
              void handleDismiss();
            }}
            accessibilityRole="button"
            accessibilityLabel={strings.install.bannerNotNow}
            testID="install-popup-not-now"
            style={styles.secondaryButton}
          >
            <AppText style={styles.secondaryLabel}>
              {strings.install.bannerNotNow}
            </AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
