self.addEventListener('push', (event) => {
  let payload = {
    title: '🎲 Sự kiện ngẫu nhiên mới!',
    body: 'Mở Couple Date Board để xem thử thách dành cho hai bạn ngay lúc này!',
    url: '/',
  };
  try {
    if (event.data) {
      payload = { ...payload, ...event.data.json() };
    }
  } catch {
    // Fallback to default notification text
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/chars/earth.svg',
      data: { url: payload.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(self.clients.openWindow(targetUrl));
});
