import { Text, View } from 'react-native';

import { useKitchenStyles } from './useKitchenStyles';

export function KitchenNotice({
  isCompact,
  testID,
  message,
}: {
  isCompact: boolean;
  testID: string;
  message: string;
}) {
  const styles = useKitchenStyles(isCompact);

  return (
    <View style={styles.screen} testID={testID}>
      <Text style={styles.notice}>{message}</Text>
    </View>
  );
}
