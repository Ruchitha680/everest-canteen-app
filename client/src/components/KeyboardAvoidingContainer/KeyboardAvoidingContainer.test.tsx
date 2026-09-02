import { act } from 'react';
import { Dimensions, Keyboard, Platform, StyleSheet, View } from 'react-native';
import renderer from 'react-test-renderer';

import { KeyboardAvoidingContainer } from './KeyboardAvoidingContainer';

type KeyboardListener = (event: {
  endCoordinates?: { height?: number };
}) => void;

describe('KeyboardAvoidingContainer', () => {
  let listeners: Partial<Record<string, KeyboardListener>>;
  let windowHeight: number;

  beforeEach(() => {
    jest.useFakeTimers();
    listeners = {};
    windowHeight = 800;
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      eventName: string,
      handler: KeyboardListener,
    ) => {
      listeners[eventName] = handler;
      return { remove: jest.fn() } as never;
    }) as never);
    jest.spyOn(Dimensions, 'get').mockImplementation(((name: string) => {
      if (name === 'screen') {
        return { height: 800 };
      }
      return { height: windowHeight };
    }) as never);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('renders children', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <KeyboardAvoidingContainer>
          <View testID="child" />
        </KeyboardAvoidingContainer>,
      );
    });
    expect(tree.root.findByProps({ testID: 'child' })).toBeTruthy();
  });

  describe('on non-Android platforms', () => {
    it('renders a plain container and never applies keyboard space', () => {
      let tree!: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          <KeyboardAvoidingContainer>
            <View testID="child" />
          </KeyboardAvoidingContainer>,
        );
      });
      const child = tree.root.findByProps({ testID: 'child' });
      const wrapper = child.parent;
      expect(wrapper?.props.style).toBeUndefined();
      act(() => {
        listeners.keyboardDidShow?.({ endCoordinates: { height: 300 } });
      });
      act(() => {
        jest.advanceTimersByTime(300);
      });
      expect(wrapper?.props.style).toBeUndefined();
    });
  });

  describe('on Android', () => {
    const originalPlatformOS = Platform.OS;

    beforeEach(() => {
      Object.defineProperty(Platform, 'OS', {
        value: 'android',
        configurable: true,
      });
    });

    afterEach(() => {
      Object.defineProperty(Platform, 'OS', {
        value: originalPlatformOS,
        configurable: true,
      });
    });

    it('lifts the container above the keyboard when the window does not resize', () => {
      let tree!: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          <KeyboardAvoidingContainer>
            <View testID="child" />
          </KeyboardAvoidingContainer>,
        );
      });
      const child = tree.root.findByProps({ testID: 'child' });
      const wrapper = child.parent;
      expect(wrapper).toBeTruthy();
      expect(StyleSheet.flatten(wrapper?.props.style)).not.toHaveProperty(
        'marginBottom',
      );

      act(() => {
        listeners.keyboardDidShow?.({ endCoordinates: { height: 300 } });
        jest.advanceTimersByTime(300);
      });

      // The window keeps its height (pan mode): the container shrinks by the
      // overlap between the window bottom and keyboard top = 800 - (800 - 300).
      const settledStyle = StyleSheet.flatten(wrapper?.props.style);
      expect(settledStyle?.marginBottom).toBe(300);
    });

    it('applies no space when the OS resized the window itself', () => {
      let tree!: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          <KeyboardAvoidingContainer>
            <View testID="child" />
          </KeyboardAvoidingContainer>,
        );
      });
      const wrapper = tree.root.findByProps({ testID: 'child' }).parent;

      windowHeight = 500;
      act(() => {
        listeners.keyboardDidShow?.({ endCoordinates: { height: 300 } });
        jest.advanceTimersByTime(300);
      });
      expect(StyleSheet.flatten(wrapper?.props.style)).not.toHaveProperty(
        'marginBottom',
      );
    });

    it('resets when the keyboard hides', () => {
      let tree!: renderer.ReactTestRenderer;
      act(() => {
        tree = renderer.create(
          <KeyboardAvoidingContainer>
            <View testID="child" />
          </KeyboardAvoidingContainer>,
        );
      });
      const wrapper = tree.root.findByProps({ testID: 'child' }).parent;

      act(() => {
        listeners.keyboardDidShow?.({ endCoordinates: { height: 300 } });
        jest.advanceTimersByTime(300);
      });
      expect(StyleSheet.flatten(wrapper?.props.style)?.marginBottom).toBe(300);

      act(() => {
        listeners.keyboardDidHide?.({});
      });
      expect(StyleSheet.flatten(wrapper?.props.style)).not.toHaveProperty(
        'marginBottom',
      );
    });
  });
});
