import { useMemo, useRef, useState } from 'react';
import { Pressable, TextInput } from 'react-native';
import { Feather } from '@expo/vector-icons';
import strings from '../../constants/strings.json';
import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './SearchInput.styles';

const MAX_QUERY_LENGTH = 100;

export interface SearchInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  testIDPrefix?: string;
}

export function SearchInput({
  value,
  onChangeText,
  placeholder = strings.menu.searchPlaceholder,
  testIDPrefix = 'menu-search',
}: SearchInputProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const hasQuery = value.trim().length > 0;

  return (
    <Pressable
      style={[styles.field, isFocused && styles.fieldFocused]}
      testID={testIDPrefix}
      onPress={() => inputRef.current?.focus()}
      accessible={false}
    >
      <Feather
        name="search"
        size={theme.typography.iconSize.md}
        color={theme.colors.textSecondary}
      />
      <TextInput
        ref={inputRef}
        testID={`${testIDPrefix}-input`}
        style={styles.input}
        value={value}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.placeholder}
        onChangeText={onChangeText}
        onFocus={() => {
          setIsFocused(true);
        }}
        onBlur={() => {
          setIsFocused(false);
        }}
        maxLength={MAX_QUERY_LENGTH}
        returnKeyType="search"
        selectTextOnFocus
        onSubmitEditing={() => {
          inputRef.current?.blur();
        }}
      />
      {hasQuery ? (
        <Pressable
          testID={`${testIDPrefix}-clear`}
          accessibilityRole="button"
          accessibilityLabel={strings.menu.clearSearch}
          onPress={() => {
            onChangeText('');
          }}
          hitSlop={8}
        >
          <Feather
            name="x-circle"
            size={theme.typography.iconSize.md}
            color={theme.colors.textSecondary}
          />
        </Pressable>
      ) : null}
    </Pressable>
  );
}
