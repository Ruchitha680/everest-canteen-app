import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const swCode = `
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

  event.waitUntil(relayToClients('PUSH_SEEN', raw));

  if (!payload) {
    return;
  }

  var notification = payload.notification || {};
  var data = payload.data || {};
  var title = notification.title || data.title || 'Everest Canteen';
  var body =
    notification.body || data.body || 'You have a new notification';

  var options = {
    body: body,
    icon: '/app-icon-192.png?v=3',
    badge: '/app-icon-192.png?v=3',
    tag: resolveTag(data),
    data: data,
    vibrate: [200, 100, 200],
    silent: false,
    renotify: true,
  };

  event.waitUntil(
    self.registration.showNotification(title, options),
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
      .matchAll({ type: 'window', includeUncontrolled: true })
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

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') {
    return;
  }

  var url;

  try {
    url = new URL(event.request.url);
  } catch {
    return;
  }

  if (url.origin !== self.location.origin) {
    return;
  }

  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request, { cache: 'no-store' }));
    return;
  }

  event.respondWith(fetch(event.request));
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});
`;

const outDir = path.resolve(__dirname, '..', 'public');
const outPath = path.join(outDir, 'firebase-messaging-sw-v3.js');

async function main() {
  let outCode = swCode;

  try {
    const prettier = await import('prettier');
    const config = await prettier.resolveConfig(outPath);

    outCode = await prettier.format(swCode, {
      ...config,
      filepath: outPath,
      parser: 'babel',
    });
  } catch (err) {
    console.warn(
      '[generate-firebase-config] Prettier unavailable; writing unformatted:',
      err,
    );
  }

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outPath, outCode);

  console.log('[generate-firebase-config] Wrote', outPath);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
