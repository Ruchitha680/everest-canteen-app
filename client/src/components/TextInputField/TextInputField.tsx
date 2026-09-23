import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Text, TextInput, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { Tooltip } from '../Tooltip/Tooltip';
import { createStyles } from './TextInputField.styles';

const LIMIT_FLASH_MS = 2500;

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
  charCount?: boolean;
  charLimitMessage?: string;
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
  charCount = false,
  charLimitMessage,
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
  const [limitFlash, setLimitFlash] = useState(false);

  useEffect(() => {
    if (!limitFlash) {
      return undefined;
    }
    const timer = setTimeout(() => setLimitFlash(false), LIMIT_FLASH_MS);
    return () => clearTimeout(timer);
  }, [limitFlash]);

  const handleFocus = () => {
    setIsFocused(true);
    onFocus?.();
  };

  const handleBlur = () => {
    setIsFocused(false);
    onBlur?.();
  };

  const handleChangeText = (text: string) => {
    onChangeText(text);
    if (
      charLimitMessage !== undefined &&
      maxLength !== undefined &&
      text.length >= maxLength
    ) {
      setLimitFlash(true);
    }
  };

  const inputShell = (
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
        onChangeText={handleChangeText}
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
  );

  const limitReached =
    charLimitMessage !== undefined &&
    maxLength !== undefined &&
    value.length >= maxLength;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>

      {charLimitMessage ? (
        <Tooltip
          content={limitReached ? charLimitMessage : ''}
          testID="char-limit-tooltip"
          wrapperStyle={styles.tooltipWrapper}
          textStyle={{ color: theme.colors.accent }}
          visible={limitReached && limitFlash}
        >
          {inputShell}
        </Tooltip>
      ) : (
        inputShell
      )}

      {error ? (
        <Text style={styles.error} testID={errorTestID}>
          {error}
        </Text>
      ) : null}

      {charCount && maxLength !== undefined ? (
        <View style={styles.charCountRow}>
          <Text style={styles.charCount}>{`${value.length}/${maxLength}`}</Text>
        </View>
      ) : null}
    </View>
  );
}
