# Quickstart: Implement Light and Dark Themes

**Feature**: 004-light-dark-theme | Validation guide — prove the feature works end-to-end.

## Prerequisites

- Node 22, dependencies installed (`npm install` at repo root)
- Android emulator (system Dark mode togglable in Settings → Display) or any desktop
  browser for web

## Automated validation

```bash
npm run typecheck
npm run lint:client
npm run format:check:client
npm run test:client
```

All four MUST exit 0. The client suite includes:

1. Theme structural tests — palette hex-once, light/dark key parity, hero invariants,
   fallback rule.
2. Provider tests — default light resolution, dark override, error outside provider.
3. Greeting tests — component renders correctly inside the provider under both schemes.

## Hardcoded-color audit

```bash
grep -rInE '#[0-9A-Fa-f]{6}' client/src client/app --exclude-dir=theme
```

Expected output: empty.

## Manual scenarios

### Scenario A — Web follows browser preference

1. `npx expo start` from repo root, press `w`.
2. DevTools → Rendering → Emulate CSS media `prefers-color-scheme: dark`.
3. **Expect**: quiet surfaces/cards turn dark gray; text turns light; yellow hero and its
   white greeting unchanged.
4. Switch emulation to `light`. **Expect**: original look returns without reload.
5. Clear emulation entirely. **Expect**: falls back to the Light look.

### Scenario B — Android follows system setting

1. Launch on emulator; Settings → Display → Dark theme ON.
2. Return to app. **Expect** dark presentation as above, no restart.
3. Toggle Dark OFF. **Expect** live return to light presentation.

### Scenario C — Mode-aware welcome screen

Toggle the scheme with the app open. **Expect**: the welcome screen's background flips
between light gray (`surface`) and near-black, while heading/subtitle text flips between
dark grays and light grays. Brand yellow remains available via `background`/`accent`
tokens for brand-forward surfaces in future screens (token-level hero invariance is
covered by theme structural tests).

## Using the theme in new screens (canonical pattern)

Every future screen/component — User side or Chef side — consumes the shared resolved
theme exactly like this; never import static color modules and never write mode branches:

```tsx
// features/<x>/components/MyCard.tsx
import { useMemo } from 'react';
import { View, Text } from 'react-native';
import { useTheme } from '../../../theme/ThemeProvider';
import { createStyles } from './MyCard.styles';

export function MyCard() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.card}>
      <Text style={theme.typography.textStyles.itemTitle}>Title</Text>
    </View>
  );
}
```

```ts
// MyCard.styles.ts
import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = ({ colors, spacing }: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.card,
      borderColor: colors.cardBorder,
      padding: spacing.m,
    },
  });
```

Rules embedded above: colors via `useTheme()` only · styles as factory taking colors ·
zero hex literals outside `client/src/theme/` · zero `if (dark)` checks in components.
