import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

import { ThemeProvider } from '../../theme/ThemeProvider';
import { Card } from './Card';

async function renderCard() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <Card testID="subject-card">
          <Text>inside</Text>
        </Card>
      </ThemeProvider>,
    );
  });
  return tree;
}

describe('Card', () => {
  it('renders children inside a themed surface container', async () => {
    const tree = await renderCard();

    const card = tree.toJSON() as unknown as {
      type: string;
      props: { testID?: string; style?: Record<string, unknown> };
      children: unknown[];
    };

    expect(card.type).toBe('View');
    expect(card.props.testID).toBe('subject-card');
    expect(card.props.style).toMatchObject({
      backgroundColor: expect.any(String),
      borderRadius: expect.any(Number),
      borderWidth: 1,
    });
    expect(JSON.stringify(card.children)).toContain('inside');
  });

  it('applies the tight padding scale and a custom radius override', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <Card padding="tight" radius={18} testID="tight-card">
            <Text>inside</Text>
          </Card>
        </ThemeProvider>,
      );
    });

    const card = tree.toJSON() as unknown as {
      props: {
        style?:
          Record<string, unknown> | Array<Record<string, unknown> | undefined>;
      };
    };
    const styleList = Array.isArray(card.props.style)
      ? card.props.style
      : [card.props.style];
    const flat = Object.assign(
      {},
      ...(styleList.filter(Boolean) as Array<Record<string, unknown>>),
    );
    expect(flat.padding).toBe(12);
    expect(flat.borderRadius).toBe(18);
  });
});
