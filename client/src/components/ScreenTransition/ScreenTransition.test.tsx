import { Platform, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';

import { motion } from '../../theme/motion';
import { ScreenTransition } from './ScreenTransition';

jest.mock('react-native-reanimated', () =>
  jest.requireActual('react-native-reanimated/mock'),
);

const ORIGINAL_OS = Platform.OS;

function setPlatform(os: typeof Platform.OS): void {
  Object.defineProperty(Platform, 'OS', {
    value: os,
    configurable: true,
    writable: true,
  });
}

function render(): TestRenderer.ReactTestRenderer {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <ScreenTransition testID="screen-transition">
        <Text>content</Text>
      </ScreenTransition>,
    );
  });
  return tree;
}

/**
 * `findByProps` would also match the `ScreenTransition` element itself, which
 * has no style of its own, so pick the host element the wrapper rendered.
 */
function host(tree: TestRenderer.ReactTestRenderer) {
  return tree.root
    .findAllByProps({ testID: 'screen-transition' })
    .find((node) => node.props.style !== undefined)!;
}

/** The Web host receives `[styles.container, animatedStyle]`, so pick the part
 * the animation produced. */
function animated(container: TestRenderer.ReactTestInstance) {
  const style = container.props.style as unknown[];

  return style[style.length - 1] as {
    opacity: number;
  };
}

describe('ScreenTransition', () => {
  afterEach(() => {
    setPlatform(ORIGINAL_OS);
  });

  it('renders its children', () => {
    setPlatform('android');
    const tree = render();

    expect(host(tree)).toBeDefined();
    expect(tree.root.findByType(Text)).toBeDefined();
  });

  it('starts on Web already lit, rather than fading up from nothing', () => {
    setPlatform('web');
    const container = host(render());

    expect(animated(container).opacity).toBe(motion.screenEnterMinOpacity);
  });

  it('never moves the screen, which is what showed a white strip', () => {
    setPlatform('web');
    const container = host(render());

    expect(container.props.style).not.toContainEqual(
      expect.objectContaining({ transform: expect.anything() }),
    );
  });

  it('does not fade the outgoing screen out, which is what made Web flicker', () => {
    setPlatform('web');
    const container = host(render());

    expect(container.props.exiting).toBeUndefined();
  });

  it('does not animate on Android, so it does not stack on the native transition', () => {
    setPlatform('android');
    const container = host(render());

    expect(container.props.entering).toBeUndefined();
    expect(container.props.exiting).toBeUndefined();
  });

  it('fills its parent so screens can still flex', () => {
    setPlatform('android');
    const container = host(render());

    expect(container.props.style).toEqual(expect.objectContaining({ flex: 1 }));
  });
});
