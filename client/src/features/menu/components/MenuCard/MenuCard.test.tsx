import { act } from 'react';
import { StyleSheet } from 'react-native';
import renderer from 'react-test-renderer';
import strings from '../../../../constants/strings.json';
import { getTheme } from '../../../../theme/theme';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { radius } from '../../../../theme/radius';
import type { MenuCardProps } from './MenuCard';
import { MenuCard } from './MenuCard';

const theme = getTheme('light');

async function renderCard(
  overrides: Partial<MenuCardProps> = {},
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  const props: MenuCardProps = {
    title: strings.menu.cards.user[0]!,
    ...overrides,
  };
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <MenuCard {...props} />
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('MenuCard', () => {
  it('renders the given placeholder title', async () => {
    const tree = await renderCard();

    expect(tree.root.findByProps({ children: 'Menu Item' })).toBeDefined();
  });

  it('styles the card with shared tokens', async () => {
    const tree = await renderCard();

    const card = tree.root.findByProps({ testID: 'menu-card-Menu Item' });
    const cardStyle = StyleSheet.flatten(
      typeof card.props.style === 'function'
        ? card.props.style({ pressed: false })
        : card.props.style,
    );

    expect(cardStyle.backgroundColor).toBe(theme.colors.card);
    expect(cardStyle.borderColor).toBe(theme.colors.cardBorder);
    expect(cardStyle.borderRadius).toBe(radius.card);
  });

  it('invokes onPress when pressed', async () => {
    const onPress = jest.fn();
    const tree = await renderCard({ title: 'Orders', onPress });

    const card = tree.root.findByProps({ testID: 'menu-card-Orders' });
    await act(async () => {
      card.props.onPress();
    });

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('stays inert when no handler is provided', async () => {
    const tree = await renderCard({ title: strings.menu.cards.chef[0]! });

    const card = tree.root.findByProps({
      testID: `menu-card-${strings.menu.cards.chef[0]!}`,
    });

    expect(card.props.onPress).toBeUndefined();
  });
});
