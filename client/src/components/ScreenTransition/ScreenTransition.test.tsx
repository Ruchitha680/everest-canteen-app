import { act } from 'react';
import { Platform, Text } from 'react-native';
import renderer from 'react-test-renderer';

import { ScreenTransition } from './ScreenTransition';

describe('ScreenTransition', () => {
  const originalPlatform = Platform.OS;

  afterEach(() => {
    Platform.OS = originalPlatform;
  });

  function render() {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ScreenTransition testID="screen-transition">
          <Text>screen body</Text>
        </ScreenTransition>,
      );
    });
    return tree;
  }

  // The wrapper component itself also carries the testID, so pick the layer
  // that actually receives the animation props.
  function animatedLayer(tree: renderer.ReactTestRenderer) {
    const matches = tree.root.findAll(
      (node) =>
        node.props.testID === 'screen-transition' && 'entering' in node.props,
    );

    if (matches.length === 0) {
      throw new Error('No animated layer with testID screen-transition');
    }

    return matches[0]!;
  }

  it('renders its children', () => {
    Platform.OS = 'web';
    const tree = render();

    expect(animatedLayer(tree)).toBeDefined();
    expect(tree.root.findByProps({ children: 'screen body' })).toBeDefined();
  });

  it('animates in and out on web, where the navigator has no animation', () => {
    Platform.OS = 'web';
    const node = animatedLayer(render());

    expect(node.props.entering).toBeDefined();
    expect(node.props.exiting).toBeDefined();
  });

  it('leaves animation to the native stack on Android', () => {
    Platform.OS = 'android';
    const node = animatedLayer(render());

    // Android already animates push/pop in native code; animating here as well
    // would double up.
    expect(node.props.entering).toBeUndefined();
    expect(node.props.exiting).toBeUndefined();
  });

  it('fills the available space so wrapping does not collapse the screen', () => {
    Platform.OS = 'web';
    const tree = render();

    const layers = tree.root.findAll(
      (node) =>
        node.props.testID === 'screen-transition' && 'style' in node.props,
    );

    expect(
      layers.some((node) =>
        JSON.stringify(node.props.style).includes('"flex":1'),
      ),
    ).toBe(true);
  });
});
