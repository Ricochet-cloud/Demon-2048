// 폭주 몬스터 '친구 부르기' (12/24 사용자: 레이드 모집 알림, 같이 때려 주고 싶을 때가 있어서)
// - 문서 하나: game2048_arena_call/cur { u 부른 사람, at 서버 시각, i 몇 번째 몬스터(0부터), n 몬스터 이름 }
//   새로 부르면 덮어써요. 누가 불렀든 20분에 한 번 (규칙이 막아요). 부름은 20분 동안 보여요
// - 폰 알림은 서버 함수 g2048RaidCallPush 가 보내요 (스위치 rd, 밤 11시~아침 8시엔 안 보내요, 이미 같이 때리는 사람에게도 안 가요)
// - 앱 안: 홈에서는 카드(#homeRaid), 다른 화면에서는 위쪽 띠(.rcbar). 게임·대결 중에는 안 띄우고 끝난 뒤에 보여요
//   홈 카드는 부르지 않았어도 지금 때리는 친구가 있으면 떠요 (홈을 열 때 한 번, 1분에 한 번까지만 읽어요)
// - 주소 #raid = 결투장의 폭주 몬스터 탭 (알림을 누르면 여기로)
(() => {
  'use strict';
  const COL = 'game2048_arena_call', PRES = 'game2048_arena_raidp';
  const LIVE = 20 * 60e3, SEEN = 'game2048.raidCallSeen';
  const QUIET = ['game', 'coopplay', 'pyrplay', 'tourney', 'login', 'home'];   // 위쪽 띠를 안 띄우는 화면
  const $ = (id) => document.getElementById(id);
  const C = window.AppCloud;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const on = () => !!(C && C.enabled && C.loaded && C.uid && window.firebase && firebase.firestore);
  const col = (c) => firebase.firestore().collection(c);
  const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);
  const toast = (m) => { const t = $('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3400); };
  const screen = () => { const s = document.querySelector('.screen.active'); return (s && s.dataset.screen) || ''; };
  const inBattle = () => { const b = $('arBattle'); return !!(b && !b.hidden); };

  let call = null, unsub = null, uid = '', busy = false, want = false;
  let names = null, pals = [], palAt = 0;
  const left = () => (call ? Math.max(0, call.at + LIVE - Date.now()) : 0);
  const seen = () => { try { return +localStorage.getItem(SEEN) || 0; } catch (e) { return 0; } };
  const markSeen = () => { if (call) { try { localStorage.setItem(SEEN, String(call.at)); } catch (e) { /* 이번에만 닫혀요 */ } } draw(); };
  const fromFriend = () => !!call && call.u !== C.uid && left() > 0;
  const nameOf = (u) => { const x = names && names.get(u); return (x && x.nickname) || '친구'; };
  async function loadNames() { if (names) return; try { names = new Map((await C.loadAll()).map((u) => [u.uid, u])); } catch (e) { /* '친구'로 보여요 */ } }

  function listen() {
    if (!on()) { if (unsub) { unsub(); unsub = null; } uid = ''; call = null; pals = []; draw(); return; }
    if (unsub && uid === C.uid) return;
    if (unsub) unsub();
    uid = C.uid;
    unsub = col(COL).doc('cur').onSnapshot(async (x) => {
      const d = x.exists ? x.data() : null;
      call = d && typeof d.u === 'string' ? { u: d.u, at: ms(d.at) || Date.now(), i: d.i, n: String(d.n || '폭주 몬스터').slice(0, 24) } : null;
      if (fromFriend()) await loadNames();
      draw();
    }, (e) => { console.warn('레이드 부르기 불러오기 실패', e); unsub = null; uid = ''; });
  }

  // ───────── 부르기 ─────────
  async function send() {
    if (busy || !on() || left()) return;
    const inf = window.AppArena && window.AppArena.raidInfo(); if (!inf) { toast('폭주 몬스터를 불러오는 중이에요'); return; }
    busy = true; draw();
    try {
      await col(COL).doc('cur').set({ u: C.uid, at: firebase.firestore.FieldValue.serverTimestamp(), i: inf.i, n: inf.name.slice(0, 24) });
      const h = new Date(Date.now() + 9 * 3600e3).getUTCHours();
      toast(h >= 23 || h < 8 ? '친구를 불렀어요! 밤이라 폰 알림은 안 가고 앱 안에서만 보여요' : '📣 친구들을 불렀어요! 먼저 때리면서 기다려요');
      if (window.AppSound) window.AppSound.play('bell');
    } catch (e) { console.warn('친구 부르기 실패', e); toast('지금은 부르지 못했어요. 방금 다른 친구가 불렀을 수 있어요.'); }
    busy = false; draw();
  }
  // 부르기 버튼 (입구 카드·배틀 무대가 같이 써요)
  function button(cls) {
    const b = el('button', cls); b.type = 'button'; b.dataset.raidcall = ''; b.addEventListener('click', send); paint(b); return b;
  }
  function paint(b) {
    const l = left(), t = l ? `📣 ${Math.ceil(l / 60e3)}분 뒤 가능` : b.classList.contains('arb__call') ? '📣 부르기' : '📣 친구 부르기';
    if (b.textContent !== t) b.textContent = t;
    b.disabled = busy || !!l;
    b.setAttribute('aria-label', l ? `${Math.ceil(l / 60e3)}분 뒤에 다시 부를 수 있어요` : '친구에게 같이 때리자고 알림 보내기');
  }

  // ───────── 보여주기 ─────────
  const go = () => { markSeen(); if (screen() === 'arena') { window.AppArena.openRaid(); return; } want = true; location.hash = '#arena'; };
  function monEl(i) {   // 부른 몬스터 얼굴
    const w = el('i', 'rc__mon'), A = window.AppArena, M = window.AppMonster;
    try { w.appendChild(M.sprite(A.raidMonOf(i), 1, 0.6, 'idle')); } catch (e) { w.textContent = '💗'; }
    return w;
  }
  function drawBar(s) {
    const show = fromFriend() && seen() < call.at && s && !QUIET.includes(s) && !inBattle(), old = document.querySelector('.rcbar');
    if (!show) { if (old) old.remove(); return; }
    if (old && old.dataset.at === String(call.at)) return;
    if (old) old.remove();
    const b = el('div', 'rcbar'); b.dataset.at = String(call.at); b.setAttribute('role', 'status');
    b.appendChild(monEl(call.i));
    const t = el('div', 'rc__t'); t.appendChild(el('b', '', `📣 ${nameOf(call.u)}님이 불러요!`)); t.appendChild(el('small', '', call.n)); b.appendChild(t);
    const g = el('button', 'btn rc__go', '같이 때리기'); g.type = 'button'; g.addEventListener('click', go); b.appendChild(g);
    const x = el('button', 'rc__x', '✕'); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.addEventListener('click', markSeen); b.appendChild(x);
    document.body.appendChild(b);
    if (window.AppSound && !document.hidden) window.AppSound.play('bell');
  }
  const livePals = () => pals.filter((p) => p.uid !== C.uid && Date.now() - p.at < 60e3);
  function drawHome(s) {
    const box = $('homeRaid'); if (!box) return;
    const L = on() ? livePals() : [], f = on() && fromFriend(), show = f || L.length > 0;
    box.hidden = !show; if (!show || s !== 'home') return;
    const who = f ? call.u : L[0].uid, more = L.filter((p) => p.uid !== who).length;
    const key = [who, more, f, f ? call.i : L[0].m, nameOf(who)].join(); if (box.dataset.k === key) return;
    box.dataset.k = key; box.textContent = '';
    if (f) box.appendChild(monEl(call.i));
    else { const w = el('i', 'rc__mon rc__mon--pal'); try { w.appendChild(window.AppMonster.sprite(window.AppMonster.monOf(L[0].m), L[0].st || 1, 0.6, 'idle')); } catch (e) { w.textContent = '💗'; } box.appendChild(w); }
    const t = el('span', 'rc__t');
    t.appendChild(el('b', '', f ? `📣 ${nameOf(who)}님이 불러요!` : `🔥 ${nameOf(who)}님${more ? ` 외 ${more}명` : ''}이 때리는 중`));
    t.appendChild(el('small', '', f ? call.n + (L.length ? ` · 지금 ${L.length}명` : '') : '폭주 몬스터를 같이 잠재워요'));
    box.appendChild(t); box.appendChild(el('em', 'rc__more', '같이 때리기 ›'));
  }
  function draw() {
    const s = screen();
    document.querySelectorAll('[data-raidcall]').forEach(paint);
    drawBar(s); drawHome(s);
  }
  async function peek() {   // 홈: 지금 때리는 친구
    if (!on() || Date.now() - palAt < 60e3) return;
    palAt = Date.now();
    try {
      const q = await col(PRES).get();
      pals = q.docs.map((x) => Object.assign({ uid: x.id }, x.data())).filter((p) => typeof p.at === 'number');
      if (livePals().length) await loadNames();
    } catch (e) { pals = []; }
    draw();
  }

  // ───────── 주소 #raid ─────────
  function alias() { if (location.hash === '#raid') { want = true; history.replaceState(history.state, '', '#arena'); } }
  alias();
  window.addEventListener('popstate', () => {   // app.js 보다 먼저 불려요
    const was = location.hash === '#raid'; alias();
    if (was && screen() === 'arena') { want = false; setTimeout(() => window.AppArena.openRaid(), 0); }
  });
  window.addEventListener('screenchange', (e) => {
    setTimeout(() => {
      if (want && e.detail === 'arena' && window.AppArena) { want = false; if (call) markSeen(); window.AppArena.openRaid(); }
      if (e.detail === 'home') peek();
      draw();
    }, 0);
  });
  const boot = () => { listen(); if (screen() === 'home') peek(); };
  window.addEventListener('cloud:ready', boot);
  if (window.AppAuth) window.AppAuth.onChange(() => setTimeout(boot, 0));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (screen() === 'home') peek(); draw(); } });
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#homeRaid')) go(); });
  setInterval(() => { if (!document.hidden && (call || pals.length)) draw(); }, 15e3);   // 남은 시간·지난 부름 정리
  boot();

  window.AppRaidCall = { button, send, _debug: { get call() { return call; }, draw, peek } };
})();
