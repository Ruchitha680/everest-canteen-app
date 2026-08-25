interface NotificationModule {
  setNotificationHandler: (handler: {
    handleNotification: () => Promise<{
      shouldShowAlert: boolean;
      shouldPlaySound: boolean;
      shouldSetBadge: boolean;
    }>;
  }) => void;
  addNotificationReceivedListener: (
    callback: (notification: unknown) => void,
  ) => { remove: () => void };
  addNotificationResponseReceivedListener: (
    callback: (response: unknown) => void,
  ) => { remove: () => void };
}

function getNotifications(): NotificationModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as NotificationModule;
  } catch {
    return null;
  }
}

export function configureNotificationHandler(): void {
  const Notifications = getNotifications();
  if (!Notifications) {
    return;
  }

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export function addNotificationListeners(
  onReceived: (notification: unknown) => void,
  onTapped: (response: unknown) => void,
): () => void {
  const Notifications = getNotifications();
  if (!Notifications) {
    return () => {};
  }

  const receivedSubscription = Notifications.addNotificationReceivedListener(
    (notification) => {
      onReceived(notification);
    },
  );

  const responseSubscription = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      onTapped(response);
    },
  );

  return () => {
    receivedSubscription.remove();
    responseSubscription.remove();
  };
}
