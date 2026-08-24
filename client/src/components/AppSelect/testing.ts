import { act } from 'react';
import type { ReactTestInstance, ReactTestRenderer } from 'react-test-renderer';

/**
 * react-native's jest mocks stub measureInWindow as a bare jest.fn() that
 * never invokes its callback, so AppSelect never learns its trigger's window
 * rect and the anchored option list never mounts. This primes the host
 * instance under `triggerTestID` to report a fixed rect instead.
 */
function primeSelectTrigger(
  tree: ReactTestRenderer,
  triggerTestID: string,
  rect = { x: 24, y: 320, width: 232, height: 44 },
): void {
  const trigger = tree.root.findAll(
    (node) => node.props.testID === triggerTestID,
  )[0] as ReactTestInstance | undefined;
  const host = trigger?.findAll(
    (node) =>
      node.instance !== null &&
      typeof (node.instance as { measureInWindow?: unknown })
        .measureInWindow === 'function',
  )[0];
  const instance = host?.instance as { measureInWindow: jest.Mock } | undefined;
  instance?.measureInWindow.mockImplementation?.(
    (callback: (x: number, y: number, w: number, h: number) => void) => {
      callback(rect.x, rect.y, rect.width, rect.height);
    },
  );
}

/** Primes the measurement stub and presses an AppSelect trigger inside
 * act(), leaving its option list mounted for assertions. */
export async function pressSelectTrigger(
  tree: ReactTestRenderer,
  triggerTestID: string,
): Promise<void> {
  await act(async () => {
    primeSelectTrigger(tree, triggerTestID);
    const trigger = tree.root.findAll(
      (node) => node.props.testID === triggerTestID,
    )[0] as ReactTestInstance | undefined;
    trigger?.props.onPress();
  });
}
