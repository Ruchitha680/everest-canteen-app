type NetworkListener = () => void;

const networkRequestFailedListeners = new Set<NetworkListener>();

export function emitNetworkRequestFailed(): void {
  for (const listener of networkRequestFailedListeners) {
    listener();
  }
}

export function onNetworkRequestFailed(listener: NetworkListener): () => void {
  networkRequestFailedListeners.add(listener);
  return () => {
    networkRequestFailedListeners.delete(listener);
  };
}
