import { useMemo, type ReactNode } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './TextInputField.styles';

interface TextInputFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  error?: string | null;
  editable?: boolean;
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  readOnly?: boolean;
  keyboardType?: 'default' | 'phone-pad' | 'email-address' | 'numeric';
  autoComplete?:
    'name' | 'email' | 'tel' | 'new-password' | 'current-password' | 'off';
  onBlur?: () => void;
  trailing?: ReactNode;
  maxLength?: number;
  returnKeyType?: 'next' | 'done';
  onSubmitEditing?: () => void;
  selectTextOnFocus?: boolean;
}

export function TextInputField({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  editable = true,
  secureTextEntry = false,
  autoCapitalize = 'sentences',
  readOnly = false,
  keyboardType = 'default',
  autoComplete,
  onBlur,
  trailing,
  maxLength,
  returnKeyType = 'next',
  onSubmitEditing,
  selectTextOnFocus,
}: TextInputFieldProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          style={[styles.input, trailing ? styles.inputWithTrailing : null]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.muted}
          editable={editable}
          secureTextEntry={secureTextEntry}
          autoCapitalize={autoCapitalize}
          readOnly={readOnly}
          keyboardType={keyboardType}
          {...(autoComplete ? { autoComplete } : {})}
          {...(onBlur && editable ? { onBlur } : {})}
          accessibilityLabel={label}
          {...(maxLength !== undefined ? { maxLength } : {})}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          selectTextOnFocus={selectTextOnFocus}
        />
        {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}
