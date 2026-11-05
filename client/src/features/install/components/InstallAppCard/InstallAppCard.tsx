import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { Card } from '../../../../components/Card/Card';
import { useTheme } from '../../../../theme/ThemeProvider';
import { radius } from '../../../../theme/radius';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { getInstallInstructions } from '../../services/installInstructions';
import { InstallInstructionsModal } from '../InstallInstructionsModal/InstallInstructionsModal';
import { createStyles } from './InstallAppCard.styles';

export function InstallAppCard() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const {
    canInstall,
    isInstalled,
    isFirefox,
    isIOS,
    isIOSSafari,
    isSafariDesktop,
    isWeb,
    install,
  } = useInstallPrompt();
  const [installing, setInstalling] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);

  const instructions = useMemo(
    () =>
      getInstallInstructions({
        isIOS,
        isIOSSafari,
        isFirefox,
        isSafariDesktop,
      }),
    [isFirefox, isIOS, isIOSSafari, isSafariDesktop],
  );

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
    }
  }, [canInstall, install]);

  if (!isWeb) {
    return null;
  }

  if (isInstalled) {
    return null;
  }

  const isNarrow = width < 380;

  return (
    <>
      <Card testID="profile-card-install" padding="tight" radius={radius.field}>
        <AppText variant="cardTitle" style={styles.sectionTitle}>
          {strings.install.appSettingsTitle}
        </AppText>

        <View style={styles.row}>
          <View style={styles.iconBadge}>
            <MaterialIcons
              name="smartphone"
              size={22}
              color={theme.colors.heading}
            />
          </View>
          <View style={styles.textColumn}>
            <AppText variant="subtitle" style={styles.title}>
              {strings.install.cardTitle}
            </AppText>
            <AppText variant="description" style={styles.description}>
              {strings.install.cardBody}
            </AppText>
          </View>
        </View>

        <View
          style={[styles.actionWrap, isNarrow ? styles.actionWrapNarrow : null]}
        >
          <Pressable
            onPress={() => {
              void handleInstall();
            }}
            disabled={installing}
            accessibilityRole="button"
            accessibilityLabel={strings.install.installAction}
            accessibilityState={{ disabled: installing }}
            testID="profile-install-app"
            style={[
              styles.installButton,
              isNarrow ? styles.installButtonNarrow : null,
              installing ? styles.installButtonBusy : null,
            ]}
          >
            {installing ? (
              <ActivityIndicator size="small" color={theme.colors.heading} />
            ) : (
              <AppText style={styles.installLabel}>
                {strings.install.installAction}
              </AppText>
            )}
          </Pressable>
        </View>
      </Card>

      <InstallInstructionsModal
        visible={showInstructions}
        steps={instructions}
        onClose={() => setShowInstructions(false)}
      />
    </>
  );
}
