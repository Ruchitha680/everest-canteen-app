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
    const toastApi = { show: jest.fn(), dismiss: jest.fn() };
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
    const toastApi = { show: jest.fn(), dismiss: jest.fn() };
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
    const toastApi = { show: jest.fn(), dismiss: jest.fn() };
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
    const toastApi = { show: jest.fn(), dismiss: jest.fn() };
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
    const toastApi = { show: jest.fn(), dismiss: jest.fn() };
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
});
