import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

import { ThemeProvider } from '../../../theme/ThemeProvider';
import { ToastProvider, useToast } from './ToastContext';

function resolveNext<T>(value: T): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(value), 0);
  });
}

function TestProbe({ onToast }: { onToast: ReturnType<typeof useToast> }) {
  const toast = useToast();
  Object.assign(onToast, toast);
  return null;
}

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <ToastProvider>{children}</ToastProvider>
    </ThemeProvider>
  );
}

describe('ToastProvider', () => {
  it('renders children without crashing', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <Wrapper>
          <Text>Hello</Text>
        </Wrapper>,
      );
    });
    expect(tree.toJSON()).toBeTruthy();
  });

  it('shows a toast message when show() is called', async () => {
    const toastApi = {
      show: jest.fn(),
      dismiss: jest.fn(),
      isActive: jest.fn(),
    };
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <Wrapper>
          <TestProbe onToast={toastApi} />
        </Wrapper>,
      );
      await resolveNext(undefined);
    });

    await act(async () => {
      toastApi.show('Item removed from cart');
      await resolveNext(undefined);
    });

    const toast = tree.root.findByProps({ testID: 'global-toast' });
    expect(toast).toBeTruthy();
    expect(toast.props.message).toBe('Item removed from cart');
  });

  it('auto-dismisses toast after default duration', async () => {
    jest.useFakeTimers();
    const toastApi = {
      show: jest.fn(),
      dismiss: jest.fn(),
      isActive: jest.fn(),
    };
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <Wrapper>
          <TestProbe onToast={toastApi} />
        </Wrapper>,
      );
    });

    await act(async () => {
      toastApi.show('Test message');
    });

    const toast = tree.root.findByProps({ testID: 'global-toast' });
    expect(toast).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(4000);
    });

    const toasts = tree.root.findAllByProps({ testID: 'global-toast' });
    expect(toasts.length).toBe(0);

    jest.useRealTimers();
  });

  it('honors header and type options passed to show()', async () => {
    const toastApi = {
      show: jest.fn(),
      dismiss: jest.fn(),
      isActive: jest.fn(),
    };
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <Wrapper>
          <TestProbe onToast={toastApi} />
        </Wrapper>,
      );
      await resolveNext(undefined);
    });

    await act(async () => {
      toastApi.show('Ticket submitted successfully', {
        header: 'Submitted',
        type: 'success',
      });
      await resolveNext(undefined);
    });

    const toast = tree.root.findByProps({ testID: 'global-toast' });
    expect(toast.props.message).toBe('Ticket submitted successfully');
    expect(toast.props.header).toBe('Submitted');
    expect(toast.props.type).toBe('success');
  });

  it('queues multiple toasts and shows them sequentially', async () => {
    jest.useFakeTimers();
    const toastApi = {
      show: jest.fn(),
      dismiss: jest.fn(),
      isActive: jest.fn(),
    };
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <Wrapper>
          <TestProbe onToast={toastApi} />
        </Wrapper>,
      );
    });

    await act(async () => {
      toastApi.show('First toast');
    });

    let toast = tree.root.findByProps({ testID: 'global-toast' });
    expect(toast.props.message).toBe('First toast');

    await act(async () => {
      toastApi.show('Second toast');
    });

    await act(async () => {
      toastApi.show('Third toast');
    });

    await act(async () => {
      jest.advanceTimersByTime(4000);
    });

    toast = tree.root.findByProps({ testID: 'global-toast' });
    expect(toast.props.message).toBe('Second toast');

    await act(async () => {
      jest.advanceTimersByTime(4000);
    });

    toast = tree.root.findByProps({ testID: 'global-toast' });
    expect(toast.props.message).toBe('Third toast');

    jest.useRealTimers();
  });

  it('dismiss() clears the current toast immediately', async () => {
    jest.useFakeTimers();
    const toastApi = {
      show: jest.fn(),
      dismiss: jest.fn(),
      isActive: jest.fn(),
    };
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <Wrapper>
          <TestProbe onToast={toastApi} />
        </Wrapper>,
      );
    });

    await act(async () => {
      toastApi.show('Will be dismissed');
    });

    const toast = tree.root.findByProps({ testID: 'global-toast' });
    expect(toast).toBeTruthy();

    await act(async () => {
      toastApi.dismiss();
    });

    const toasts = tree.root.findAllByProps({ testID: 'global-toast' });
    expect(toasts.length).toBe(0);

    jest.useRealTimers();
  });

  it('merges show() calls with the same mergeKey into the active toast', async () => {
    jest.useFakeTimers();
    const toastApi = {
      show: jest.fn(),
      dismiss: jest.fn(),
      isActive: jest.fn(),
    };
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <Wrapper>
          <TestProbe onToast={toastApi} />
        </Wrapper>,
      );
    });

    await act(async () => {
      toastApi.show('Maggie was removed from the menu and your cart.', {
        mergeKey: 'item-removal',
        type: 'error',
      });
    });

    let toast = tree.root.findByProps({ testID: 'global-toast' });
    expect(toast.props.message).toBe(
      'Maggie was removed from the menu and your cart.',
    );

    let merged!: boolean;
    await act(async () => {
      merged = toastApi.show(
        'Maggie, Paneer were removed from the menu and your cart.',
        { mergeKey: 'item-removal', type: 'error' },
      );
    });

    expect(merged).toBe(true);
    toast = tree.root.findByProps({ testID: 'global-toast' });
    expect(toast.props.message).toBe(
      'Maggie, Paneer were removed from the menu and your cart.',
    );

    // No second toast was queued: a single lifecycle is enough to clear it.
    await act(async () => {
      jest.advanceTimersByTime(4000);
    });
    expect(tree.root.findAllByProps({ testID: 'global-toast' })).toHaveLength(
      0,
    );

    jest.useRealTimers();
  });

  it('restarts the auto-dismiss timer when the active toast is merged', async () => {
    jest.useFakeTimers();
    const toastApi = {
      show: jest.fn(),
      dismiss: jest.fn(),
      isActive: jest.fn(),
    };
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <Wrapper>
          <TestProbe onToast={toastApi} />
        </Wrapper>,
      );
    });

    await act(async () => {
      toastApi.show('First', { mergeKey: 'k' });
    });

    await act(async () => {
      jest.advanceTimersByTime(3000);
    });

    await act(async () => {
      toastApi.show('First, second', { mergeKey: 'k' });
    });

    let toast = tree.root.findByProps({ testID: 'global-toast' });
    expect(toast.props.message).toBe('First, second');

    await act(async () => {
      jest.advanceTimersByTime(1500);
    });

    toast = tree.root.findByProps({ testID: 'global-toast' });
    expect(toast.props.message).toBe('First, second');

    await act(async () => {
      jest.advanceTimersByTime(2600);
    });

    expect(tree.root.findAllByProps({ testID: 'global-toast' })).toHaveLength(
      0,
    );

    jest.useRealTimers();
  });

  it('merges show() calls with the same mergeKey into a queued toast', async () => {
    jest.useFakeTimers();
    const toastApi = {
      show: jest.fn(),
      dismiss: jest.fn(),
      isActive: jest.fn(),
    };
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <Wrapper>
          <TestProbe onToast={toastApi} />
        </Wrapper>,
      );
    });

    await act(async () => {
      toastApi.show('Order placed');
      toastApi.show('Maggie was removed from the menu and your cart.', {
        mergeKey: 'item-removal',
        type: 'error',
      });
      toastApi.show(
        'Maggie, Paneer were removed from the menu and your cart.',
        { mergeKey: 'item-removal', type: 'error' },
      );
    });

    await act(async () => {
      jest.advanceTimersByTime(4000);
    });

    const toast = tree.root.findByProps({ testID: 'global-toast' });
    expect(toast.props.message).toBe(
      'Maggie, Paneer were removed from the menu and your cart.',
    );

    await act(async () => {
      jest.advanceTimersByTime(4000);
    });

    expect(tree.root.findAllByProps({ testID: 'global-toast' })).toHaveLength(
      0,
    );

    jest.useRealTimers();
  });

  it('dismiss(mergeKey) hides the active toast and drops queued toasts with that key', async () => {
    jest.useFakeTimers();
    const toastApi = {
      show: jest.fn(),
      dismiss: jest.fn(),
      isActive: jest.fn(),
    };
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <Wrapper>
          <TestProbe onToast={toastApi} />
        </Wrapper>,
      );
    });

    await act(async () => {
      toastApi.show('Order placed');
      toastApi.show('Maggie was removed from the menu and your cart.', {
        mergeKey: 'item-removal',
        type: 'error',
      });
    });

    await act(async () => {
      toastApi.dismiss('item-removal');
    });

    await act(async () => {
      jest.advanceTimersByTime(4000);
    });

    expect(tree.root.findAllByProps({ testID: 'global-toast' })).toHaveLength(
      0,
    );

    jest.useRealTimers();
  });

  it('isActive() reflects whether a mergeKey toast is showing or queued', async () => {
    jest.useFakeTimers();
    const toastApi = {
      show: jest.fn(),
      dismiss: jest.fn(),
      isActive: jest.fn(),
    };

    await act(async () => {
      renderer.create(
        <Wrapper>
          <TestProbe onToast={toastApi} />
        </Wrapper>,
      );
    });

    expect(toastApi.isActive('item-removal')).toBe(false);

    await act(async () => {
      toastApi.show('Maggie was removed from the menu and your cart.', {
        mergeKey: 'item-removal',
        type: 'error',
      });
    });

    expect(toastApi.isActive('item-removal')).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(4000);
    });

    expect(toastApi.isActive('item-removal')).toBe(false);

    await act(async () => {
      toastApi.show('Order placed');
      toastApi.show('Paneer was removed from the menu and your cart.', {
        mergeKey: 'item-removal',
        type: 'error',
      });
    });

    expect(toastApi.isActive('item-removal')).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(4000);
    });

    expect(toastApi.isActive('item-removal')).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(4000);
    });

    expect(toastApi.isActive('item-removal')).toBe(false);

    jest.useRealTimers();
  });
});
