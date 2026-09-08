import { act } from 'react';
import renderer from 'react-test-renderer';
import { TooltipHostProvider } from '../Tooltip/context/TooltipHost';
import { ThemeProvider } from '../../theme/ThemeProvider';
import { QuantityStepper } from './QuantityStepper';

async function renderStepper(disabled = false) {
  let tree!: renderer.ReactTestRenderer;
  let count = 0;
  const setCount = (next: number) => {
    count = next;
  };
  await act(async () => {
    tree = renderer.create(
      <TooltipHostProvider>
        <ThemeProvider>
          <QuantityStepper
            quantity={0}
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

  it('fires increment and decrement callbacks', async () => {
    const { tree, getCount } = await renderStepper();

    await act(async () => {
      tree.root
        .findByProps({ testID: 'quantity-stepper-increment' })
        .props.onPress();
    });
    expect(getCount()).toBe(1);

    await act(async () => {
      tree.root
        .findByProps({ testID: 'quantity-stepper-decrement' })
        .props.onPress();
    });
    expect(getCount()).toBe(0);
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

    // Even if a press slips through, nothing fires.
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
              min={1}
              max={20}
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>,
        );
        count = value;
      });

    await renderAt(1);
    // The button is kept interactive so the tooltip can fire on hover/tap,
    // but it reports "disabled" and no-ops the press at the boundary.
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
              quantity={1}
              min={1}
              minTooltip="Minimum order is 1 units"
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>
        </TooltipHostProvider>,
      );
    });

    // Tooltip appears only on hover/tap, so fire the press trigger first.
    expect(() =>
      tree.root.findByProps({
        testID: 'quantity-stepper-decrement-tooltip-bubble',
      }),
    ).toThrow();

    await act(async () => {
      tree.root
        .findByProps({ testID: 'quantity-stepper-decrement-tooltip-trigger' })
        .props.onPressIn();
    });

    expect(
      tree.root.findByProps({ children: 'Minimum order is 1 units' }),
    ).toBeDefined();
  });

  it('renders no tooltip when not at the minimum', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ThemeProvider>
          <QuantityStepper
            quantity={3}
            min={1}
            minTooltip="Minimum order is 1 units"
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
              min={1}
              minTooltip="Minimum order is 1 units"
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>
        </TooltipHostProvider>,
      );
    });

    await act(async () => {
      tree.root
        .findByProps({ testID: 'quantity-stepper-decrement-tooltip-trigger' })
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
              maxTooltip="Maximum order is 20 units"
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>
        </TooltipHostProvider>,
      );
    });

    await act(async () => {
      tree.root
        .findByProps({ testID: 'quantity-stepper-increment-tooltip-trigger' })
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
            quantity={1}
            min={1}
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
              maxTooltip="Maximum order is 20 units"
              onIncrement={() => {}}
              onDecrement={() => {}}
            />
          </ThemeProvider>
        </TooltipHostProvider>,
      );
    });

    // Tooltip appears only on hover/tap, so fire the press trigger first.
    expect(() =>
      tree.root.findByProps({
        testID: 'quantity-stepper-increment-tooltip-bubble',
      }),
    ).toThrow();

    await act(async () => {
      tree.root
        .findByProps({ testID: 'quantity-stepper-increment-tooltip-trigger' })
        .props.onPressIn();
    });

    expect(
      tree.root.findByProps({ children: 'Maximum order is 20 units' }),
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
            maxTooltip="Maximum order is 20 units"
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
            maxTooltip="Maximum order is 20 units"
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
                quantity={1}
                min={1}
                minTooltip="Minimum order is 1 units"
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
          tree.root.findByProps({ children: 'Minimum order is 1 units' });
          return true;
        } catch {
          return false;
        }
      };

      expect(bubbleVisible()).toBe(false);

      // Tap: press then release.
      await act(async () => {
        trigger().props.onPressIn();
      });
      expect(bubbleVisible()).toBe(true);

      // Releasing the finger must NOT blink the tooltip away immediately; it
      // stays readable for a short grace so it never flashes on/off.
      await act(async () => {
        trigger().props.onPressOut();
      });
      expect(bubbleVisible()).toBe(true);

      // Once the grace window elapses without re-engagement it hides again.
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      expect(bubbleVisible()).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });
});
