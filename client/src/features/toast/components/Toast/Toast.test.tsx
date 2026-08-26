import { act } from 'react';
import renderer from 'react-test-renderer';

import { ThemeProvider } from '../../../../theme/ThemeProvider';
import { Toast } from './Toast';

describe('Toast component', () => {
  it('renders the message text', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ThemeProvider>
          <Toast message="Item removed" onDismiss={jest.fn()} />
        </ThemeProvider>,
      );
    });
    const text = tree.root.findByProps({ children: 'Item removed' });
    expect(text).toBeTruthy();
  });

  it('calls onDismiss when close button is pressed', () => {
    const onDismiss = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ThemeProvider>
          <Toast message="Test" onDismiss={onDismiss} testID="my-toast" />
        </ThemeProvider>,
      );
    });
    const dismissButton = tree.root.findByProps({
      testID: 'my-toast-dismiss',
    });
    act(() => {
      dismissButton.props.onPress();
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('applies fade-in animation after mount', async () => {
    jest.useFakeTimers();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ThemeProvider>
          <Toast message="Fade in" onDismiss={jest.fn()} />
        </ThemeProvider>,
      );
    });
    const container = tree.root.findByProps({
      accessibilityRole: 'alert',
    });
    expect(container.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ opacity: 0 })]),
    );

    await act(async () => {
      jest.advanceTimersByTime(50);
    });

    expect(container.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ opacity: 1 })]),
    );

    jest.useRealTimers();
  });

  it('has accessibility role of alert', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ThemeProvider>
          <Toast message="Accessible" onDismiss={jest.fn()} />
        </ThemeProvider>,
      );
    });
    const container = tree.root.findByProps({ accessibilityRole: 'alert' });
    expect(container).toBeTruthy();
  });

  it('has a left accent border', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ThemeProvider>
          <Toast message="Styled" onDismiss={jest.fn()} />
        </ThemeProvider>,
      );
    });
    const container = tree.root.findByProps({ accessibilityRole: 'alert' });
    const style = Array.isArray(container.props.style)
      ? Object.assign({}, ...container.props.style.filter(Boolean))
      : container.props.style;
    expect(style.borderLeftWidth).toBe(3);
  });
});
