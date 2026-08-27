import { Platform } from 'react-native';
import { notifyOriginalTab, subscribeToVerifyReturn } from './emailLinkHandoff';

class FakeBroadcastChannel {
  static instances: FakeBroadcastChannel[] = [];
  name: string;
  private listeners: Array<
    (message: { data: unknown; source?: FakeBroadcastChannel }) => void
  > = [];
  closed = false;

  constructor(name: string) {
    this.name = name;
    FakeBroadcastChannel.instances.push(this);
  }

  addEventListener(
    _type: string,
    listener: (message: {
      data: unknown;
      source?: FakeBroadcastChannel;
    }) => void,
  ): void {
    this.listeners.push(listener);
  }

  removeEventListener(
    _type: string,
    listener: (message: {
      data: unknown;
      source?: FakeBroadcastChannel;
    }) => void,
  ): void {
    this.listeners = this.listeners.filter((l) => l !== listener);
  }

  postMessage(data: unknown): void {
    const message = { data, source: this };
    for (const other of FakeBroadcastChannel.instances) {
      if (other !== this && !other.closed) {
        for (const listener of other.listeners) {
          listener(message);
        }
      }
    }
  }

  close(): void {
    this.closed = true;
  }
}

describe('emailLinkHandoff', () => {
  let originalPlatform: typeof Platform.OS;
  let originalBroadcastChannel: typeof globalThis.BroadcastChannel | undefined;

  beforeAll(() => {
    originalPlatform = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      get: () => 'web',
    });
    originalBroadcastChannel = globalThis.BroadcastChannel;
    (globalThis as Record<string, unknown>).BroadcastChannel =
      FakeBroadcastChannel;
  });

  afterAll(() => {
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      get: () => originalPlatform,
    });
    if (originalBroadcastChannel === undefined) {
      delete (globalThis as Record<string, unknown>).BroadcastChannel;
    } else {
      (globalThis as Record<string, unknown>).BroadcastChannel =
        originalBroadcastChannel;
    }
  });

  beforeEach(() => {
    FakeBroadcastChannel.instances = [];
  });

  it('forwards the oobCode to a subscribing tab', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToVerifyReturn(handler);

    notifyOriginalTab('oob-abc');

    expect(handler).toHaveBeenCalledWith('oob-abc');
    unsubscribe();
  });

  it('does not call the handler for unrelated messages', () => {
    const handler = jest.fn();
    const otherHandler = jest.fn();
    const unsubscribe = subscribeToVerifyReturn(handler);
    subscribeToVerifyReturn(otherHandler);

    const stray = new FakeBroadcastChannel('everest-auth-handoff');
    stray.postMessage({ type: 'other' });

    expect(handler).not.toHaveBeenCalled();
    expect(otherHandler).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('is a no-op on platforms where BroadcastChannel is unavailable', () => {
    delete (globalThis as Record<string, unknown>).BroadcastChannel;
    const handler = jest.fn();
    const unsubscribe = subscribeToVerifyReturn(handler);

    notifyOriginalTab('oob-abc');

    expect(handler).not.toHaveBeenCalled();
    unsubscribe();
    (globalThis as Record<string, unknown>).BroadcastChannel =
      FakeBroadcastChannel;
  });

  it('returns an unsubscribe that stops future deliveries', () => {
    const handler = jest.fn();
    const unsubscribe = subscribeToVerifyReturn(handler);
    unsubscribe();

    notifyOriginalTab('oob-abc');

    expect(handler).not.toHaveBeenCalled();
  });
});
