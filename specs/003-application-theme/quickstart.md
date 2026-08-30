# Quickstart: Using the Application Theme

**Date**: 2026-08-22 | **Feature**: [spec.md](./spec.md)

## How a screen uses the theme

```tsx
import { StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme/theme';

export function MenuCard() {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Paneer Butter Masala</Text>
      <Text style={theme.typography.textStyles.price}>₹120</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.card,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.card,
    padding: theme.spacing.lg,
    ...theme.shadow,
  },
  title: {
    color: theme.colors.heading,
    fontFamily: theme.fonts.semibold,
    fontSize: theme.typography.size.lg,
  },
});
```

Rules of thumb:

- Need a value? `theme.<group>.<name>` — never type a hex or font name by hand.
- Value missing from the theme? Add the token to the theme FIRST, then use it.
- Text role matches a ready-made style (price, subtitle…)? Use
  `theme.typography.textStyles.<role>` directly.

## Verification commands (repository root)

```bash
npm run typecheck            # strict TS across client
npm run lint:client          # eslint
npm run format:check:client  # prettier
npm run test:client          # jest-expo suite (existing tests must pass untouched)
```

All four must exit green on this branch.

## Manual sanity check (optional but nice)

```bash
grep -rniE "#[0-9a-f]{6}" client/src --include="*.ts*" -l | grep -v "src/theme"
# expect: no results
```
