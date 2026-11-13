import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import { createStyles } from './AuthField.styles';

export interface AuthFieldProps {
  label: string;
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string | null;
  secure?: boolean;
  keyboardType?: 'email-address' | 'default' | 'numeric';
  autoComplete?: 'email' | 'password' | 'off';
  testID?: string;
  returnKeyType?: 'next' | 'done';
  onSubmitEditing?: () => void;
  selectTextOnFocus?: boolean;
}

interface EyeIconProps {
  hidden: boolean;
}

function EyeIcon({ hidden }: EyeIconProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(theme, { scale: responsive.scale }),
    [theme, responsive.width],
  );

  return (
    <View style={styles.icon} testID={hidden ? 'eye-off' : 'eye'}>
      <Feather
        name={hidden ? 'eye-off' : 'eye'}
        size={styles.icon.fontSize}
        color={theme.colors.textSecondary}
      />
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
  returnKeyType = 'next',
  onSubmitEditing,
  selectTextOnFocus,
}: AuthFieldProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const fieldScale = !responsive.isPhone
    ? (base: number) => Math.round(base * 0.8)
    : responsive.scale;
  const styles = useMemo(
    () => createStyles(theme, { scale: fieldScale }),
    [theme, responsive.width],
  );
  const [secureVisible, setSecureVisible] = useState(false);

  const masked = secure && !secureVisible;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          testID={testID}
          style={[
            styles.input,
            secure ? styles.inputSecure : null,
            error ? styles.inputError : null,
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.placeholder}
          keyboardType={keyboardType}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect={false}
          underlineColorAndroid="transparent"
          secureTextEntry={masked}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          selectTextOnFocus={selectTextOnFocus}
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
