importScripts(
  'https://www.gstatic.com/firebasejs/12.18.0/firebase-app-compat.js',
);
importScripts(
  'https://www.gstatic.com/firebasejs/12.18.0/firebase-messaging-compat.js',
);

try {
  firebase.initializeApp({
    apiKey: 'AIzaSyDHWoUrGKcizoJFpxKu2zK6JVfrCrqwiM8',
    authDomain: 'everest-canteen-71e5a.firebaseapp.com',
    projectId: 'everest-canteen-71e5a',
    storageBucket: 'everest-canteen-71e5a.firebasestorage.app',
    messagingSenderId: '9723864425',
    appId: '1:9723864425:web:9e8de7e6cee520d9e389f8',
  });
  firebase.messaging();
} catch (err) {
  console.error('[FCM SW] Init error:', err);
}

function relayToClients(type, payload) {
  return self.clients
    .matchAll({ type: 'window', includeUncontrolled: true })
    .then(function (clients) {
      for (var i = 0; i < clients.length; i++) {
        clients[i].postMessage({ type: type, payload: payload });
      }
    });
}

function resolveTag(data) {
  if (typeof data.tag === 'string' && data.tag.length > 0) {
    return data.tag;
  }

  if (data.ticketId) {
    return 'ticket-' + data.ticketId;
  }

  if (data.orderId) {
    return 'order-' + data.orderId;
  }

  return 'everest-canteen-push';
}

self.addEventListener('push', function (event) {
  var payload = null;
  var raw = '';

  if (event.data) {
    try {
      payload = event.data.json();
      raw = JSON.stringify(payload);
    } catch {
      raw = '[unreadable]';
    }
  }

  console.log('[PUSH-DEBUG] SW raw push event received:', raw);

  event.waitUntil(relayToClients('PUSH_SEEN', raw));

  if (!payload) {
    return;
  }

  var notification = payload.notification || {};
  var data = payload.data || {};

  var title = notification.title || data.title || 'Everest Canteen';
  var body = notification.body || data.body || 'You have a new notification';

  var options = {
    body: body,
    icon: '/app-icon-192.png',
    badge: '/app-icon-192.png',
    tag: resolveTag(data),
    data: data,
    vibrate: [200, 100, 200],
    silent: false,
    renotify: true,
  };

  console.log('[PUSH-DEBUG] SW showing notification:', title, body);

  event.waitUntil(self.registration.showNotification(title, options));
});

firebase.messaging().onBackgroundMessage(function () {
  console.log(
    '[PUSH-DEBUG] SW background message suppressed (raw push handles)',
  );
});

self.addEventListener('notificationclick', function (event) {
  var notification = event.notification;

  notification.close();

  var data = notification.data || {};
  var ticketId = data.ticketId;

  var targetUrl = self.location.origin;
  var messageType = null;
  var messageData = {};

  if (ticketId) {
    targetUrl =
      self.location.origin +
      '/tickets?ticketId=' +
      encodeURIComponent(ticketId);

    messageType = 'OPEN_TICKET';
    messageData = { ticketId: ticketId };

    if (data.type) {
      messageData.ticketType = data.type;
    }
  } else if (
    data.orderId ||
    (typeof data.tag === 'string' && data.tag.indexOf('order-') === 0) ||
    typeof data.items !== 'undefined'
  ) {
    targetUrl = self.location.origin + '/orders';
    messageType = 'OPEN_ORDERS';
    messageData = {};
  }

  event.waitUntil(
    self.clients
      .matchAll({
        type: 'window',
        includeUncontrolled: true,
      })
      .then(function (windowClients) {
        for (var i = 0; i < windowClients.length; i++) {
          var client = windowClients[i];

          if (
            client.url.indexOf(self.location.origin) === 0 &&
            'focus' in client
          ) {
            if (messageType) {
              var msg = { type: messageType };

              Object.assign(msg, messageData);

              client.postMessage(msg);
            }

            return client.focus();
          }
        }

        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      }),
  );
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('install', function () {
  console.log('[FCM SW] Installing...');
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  console.log('[FCM SW] Activating...');
  event.waitUntil(self.clients.claim());
});
