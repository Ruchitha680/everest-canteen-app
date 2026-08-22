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
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          keyboardType={keyboardType}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect={false}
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
            <Text style={styles.toggleText}>
              {secureVisible
                ? strings.auth.hidePassword
                : strings.auth.showPassword}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}
