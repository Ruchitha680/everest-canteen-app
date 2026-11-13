import { AppText as Text } from '../AppText/AppText';
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './AppTextInput.styles';

interface AppTextInputProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  placeholder?: string;
  keyboardType?: 'default' | 'email-address';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  testID?: string;
  returnKeyType?: 'next' | 'done' | 'search';
  onSubmitEditing?: () => void;
  selectTextOnFocus?: boolean;
  maxLength?: number;
  editable?: boolean;
  backgroundColor?: string;
}

export function AppTextInput({
  label,
  value,
  onChangeText,
  error,
  placeholder,
  keyboardType,
  autoCapitalize,
  testID,
  returnKeyType,
  onSubmitEditing,
  selectTextOnFocus,
  maxLength,
  editable,
  backgroundColor,
}: AppTextInputProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[
          styles.input,
          backgroundColor ? { backgroundColor } : null,
          focused && !error ? styles.inputFocused : null,
          error ? styles.inputError : null,
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.placeholder}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        testID={testID}
        {...(returnKeyType ? { returnKeyType } : {})}
        {...(onSubmitEditing ? { onSubmitEditing } : {})}
        selectTextOnFocus={selectTextOnFocus}
        {...(maxLength !== undefined ? { maxLength } : {})}
        {...(editable !== undefined ? { editable } : {})}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}
