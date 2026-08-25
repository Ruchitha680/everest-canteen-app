import { useMemo } from 'react';
import { View } from 'react-native';

import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from '../LegalPage/LegalPage.styles';

interface BulletsProps {
  items: string[];
}

export function Bullets({ items }: BulletsProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return items.map((item, i) => (
    <View key={i} style={styles.bulletRow}>
      <AppText style={styles.bullet}>{'\u2022'}</AppText>
      <AppText style={styles.bulletText}>{item}</AppText>
    </View>
  ));
}
