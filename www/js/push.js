// 푸시 알림 (웹): 알림 허용 → 이 기기의 알림 주소(토큰)를 내 알림 문서에 저장해요. 보내는 건 서버(functions)가 해요
// - 문서: game2048_push/{내 uid} = { tk: [기기 주소들], duel: 듀얼 알림, daily: 저녁 복귀 알림, tn: 토너먼트 알림, an: 소식·공지 알림(관리자가 보내요), rv: 라이벌 추월 알림, at }
//   tr: 몬스터 교환·파견 알림 (rv 처럼 없으면 켜짐)
//   rd: 폭주 몬스터 모집 알림 (친구가 부를 때, 없으면 켜짐)
//   rv 는 처음 켤 때 따로 적지 않아요(없으면 켜짐) — 규칙에 rv 가 아직 없어도 알림 켜기가 막히지 않게요
// - 안드로이드 앱(APK)에서는 쓰지 않아요 (웹뷰라서 웹 푸시가 안 돼요). 아이폰은 "홈 화면에 추가"한 앱에서만 돼요
(() => {
  'use strict';

  const KEY = 'game2048.push.v1';
  const COL = 'game2048_push';
  const A = window.AppAuth;
  const cfg = () => window.PUSH_CONFIG || {};
  const native = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  const hasApi = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const fbOk = () => !!(window.firebase && firebase.messaging && typeof firebase.messaging.isSupported === 'function' && firebase.messaging.isSupported());

  const readSaved = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  const writeSaved = (v) => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (e) { /* 무시 */ } };
  const ref = () => firebase.firestore().collection(COL).doc(A.user.uid);
  const stamp = () => firebase.firestore.FieldValue.serverTimestamp();

  let reg = null, msg = null;
  async function swReg() {
    if (reg) return reg;
    const o = firebase.app().options;
    const c = encodeURIComponent(JSON.stringify({ apiKey: o.apiKey, projectId: o.projectId, appId: o.appId, messagingSenderId: o.messagingSenderId }));
    reg = await navigator.serviceWorker.register('./sw.js?c=' + c, { scope: './' });
    await navigator.serviceWorker.ready;
    return reg;
  }
  async function token() {
    const r = await swReg();
    if (!msg) msg = firebase.messaging();
    const tk = await msg.getToken({ vapidKey: cfg().vapidKey, serviceWorkerRegistration: r });
    if (!tk) throw new Error('알림 주소를 받지 못했어요.');
    listenFg();
    return tk;
  }
  // 앱을 보고 있는 중에 온 알림: 서비스 워커는 화면이 열려 있으면 알림을 안 띄우고 화면으로 넘겨요 → 여기서 받아서 앱 안에 띄워요 (예전엔 그냥 사라졌어요)
  let fgOn = false;
  function listenFg() {
    if (fgOn || !msg) return;
    fgOn = true;
    try {
      msg.onMessage((p) => {
        const d = (p && p.data) || {};
        window.dispatchEvent(new CustomEvent('push:message', { detail: { title: d.title || '', body: d.body || '', tag: d.tag || '', go: d.go || '' } }));
      });
    } catch (e) { fgOn = false; }
  }

  // hidden: 카드를 숨겨요 | ios-install: 홈 화면에 추가 필요 | unsupported | denied | off | on
  function state() {
    if (native() || !cfg().vapidKey || !(A && A.enabled && A.user)) return 'hidden';
    if (isIos() && !standalone()) return 'ios-install';
    if (!hasApi() || !fbOk()) return 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    const s = readSaved();
    return Notification.permission === 'granted' && s && s.uid === A.user.uid && s.token ? 'on' : 'off';
  }

  async function enable() {
    if (state() === 'hidden') throw new Error('알림을 켤 수 없어요.');
    const p = await Notification.requestPermission();   // 버튼을 누른 바로 그 순간에 물어야 아이폰에서도 떠요
    if (p !== 'granted') throw new Error(p === 'denied' ? '알림이 막혀 있어요. 기기 설정에서 허용해 주세요.' : '알림을 허용하지 않았어요.');
    let tk;
    try { tk = await token(); } catch (e) { throw new Error(e && e.message && !/messaging\//.test(e.message) ? e.message : '알림 주소를 받지 못했어요. 잠시 뒤에 다시 해 주세요.'); }
    try {
      await ref().set({ tk: firebase.firestore.FieldValue.arrayUnion(tk), duel: true, daily: true, tn: true, an: true, at: stamp() }, { merge: true });
    } catch (e) { throw new Error('알림을 저장하지 못했어요. (규칙 설정이 필요할 수 있어요)'); }
    writeSaved({ uid: A.user.uid, token: tk });
  }

  async function disable() {
    const s = readSaved();
    if (s && s.token && A && A.user) { try { await ref().set({ tk: firebase.firestore.FieldValue.arrayRemove(s.token), at: stamp() }, { merge: true }); } catch (e) { /* 서버가 나중에 정리해요 */ } }
    try { if (!msg && window.firebase && firebase.messaging) msg = firebase.messaging(); if (msg) await msg.deleteToken(); } catch (e) { /* 무시 */ }
    writeSaved(null);
  }

  async function prefs() {
    try {
      const d = await ref().get(), v = d.exists ? d.data() : {};
      return { duel: v.duel !== false, daily: v.daily !== false, tn: v.tn !== false, an: v.an !== false, rv: v.rv !== false, tr: v.tr !== false, rd: v.rd !== false };
    } catch (e) { return { duel: true, daily: true, tn: true, an: true, rv: true, tr: true, rd: true }; }
  }
  async function setPref(k, v) {
    if (!['duel', 'daily', 'tn', 'an', 'rv', 'tr', 'rd'].includes(k)) return;
    await ref().set({ [k]: !!v, at: stamp() }, { merge: true });
  }

  // 앱을 켤 때: 이미 켜 둔 기기는 주소가 바뀌었는지 살짝 확인하고, 다른 계정으로 바뀌었으면 그 계정에도 이 기기를 등록해요
  async function sync() {
    if (native() || !cfg().vapidKey || !(A && A.enabled && A.user) || !hasApi() || !fbOk()) return;
    const s = readSaved();
    if (!s || Notification.permission !== 'granted') return;
    try {
      const tk = await token();
      if (tk !== s.token || s.uid !== A.user.uid) {
        await ref().set({ tk: firebase.firestore.FieldValue.arrayUnion(tk), at: stamp() }, { merge: true });
        writeSaved({ uid: A.user.uid, token: tk });
      }
    } catch (e) { /* 조용히 넘어가요 */ }
  }
  window.addEventListener('cloud:ready', () => { sync(); });

  // 알림을 안 켠 사람도 서비스 워커를 켜요: 그림·코드 파일을 폰에 저장해 둬서 다음부터 빨리 열려요 (sw.js). 첫 화면이 뜬 뒤에 조용히
  if (!native() && 'serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => setTimeout(() => { swReg().catch(() => { /* 저장 없이 그대로 써요 */ }); }, 1500));
  }

  // 알림을 눌러서 앱이 앞으로 오면 그 화면으로 가요
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (e) => {
      const go = e && e.data && e.data.go;
      if (typeof go === 'string' && /^#[a-z]{2,12}$/.test(go)) location.hash = go;
    });
  }

  window.AppPush = { state, enable, disable, prefs, setPref };
})();
