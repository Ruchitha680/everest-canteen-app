import {
  dismissOpenDropdowns,
  isPressInsideOpenList,
  registerOpenDropdown,
} from './dropdownDismiss';

describe('dropdownDismiss registry', () => {
  afterEach(() => {
    dismissOpenDropdowns();
  });

  it('dismisses registered dropdowns and reports whether one was open', () => {
    const close = jest.fn(() => true);
    const handle = registerOpenDropdown(close);

    expect(dismissOpenDropdowns()).toBe(true);
    expect(close).toHaveBeenCalledTimes(1);
    expect(dismissOpenDropdowns()).toBe(false);

    handle.unregister();
  });

  it('keeps latched dropdowns registered so duplicate presses stay contained', () => {
    // A false return means the select ignored this close attempt (latch).
    const close = jest.fn(() => false);
    const handle = registerOpenDropdown(close);
    handle.setTriggerArea({ x: 0, y: 0, width: 100, height: 40 });
    handle.setListAreas([{ x: 0, y: 50, width: 100, height: 60 }]);

    // First duplicate press: dismissed-and-swallowed, dropdown stays open.
    expect(dismissOpenDropdowns()).toBe(true);
    expect(close).toHaveBeenCalledTimes(1);
    // Still registered: geometry checks keep working for the next dispatch.
    expect(isPressInsideOpenList(10, 60)).toBe(true);
    // And dismissal still reports an open dropdown to swallow the gesture.
    expect(dismissOpenDropdowns()).toBe(true);

    handle.unregister();
    expect(dismissOpenDropdowns()).toBe(false);
  });

  it('lets presses on option lists through but not trigger or outside taps', () => {
    const handle = registerOpenDropdown(jest.fn(() => true));
    handle.setTriggerArea({ x: 10, y: 100, width: 100, height: 40 });
    handle.setListAreas([{ x: 10, y: 20, width: 100, height: 60 }]);

    expect(isPressInsideOpenList(50, 30)).toBe(true);
    expect(isPressInsideOpenList(11, 21)).toBe(true);
    // The trigger region deliberately does NOT count: hosts must swallow
    // those presses so the toggle never sees duplicate deliveries.
    expect(isPressInsideOpenList(50, 120)).toBe(false);
    expect(isPressInsideOpenList(200, 30)).toBe(false);

    handle.unregister();
    expect(isPressInsideOpenList(50, 30)).toBe(false);
  });

  it('closes an already-open dropdown when a second one registers', () => {
    const firstClose = jest.fn(() => true);
    const secondClose = jest.fn(() => true);

    const firstHandle = registerOpenDropdown(firstClose);
    const secondHandle = registerOpenDropdown(secondClose);

    expect(firstClose).toHaveBeenCalledTimes(1);
    expect(secondClose).not.toHaveBeenCalled();

    secondHandle.unregister();
    firstHandle.unregister();
  });
});
