import { Platform } from 'react-native';
import {
  addNotificationListeners,
  getWebNotificationDiagnostic,
} from './notificationHandler';

const originalOS = Platform.OS;

type MessageListener = ((event: MessageEvent) => void) | null;

let registeredSwMessageHandler: MessageListener = null;
let removedSwMessageHandler: MessageListener = null;

function setupServiceWorker(): void {
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      addEventListener: (type: string, handler: MessageListener) => {
        if (type === 'message') {
          registeredSwMessageHandler = handler;
        }
      },
      removeEventListener: (type: string, handler: MessageListener) => {
        if (type === 'message' && registeredSwMessageHandler === handler) {
          removedSwMessageHandler = handler;
        }
      },
    },
  });
}

function dispatchSwMessage(data: Record<string, unknown>): void {
  registeredSwMessageHandler?.({ data } as MessageEvent);
}

describe('notificationHandler web listeners', () => {
  beforeEach(() => {
    Platform.OS = 'web';
    registeredSwMessageHandler = null;
    removedSwMessageHandler = null;
    setupServiceWorker();
  });

  afterEach(() => {
    Platform.OS = originalOS;
  });

  afterAll(() => {
    Platform.OS = originalOS;
  });

  it('routes an OPEN_TICKET tap from the service worker to the tap handler', () => {
    const onTapped = jest.fn();
    const dispose = addNotificationListeners(() => {}, onTapped);

    dispatchSwMessage({ type: 'OPEN_TICKET', ticketId: 'TKT-42' });

    expect(onTapped).toHaveBeenCalledWith({ ticketId: 'TKT-42' });
    dispose();
  });

  it('carries the ticket type for resolved-ticket taps', () => {
    const onTapped = jest.fn();
    const dispose = addNotificationListeners(() => {}, onTapped);

    dispatchSwMessage({
      type: 'OPEN_TICKET',
      ticketId: 'TKT-7',
      ticketType: 'ticket-resolved',
    });

    expect(onTapped).toHaveBeenCalledWith({
      ticketId: 'TKT-7',
      type: 'ticket-resolved',
    });
    dispose();
  });

  it('routes an OPEN_ORDERS tap from the service worker', () => {
    const onTapped = jest.fn();
    const dispose = addNotificationListeners(() => {}, onTapped);

    dispatchSwMessage({ type: 'OPEN_ORDERS' });

    expect(onTapped).toHaveBeenCalledWith({ type: 'open-orders' });
    dispose();
  });

  it('records the service worker PUSH_SEEN relay as a seen-push diagnostic', () => {
    const dispose = addNotificationListeners(
      () => {},
      () => {},
    );

    dispatchSwMessage({
      type: 'PUSH_SEEN',
      payload: '{"foo":"bar"}',
    });

    const diag = getWebNotificationDiagnostic();
    expect(diag.swSeenAt).toBeDefined();
    dispose();
  });

  it('ignores unknown service worker messages', () => {
    const onTapped = jest.fn();
    const onReceived = jest.fn();
    const dispose = addNotificationListeners(onReceived, onTapped);

    dispatchSwMessage({ type: 'SOMETHING_ELSE' });

    expect(onTapped).not.toHaveBeenCalled();
    expect(onReceived).not.toHaveBeenCalled();
    dispose();
  });

  it('removes the service worker message listener on dispose', () => {
    const dispose = addNotificationListeners(
      () => {},
      () => {},
    );
    expect(registeredSwMessageHandler).not.toBeNull();

    dispose();
    expect(removedSwMessageHandler).not.toBeNull();
  });

  it('is a no-op when the browser has no service worker support', () => {
    Reflect.deleteProperty(navigator, 'serviceWorker');

    const onTapped = jest.fn();
    const dispose = addNotificationListeners(() => {}, onTapped);

    expect(registeredSwMessageHandler).toBeNull();
    expect(dispose).toEqual(expect.any(Function));
    dispose();
  });
});
