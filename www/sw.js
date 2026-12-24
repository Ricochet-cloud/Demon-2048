// 서비스 워커: ① 푸시 알림 받기 ② 그림·소리·코드 파일을 폰에 저장해 두고 다시 쓰기
// 설정값(apiKey 등)은 등록할 때 주소 뒤에 붙여서 넘겨받아요: sw.js?c={...}

// ---------- 파일 저장 ----------
// FILES = { 'images/a.webp': '내용 번호 8자리' }. 배포할 때 tools/deploy-web.mjs 가 채워요 (저장소·로컬에서는 비어 있어서 저장하지 않아요)
// 번호가 같으면 저장해 둔 걸 쓰고, 바뀌면 그 파일만 새로 받아요. index.html·공지 json·Firebase 통신은 손대지 않아요
const FILES = {};
const CACHE = 'g2048-files';
const SCOPE = new URL('./', self.location.href).href;
const keyOf = (rel) => `${SCOPE}${rel}?h=${FILES[rel]}`;

async function hashOf(buf) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  return Array.from(d.slice(0, 4), (b) => b.toString(16).padStart(2, '0')).join('');
}
// 받은 내용이 번호와 맞을 때만 저장해요 (배포 직후 옛 파일이 섞여 저장되지 않게)
async function keep(cache, rel, res) {
  try {
    const buf = await res.arrayBuffer();
    if (await hashOf(buf) !== FILES[rel]) return;
    await cache.put(keyOf(rel), new Response(buf, { headers: { 'Content-Type': res.headers.get('Content-Type') || '' } }));
  } catch (e) { /* 저장 공간이 없어도 화면은 그대로 떠요 */ }
}
async function serve(e, rel) {
  let cache = null;
  try { cache = await caches.open(CACHE); const hit = await cache.match(keyOf(rel)); if (hit) return hit; } catch (err) { cache = null; }
  const res = await fetch(e.request);
  if (cache && res.status === 200) { const copy = res.clone(); e.waitUntil(keep(cache, rel, copy)); }
  return res;
}
let old = false;   // 화면이 더 새 판이에요 (막 배포된 뒤 첫 실행) → 새 서비스 워커로 바뀔 때까지 저장해 둔 옛 그림을 주지 않아요
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.mode === 'navigate') old = false;
  if (r.method !== 'GET' || r.mode === 'navigate' || r.headers.has('range') || !r.url.startsWith(SCOPE)) return;
  const u = new URL(r.url);
  let rel; try { rel = decodeURIComponent(u.href.slice(SCOPE.length).split(/[?#]/)[0]); } catch (err) { return; }
  if (!Object.prototype.hasOwnProperty.call(FILES, rel)) return;
  if (/^(js|css|vendor)\//.test(rel) && u.searchParams.get('v') !== FILES[rel]) old = true;
  if (old) return;
  e.respondWith(serve(e, rel));
});
// 번호가 바뀌었거나 없어진 옛 파일 지우기
async function sweep() {
  if (!Object.keys(FILES).length) return;
  try {
    const live = new Set(Object.keys(FILES).map((rel) => new URL(keyOf(rel)).href)), cache = await caches.open(CACHE);
    await Promise.all((await cache.keys()).filter((k) => !live.has(k.url)).map((k) => cache.delete(k)));
  } catch (e) { /* 다음에 지워요 */ }
}

// ---------- 푸시 알림 ----------
importScripts('./vendor/firebase/firebase-app-compat.js', './vendor/firebase/firebase-messaging-compat.js');

(() => {
  let cfg = {};
  try { cfg = JSON.parse(new URL(self.location.href).searchParams.get('c') || '{}'); } catch (e) { cfg = {}; }

  // 푸시를 못 쓰는 브라우저(홈 화면에 추가 안 한 아이폰 등)에서는 오류가 나도 파일 저장은 되게 해요
  if (cfg.apiKey && cfg.projectId && cfg.appId && cfg.messagingSenderId) try {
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
  } catch (e) { /* 알림 없이 파일 저장만 해요 */ }

  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (e) => e.waitUntil(Promise.all([self.clients.claim(), sweep()])));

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
