import { View } from 'react-native';
import strings from '../../../../constants/strings.json';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
import { createStyles } from './EmailAddressField.styles';

interface EmailAddressFieldProps {
  label: string;
  value: string;
  error?: string | null;
}

export function EmailAddressField({
  label,
  value,
  error,
}: EmailAddressFieldProps) {
  const styles = createStyles();

  return (
    <View
      style={styles.container}
      pointerEvents="none"
      accessible
      accessibilityLabel={`${label}, ${value}, ${strings.common.readOnly}`}
    >
      <TextInputField
        label={label}
        value={value}
        onChangeText={() => undefined}
        editable={false}
        readOnly
        error={error}
      />
    </View>
  );
}
