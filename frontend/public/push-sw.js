// Tratamento de Web Push (notebooks e celulares).
// Não é registrado sozinho: o service worker gerado pelo vite-plugin-pwa (sw.js)
// carrega este arquivo via importScripts (ver vite.config.ts).

self.addEventListener('push', function (event) {
  if (!event.data) return;

  try {
    const data = event.data.json();
    const title = data.title || 'Vidraçaria System';
    const options = {
      body: data.body || 'Nova notificação do sistema.',
      icon: data.icon || '/favicon.svg',
      badge: data.badge || '/favicon.svg',
      tag: data.tag || 'vidracaria-notification',
      data: {
        link: data.link || '/finance'
      },
      vibrate: [200, 100, 200], // Mobile vibration pattern
      requireInteraction: true,
    };

    event.waitUntil(
      self.registration.showNotification(title, options)
    );
  } catch (e) {
    const title = 'Vidraçaria System';
    const options = {
      body: event.data.text(),
      icon: '/favicon.svg',
      data: { link: '/finance' }
    };
    event.waitUntil(self.registration.showNotification(title, options));
  }
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();

  const targetLink = (event.notification.data && event.notification.data.link)
    ? event.notification.data.link
    : '/finance';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      // If tab is already open, focus it and navigate
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url && 'focus' in client) {
          client.focus();
          if ('navigate' in client) {
            client.navigate(targetLink);
          }
          return;
        }
      }
      // Otherwise open new window
      if (clients.openWindow) {
        return clients.openWindow(targetLink);
      }
    })
  );
});
