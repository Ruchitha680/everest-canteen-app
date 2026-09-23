import { useMemo, useState, type ReactNode } from 'react';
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
  keyboardType?:
    'default' | 'phone-pad' | 'email-address' | 'numeric' | 'number-pad';
  autoComplete?:
    'name' | 'email' | 'tel' | 'new-password' | 'current-password' | 'off';
  onFocus?: () => void;
  onBlur?: () => void;
  trailing?: ReactNode;
  maxLength?: number;
  multiline?: boolean;
  testID?: string;
  errorTestID?: string;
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
  onFocus,
  onBlur,
  trailing,
  maxLength,
  multiline = false,
  testID,
  errorTestID,
  returnKeyType = 'next',
  onSubmitEditing,
  selectTextOnFocus,
}: TextInputFieldProps) {
  const theme = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const [isFocused, setIsFocused] = useState(false);

  const handleFocus = () => {
    setIsFocused(true);
    onFocus?.();
  };

  const handleBlur = () => {
    setIsFocused(false);
    onBlur?.();
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>

      <View
        testID="text-inputfield-shell"
        style={[
          styles.inputShell,
          error ? styles.inputShellError : null,
          isFocused && !error ? styles.inputShellFocused : null,
        ]}
      >
        <TextInput
          testID={testID}
          style={[
            styles.input,
            trailing ? styles.inputWithTrailing : null,
            multiline ? styles.multilineInput : null,
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.muted}
          editable={editable}
          secureTextEntry={secureTextEntry}
          autoCapitalize={autoCapitalize}
          readOnly={readOnly}
          keyboardType={keyboardType}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : undefined}
          {...(autoComplete ? { autoComplete } : {})}
          onFocus={handleFocus}
          {...(editable ? { onBlur: handleBlur } : {})}
          accessibilityLabel={label}
          {...(maxLength !== undefined ? { maxLength } : {})}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          selectTextOnFocus={selectTextOnFocus}
        />

        {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      </View>

      {error ? (
        <Text style={styles.error} testID={errorTestID}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}
