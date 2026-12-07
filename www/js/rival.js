// 라이벌 — 친구 한 명을 라이벌로 찍어 두면 홈에서 이번 주 점수와 듀얼 맞대결 전적을 나란히 보여줘요 (1단계)
// - 저장: game2048_rivals/{내 uid} = { r: 라이벌 uid, at: 서버 시각 }  (로그인한 사람은 누구나 읽어요 — 다음 단계에서 '나를 찍은 친구'를 보려고요)
//   내 기록 문서(game2048_users)에 넣지 않은 건, 규칙을 아직 안 바꿨을 때 기록 저장 전체가 막히지 않게 하려는 거예요
// - 이 기기에도 같이 저장해 둬서(game2048.rival.v1) 앱을 열자마자 바로 보이고, 규칙을 아직 안 넣었어도 이 기기에서는 써져요
// - 2단계: 모두의 라이벌 문서를 실시간으로 봐서(친구 6~7명이라 문서도 그만큼) 나를 라이벌로 찍은 친구(fans)를 알아요
//   새로 나를 찍은 친구가 생기면 'rival:fan' 이벤트(detail: uid 목록)로 한 번 알려요 (본 목록은 game2048.rivalFans.v1)
// - 홈 카드 그리기는 app.js 의 '라이벌' 부분, 모양은 css/rival.css. 관리자 기능 스위치 'rival' 로 모두에게서 숨길 수 있어요
(() => {
  'use strict';

  const A = window.AppAuth;
  const COL = 'game2048_rivals', KEY = 'game2048.rival.v1';

  const on = () => !!(A && A.enabled && A.user && window.firebase && firebase.firestore);
  const me = () => (A && A.user ? A.user.uid : '');
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* 저장 공간 없음 */ } };
  const fire = () => window.dispatchEvent(new Event('rival:change'));

  const FKEY = 'game2048.rivalFans.v1';
  let cur = '', synced = false, fans = [], unsub = null;
  function fromLocal() {
    const s = read();
    cur = s.owner && s.owner === me() ? (s.r || '') : '';   // 다른 계정이 이 기기에서 찍은 라이벌은 안 써요
  }

  // 로그인하면 서버에 저장된 라이벌을 받아요 (서버에 없고 이 기기에만 있으면 서버로 올려요)
  async function sync() {
    fromLocal();
    if (!on()) return cur;
    try {
      const snap = await firebase.firestore().collection(COL).doc(me()).get();
      const r = snap.exists ? String(snap.data().r || '') : '';
      if (r) { cur = r; write({ owner: me(), r }); }
      else if (cur) await save(cur).catch(() => {});
      synced = true;
    } catch (e) { console.warn('라이벌 불러오기 실패 (보안 규칙을 넣었는지 확인)', e); }
    fire();
    return cur;
  }

  async function save(uid) {
    if (!on()) return false;
    const ref = firebase.firestore().collection(COL).doc(me());
    if (uid) await ref.set({ r: uid, at: firebase.firestore.FieldValue.serverTimestamp() });
    else await ref.delete();
    return true;
  }

  // 라이벌 정하기 / 풀기('' 를 넘기면 풀어요). 서버 저장이 막혀도 이 기기에서는 바뀌어요 → { ok, local }
  async function set(uid) {
    uid = String(uid || '');
    if (uid && uid === me()) throw Object.assign(new Error('나를 라이벌로 찍을 수는 없어요.'), { user: true });
    cur = uid; write({ owner: me(), r: uid }); fire();
    try { await save(uid); return { ok: true }; }
    catch (e) { console.warn('라이벌 저장 실패', e); return { ok: false, local: true }; }
  }

  // 나를 라이벌로 찍은 친구: 라이벌 문서 전체를 구독해요
  function stopWatch() { if (unsub) { try { unsub(); } catch (e) { /* 무시 */ } } unsub = null; fans = []; }
  function watch() {
    stopWatch();
    if (!on()) return;
    const uid = me();
    try {
      unsub = firebase.firestore().collection(COL).onSnapshot((qs) => {
        if (me() !== uid) return;
        const next = qs.docs.filter((d) => d.id !== uid && d.data().r === uid).map((d) => d.id).sort();
        const changed = next.join() !== fans.join();
        fans = next;
        let seen = {};
        try { seen = JSON.parse(localStorage.getItem(FKEY) || '{}') || {}; } catch (e) { seen = {}; }
        const old = seen.owner === uid && Array.isArray(seen.ids) ? seen.ids : [];
        const fresh = next.filter((id) => !old.includes(id));
        try { localStorage.setItem(FKEY, JSON.stringify({ owner: uid, ids: next })); } catch (e) { /* 무시 */ }
        if (changed) { fire(); window.dispatchEvent(new Event('rival:fans')); }
        if (fresh.length) window.dispatchEvent(new CustomEvent('rival:fan', { detail: fresh }));
      }, (e) => { console.warn('라이벌 목록 구독 실패 (보안 규칙을 넣었는지 확인)', e); fans = []; fire(); });
    } catch (e) { console.warn('라이벌 목록 구독 실패', e); }
  }

  // 로그인·로그아웃이 바뀌면 다시 읽어요
  window.addEventListener('cloud:ready', () => { sync(); watch(); });
  if (A && A.onChange) A.onChange(() => { synced = false; fromLocal(); if (!A.user) stopWatch(); fire(); });
  fromLocal();
  // 이 파일이 읽히기 전에 이미 기록 동기화가 끝났으면(cloud:ready 를 놓쳤으면) 바로 시작해요
  if (window.AppCloud && window.AppCloud.loaded) { sync(); watch(); }

  window.AppRival = {
    get uid() { return cur; },
    get synced() { return synced; },
    get fans() { return fans.slice(); },   // 나를 라이벌로 찍은 친구 uid
    isFan: (uid) => fans.includes(uid),
    set, sync,
    // 이번 주·지난주 점수 비교 { me, them, diff } (우리 기록 목록 list 에서 찾아요)
    week(list, uid) {
      const W = window.AppWeekly, k = W.key(), pk = W.prevKey();
      const mine = list.find((u) => u.uid === me()) || {}, them = list.find((u) => u.uid === uid) || {};
      const a = Math.max(W.scoreOf(mine, k) + (W.pending ? W.pending() : 0), 0), b = W.scoreOf(them, k);
      return { me: a, them: b, pme: W.scoreOf(mine, pk), pthem: W.scoreOf(them, pk) };
    }
  };
})();
