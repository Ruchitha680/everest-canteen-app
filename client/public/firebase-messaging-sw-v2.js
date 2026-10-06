
importScripts(
  'https://www.gstatic.com/firebasejs/12.18.0/firebase-app-compat.js',
);
importScripts(
  'https://www.gstatic.com/firebasejs/12.18.0/firebase-messaging-compat.js',
);

firebase.initializeApp({
  apiKey: 'AIzaSyDHWoUrGKcizoJFpxKu2zK6JVfrCrqwiM8',
  authDomain: 'everest-canteen-71e5a.firebaseapp.com',
  projectId: 'everest-canteen-71e5a',
  storageBucket: 'everest-canteen-71e5a.firebasestorage.app',
  messagingSenderId: '9723864425',
  appId: '1:9723864425:web:9e8de7e6cee520d9e389f8',
});
firebase.messaging();




firebase.messaging().onBackgroundMessage(function (payload) {
  var notification = payload.notification || {};
  var data = payload.data || {};
  var title = notification.title || data.title || 'Everest Canteen';
  var body = notification.body || data.body || 'You have a new notification';
  var options = {
    body: body,
    icon: '/app-icon-192.png',
    badge: '/app-icon-192.png',
    tag: 'everest-ticket-' + (data.ticketId || 'push'),
    data: data,
  };
  return self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', function (event) {
  var notification = event.notification;
  notification.close();
  var ticketId = notification.data && notification.data.ticketId;

  var targetUrl = ticketId
    ? self.location.origin + '/tickets?ticketId=' + encodeURIComponent(ticketId)
    : self.location.origin + '/tickets';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(function (windowClients) {
        for (var i = 0; i < windowClients.length; i++) {
          var client = windowClients[i];
          if (
            client.url.indexOf(self.location.origin) === 0 &&
            'focus' in client
          ) {
            
            
            if (ticketId) {
              client.postMessage({ type: 'OPEN_TICKET', ticketId: ticketId });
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

self.addEventListener('install', function () {});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});
