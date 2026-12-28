// Avisos de consultas nuevas. Solo eso: no guarda páginas ni datos, así el panel nunca muestra algo viejo.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let aviso = {};
  try { aviso = e.data.json(); } catch { /* un aviso sin contenido igual tiene que mostrarse */ }
  e.waitUntil(self.registration.showNotification(aviso.title || 'Jenny Rojas', {
    body: aviso.body || 'Hay algo nuevo en el panel.', tag: aviso.tag, data: { url: aviso.url || '/panel/' }, icon: '/panel/icono-192.png', badge: '/panel/icono-192.png',
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const destino = new URL(e.notification.data?.url || '/panel/', self.location.origin);
  const url = destino.origin === self.location.origin && destino.pathname.startsWith('/panel/') ? destino.href : new URL('/panel/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (ventanas) => {
    const abierta = ventanas.find((v) => new URL(v.url).pathname.startsWith('/panel/'));
    if (!abierta) return self.clients.openWindow(url);
    await abierta.focus();
    // El panel cambia de pantalla él mismo: así no pierde lo que estaba escribiendo.
    abierta.postMessage({ ir: new URL(url).pathname });
  }));
});
