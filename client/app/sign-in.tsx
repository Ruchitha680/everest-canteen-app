import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import strings from '../src/constants/strings.json';
import { useTheme } from '../src/theme/ThemeProvider';
import type { Theme } from '../src/theme/theme';

const createStyles = ({ colors, spacing, typography }: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    title: typography.textStyles.sectionHeading,
    subtitle: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.muted,
      textAlign: 'center',
      marginTop: spacing.md,
    },
  });

export default function SignIn() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{strings.signIn.title}</Text>
      <Text style={styles.subtitle}>{strings.signIn.subtitle}</Text>
    </View>
  );
}
