import { useMemo } from 'react';
import { Modal, Pressable, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import { InstallAppIcon } from '../InstallAppIcon/InstallAppIcon';
import { createStyles } from '../InstallPopup/InstallPopup.styles';

interface InstallInstructionsModalProps {
  visible: boolean;
  instructions: string;
  onClose: () => void;
}

export function InstallInstructionsModal({
  visible,
  instructions,
  onClose,
}: InstallInstructionsModalProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!visible) {
    return null;
  }

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
      testID="install-instructions-modal"
    >
      <View style={styles.overlay} testID="install-instructions-overlay">
        <View style={styles.card} testID="install-instructions-card">
          <InstallAppIcon size={80} />

          <AppText style={styles.title}>{strings.install.bannerTitle}</AppText>
          <AppText style={styles.body} testID="install-instructions-lead">
            {strings.install.instructionsLead}
          </AppText>
          <AppText
            style={[styles.body, { textAlign: 'left', alignSelf: 'stretch' }]}
            testID="install-instructions-body"
          >
            {instructions}
          </AppText>

          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={strings.common.ok}
            testID="install-instructions-ok"
            style={styles.primaryButton}
          >
            <AppText style={styles.primaryLabel}>{strings.common.ok}</AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
