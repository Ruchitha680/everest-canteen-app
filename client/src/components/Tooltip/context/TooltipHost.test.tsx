import { act } from 'react';
import renderer from 'react-test-renderer';

import { TooltipHostProvider, useTooltipHost } from './TooltipHost';

describe('TooltipHost bubble hover', () => {
  function renderHost() {
    let host!: ReturnType<typeof useTooltipHost>;
    const Probe = () => {
      host = useTooltipHost();
      return null;
    };
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <TooltipHostProvider>
          <Probe />
        </TooltipHostProvider>,
      );
    });
    return { tree, getHost: () => host };
  }

  it('tracks whether the pointer is over a tooltip bubble, per id', () => {
    const { getHost } = renderHost();
    expect(getHost().isBubbleHovered('a')).toBe(false);

    act(() => getHost().setBubbleHovered('a', true));
    expect(getHost().isBubbleHovered('a')).toBe(true);

    // Other ids stay unaffected.
    expect(getHost().isBubbleHovered('b')).toBe(false);

    act(() => getHost().setBubbleHovered('a', false));
    expect(getHost().isBubbleHovered('a')).toBe(false);
  });
});
