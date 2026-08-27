import { Platform } from 'react-native';

// Web-only cross-tab handoff for the email-link flow.
//
// When a user clicks the emailed verification link, the browser opens it in a
// fresh tab that has focus. That focused tab completes the flow in-place and
// shows Complete Profile (Option A). At the same time, we also want the
// original registration tab to move to Complete Profile so it isn't left
// stranded. We broadcast the landing to that tab over a BroadcastChannel.
//
// BroadcastChannel is used (rather than the storage-event pattern in the
// storage services) because it cleanly delivers the payload only to the other
// tabs of this origin without needing to coordinate about a shared key. This
// notification is fire-and-forget: the focused tab proceeds with its own
// completion regardless, so callers don't block on an acknowledgement.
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

// The focused tab (which just received the emailed link) tells the original
// registration tab, if any, to also navigate to Complete Profile. Fire and
// forget — resolves immediately and does nothing on non-web platforms.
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

// The original registration tab subscribes to incoming link landings and
// forwards the oobCode to the handler. Returns an unsubscribe function.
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
