import { act } from 'react';
import { Modal, Text } from 'react-native';
import renderer from 'react-test-renderer';

import { fonts } from '../../theme/fonts';
import { typography } from '../../theme/typography';
import { dimensions } from '../../theme/dimensions';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { AppSelect, resolvePlacement, type AppSelectOption } from './AppSelect';

const OPTIONS: AppSelectOption[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'snacks', label: 'Snacks' },
];

async function renderSelect(
  overrides: Partial<Parameters<typeof AppSelect>[0]> = {},
) {
  let tree!: renderer.ReactTestRenderer;
  const onSelect = jest.fn();
  await act(async () => {
    tree = renderer.create(
      <ThemeProvider>
        <AppSelect
          value="lunch"
          options={OPTIONS}
          placeholder="Category"
          triggerTestID="select"
          accessibilityLabel="Category"
          onSelect={onSelect}
          {...overrides}
        />
      </ThemeProvider>,
    );
  });
  return { tree, onSelect };
}

function findOne(
  tree: renderer.ReactTestRenderer,
  testID: string,
): renderer.ReactTestInstance {
  return tree.root.findByProps({ testID });
}

describe('AppSelect', () => {
  it('shows the selected label on the closed trigger and no option rows', async () => {
    const { tree } = await renderSelect();

    expect(findOne(tree, 'select').props.accessibilityState).toMatchObject({
      expanded: false,
    });
    expect(() => findOne(tree, 'select-option-lunch')).toThrow();
    expect(tree.root.findByProps({ children: 'Lunch' })).toBeDefined();
  });

  it('opens a compact overlay with plain labels and a checkmark on the selected row', async () => {
    const { tree } = await renderSelect();

    await act(async () => {
      findOne(tree, 'select').props.onPress();
    });

    for (const option of OPTIONS) {
      expect(findOne(tree, `select-option-${option.id}`)).toBeDefined();
    }
    expect(findOne(tree, 'select').props.accessibilityState).toMatchObject({
      expanded: true,
    });
    expect(
      findOne(tree, 'select-option-lunch').findAllByProps({ name: 'check' })
        .length,
    ).toBeGreaterThan(0);
    expect(
      findOne(tree, 'select-option-breakfast').findAllByProps({
        name: 'check',
      }),
    ).toHaveLength(0);
    expect(
      findOne(tree, 'select-option-breakfast').findByType(Text).props.children,
    ).toBe('Breakfast');
  });

  it('emits the chosen id and closes after picking an option', async () => {
    const { tree, onSelect } = await renderSelect();

    await act(async () => {
      findOne(tree, 'select').props.onPress();
    });
    await act(async () => {
      findOne(tree, 'select-option-snacks').props.onPress();
    });

    expect(onSelect).toHaveBeenCalledWith('snacks');
    expect(() => findOne(tree, 'select-option-snacks')).toThrow();
  });

  it('closes via backdrop tap or trigger toggle without selecting', async () => {
    const { tree, onSelect } = await renderSelect();

    await act(async () => {
      findOne(tree, 'select').props.onPress();
    });
    await act(async () => {
      findOne(tree, 'select-backdrop').props.onPress();
    });
    expect(onSelect).not.toHaveBeenCalled();

    await act(async () => {
      findOne(tree, 'select').props.onPress();
    });
    expect(findOne(tree, 'select-option-lunch')).toBeDefined();
    // Let the duplicate-close latch window elapse before the closing tap.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 320));
    });
    await act(async () => {
      findOne(tree, 'select').props.onPress();
    });
    expect(() => findOne(tree, 'select-option-lunch')).toThrow();
  });

  it('falls back to the placeholder for empty and unknown values', async () => {
    const { tree } = await renderSelect({ value: '' });

    expect(findOne(tree, 'select').props.accessibilityLabel).toBe('Category');
    expect(tree.root.findByProps({ children: 'Category' })).toBeDefined();
  });

  it('keeps compact plain-text styling on option rows', async () => {
    const { tree } = await renderSelect();

    await act(async () => {
      findOne(tree, 'select').props.onPress();
    });

    const label = findOne(tree, 'select-option-lunch')
      .findAllByType(Text)
      .find((node) => node.props.children === 'Lunch')!;
    expect(label.props.style).toEqual(
      expect.objectContaining({
        fontFamily: fonts.nunitoRegular,
        fontSize: typography.size.sm,
      }),
    );
  });

  it('anchors the open list inside its own stacking context, never a viewport modal', async () => {
    const { tree } = await renderSelect();

    await act(async () => {
      findOne(tree, 'select').props.onPress();
    });
    expect(findOne(tree, 'select-option-lunch')).toBeDefined();
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);

    const anchoredList = tree.root.find(
      (node) =>
        Array.isArray(node.props.style) &&
        node.props.style.some(
          (part: Record<string, unknown>) => part?.top === '100%',
        ),
    );

    // Walk up from the anchored list to its nearest positioned ancestor:
    // some intermediate layers are composites without styles.
    const stylePartsOf = (
      node: renderer.ReactTestInstance,
    ): Record<string, unknown>[] => {
      const style = node.props.style;
      return Array.isArray(style) ? style : [style];
    };
    const hasRelativeWrap = (
      node: renderer.ReactTestInstance | null,
    ): boolean =>
      !!node &&
      stylePartsOf(node).some((part) => part?.position === 'relative');
    let ancestor = anchoredList.parent;
    while (ancestor && !hasRelativeWrap(ancestor)) {
      ancestor = ancestor.parent;
    }
    expect(hasRelativeWrap(ancestor)).toBe(true);
  });
});

describe('resolvePlacement', () => {
  it('drops down capped to the max height when the space below is generous', () => {
    const placement = resolvePlacement(100, 44, 0, 900, 4);

    expect(placement.dropUp).toBe(false);
    expect(placement.maxListHeight).toBe(dimensions.dropdownListMaxHeight);
  });

  it('prefers dropping down with a clamped height while that side stays useful', () => {
    // ~140px below, plenty above: reference design keeps the list anchored
    // under the field and scrolls internally instead of flipping up.
    const placement = resolvePlacement(410, 44, 0, 600, 4);

    expect(placement.dropUp).toBe(false);
    expect(placement.maxListHeight).toBe(142);
  });

  it('flips up only when the space below cannot show useful rows', () => {
    const placement = resolvePlacement(340, 44, 0, 400, 4);

    expect(placement.dropUp).toBe(true);
    expect(placement.maxListHeight).toBe(dimensions.dropdownListMaxHeight);
  });

  it('shrinks the list to the roomier side when neither side fully fits', () => {
    const placement = resolvePlacement(180, 44, 0, 300, 4);

    expect(placement.dropUp).toBe(true);
    expect(placement.maxListHeight).toBe(176);
    expect(placement.maxListHeight).toBeLessThan(
      dimensions.dropdownListMaxHeight,
    );
  });
});
