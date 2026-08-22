import { act } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../constants/strings.json';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { Greeting } from './Greeting';

async function renderGreeting() {
  let tree: renderer.ReactTestRenderer | undefined;
  await act(async () => {
    tree = renderer.create(<Greeting />);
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
    const root = await renderGreeting();

    const container = root.findByType(View);
    const flattenedStyle = StyleSheet.flatten(container.props.style);

    expect(flattenedStyle.flex).toBe(1);
    expect(flattenedStyle.backgroundColor).toBe(colors.background);
    expect(colors.background).toBe('#ECA508');
  });

  it('renders white text in the Poppins typeface', async () => {
    const root = await renderGreeting();

    const greeting = root.findByProps({ children: strings.home.greeting });
    const style = StyleSheet.flatten(greeting.props.style);

    expect(style.fontFamily).toBe(typography.family.semibold);
    expect(style.color).toBe(colors.textPrimary);
    expect(String(style.fontFamily)).toContain('Poppins');
  });
});
