import { Pressable, Text, View } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './MenuCard.styles';

export interface MenuCardProps {
  title: string;
  onPress?: () => void;
}

export function MenuCard({ title, onPress }: MenuCardProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <Pressable
      testID={`menu-card-${title}`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onPress}
    >
      <View style={styles.accentBar} />
      <Text style={styles.title}>{title}</Text>
    </Pressable>
  );
}
