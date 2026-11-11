import { StyleSheet } from 'react-native';

import { getTheme } from '../../../../theme/theme';
import { createStyles } from './StatusToggle.styles';

describe('StatusToggle styles', () => {
  const light = getTheme('light');
  const dark = getTheme('dark');

  it('uses the brighter status color for labels in both themes', () => {
    const lightStyles = createStyles(light);
    const darkStyles = createStyles(dark);

    expect(StyleSheet.flatten(lightStyles.openLabel).color).toBe(
      light.colors.green,
    );
    expect(StyleSheet.flatten(lightStyles.pausedLabel).color).toBe(
      light.colors.error,
    );
    expect(StyleSheet.flatten(darkStyles.openLabel).color).toBe(
      dark.colors.green,
    );
    expect(StyleSheet.flatten(darkStyles.pausedLabel).color).toBe(
      dark.colors.error,
    );
  });

  it('uses consistent pill dimensions across devices', () => {
    const pill = StyleSheet.flatten(createStyles(light).pill);

    expect({ width: pill.minWidth, height: pill.height }).toEqual({
      width: 80,
      height: 36,
    });
  });
});
