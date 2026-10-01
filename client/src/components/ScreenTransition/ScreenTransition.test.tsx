import { Platform, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';

import { ScreenTransition } from './ScreenTransition';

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

  it('animates on Web, where the native stack has no transition', () => {
    setPlatform('web');
    const container = host(render());

    expect(container.props.entering).toBeDefined();
    expect(container.props.exiting).toBeDefined();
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
