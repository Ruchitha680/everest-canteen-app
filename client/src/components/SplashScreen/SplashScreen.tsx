import { useEffect, useMemo } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import strings from '../../constants/strings.json';
import { useTheme } from '../../theme/ThemeProvider';
import type { Theme } from '../../theme/theme';
import { createStyles } from './SplashScreen.styles';

const SPLASH_DURATION_MS = 2000;

export function SplashScreen() {
  const theme: Theme = useTheme();
  const router = useRouter();
  const styles = useMemo(() => createStyles(theme), [theme]);

  useEffect(() => {
    const timer = setTimeout(
      () => router.replace('/sign-in'),
      SPLASH_DURATION_MS,
    );
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <View style={styles.container}>
      <View style={styles.mark}>
        <View style={styles.markKnob} />
        <View style={styles.markDome} />
        <View style={styles.markBase} />
      </View>
      <Text style={styles.title}>{strings.app.name}</Text>
      <Text style={styles.tagline}>{strings.app.tagline}</Text>
    </View>
  );
}
