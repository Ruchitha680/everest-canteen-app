import { act } from 'react';
import { StyleSheet } from 'react-native';
import renderer from 'react-test-renderer';
import { TooltipHostProvider } from '../Tooltip/context/TooltipHost';
import { Tooltip } from '../Tooltip/Tooltip';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { getTheme } from '../../theme/theme';
import { QuantityStepper } from './QuantityStepper';

async function renderStepper(disabled = false, quantity = 0) {
  let tree!: renderer.ReactTestRenderer;
  let count = quantity;

  const setCount = (next: number) => {
    count = next;
  };

  await act(async () => {
    tree = renderer.create(
      <TooltipHostProvider>
        <ThemeProvider>
          <QuantityStepper
            quantity={quantity}
            disabled={disabled}
            onIncrement={() => {
              setCount(count + 1);
            }}
            onDecrement={() => {
              setCount(Math.max(0, count - 1));
            }}
          />
        </ThemeProvider>
      </TooltipHostProvider>,
    );
  });

  return { tree, getCount: () => count };
}

describe('QuantityStepper', () => {
  it('renders the current count between the two actions', async () => {
    const { tree } = await renderStepper();

    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-count' }).props
        .children,
    ).toBe(0);
  });

  it('renders both stepper symbols in white for the dark theme', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <TooltipHostProvider>
          <ThemeProvider colorScheme="dark">
            <QuantityStepper
              quantity={1}
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>
        </TooltipHostProvider>,
      );
    });

    const white = getTheme('dark').palette.white;
    const decrementStyle = StyleSheet.flatten(
      tree.root.findByProps({
        testID: 'quantity-stepper-decrement-symbol',
      }).props.style,
    );
    const incrementStyle = StyleSheet.flatten(
      tree.root.findByProps({
        testID: 'quantity-stepper-increment-symbol',
      }).props.style,
    );

    expect(decrementStyle.color).toBe(white);
    expect(incrementStyle.color).toBe(white);
  });

  it('fires increment and decrement callbacks', async () => {
    const { tree, getCount } = await renderStepper(false, 2);

    await act(async () => {
      tree.root
        .findByProps({ testID: 'quantity-stepper-increment' })
        .props.onPress();
    });

    expect(getCount()).toBe(3);

    await act(async () => {
      tree.root
        .findByProps({ testID: 'quantity-stepper-decrement' })
        .props.onPress();
    });

    expect(getCount()).toBe(2);
  });

  it('disables decrement at zero so the count cannot go negative', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <QuantityStepper
            quantity={0}
            allowEmpty
            onIncrement={() => {}}
            onDecrement={() => {}}
          />
        </ThemeProvider>,
      );
    });

    const dec = tree.root.findByProps({
      testID: 'quantity-stepper-decrement',
    });

    expect(dec.props.accessibilityState.disabled).toBe(true);
    expect(dec.props.onPress).toBeUndefined();
  });

  it('allows decrementing from one to zero when the minimum is one', async () => {
    let decrements = 0;
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <QuantityStepper
            quantity={1}
            min={1}
            allowEmpty
            onIncrement={() => {}}
            onDecrement={() => {
              decrements += 1;
            }}
          />
        </ThemeProvider>,
      );
    });

    const dec = tree.root.findByProps({
      testID: 'quantity-stepper-decrement',
    });

    expect(dec.props.accessibilityState.disabled).toBe(false);
    expect(typeof dec.props.onPress).toBe('function');

    await act(async () => {
      dec.props.onPress();
    });

    expect(decrements).toBe(1);
  });

  it('keeps a hard floor of one when allowEmpty is off (chef Min Qty field)', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <QuantityStepper
            quantity={1}
            min={1}
            onIncrement={() => {}}
            onDecrement={() => {}}
          />
        </ThemeProvider>,
      );
    });

    const dec = tree.root.findByProps({
      testID: 'quantity-stepper-decrement',
    });

    expect(dec.props.accessibilityState.disabled).toBe(true);
    expect(dec.props.onPress).toBeUndefined();
  });

  it('keeps decrement live at the minimum when collapseAtMin is set', async () => {
    let decrements = 0;
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <QuantityStepper
            quantity={5}
            min={5}
            allowEmpty
            collapseAtMin
            onIncrement={() => {}}
            onDecrement={() => {
              decrements += 1;
            }}
          />
        </ThemeProvider>,
      );
    });

    const dec = tree.root.findByProps({
      testID: 'quantity-stepper-decrement',
    });

    expect(dec.props.accessibilityState.disabled).toBe(false);
    expect(typeof dec.props.onPress).toBe('function');

    await act(async () => {
      dec.props.onPress();
    });

    expect(decrements).toBe(1);
  });

  it('still blocks decrement at zero when collapseAtMin is set', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <QuantityStepper
            quantity={0}
            min={5}
            allowEmpty
            collapseAtMin
            onIncrement={() => {}}
            onDecrement={() => {}}
          />
        </ThemeProvider>,
      );
    });

    const dec = tree.root.findByProps({
      testID: 'quantity-stepper-decrement',
    });

    expect(dec.props.accessibilityState.disabled).toBe(true);
    expect(dec.props.onPress).toBeUndefined();
  });

  it('blocks decrement at a minimum above one', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <QuantityStepper
            quantity={2}
            min={2}
            allowEmpty
            onIncrement={() => {}}
            onDecrement={() => {}}
          />
        </ThemeProvider>,
      );
    });

    const dec = tree.root.findByProps({
      testID: 'quantity-stepper-decrement',
    });

    expect(dec.props.accessibilityState.disabled).toBe(true);
    expect(dec.props.onPress).toBeUndefined();
  });

  it('disables both actions when unavailable', async () => {
    const { tree, getCount } = await renderStepper(true);

    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-increment' }).props
        .disabled,
    ).toBe(true);

    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-decrement' }).props
        .disabled,
    ).toBe(true);

    expect(getCount()).toBe(0);
  });

  it('disables the matching action at the min and max bounds', async () => {
    let count = 5;
    let tree!: renderer.ReactTestRenderer;

    const renderAt = (value: number) =>
      act(async () => {
        tree = renderer.create(
          <ThemeProvider>
            <QuantityStepper
              quantity={value}
              min={2}
              max={20}
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>,
        );

        count = value;
      });

    await renderAt(2);

    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-decrement' }).props
        .disabled,
    ).toBe(false);

    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-decrement' }).props
        .accessibilityState.disabled,
    ).toBe(true);

    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-decrement' }).props
        .onPress,
    ).toBeUndefined();

    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-increment' }).props
        .accessibilityState.disabled,
    ).toBe(false);

    await renderAt(20);

    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-increment' }).props
        .disabled,
    ).toBe(false);

    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-increment' }).props
        .accessibilityState.disabled,
    ).toBe(true);

    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-increment' }).props
        .onPress,
    ).toBeUndefined();

    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-decrement' }).props
        .accessibilityState.disabled,
    ).toBe(false);

    await renderAt(10);

    expect(count).toBe(10);
  });

  it('shows the tooltip on the decrement button when at the minimum with minTooltip', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <TooltipHostProvider>
          <ThemeProvider>
            <QuantityStepper
              quantity={2}
              min={2}
              minTooltip="Min order is 2 units"
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>
        </TooltipHostProvider>,
      );
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'quantity-stepper-decrement-tooltip-bubble',
      }),
    ).toThrow();

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'quantity-stepper-decrement-tooltip-trigger',
        })
        .props.onPressIn();
    });

    expect(
      tree.root.findByProps({
        children: 'Min order is 2 units',
      }),
    ).toBeDefined();
  });

  it('leaves placement to the shared default so both tooltips match', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <TooltipHostProvider>
          <ThemeProvider>
            <QuantityStepper
              quantity={2}
              min={2}
              max={20}
              minTooltip="Min order is 2 units"
              maxTooltip="Max order is 20 units"
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>
        </TooltipHostProvider>,
      );
    });

    const tooltips = tree.root.findAllByType(Tooltip);
    const decrement = tooltips.find(
      (t) => t.props.testID === 'quantity-stepper-decrement-tooltip',
    );
    const increment = tooltips.find(
      (t) => t.props.testID === 'quantity-stepper-increment-tooltip',
    );

    expect(decrement?.props.placement).toBeUndefined();
    expect(increment?.props.placement).toBeUndefined();
  });

  it('anchors both tooltips to one trigger so the bubbles line up', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <TooltipHostProvider>
          <ThemeProvider>
            <QuantityStepper
              quantity={2}
              min={2}
              max={20}
              minTooltip="Min order is 2 units"
              maxTooltip="Max order is 20 units"
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>
        </TooltipHostProvider>,
      );
    });

    const tooltips = tree.root.findAllByType(Tooltip);
    const decrement = tooltips.find(
      (t) => t.props.testID === 'quantity-stepper-decrement-tooltip',
    );
    const increment = tooltips.find(
      (t) => t.props.testID === 'quantity-stepper-increment-tooltip',
    );
    expect(decrement?.props.anchorRef).toBeDefined();
    expect(decrement?.props.anchorRef).toBe(increment?.props.anchorRef);
  });

  it('caps both tooltips to the width the caller reserves', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <TooltipHostProvider>
          <ThemeProvider>
            <QuantityStepper
              quantity={5}
              max={20}
              minTooltip="Min order is 2 units"
              maxTooltip="Max order is 20 units"
              tooltipMaxWidth={150}
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>
        </TooltipHostProvider>,
      );
    });

    const tooltips = tree.root.findAllByType(Tooltip);
    const decrement = tooltips.find(
      (t) => t.props.testID === 'quantity-stepper-decrement-tooltip',
    );
    const increment = tooltips.find(
      (t) => t.props.testID === 'quantity-stepper-increment-tooltip',
    );

    expect(decrement?.props.maxWidth).toBe(150);
    expect(increment?.props.maxWidth).toBe(150);
  });

  it('renders no minimum tooltip when the minimum is one (not a hard floor)', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <TooltipHostProvider>
          <ThemeProvider>
            <QuantityStepper
              quantity={1}
              min={1}
              allowEmpty
              minTooltip="Min order is 1 units"
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>
        </TooltipHostProvider>,
      );
    });

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'quantity-stepper-decrement-tooltip-trigger',
        })
        .props.onPressIn();
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'quantity-stepper-decrement-tooltip-bubble',
      }),
    ).toThrow();
  });

  it('renders no tooltip when not at the minimum', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <QuantityStepper
            quantity={3}
            min={2}
            minTooltip="Min order is 2 units"
            onIncrement={() => {}}
            onDecrement={() => {}}
          />
        </ThemeProvider>,
      );
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'quantity-stepper-decrement-tooltip-bubble',
      }),
    ).toThrow();
  });

  it('does not show the decrement tooltip when pressing outside the minimum', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <TooltipHostProvider>
          <ThemeProvider>
            <QuantityStepper
              quantity={3}
              min={2}
              minTooltip="Min order is 2 units"
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>
        </TooltipHostProvider>,
      );
    });

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'quantity-stepper-decrement-tooltip-trigger',
        })
        .props.onPressIn();
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'quantity-stepper-decrement-tooltip-bubble',
      }),
    ).toThrow();
  });

  it('does not show the increment tooltip when pressing outside the maximum', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <TooltipHostProvider>
          <ThemeProvider>
            <QuantityStepper
              quantity={5}
              max={20}
              maxTooltip="Max order is 20 units"
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>
        </TooltipHostProvider>,
      );
    });

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'quantity-stepper-increment-tooltip-trigger',
        })
        .props.onPressIn();
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'quantity-stepper-increment-tooltip-bubble',
      }),
    ).toThrow();
  });

  it('renders no tooltip when at the minimum but minTooltip is omitted', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <QuantityStepper
            quantity={2}
            min={2}
            onIncrement={() => {}}
            onDecrement={() => {}}
          />
        </ThemeProvider>,
      );
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'quantity-stepper-decrement-tooltip-bubble',
      }),
    ).toThrow();
  });

  it('shows the tooltip on the increment button when at the maximum with maxTooltip', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <TooltipHostProvider>
          <ThemeProvider>
            <QuantityStepper
              quantity={20}
              max={20}
              maxTooltip="Max order is 20 units"
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>
        </TooltipHostProvider>,
      );
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'quantity-stepper-increment-tooltip-bubble',
      }),
    ).toThrow();

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'quantity-stepper-increment-tooltip-trigger',
        })
        .props.onPressIn();
    });

    expect(
      tree.root.findByProps({
        children: 'Max order is 20 units',
      }),
    ).toBeDefined();
  });

  it('renders no tooltip on the increment button when not at the maximum', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <QuantityStepper
            quantity={5}
            max={20}
            maxTooltip="Max order is 20 units"
            onIncrement={() => {}}
            onDecrement={() => {}}
          />
        </ThemeProvider>,
      );
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'quantity-stepper-increment-tooltip-bubble',
      }),
    ).toThrow();
  });

  it('renders no tooltip on the increment button when maxTooltip is omitted', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <QuantityStepper
            quantity={20}
            max={20}
            onIncrement={() => {}}
            onDecrement={() => {}}
          />
        </ThemeProvider>,
      );
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'quantity-stepper-increment-tooltip-bubble',
      }),
    ).toThrow();
  });

  it('cancels the increment tooltip when the stepper is disabled', async () => {
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <QuantityStepper
            quantity={20}
            max={20}
            disabled
            maxTooltip="Max order is 20 units"
            onIncrement={() => {}}
            onDecrement={() => {}}
          />
        </ThemeProvider>,
      );
    });

    expect(() =>
      tree.root.findByProps({
        testID: 'quantity-stepper-increment-tooltip-bubble',
      }),
    ).toThrow();
  });

  it('keeps the tooltip visible briefly after the finger lifts (no mobile blink)', async () => {
    jest.useFakeTimers();

    let tree!: renderer.ReactTestRenderer;

    try {
      await act(async () => {
        tree = renderer.create(
          <TooltipHostProvider>
            <ThemeProvider>
              <QuantityStepper
                quantity={2}
                min={2}
                minTooltip="Min order is 2 units"
                onIncrement={() => {}}
                onDecrement={() => {}}
              />
            </ThemeProvider>
          </TooltipHostProvider>,
        );
      });

      const trigger = () =>
        tree.root.findByProps({
          testID: 'quantity-stepper-decrement-tooltip-trigger',
        });

      const bubbleVisible = () => {
        try {
          tree.root.findByProps({
            children: 'Min order is 2 units',
          });
          return true;
        } catch {
          return false;
        }
      };

      expect(bubbleVisible()).toBe(false);

      await act(async () => {
        trigger().props.onPressIn();
      });

      expect(bubbleVisible()).toBe(true);

      await act(async () => {
        trigger().props.onPressOut();
      });

      expect(bubbleVisible()).toBe(true);

      await act(async () => {
        jest.advanceTimersByTime(1000);
      });

      expect(bubbleVisible()).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });

  it('hides the tooltip automatically while the trigger is still held', async () => {
    jest.useFakeTimers();

    let tree!: renderer.ReactTestRenderer;

    try {
      await act(async () => {
        tree = renderer.create(
          <TooltipHostProvider>
            <ThemeProvider>
              <QuantityStepper
                quantity={2}
                min={2}
                minTooltip="Min order is 2 units"
                onIncrement={() => {}}
                onDecrement={() => {}}
              />
            </ThemeProvider>
          </TooltipHostProvider>,
        );
      });

      const trigger = () =>
        tree.root.findByProps({
          testID: 'quantity-stepper-decrement-tooltip-trigger',
        });

      const bubbleVisible = () => {
        try {
          tree.root.findByProps({
            children: 'Min order is 2 units',
          });
          return true;
        } catch {
          return false;
        }
      };

      await act(async () => {
        trigger().props.onPressIn();
      });

      expect(bubbleVisible()).toBe(true);

      await act(async () => {
        jest.advanceTimersByTime(2000);
      });

      expect(bubbleVisible()).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });
});
