import { StyleSheet } from 'react-native';

import { getTheme } from '../../../../theme/theme';
import { createStyles } from './StatusToggle.styles';

describe('StatusToggle styles', () => {
  const light = getTheme('light');
  const dark = getTheme('dark');

  it('uses white labels in light mode and black labels in dark mode', () => {
    const lightStyles = createStyles(light);
    const darkStyles = createStyles(dark);

    expect(StyleSheet.flatten(lightStyles.openLabel).color).toBe('#FFFFFF');
    expect(StyleSheet.flatten(lightStyles.pausedLabel).color).toBe('#FFFFFF');
    expect(StyleSheet.flatten(darkStyles.openLabel).color).toBe('#000000');
    expect(StyleSheet.flatten(darkStyles.pausedLabel).color).toBe('#000000');
  });

  it('uses consistent pill dimensions across devices', () => {
    const pill = StyleSheet.flatten(createStyles(light).pill);

    expect({ width: pill.minWidth, height: pill.height }).toEqual({
      width: 104,
      height: 36,
    });
  });
});
