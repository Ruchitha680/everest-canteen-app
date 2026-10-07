import { act } from 'react';
import { Platform, Text } from 'react-native';
import renderer from 'react-test-renderer';

import { ThemeProvider } from '../../theme/ThemeProvider';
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
        <ThemeProvider>
          <ScreenTransition testID="screen-transition">
            <Text>screen body</Text>
          </ScreenTransition>
        </ThemeProvider>,
      );
    });
    return tree;
  }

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

  function paintedLayers(tree: renderer.ReactTestRenderer) {
    return tree.root.findAll(
      (node) =>
        'style' in node.props &&
        JSON.stringify(node.props.style).includes('backgroundColor'),
    );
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

  it('moves a fixed distance like the tab shift instead of crossing the whole screen', () => {
    Platform.OS = 'web';
    const tree = render();

    const presetOf = (builder: unknown) =>
      (builder as { constructor: { presetName?: string } }).constructor
        .presetName;

    const node = animatedLayer(tree);

    expect(presetOf(node.props.entering)).toBe('FadeInRight');
    expect(presetOf(node.props.exiting)).toBe('FadeOutRight');
  });

  it('paints the background on a fixed layer so the slide never shows the page behind it', () => {
    Platform.OS = 'web';
    const tree = render();

    expect(paintedLayers(tree).length).toBeGreaterThan(0);
    expect(JSON.stringify(animatedLayer(tree).props.style)).not.toContain(
      'backgroundColor',
    );
  });
});
