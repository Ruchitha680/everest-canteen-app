import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import { InstallAppIcon } from '../InstallAppIcon/InstallAppIcon';
import { createStyles } from './InstallInstructionsModal.styles';

interface InstallInstructionsModalProps {
  visible: boolean;
  steps: string[];
  onClose: () => void;
}

export function InstallInstructionsModal({
  visible,
  steps,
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
        <View
          style={styles.card}
          testID="install-instructions-card"
          accessibilityViewIsModal
        >
          <InstallAppIcon size={80} />

          <AppText style={styles.title}>{strings.install.bannerTitle}</AppText>
          <AppText style={styles.lead} testID="install-instructions-lead">
            {strings.install.instructionsLead}
          </AppText>

          <ScrollView
            style={styles.stepsScroll}
            contentContainerStyle={styles.stepsContent}
            testID="install-instructions-body"
          >
            {steps.map((step, index) => (
              <View
                key={`${index + 1}-${step}`}
                style={styles.stepRow}
                testID={`install-instructions-step-${index + 1}`}
              >
                <View style={styles.stepNumber}>
                  <AppText style={styles.stepNumberText}>{index + 1}</AppText>
                </View>
                <AppText style={styles.stepText}>{step}</AppText>
              </View>
            ))}
          </ScrollView>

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
