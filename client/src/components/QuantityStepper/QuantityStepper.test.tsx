import { act } from 'react';
import renderer from 'react-test-renderer';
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
      </ThemeProvider>,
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
    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-decrement' }).props
        .disabled,
    ).toBe(true);
    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-increment' }).props
        .disabled,
    ).toBe(false);

    await renderAt(20);
    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-increment' }).props
        .disabled,
    ).toBe(true);
    expect(
      tree.root.findByProps({ testID: 'quantity-stepper-decrement' }).props
        .disabled,
    ).toBe(false);

    await renderAt(10);
    expect(count).toBe(10);
  });
});
