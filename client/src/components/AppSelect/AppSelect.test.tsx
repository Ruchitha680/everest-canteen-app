import { act } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import renderer from 'react-test-renderer';

import { fonts } from '../../theme/fonts';
import { typography } from '../../theme/typography';
import { dimensions } from '../../theme/dimensions';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { AppSelect, resolvePlacement, type AppSelectOption } from './AppSelect';
import { pressSelectTrigger } from './testing';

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

    await pressSelectTrigger(tree, 'select');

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

    await pressSelectTrigger(tree, 'select');
    await act(async () => {
      findOne(tree, 'select-option-snacks').props.onPress();
    });

    expect(onSelect).toHaveBeenCalledWith('snacks');
    expect(() => findOne(tree, 'select-option-snacks')).toThrow();
  });

  it('stays steady through the opening burst, then closes and reopens freely', async () => {
    const { tree, onSelect } = await renderSelect();

    await pressSelectTrigger(tree, 'select');
    // Trailing dispatch of the opening press landing on the backdrop is
    // swallowed — the list must not blink shut.
    await act(async () => {
      findOne(tree, 'select-backdrop').props.onPress();
    });
    expect(findOne(tree, 'select-option-lunch')).toBeDefined();
    expect(onSelect).not.toHaveBeenCalled();

    // A genuine later backdrop tap closes…
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 320));
    });
    await act(async () => {
      findOne(tree, 'select-backdrop').props.onPress();
    });
    expect(() => findOne(tree, 'select-option-lunch')).toThrow();

    // …and an immediate reopen is never blocked by a dead window.
    await pressSelectTrigger(tree, 'select');
    expect(findOne(tree, 'select-option-lunch')).toBeDefined();

    // Trigger toggle closes again once the duplicate window has passed.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 320));
    });
    await pressSelectTrigger(tree, 'select');
    expect(() => findOne(tree, 'select-option-lunch')).toThrow();
  });

  it('stretches the press-catcher across the host card to dismiss on any outside touch', async () => {
    const boundsRef: React.RefObject<View | null> = { current: null };
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <View ref={boundsRef} testID="sheet" style={{ height: 600 }}>
            <AppSelect
              value="lunch"
              options={OPTIONS}
              placeholder="Category"
              triggerTestID="select"
              accessibilityLabel="Category"
              boundsRef={boundsRef}
              onSelect={jest.fn()}
            />
          </View>
        </ThemeProvider>,
      );
    });

    // The jest preset gives every View the SAME measureInWindow mock, so a
    // single rect shapes all measured calls. Report the host card and press
    // the trigger — the whole card (400x600 at wrap origin) must become the
    // press-catcher and dismiss the list on any touch.
    await act(async () => {
      const trigger = tree.root.findAll(
        (n) => n.props.testID === 'select',
      )[0] as renderer.ReactTestInstance;
      const host = trigger.findAll(
        (n) =>
          n.instance !== null &&
          typeof (n.instance as { measureInWindow?: unknown })
            .measureInWindow === 'function',
      )[0];
      (
        host?.instance as { measureInWindow: jest.Mock }
      ).measureInWindow.mockImplementation?.(
        (callback: (x: number, y: number, w: number, h: number) => void) => {
          callback(0, 0, 400, 600);
        },
      );
      trigger.props.onPress();
    });

    const backdropStyle = StyleSheet.flatten(
      findOne(tree, 'select-backdrop').props.style,
    );
    expect(backdropStyle).toMatchObject({
      left: 0,
      top: 0,
      width: 400,
      height: 600,
    });

    // A touch anywhere on the card closes the list instantly.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 320));
    });
    await act(async () => {
      findOne(tree, 'select-backdrop').props.onPress();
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

    await pressSelectTrigger(tree, 'select');

    const label = findOne(tree, 'select-option-lunch')
      .findAllByType(Text)
      .find((node) => node.props.children === 'Lunch')!;
    expect(label.props.style).toEqual(
      expect.objectContaining({
        fontFamily: fonts.regular,
        fontSize: typography.size.sm,
      }),
    );
  });

  it('renders the open list inline (not in a detached Modal layer)', async () => {
    const { tree } = await renderSelect();

    // Closed: no option rows and no backdrop.
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);
    expect(() => findOne(tree, 'select-backdrop')).toThrow();

    await pressSelectTrigger(tree, 'select');
    for (const option of OPTIONS) {
      expect(findOne(tree, `select-option-${option.id}`)).toBeDefined();
    }
    // The dropdown must NOT spawn its own native Modal on top of the host —
    // it renders inline so it stays visually inside the form card on mobile.
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);
    expect(findOne(tree, 'select-backdrop')).toBeDefined();

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 320));
    });
    await act(async () => {
      findOne(tree, 'select-backdrop').props.onPress();
    });
    expect(() => findOne(tree, 'select-option-lunch')).toThrow();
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
