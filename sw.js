// 선생님 화면 알림 (웹 푸시). 새 수강 신청이 들어오면 서버가 보낸 알림을 띄우고, 누르면 선생님 화면을 엽니다.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || '조경래 수학', {
    body: d.body || '', icon: '/images/icon-192.png', badge: '/images/icon-192.png',
    data: { url: d.url || '/teacher.html' }, tag: d.tag || undefined
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/teacher.html', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const w = list.find((c) => c.url.startsWith(url));
    return w ? w.focus() : self.clients.openWindow(url);
  }));
});
