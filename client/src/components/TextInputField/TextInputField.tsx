import { AppText as Text } from '../AppText/AppText';
import { useMemo, useState, type ReactNode } from 'react';
import {
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { Tooltip } from '../Tooltip/Tooltip';
import { createStyles } from './TextInputField.styles';

interface TextInputFieldProps {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  error?: string | null;
  errorContent?: ReactNode;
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
  charCount?: boolean;
  charLimitMessage?: string;
  multiline?: boolean;
  testID?: string;
  errorTestID?: string;
  returnKeyType?: 'next' | 'done';
  onSubmitEditing?: () => void;
  selectTextOnFocus?: boolean;
  style?: StyleProp<ViewStyle>;
  shellStyle?: StyleProp<ViewStyle>;
  focusShellStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  labelStyle?: StyleProp<TextStyle>;
}

export function TextInputField({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  errorContent,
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
  charCount = false,
  charLimitMessage,
  multiline = false,
  testID,
  errorTestID,
  returnKeyType = 'next',
  onSubmitEditing,
  selectTextOnFocus,
  style,
  shellStyle,
  focusShellStyle,
  inputStyle,
  labelStyle,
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

  const inputShell = (
    <View
      testID="text-inputfield-shell"
      style={[
        styles.inputShell,
        shellStyle,
        error ? styles.inputShellError : null,
        isFocused && !error ? styles.inputShellFocused : null,
        isFocused && !error ? focusShellStyle : null,
      ]}
    >
      <TextInput
        testID={testID}
        style={[
          styles.input,
          trailing ? styles.inputWithTrailing : null,
          multiline ? styles.multilineInput : null,
          inputStyle,
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.placeholder}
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
  );

  const limitReached =
    charLimitMessage !== undefined &&
    maxLength !== undefined &&
    value.length >= maxLength;

  return (
    <View style={[styles.container, style]}>
      {label ? <Text style={[styles.label, labelStyle]}>{label}</Text> : null}

      {charLimitMessage ? (
        <Tooltip
          content={limitReached ? charLimitMessage : ''}
          testID="char-limit-tooltip"
          wrapperStyle={styles.tooltipWrapper}
          textStyle={{ color: theme.colors.accent }}
          visible={limitReached && isFocused}
        >
          {inputShell}
        </Tooltip>
      ) : (
        inputShell
      )}

      {error
        ? (errorContent ?? (
            <Text style={styles.error} testID={errorTestID}>
              {error}
            </Text>
          ))
        : null}

      {charCount && maxLength !== undefined ? (
        <View style={styles.charCountRow}>
          <Text style={styles.charCount}>{`${value.length}/${maxLength}`}</Text>
        </View>
      ) : null}
    </View>
  );
}
