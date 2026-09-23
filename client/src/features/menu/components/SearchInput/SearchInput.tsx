import { useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './SearchInput.styles';

const MAX_QUERY_LENGTH = 100;

interface SearchInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
}

/** Shared case-insensitive search field above the category pills. */
export function SearchInput({
  value,
  onChangeText,
  placeholder = strings.menu.searchPlaceholder,
}: SearchInputProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const hasQuery = value.trim().length > 0;

  return (
    <View
      style={[styles.field, isFocused && styles.fieldFocused]}
      testID="menu-search"
    >
      <Feather
        name="search"
        size={theme.typography.size.md}
        color={theme.colors.textSecondary}
      />
      <TextInput
        ref={inputRef}
        testID="menu-search-input"
        style={styles.input}
        value={value}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.muted}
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
          testID="menu-search-clear"
          accessibilityRole="button"
          accessibilityLabel={strings.menu.clearSearch}
          onPress={() => {
            onChangeText('');
          }}
          hitSlop={8}
        >
          <Feather
            name="x-circle"
            size={theme.typography.size.md}
            color={theme.colors.textSecondary}
          />
        </Pressable>
      ) : null}
    </View>
  );
}
