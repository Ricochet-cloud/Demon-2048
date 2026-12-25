// 폭주 몬스터 '친구 부르기' (12/24 사용자: 레이드 모집 알림, 같이 때려 주고 싶을 때가 있어서)
// - 문서 하나: game2048_arena_call/cur { u 부른 사람, at 서버 시각, i 몇 번째 몬스터(0부터), n 몬스터 이름 }
//   새로 부르면 덮어써요. 누가 불렀든 20분에 한 번 (규칙이 막아요). 부름은 20분 동안 보여요
// - 폰 알림은 서버 함수 g2048RaidCallPush 가 보내요 (스위치 rd, 밤 11시~아침 8시엔 안 보내요, 이미 같이 때리는 사람에게도 안 가요)
// - 앱 안: 홈에서는 카드(#homeRaid), 다른 화면에서는 위쪽 띠(.rcbar). 게임·대결 중에는 안 띄우고 끝난 뒤에 보여요
//   홈 카드는 부르지 않았어도 지금 때리는 친구가 있으면 떠요 (1분에 한 번까지만 읽어요)
// - 사라지는 때(카드·띠 같이): ✕ 를 눌렀을 때, 폭주 몬스터 화면에 다녀왔을 때, 그 몬스터가 잠들었을 때, 부른 친구가 나갔을 때, 20분이 지났을 때
// - 주소 #raid = 결투장의 폭주 몬스터 탭 (알림을 누르면 여기로)
(() => {
  'use strict';
  const COL = 'game2048_arena_call', PRES = 'game2048_arena_raidp', RAID = 'game2048_arena_raid';
  const LIVE = 20 * 60e3, SEEN = 'game2048.raidCallSeen', HUSH = 'game2048.raidPalHush';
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
  let names = null, pals = null, palAt = 0, raidI = null;   // pals·raidI 가 null 이면 아직 못 읽은 것
  const left = () => (call ? Math.max(0, call.at + LIVE - Date.now()) : 0);
  const mem = {};   // 저장이 막힌 기기에서는 앱을 켜 둔 동안만 기억해요
  const get = (k) => { let v = 0; try { v = +localStorage.getItem(k) || 0; } catch (e) { /* mem 만 봐요 */ } return Math.max(v, mem[k] || 0); };
  const put = (k, v) => { mem[k] = v; try { localStorage.setItem(k, String(v)); } catch (e) { /* mem 에 남아요 */ } };
  // 봤어요: 이 부름은 다시 안 보이고, '때리는 중' 카드도 20분 쉬어요 (새로 부르면 다시 떠요)
  const seen = () => { if (call) put(SEEN, call.at); put(HUSH, Date.now()); };
  const markSeen = () => { seen(); draw(); };
  const fromFriend = () => !!call && call.u !== C.uid && left() > 0;
  const slept = () => raidI != null && typeof call.i === 'number' && call.i < 900000 && raidI !== call.i;   // 부른 몬스터가 벌써 잠들었어요
  const gone = () => !!pals && palAt - call.at > 60e3 && !fresh().some((p) => p.uid === call.u);   // 부른 친구가 나갔어요 (막 부른 1분은 기다려요)
  const calling = () => fromFriend() && get(SEEN) < call.at && !slept() && !gone();
  const visiting = (s) => { const t = document.querySelector('[data-artab].on'); return s === 'arena' && !!t && t.dataset.artab === 'raid'; };
  const nameOf = (u) => { const x = names && names.get(u); return (x && x.nickname) || '친구'; };
  async function loadNames() { if (names) return; try { names = new Map((await C.loadAll()).map((u) => [u.uid, u])); } catch (e) { /* '친구'로 보여요 */ } }

  function listen() {
    if (!on()) { if (unsub) { unsub(); unsub = null; } uid = ''; call = null; pals = null; draw(); return; }
    if (unsub && uid === C.uid) return;
    if (unsub) unsub();
    uid = C.uid;
    unsub = col(COL).doc('cur').onSnapshot(async (x) => {
      const d = x.exists ? x.data() : null;
      call = d && typeof d.u === 'string' ? { u: d.u, at: ms(d.at) || Date.now(), i: d.i, n: String(d.n || '폭주 몬스터').slice(0, 24) } : null;
      if (fromFriend()) { await loadNames(); await peek(true); }
      draw();
    }, (e) => { console.warn('레이드 부르기 불러오기 실패', e); unsub = null; uid = ''; });
  }

  // ───────── 부르기 ─────────
  const BOSS_I = 900000;   // i 가 이보다 크면 대장 레이드에서 부른 거예요 (boss.js)
  async function send(boss) {
    if (busy || !on() || left()) return;
    const inf = window.AppArena && (boss ? window.AppArena.bossInfo() : window.AppArena.raidInfo()); if (!inf) { toast('폭주 몬스터를 불러오는 중이에요'); return; }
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
  function button(cls, boss) {
    const b = el('button', cls); b.type = 'button'; b.dataset.raidcall = ''; b.addEventListener('click', () => send(!!boss)); paint(b); return b;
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
    try { const bi = i >= BOSS_I && A.bossInfo(); w.appendChild(bi ? M.sprite(M.monOf(bi.m), 3, 0.42, 'idle') : M.sprite(A.raidMonOf(i), 1, 0.6, 'idle')); } catch (e) { w.textContent = '💗'; }
    return w;
  }
  function drawBar(s) {
    const show = calling() && s && !QUIET.includes(s) && !inBattle(), old = document.querySelector('.rcbar');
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
  const fresh = () => (pals || []).filter((p) => Date.now() - p.at < 90e3);   // 신호는 20초마다, 여기서는 1분마다 읽어서 넉넉히
  const livePals = () => fresh().filter((p) => p.uid !== C.uid);
  function drawHome(s) {
    const box = $('homeRaid'); if (!box) return;
    const L = on() ? livePals() : [], f = on() && calling(), show = f || (L.length > 0 && Date.now() - get(HUSH) > LIVE);
    box.hidden = !show; if (!show || s !== 'home') return;
    const who = f ? call.u : L[0].uid, more = L.filter((p) => p.uid !== who).length;
    const key = [who, more, f, f ? call.i : L[0].m + (L[0].b || ''), nameOf(who)].join(); if (box.dataset.k === key) return;
    box.dataset.k = key; box.textContent = '';
    const hit = el('button', 'rc__hit'); hit.type = 'button'; hit.addEventListener('click', go); box.appendChild(hit);
    if (f) hit.appendChild(monEl(call.i));
    else { const w = el('i', 'rc__mon rc__mon--pal'); try { w.appendChild(window.AppMonster.sprite(window.AppMonster.monOf(L[0].m), L[0].st || 1, 0.6, 'idle')); } catch (e) { w.textContent = '💗'; } hit.appendChild(w); }
    const t = el('span', 'rc__t');
    t.appendChild(el('b', '', f ? `📣 ${nameOf(who)}님이 불러요!` : `🔥 ${nameOf(who)}님${more ? ` 외 ${more}명` : ''}이 때리는 중`));
    t.appendChild(el('small', '', f ? call.n + (L.length ? ` · 지금 ${L.length}명` : '') : L[0].b ? '오늘의 대장을 같이 잡아요' : '폭주 몬스터를 같이 잠재워요'));
    hit.appendChild(t); hit.appendChild(el('em', 'rc__more', '같이 때리기 ›'));
    const x = el('button', 'rc__x', '✕'); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.addEventListener('click', markSeen); box.appendChild(x);
  }
  function draw() {
    const s = screen();
    if (visiting(s)) seen();
    document.querySelectorAll('[data-raidcall]').forEach(paint);
    drawBar(s); drawHome(s);
  }
  async function peek(now) {   // 지금 때리는 친구와 몬스터 번호
    if (!on() || (!now && Date.now() - palAt < 60e3)) return;
    palAt = Date.now();
    try {
      const [q, r] = await Promise.all([col(PRES).get(), col(RAID).doc('cur').get()]);
      raidI = r.exists ? r.data().i : null;
      pals = q.docs.map((x) => Object.assign({ uid: x.id }, x.data())).filter((p) => typeof p.at === 'number');
      if (livePals().length) await loadNames();
    } catch (e) { pals = null; }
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
      if (want && e.detail === 'arena' && window.AppArena) { want = false; window.AppArena.openRaid(); }
      if (e.detail === 'home') peek();
      draw();
    }, 0);
  });
  const boot = () => { listen(); if (screen() === 'home') peek(); };
  window.addEventListener('cloud:ready', boot);
  if (window.AppAuth) window.AppAuth.onChange(() => setTimeout(boot, 0));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (screen() === 'home') peek(); draw(); } });
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-artab]')) setTimeout(draw, 0); });   // 결투장에서 폭주 몬스터 탭을 직접 열어도 본 것으로
  setInterval(() => {   // 남은 시간·지난 부름 정리
    if (document.hidden) return;
    if (screen() === 'home' ? !$('homeRaid').hidden : call && calling()) peek();
    if (call || pals) draw();
  }, 15e3);
  boot();

  window.AppRaidCall = { button, send, forRaid: () => !!call && call.i < BOSS_I && left() > 0, _debug: { get call() { return call; }, draw, peek } };
})();
