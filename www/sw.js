// 푸시 알림을 받는 서비스 워커예요 (화면이나 파일을 저장해 두는 일은 하지 않아요)
// 설정값(apiKey 등)은 등록할 때 주소 뒤에 붙여서 넘겨받아요: sw.js?c={...}
importScripts('./vendor/firebase/firebase-app-compat.js', './vendor/firebase/firebase-messaging-compat.js');

(() => {
  let cfg = {};
  try { cfg = JSON.parse(new URL(self.location.href).searchParams.get('c') || '{}'); } catch (e) { cfg = {}; }

  if (cfg.apiKey && cfg.projectId && cfg.appId && cfg.messagingSenderId) {
    firebase.initializeApp(cfg);
    const messaging = firebase.messaging();
    // 서버가 보내는 알림은 data 로만 와요. 아이폰은 푸시가 올 때마다 알림을 꼭 보여 줘야 해서 여기서 항상 띄워요
    messaging.onBackgroundMessage((payload) => {
      const d = (payload && payload.data) || {};
      return self.registration.showNotification(d.title || '2048', {
        body: d.body || '',
        tag: d.tag || undefined,
        renotify: !!d.tag,   // 같은 듀얼 알림이 알림창에 남아 있어도 새 알림은 소리·진동과 함께 다시 떠요 (그냥 조용히 바뀌던 문제)
        icon: './icon-192.png',
        badge: './icon-192.png',
        data: { go: d.go || '' }
      });
    });
  }

  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

  // 알림을 누르면 앱을 열고(이미 열려 있으면 앞으로 가져오고) 해당 화면으로 가요
  self.addEventListener('notificationclick', (e) => {
    e.notification.close();
    const go = (e.notification.data && e.notification.data.go) || '';
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) {
          try { c.postMessage({ go }); } catch (err) { /* 무시 */ }
          return c.focus();
        }
      }
      return self.clients.openWindow(self.registration.scope + go);
    }));
  });
})();
