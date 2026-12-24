// 주간 순위 — 한 주 동안 게임에서 얻은 점수를 모아서(누적) 1등에게 골드를 줘요
// - 일반(처음의 2048 포함)·오늘의 도전에 더해 듀얼·토너먼트 판에서 얻은 점수도 세요 (12/24부터. 둘이서 한 판은 둘이 같이 만든 점수라 안 세요)
// - 한 주는 월요일 오전 6시에 시작해요 (하루가 바뀌는 시각은 gold.js 와 같아요)
// - 내 문서의 week 필드: { k: 이번 주 시작일, s: 이번 주 점수, pk: 지난주 시작일, ps: 지난주 점수 }
// - 보상은 "지난주" 1등이 다음 주에 앱을 열었을 때 한 번만 받아요 (weekClaim 에 받은 주를 적어 둬요)
// - 서버 없이 앱이 계산하는 방식이라 기술적으로는 조작이 가능해요 (친구끼리 쓰는 용도)
(() => {
  'use strict';

  const MIN_SCORE = 300;   // 이 점수 이상일 때만 1등 보상이 나가요
  const REWARD = 100;      // 주간 1등 골드 (공동 1등이면 모두 받아요)
  const KEY = 'game2048.week.v1';

  const C = window.AppCloud, G = window.AppGold;
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  function shift(key, days) { const [y, m, d] = key.split('-').map(Number); return fmt(new Date(Date.UTC(y, m - 1, d + days))); }
  // 이번 주의 시작일(월요일) — 월요일 오전 6시 전에는 아직 지난주예요
  function weekKey() {
    const [y, m, d] = G.dayKey().split('-').map(Number);
    return shift(G.dayKey(), -((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7));
  }
  const norm = (w, k) => {
    w = w || {};
    if (w.k === k) return { k, s: w.s || 0, pk: w.pk || '', ps: w.ps || 0 };
    return { k, s: 0, pk: w.k || '', ps: w.s || 0 };   // 주가 바뀌면 이번 주 점수가 지난주로 넘어가요
  };
  const scoreOf = (u, k) => { const w = (u && u.week) || {}; return w.k === k ? (w.s || 0) : w.pk === k ? (w.ps || 0) : 0; };

  // 아직 올리지 않은 점수 (기기에 저장해 두고 로그인한 계정 것인지 확인해요)
  let S = { owner: null, pending: 0 };
  try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 무시 */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 무시 */ } };
  let lastGain = 0, timer = null, chain = Promise.resolve();

  function toast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg; t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 3200);
  }

  function flush() {
    chain = chain.then(async () => {
      clearTimeout(timer);
      if (!C.enabled || !C.loaded || !S.pending) return;
      const d = S.pending, k = weekKey();
      const week = await C.tx(async (t, ref) => {
        const snap = await t.get(ref);
        const w = norm(snap.exists ? snap.data().week : null, k);
        w.s = Math.max(0, w.s + d);
        t.set(ref, { week: w }, { merge: true });
        return w;
      });
      S.pending -= d; S.owner = C.uid; save();
      window.dispatchEvent(new CustomEvent('week:saved', { detail: { uid: C.uid, week } }));   // 이미 읽어 둔 목록(라이벌 카드)의 내 점수도 맞춰요
    }).catch((e) => console.warn('주간 점수 저장 실패', e));
    return chain;
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(flush, 4000); };

  window.addEventListener('game2048:score', (e) => {
    const g = (e.detail && e.detail.gain) || 0;
    lastGain = g;
    if (!C.enabled || !g) return;
    S.pending += g; save(); later();
  });
  // 듀얼·토너먼트 판에서 얻은 점수도 같이 모아요
  window.addEventListener('game2048:dscore', (e) => {
    const g = (e.detail && e.detail.gain) || 0;
    if (!C.enabled || !g) return;
    S.pending += g; save(); later();
  });
  window.addEventListener('game2048:duel', () => flush());
  window.addEventListener('game2048:undo', () => {   // 되돌리기로 얻은 점수는 빼요
    if (!C.enabled || !lastGain) return;
    S.pending -= lastGain; lastGain = 0; save(); later();
  });
  window.addEventListener('game2048:over', () => flush());
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

  // 12/21 주에만 한 번: 듀얼 점수를 세기 전에 이미 끝낸 이번 주 듀얼 점수를 더해 줘요 (토너먼트는 빼요)
  // 받은 표시는 owned 의 'wkd:주' (기기가 여러 대여도 한 번만). 이 기기에서 새 버전을 처음 연 시각(S.bf) 뒤의 판은 위에서 이미 셌으니 빼요. 이 주가 지나면 지워도 돼요
  const BACK_WK = '2026-12-21';
  if (!S.bf) { S.bf = Date.now(); save(); }
  let backing = false;
  async function backfill() {
    const D = window.AppDuel, G2 = window.AppGold, mark = 'wkd:' + BACK_WK;
    if (backing || !C.enabled || !C.loaded || weekKey() !== BACK_WK || !D || G2.owns(mark)) return;
    backing = true;
    try {
      const c = await D.load(), u = C.uid, from = Date.UTC(2026, 11, 20, 21);   // 월요일 오전 6시(한국)
      if (c.failed || !c.res) return;
      const add = c.list.reduce((s, d) => {
        const x = d.a === u ? 'a' : d.b === u ? 'b' : '';
        const t = x && d['f' + x] ? d['e' + x] || 0 : 0;
        return t >= from && t < S.bf ? s + (d['s' + x] || 0) : s;
      }, 0);
      const week = await C.tx(async (t, ref) => {
        const snap = await t.get(ref), d = snap.exists ? snap.data() : {}, owned = d.owned, w = norm(d.week, BACK_WK);
        if (!Array.isArray(owned) || owned.includes(mark)) return null;   // owned 가 아직 없는 새 계정은 골드 쪽이 먼저 만들게 둬요
        w.s += add;
        t.set(ref, { week: w, owned: [...owned, mark] }, { merge: true });
        return w;
      });
      if (!week) return;
      window.dispatchEvent(new CustomEvent('week:saved', { detail: { uid: u, week } }));
      if (add) toast(`이번 주 듀얼 점수 ${add.toLocaleString('ko-KR')}점을 주간 점수에 더했어요`);
    } finally { backing = false; }
  }

  // 지난주 1등이면 보상을 받아요
  async function checkReward() {
    if (!C.enabled || !C.loaded) return;
    await flush();
    const last = shift(weekKey(), -7);
    const list = await C.loadAll();
    const scores = list.map((u) => ({ uid: u.uid, s: scoreOf(u, last) }));
    const top = Math.max(0, ...scores.map((x) => x.s));
    const mine = scores.find((x) => x.uid === C.uid);
    if (top < MIN_SCORE || !mine || mine.s !== top) return;
    try { await G.claimWeekly(last, REWARD); toast(`지난주 1등! 골드 ${REWARD}을 받았어요`); }
    catch (e) { if (!e.user) console.warn('주간 보상 실패', e); }
  }

  window.addEventListener('cloud:ready', () => {
    if (S.owner && S.owner !== C.uid) { S.pending = 0; }   // 다른 계정 점수는 버려요
    S.owner = C.uid; save();
    backfill().catch((e) => console.warn('이번 주 듀얼 점수 더하기 실패', e));
    checkReward().catch((e) => console.warn('주간 보상 확인 실패', e));
  });

  window.AppWeekly = { key: weekKey, prevKey: () => shift(weekKey(), -7), scoreOf, flush, pending: () => (C.enabled && S.pending > 0 && (!S.owner || S.owner === C.uid) ? S.pending : 0), reward: REWARD, minScore: MIN_SCORE };
})();
