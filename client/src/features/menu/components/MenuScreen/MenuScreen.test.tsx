import { act } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../../../constants/strings.json';
import { getTheme } from '../../../../theme/theme';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import { MenuCard } from '../MenuCard/MenuCard';
import { MenuScreen } from './MenuScreen';

jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

function expectedCopy(role: Role) {
  const word = role === 'user' ? 'User' : 'Chef';
  return {
    welcome: strings.menu.welcomeTemplate.replace('{role}', word),
    heading: strings.menu.headingTemplate.replace('{role}', word),
    roleLine: `${strings.menu.roleLabel} ${word}`,
  };
}

async function renderMenu(
  role: Role,
  colorScheme: 'light' | 'dark' = 'light',
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider colorScheme={colorScheme}>
        <MenuScreen role={role} />
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('MenuScreen', () => {
  it.each([['user'], ['chef']] as const)(
    'greets a signed-in %s by role',
    async (role) => {
      const tree = await renderMenu(role);
      const { welcome, heading, roleLine } = expectedCopy(role);

      const texts = tree.root
        .findAllByType(Text)
        .map((node) => node.props.children);

      expect(texts).toContain(strings.auth.appName);
      expect(texts).toContain(welcome);
      expect(texts).toContain(heading);
      expect(texts).toContain(roleLine);
    },
  );

  it.each([['user'], ['chef']] as const)(
    'shows the %s placeholder card set',
    async (role) => {
      const tree = await renderMenu(role);
      const expectedTitles = strings.menu.cards[role];

      for (const title of expectedTitles) {
        expect(
          tree.root.findByProps({ testID: `menu-card-${title}` }),
        ).toBeDefined();
        expect(tree.root.findByProps({ children: title })).toBeDefined();
      }

      const allCards = tree.root.findAllByType(MenuCard);
      expect(allCards.length).toBe(expectedTitles.length);
    },
  );

  it('keeps the other role’s cards out of view', async () => {
    const userTree = await renderMenu('user');
    const chefTree = await renderMenu('chef');

    const userTitles = userTree.root
      .findAllByType(Text)
      .map((node) => node.props.children);
    const chefTitles = chefTree.root
      .findAllByType(Text)
      .map((node) => node.props.children);

    for (const title of strings.menu.cards.chef) {
      if (!strings.menu.cards.user.includes(title)) {
        expect(userTitles).not.toContain(title);
      }
    }
    for (const title of strings.menu.cards.user) {
      if (!strings.menu.cards.chef.includes(title)) {
        expect(chefTitles).not.toContain(title);
      }
    }
  });

  it('renders dark surfaces and cards in dark mode', async () => {
    const dark = getTheme('dark');
    const tree = await renderMenu('user', 'dark');

    const views = tree.root.findAllByType(View);
    expect(StyleSheet.flatten(views[0]!.props.style).backgroundColor).toBe(
      dark.colors.surface,
    );

    const card = tree.root.findByProps({ testID: 'menu-card-Orders' });
    const cardStyle = StyleSheet.flatten(
      typeof card.props.style === 'function'
        ? card.props.style({ pressed: false })
        : card.props.style,
    );
    expect(cardStyle.backgroundColor).toBe(dark.colors.card);
  });

  it('caps and centers the content column on wide viewports', async () => {
    const tree = await renderMenu('chef');

    const scroll = tree.root.findByType(ScrollView);
    const contentStyle = StyleSheet.flatten(scroll.props.contentContainerStyle);
    expect(contentStyle.maxWidth).toBe(580);
    expect(contentStyle.alignSelf).toBe('center');
  });
});
