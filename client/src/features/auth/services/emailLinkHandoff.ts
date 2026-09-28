import { Platform } from 'react-native';

const CHANNEL_NAME = 'everest-auth-handoff';

function isSupported(): boolean {
  return (
    Platform.OS === 'web' && typeof globalThis.BroadcastChannel === 'function'
  );
}

interface VerifyReturnMessage {
  type: 'verify-return';
  oobCode: string;
}

export function notifyOriginalTab(oobCode: string): void {
  if (!isSupported()) {
    return;
  }
  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.postMessage({
    type: 'verify-return',
    oobCode,
  } satisfies VerifyReturnMessage);
  channel.close();
}

export function subscribeToVerifyReturn(
  handler: (oobCode: string) => void,
): () => void {
  if (!isSupported()) {
    return () => undefined;
  }
  const channel = new BroadcastChannel(CHANNEL_NAME);
  const listener = (message: MessageEvent<VerifyReturnMessage>): void => {
    if (message.data?.type !== 'verify-return') {
      return;
    }
    handler(message.data.oobCode);
  };
  channel.addEventListener('message', listener);
  return () => {
    channel.removeEventListener('message', listener);
    channel.close();
  };
}
