import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './AuthField.styles';

export interface AuthFieldProps {
  label: string;
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string | null;
  secure?: boolean;
  keyboardType?: 'email-address' | 'default';
  autoComplete?: 'email' | 'password' | 'off';
  testID?: string;
}

interface EyeIconProps {
  hidden: boolean;
}

function EyeIcon({ hidden }: EyeIconProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const color = theme.colors.textSecondary;

  return (
    <View style={styles.icon} testID={hidden ? 'eye-off' : 'eye'}>
      <View style={[styles.eyeOutline, { borderColor: color }]} />
      <View style={[styles.pupil, { backgroundColor: color }]} />
      {hidden ? (
        <View style={[styles.slash, { backgroundColor: color }]} />
      ) : null}
    </View>
  );
}

export function AuthField({
  label,
  placeholder,
  value,
  onChangeText,
  error,
  secure = false,
  keyboardType = 'default',
  autoComplete = 'off',
  testID,
}: AuthFieldProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const [secureVisible, setSecureVisible] = useState(false);

  const masked = secure && !secureVisible;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, error ? styles.inputWrapError : null]}>
        <TextInput
          testID={testID}
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          keyboardType={keyboardType}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect={false}
          underlineColorAndroid="transparent"
          secureTextEntry={masked}
        />
        {secure ? (
          <Pressable
            style={styles.toggle}
            accessibilityRole="button"
            accessibilityLabel={
              secureVisible
                ? strings.auth.hidePasswordAccessibilityLabel
                : strings.auth.showPasswordAccessibilityLabel
            }
            onPress={() => {
              setSecureVisible((visible) => !visible);
            }}
          >
            <EyeIcon hidden={!secureVisible} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}
