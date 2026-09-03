import { act } from 'react';
import type { ReactTestInstance, ReactTestRenderer } from 'react-test-renderer';

/**
 * react-native's jest mocks stub measureInWindow as a bare jest.fn() that
 * never invokes its callback, so AppSelect never learns its trigger's window
 * rect and the anchored option list never mounts. This primes the host
 * instance under `triggerTestID` to report a fixed rect instead.
 */
/**
 * Stubs measureInWindow on a host found under `testID` to report `rect`.
 * react-native's jest mocks leave measureInWindow as a bare jest.fn() that
 * never calls back, so without priming no anchored list would ever mount.
 */
function primeMeasure(
  tree: ReactTestRenderer,
  testID: string,
  rect: { x: number; y: number; width: number; height: number },
): void {
  const node = tree.root.findAll((n) => n.props.testID === testID)[0] as
    ReactTestInstance | undefined;
  const host = node?.findAll(
    (n) =>
      n.instance !== null &&
      typeof (n.instance as { measureInWindow?: unknown }).measureInWindow ===
        'function',
  )[0];
  const instance = host?.instance as { measureInWindow: jest.Mock } | undefined;
  instance?.measureInWindow.mockImplementation?.(
    (callback: (x: number, y: number, w: number, h: number) => void) => {
      callback(rect.x, rect.y, rect.width, rect.height);
    },
  );
}

function primeSelectTrigger(
  tree: ReactTestRenderer,
  triggerTestID: string,
  rect = { x: 24, y: 320, width: 232, height: 44 },
): void {
  primeMeasure(tree, triggerTestID, rect);
  // The wrap is the positioned ancestor whose local frame anchors the list;
  // report it covering the trigger so the trigger rect converts cleanly.
  primeMeasure(tree, `${triggerTestID}-wrap`, {
    x: 0,
    y: 300,
    width: 280,
    height: 100,
  });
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
