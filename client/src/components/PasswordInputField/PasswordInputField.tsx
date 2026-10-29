import { AppText as Text } from '../AppText/AppText';
import { useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import strings from '../../constants/strings.json';
import { useTheme } from '../../theme/ThemeProvider';
import { TextInputField } from '../TextInputField/TextInputField';
import { createStyles } from './PasswordInputField.styles';

interface PasswordInputFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: () => void;
  error?: string | null;
  autoComplete?: 'new-password' | 'current-password' | 'off';
  placeholder?: string;
  returnKeyType?: 'next' | 'done';
  onSubmitEditing?: () => void;
  selectTextOnFocus?: boolean;
}

export function PasswordInputField({
  label,
  value,
  onChangeText,
  onBlur,
  error,
  autoComplete = 'new-password',
  placeholder,
  returnKeyType = 'next',
  onSubmitEditing,
  selectTextOnFocus,
}: PasswordInputFieldProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [visible, setVisible] = useState(false);
  const suppressBlurRef = useRef(false);

  const handleInputBlur = () => {
    if (suppressBlurRef.current) {
      suppressBlurRef.current = false;
      return;
    }
    onBlur?.();
  };

  return (
    <View style={styles.container}>
      <TextInputField
        label={label}
        value={value}
        onChangeText={onChangeText}
        onBlur={handleInputBlur}
        error={error}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoComplete={autoComplete}
        placeholder={placeholder}
        returnKeyType={returnKeyType}
        onSubmitEditing={onSubmitEditing}
        selectTextOnFocus={selectTextOnFocus}
        trailing={
          <Pressable
            onPress={() => setVisible((current) => !current)}
            onPressIn={() => {
              suppressBlurRef.current = true;
            }}
            onPressOut={() => {
              suppressBlurRef.current = false;
            }}
            accessibilityRole="button"
            accessibilityLabel={
              visible
                ? strings.auth.registration.hidePassword
                : strings.auth.registration.showPassword
            }
          >
            <Text style={styles.eyeIcon}>
              {visible ? 'visibility' : 'visibility_off'}
            </Text>
          </Pressable>
        }
      />
    </View>
  );
}
