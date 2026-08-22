import { act } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../constants/strings.json';
import { getTheme } from '../../theme/theme';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { Greeting } from './Greeting';

async function renderGreeting(colorScheme?: 'light' | 'dark' | null) {
  let tree: renderer.ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme={colorScheme}>
        <Greeting />
      </ThemeProvider>,
    );
  });
  return tree!.root;
}

describe('Greeting', () => {
  it('renders the centralized greeting and subtitle strings', async () => {
    const root = await renderGreeting();

    const texts = root.findAllByType(Text);
    const renderedTexts = texts.map((node) => node.props.children);

    expect(renderedTexts).toContain(strings.home.greeting);
    expect(renderedTexts).toContain(strings.home.subtitle);
  });

  it('uses the brand yellow background in a responsive flex layout', async () => {
    const theme = getTheme('light');
    const root = await renderGreeting();

    const container = root.findByType(View);
    const flattenedStyle = StyleSheet.flatten(container.props.style);

    expect(flattenedStyle.flex).toBe(1);
    expect(flattenedStyle.backgroundColor).toBe(theme.colors.background);
    expect(theme.colors.background).toBe('#ECA508');
  });

  it('renders white text in the Poppins typeface', async () => {
    const theme = getTheme('light');
    const root = await renderGreeting();

    const greeting = root.findByProps({ children: strings.home.greeting });
    const style = StyleSheet.flatten(greeting.props.style);

    expect(style.fontFamily).toBe(theme.typography.family.semibold);
    expect(style.color).toBe(theme.colors.textPrimary);
    expect(String(style.fontFamily)).toContain('Poppins');
  });

  it('keeps the hero look identical when rendered in dark mode', async () => {
    const light = getTheme('light');
    const dark = getTheme('dark');

    const root = await renderGreeting('dark');
    const flattenedStyle = StyleSheet.flatten(
      root.findByType(View).props.style,
    );

    expect(flattenedStyle.backgroundColor).toBe(dark.colors.background);
    expect(flattenedStyle.backgroundColor).toBe(light.colors.background);
  });
});
