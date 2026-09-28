import { useMemo } from 'react';
import { View } from 'react-native';

import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './ProfileInfoRow.styles';

interface ProfileInfoRowProps {
  label: string;
  value: string;
  isLast?: boolean;
}

export function ProfileInfoRow({ label, value, isLast }: ProfileInfoRowProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={[styles.row, isLast && styles.rowLast]}>
      <AppText variant="subtitle" style={styles.rowLabel}>
        {label}
      </AppText>
      <AppText variant="description" style={styles.rowValue} numberOfLines={1}>
        {value}
      </AppText>
    </View>
  );
}
