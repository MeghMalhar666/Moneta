/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';

declare let self: ServiceWorkerGlobalScope;

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

self.addEventListener('install', () => {
  void self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          void client.navigate('/');
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('/');
      }
      return undefined;
    })
  );
});

self.addEventListener('push', (event) => {
  const payload = event.data ? (event.data.json() as { title?: string; body?: string }) : {};
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const anyVisible = clients.some((c) => c.visibilityState === 'visible');
      if (anyVisible) return;
      return self.registration.showNotification(payload.title || 'You have an unsaved note', {
        body: payload.body || 'Tap to finish or save your note in Moneta.',
        tag: 'moneta-draft',
        requireInteraction: true,
      });
    })
  );
});
