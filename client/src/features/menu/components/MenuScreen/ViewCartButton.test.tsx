import TestRenderer, { act } from 'react-test-renderer';
import type { SharedValue } from 'react-native-reanimated';

import { motion } from '../../../../theme/motion';
import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { ViewCartButton } from './ViewCartButton';

/**
 * Reanimated ships a mock that invokes `useAnimatedStyle` immediately, so the
 * transform resolves synchronously here. That is what pins down the maths:
 * which end of `progress` means "arrived". The real hook defers to the UI
 * runtime and never resolves under Jest.
 */
jest.mock('react-native-reanimated', () =>
  jest.requireActual('react-native-reanimated/mock'),
);

/** Only `.value` is read by the transform, so that is all these need. */
function shared(initial: number): SharedValue<number> {
  return { value: initial } as SharedValue<number>;
}

let progress = shared(1);
let opacity = shared(1);
const heightRef = { current: 40 };

function render() {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <ThemeProvider>
        <ViewCartButton
          compact
          bottomInset={0}
          show
          progress={progress}
          opacity={opacity}
          heightRef={heightRef}
          onPress={() => {}}
        />
      </ThemeProvider>,
    );
  });

  return tree.root.findByProps({ testID: 'view-cart-anim' }).props.style as {
    transform: { translateY: number }[];
    opacity: number;
  };
}

function translateY() {
  const [entry] = render().transform;

  return entry?.translateY;
}

describe('ViewCartButton', () => {
  beforeEach(() => {
    progress = shared(1);
    opacity = shared(1);
    heightRef.current = 40;
  });

  it('sits at its resting place once it has arrived', () => {
    expect(translateY()).toBe(0);
  });

  it('drops below its resting place while hidden', () => {
    progress = shared(0);

    expect(translateY()).toBe(heightRef.current);
  });

  it('keeps hidden and resting states independent of the measured height', () => {
    progress = shared(0);
    heightRef.current = 0;

    expect(translateY()).toBe(motion.cartBarHiddenOffset);
  });

  it('drives opacity separately from the travel', () => {
    opacity = shared(0.5);

    expect(render().opacity).toBe(0.5);
  });
});
