// 실시간 몬스터 배틀 (12/28 사용자 "리얼 실시간 몬스터배틀") — 친구와 같은 시각에 3분 동안 직접 싸우는 친선전 (점수·골드·경험치 없음, 맞대결 기록만)
// 여기는 신청·대기실·중계·결과를 맡고, 배틀 자체는 arena.js '실시간 배틀' 부분(AppArena.live)이에요
// - 방: game2048_arena_live/{판} { a 신청한 사람, b 받은 사람, at 서버 시각, st: 'p' 기다림·하는 중 | 'e' 끝 | 'x' 취소·무효, w: 'a'|'b'|'d'(비김) }
//   끝난 방이 곧 맞대결 기록이에요. 판 이름은 '<이름>-<번호>', 한 판 더는 번호만 +1 (둘이 동시에 눌러도 같은 방에서 만나요)
// - 중계: game2048_arena_side/{판}_{a|b} — 각자 자기 문서만 써요 (규칙)
//   { d 판, sd, u, t 마지막으로 쓴 서버 시각, w 있음(나가면 null), rd 준비를 누른 서버 시각(취소하면 null), q 전투력 'e' 맞추기 | 'r' 키운 그대로 (a 가 고르고 b 는 본 값을 적어요),
//     tm 파티 글(arena.js liveRec), y 대기실 한마디 '번호:글 자리', ev 내가 한 일 최근 40개, n 마지막 번호, k 상대 소식을 여기까지 했어요, s 내 상태(liveSnap), e 끝 표시, r 남은 체력 천분율 }
// - 시작 = 둘의 rd 중 늦은 쪽 + 4.5초 (서버 시각). 전투력을 바꾸면 준비가 풀리고, 두 사람의 q 가 같을 때만 시작해요
// - 맞추는 법: 맞은 사람이 자기 체력을 정해요. 상대 체력은 내 공격이 상대에게 닿은 뒤(k)에 온 s 로 고쳐요
// - 끝 표시 e: k 다 쓰러짐 · t 시간 끝 · q 포기 · w 내가 이김(k 를 받고) · x 무효(25초 동안 소식 없음)
(() => {
  'use strict';
  const COL = 'game2048_arena_live', SIDE = 'game2048_arena_side';
  const LOBBY_MS = 5 * 60e3, LEAD_MS = 4500, BUILD_MS = 3200, HERE_MS = 20e3;   // BUILD_MS = 시작 몇 ms 전에 배틀 화면을 여는지 (3·2·1 자리)
  const BEAT_LOBBY = 8e3, BEAT_PLAY = 2500, GAP = 300, ACK_GAP = 500, EV_MAX = 40;
  const LOST_MS = 8e3, VOID_MS = 25e3, KO_WAIT = 4e3, TIME_WAIT = 8e3, SAY_GAP = 700;
  const QUIET = ['game', 'coopplay', 'pyrplay', 'tourney', 'login', ''];   // 신청 띠를 안 띄우는 화면
  const SAYS = [['덤벼!', '덤벼!!'], ['떨려', '떨린다…'], ['살살~', '살살 해 줘…'], ['파이팅', '좋은 승부 하자!'], ['각성각', '오늘은 각성각이야']];
  const EMO = ['😆', '😱', '🔥', '👍'], EMO_GAP = 1500;

  const C = window.AppCloud, A = window.AppArena;
  if (!C || !A || !A.live) return;
  const K = A.live;
  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const on = () => !!(C.enabled && C.loaded && C.uid && window.firebase && firebase.firestore);
  const col = (c) => firebase.firestore().collection(c);
  const TS = () => firebase.firestore.FieldValue.serverTimestamp();
  const tms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);
  const sfx = (n, v) => { if (window.AppSound) window.AppSound.play(n, v); };
  const toast = (m) => { const t = $('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3400); };
  const screen = () => { const s = document.querySelector('.screen.active'); return (s && s.dataset.screen) || ''; };
  const night = () => { const h = new Date(Date.now() + 9 * 3600e3).getUTCHours(); return h >= 23 || h < 8; };   // 서버 함수가 알림을 안 보내는 시간

  let users = null;
  async function loadUsers() { try { users = new Map((await C.loadAll()).map((u) => [u.uid, u])); } catch (e) { users = users || new Map(); } }
  const userOf = (uid) => (users && users.get(uid)) || { uid };
  const nameOf = (uid) => userOf(uid).nickname || '친구';

  // ---------- 시계: 서버 시각 ≈ 이 기기 시각 + off (duel-live.js 와 같아요) ----------
  let off = 0, offRtt = Infinity, sentAt = 0;
  const now = () => Date.now() + off;
  function clockFrom(x) {
    if (!x.exists || x.metadata.hasPendingWrites || !sentAt) return;
    const t = tms(x.data().t), got = Date.now(), sa = sentAt, rtt = got - sa;
    sentAt = 0;
    if (!t || rtt < 0 || rtt > 10e3 || rtt >= offRtt) return;
    off = t - (sa + got) / 2; offRtt = rtt;
  }

  // ---------- 맞대결 기록 ----------
  async function record(op) {
    const me = C.uid, r = { w: 0, l: 0, d: 0 };
    const [x, y] = await Promise.all([col(COL).where('a', '==', me).where('b', '==', op).get(), col(COL).where('a', '==', op).where('b', '==', me).get()]);
    [[x, 'a'], [y, 'b']].forEach(([q, sd]) => q.docs.forEach((d) => { const v = d.data(); if (v.st !== 'e') return; if (v.w === 'd') r.d++; else if (v.w === sd) r.w++; else r.l++; }));
    return r;
  }
  const recText = (r) => (r && r.w + r.l + r.d ? `맞대결 ${r.w}승 ${r.l}패${r.d ? ` ${r.d}무` : ''}` : '첫 맞대결!');

  // ============ 한 판의 연결 (한 번에 하나) ============
  let S = null;
  function put(f) {
    if (!S || !S.made) return Promise.resolve();
    sentAt = Date.now(); S.lastPut = sentAt;
    return col(SIDE).doc(S.id + '_' + S.sd).update(Object.assign({ t: TS() }, f)).catch((e) => console.warn('실시간 배틀 쓰기 실패', e));
  }
  function drop() {
    if (!S) return;
    const s = S; S = null;
    s.unsubs.forEach((u) => { try { u(); } catch (e) { /* 무시 */ } });
    clearInterval(s.beat); clearInterval(s.tickT); clearTimeout(s.sendT);
  }
  const roomEnd = (s, f) => col(COL).doc(s.id).update(f).catch(() => null);   // 상대가 먼저 적었으면 규칙이 막아요 (그걸로 충분해요)

  // ---------- 신청·들어가기 ----------
  let opening = false;
  function canStart() {
    if (!on()) { toast('로그인하면 할 수 있어요'); return false; }
    if (S || opening || K.inBattle()) return false;
    if (!K.team().length) { toast('파티에 몬스터가 있어야 해요'); return false; }
    return true;
  }
  async function challenge(op) {
    if (!canStart()) return;
    const inv = invites.find((x) => x.a === op && fresh(x)); if (inv) { join(inv); return; }   // 친구가 먼저 신청했으면 그 방으로
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + '-1';
    await openRoom({ id, a: C.uid, b: op }, true);
  }
  const join = (r) => (canStart() ? openRoom(r, false) : null);
  // 한 판 더: 번호만 올린 방. 상대가 먼저 만들었으면 그 방으로
  async function rematch(prev) {
    if (!canStart()) return;
    const m = /^(.+)-(\d+)$/.exec(prev.id), id = `${m[1]}-${+m[2] + 1}`;
    let r = invites.find((x) => x.id === id);
    if (!r) { try { const d = await col(COL).doc(id).get(); if (d.exists && d.data().st === 'p') r = Object.assign({ id }, d.data()); else if (d.exists) { challenge(prev.op); return; } } catch (e) { /* 새로 만들어 봐요 */ } }
    if (r) join(r); else openRoom({ id, a: C.uid, b: prev.op }, true);
  }
  async function openRoom(r, make) {
    opening = true;
    if (!users) await loadUsers();
    const sd = r.a === C.uid ? 'a' : 'b', op = sd === 'a' ? r.b : r.a;
    const s = S = { id: r.id, sd, op, unsubs: [], phase: 'lobby', at: Date.now(), me: null, opp: null, want: false, q: '', eqA: 'e', y: 0, oppY: -1, ev: [], n: 0, got: 0, ack: 0, queue: [], sSeen: '', e: '', rec: null, recP: null, seenOpp: false };
    opening = false;
    K.close(); K.setTab('fr');
    showLobby();
    s.recP = record(op).then((x) => { s.rec = x; if (S === s && L) L.rec.textContent = recText(x); }).catch(() => { s.rec = null; });
    try {
      if (make) {
        try { await col(COL).doc(r.id).set({ a: r.a, b: r.b, at: TS(), st: 'p', w: '' }); }
        catch (e) {   // 한 판 더를 둘이 동시에 눌렀을 때: 먼저 생긴 방으로
          const d = await col(COL).doc(r.id).get();
          if (!d.exists || d.data().st !== 'p' || d.data().b !== C.uid) throw e;
          if (S === s) { drop(); hideLobby(); } await openRoom(Object.assign({ id: r.id }, d.data()), false); return;
        }
      }
      if (S !== s) return;
      sentAt = Date.now();
      await col(SIDE).doc(r.id + '_' + sd).set({ d: r.id, sd, u: C.uid, t: TS(), w: TS(), rd: null, q: 'e', tm: K.rec(), y: '', ev: [], n: 0, k: 0, s: '', e: '', r: 0 });
    } catch (e) {
      console.warn('실시간 배틀 방 열기 실패', e);
      if (S === s) { drop(); hideLobby(); toast('방을 열지 못했어요. 인터넷 연결이나 보안 규칙을 확인해 주세요.'); }
      return;
    }
    if (S !== s) return;
    s.made = true; s.q = 'e';
    const er = (e) => console.warn('실시간 배틀 구독 실패', e), os = sd === 'a' ? 'b' : 'a';
    s.unsubs.push(col(SIDE).doc(r.id + '_' + sd).onSnapshot((x) => { if (S !== s) return; clockFrom(x); s.me = x.exists ? x.data() : null; tick(); }, er));
    s.unsubs.push(col(SIDE).doc(r.id + '_' + os).onSnapshot((x) => { if (S !== s) return; s.opp = x.exists ? x.data() : null; if (s.opp) receive(); tick(); }, er));
    s.unsubs.push(col(COL).doc(r.id).onSnapshot((x) => { if (S !== s || !x.exists) return; if (s.phase === 'lobby' && x.data().st !== 'p') { const seen = s.seenOpp; closeLobby(true); toast(seen ? `${nameOf(op)}님이 대기실을 나갔어요` : `${nameOf(op)}님이 지금은 어렵대요`); } }, er));
    s.beat = setInterval(() => put({ w: TS() }), BEAT_LOBBY);
    s.tickT = setInterval(tick, 250);
  }

  // ============ 대기실 ============
  let L = null;   // 대기실 화면 조각들
  const here = (o) => !!(o && tms(o.w) && now() - tms(o.w) < HERE_MS);
  const eqNow = () => (S.sd === 'a' ? S.eqA : (S.opp && S.opp.q) || 'e');   // 신청한 사람이 고른 전투력
  function goAt() {   // 둘 다 같은 전투력으로 준비했으면 시작 시각(서버), 아니면 0
    const a = S.me, b = S.opp; if (!a || !b || !S.want || !here(b)) return 0;
    const x = tms(a.rd), y = tms(b.rd); return x && y && a.q === b.q ? Math.max(x, y) + LEAD_MS : 0;
  }
  function showLobby() {
    const s = S, box = el('div', 'rtlobby arlv'); box.id = 'alLobby'; box.dataset.me = 'here'; box.dataset.opp = 'away';
    const bg = el('div', 'rtl__bg'); bg.setAttribute('aria-hidden', 'true'); ['rtl__half rtl__half--a', 'rtl__half rtl__half--b', 'rtl__seam'].forEach((c) => bg.appendChild(el('i', c))); box.appendChild(bg);
    const head = el('div', 'rtl__head'); head.appendChild(el('b', '', '실시간 몬스터 배틀')); head.appendChild(el('small', '', '3분 친선전 · 둘이 동시에 싸워요')); box.appendChild(head);
    const ar = el('div', 'rtl__arena'), ta = el('div', 'rtl__team rtl__team--a'), tb = el('div', 'rtl__team rtl__team--b'), vs = el('div', 'rtl__vs'); vs.setAttribute('aria-hidden', 'true'); vs.appendChild(el('b', '', 'V')); vs.appendChild(el('b', '', 'S'));
    const me = window.AppLobbyCard(userOf(C.uid), '나'), opp = window.AppLobbyCard(userOf(s.op), '상대');
    ta.appendChild(me.el); tb.appendChild(opp.el); ar.appendChild(ta); ar.appendChild(vs); ar.appendChild(tb); box.appendChild(ar);
    const tug = el('div', 'rtl__tug'), rec = el('span', '', '맞대결 기록 불러오는 중'); tug.appendChild(el('i')); tug.appendChild(rec); box.appendChild(tug);
    // 전투력 (신청한 사람만 누를 수 있어요)
    const opt = el('div', 'arlv-opt'), p = el('p', '', '전투력'); p.appendChild(el('small', '', s.sd === 'a' ? '신청한 내가 골라요' : '신청한 친구가 골라요')); opt.appendChild(p);
    const ob = [['e', '맞추고 싸우기', '모두 3단, 전투력도 똑같이'], ['r', '키운 그대로', '키운 만큼 유리해요']].map(([k, a, b]) => {
      const x = el('button'); x.type = 'button'; x.dataset.k = k; x.appendChild(el('b', '', a)); x.appendChild(el('small', '', b)); x.disabled = s.sd !== 'a';
      x.addEventListener('click', () => { if (S !== s || s.eqA === k || s.phase !== 'lobby') return; s.eqA = k; s.want = false; s.q = k; put({ q: k, rd: null }); sfx('click'); tick(); });
      return x;
    });
    const og = el('div'); ob.forEach((x) => og.appendChild(x)); opt.appendChild(og); box.appendChild(opt);
    const foot = el('div', 'rtl__foot'), ctl = el('div', 'rtl__ctl'), msg = el('p', 'rtlobby__msg', '대기실에 들어가는 중이에요...'), says = el('div', 'rtl__says'); msg.setAttribute('role', 'status');
    SAYS.forEach(([b, t], i) => { const x = el('button', 'rtl__say', b); x.type = 'button'; x.addEventListener('click', () => { if (S !== s || !s.made || Date.now() - (s.sayAt || 0) < SAY_GAP) return; s.sayAt = Date.now(); put({ y: `${++s.y}:${i}`, w: TS() }); me.say(t); sfx('tok', 4); }); says.appendChild(x); });
    const btns = el('div', 'rtlobby__btns'), rd = el('button', 'btn arlv-ready', '준비 완료'), lv = el('button', 'btn btn--sub', '나가기'); rd.type = lv.type = 'button'; rd.disabled = true;
    rd.addEventListener('click', () => { if (S !== s || !s.made || s.phase !== 'lobby') return; s.want = !s.want; s.q = eqNow(); put(s.want ? { rd: TS(), q: s.q, tm: K.rec(), w: TS() } : { rd: null }); if (s.want) sfx('pound', 3); tick(); });
    lv.addEventListener('click', () => closeLobby());
    btns.appendChild(rd); btns.appendChild(lv);
    const fuse = el('div', 'rtl__fuse'); fuse.setAttribute('aria-hidden', 'true'); fuse.appendChild(el('i')); const left = el('small', 'rtlobby__left');
    [msg, says, btns, fuse, left].forEach((x) => ctl.appendChild(x)); foot.appendChild(ctl); box.appendChild(foot);
    me.set('here', '대기실에 있어요'); opp.set('away', '아직 안 왔어요');
    document.body.appendChild(box);
    L = { box, me, opp, rec, ob, msg, rd, fuse, left, key: {} };
    party('me', K.rec()); party('opp', null);
  }
  // 카드 아래 파티: 내 파티는 다, 상대는 먼저 나오는 한 마리만 (나머지는 ?)
  function party(side, tm) {
    const eq = eqNow() === 'e', key = eq + JSON.stringify(tm); if (L.key[side] === key) return; L.key[side] = key;
    const c = L[side], T = tm ? K.read(tm, side === 'me' ? C.uid : S.op, eq) : [];
    c.el.querySelectorAll('.arlv-mn, .arlv-pt').forEach((e) => e.remove());
    const st = c.el.querySelector('.rtl__st');
    if (!T.length) { c.mon(null); return; }
    c.mon(T[0].m, T[0].stage);
    const mn = el('div', 'arlv-mn'), ty = el('img'); ty.src = K.typeImg(T[0].type); ty.alt = A.TYPES[T[0].type].name; mn.appendChild(ty); mn.appendChild(el('span', '', T[0].name + (eq ? '' : ` ⚔️${Math.round(T[0].pow)}`))); c.el.insertBefore(mn, st);
    const pt = el('div', 'arlv-pt');
    for (let i = 1; i < 4; i++) {
      const f = T[i], b = el('span', f && side !== 'me' ? 'hid' : '', f && side !== 'me' ? '?' : null);
      if (f && side === 'me') { b.appendChild(window.AppMonster.sprite(f.m, f.stage, 0.4, 'idle')); const t = el('img'); t.src = K.typeImg(f.type); t.alt = A.TYPES[f.type].name; b.appendChild(t); }
      pt.appendChild(b);
    }
    c.el.insertBefore(pt, st);
  }
  function hideLobby() { if (L) { L.box.remove(); L = null; } }
  function closeLobby(byOther) {
    if (S && S.phase === 'lobby') { const s = S; if (!byOther) { put({ w: null, rd: null }); roomEnd(s, { st: 'x' }); } drop(); }
    hideLobby(); drawBar(); paint();
  }
  function drawLobby() {
    const s = S, o = s.opp, eq = eqNow(), oh = here(o);
    // 신청한 사람이 전투력을 바꾸면 내 준비는 풀려요 (모르고 시작하지 않게)
    if (s.sd === 'b' && s.want && o && o.q !== s.q) { s.want = false; put({ rd: null }); toast('전투력이 바뀌었어요. 확인하고 다시 준비해 주세요'); }
    const left = LOBBY_MS - (Date.now() - s.at), go = goAt();
    if (go && go - now() < BUILD_MS) { begin(go); return; }
    if (left <= 0) { closeLobby(); toast('시간이 지나서 대기실을 닫았어요'); return; }
    const ok = oh && !!tms(o.rd) && o.q === eq, sm = s.want ? 'ok' : 'here', so = ok ? 'ok' : oh ? 'here' : 'away';
    if (so !== L.box.dataset.opp) { if (L.box.dataset.opp === 'away') sfx('smash'); else if (so === 'ok') sfx('pound', 3); }
    if (oh) s.seenOpp = true;
    L.box.dataset.me = sm; L.box.dataset.opp = so;
    L.me.set(sm, sm === 'ok' ? '준비 완료!' : '대기실에 있어요'); L.opp.set(so, so === 'ok' ? '준비 완료!' : so === 'here' ? '대기실에 있어요' : '아직 안 왔어요');
    party('me', K.rec()); party('opp', oh ? o.tm : null);
    L.ob.forEach((b) => { const v = b.dataset.k === eq; b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); });
    if (o && o.y) { const [n, i] = o.y.split(':').map(Number); if (s.oppY >= 0 && n > s.oppY && SAYS[i]) { L.opp.say(SAYS[i][1]); sfx('tok', 4); } s.oppY = n; } else if (o) s.oppY = 0;
    const nm = nameOf(s.op);
    L.rd.disabled = !s.made; L.rd.textContent = s.want ? '준비 취소' : '준비 완료'; L.rd.classList.toggle('btn--sub', s.want);
    const m = !s.made ? '대기실에 들어가는 중이에요...' : go ? '곧 시작해요!' : !oh ? (s.seenOpp ? `${nm}님을 기다리는 중이에요.` : night() ? `밤이라 폰 알림은 안 가요. ${nm}님이 앱을 켜면 신청이 보여요.` : `${nm}님에게 알림을 보냈어요. 들어오면 같이 준비를 눌러요.`)
      : s.want ? `${nm}님이 준비를 누르면 바로 시작해요.` : ok ? `${nm}님은 준비됐어요! 준비를 누르면 시작해요.` : '둘 다 준비하면 바로 시작해요.';
    if (L.msg.textContent !== m) L.msg.textContent = m;
    const sec = Math.ceil(left / 1000); L.left.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} 뒤에 대기실이 닫혀요`;
    L.fuse.firstChild.style.width = (left / LOBBY_MS * 100) + '%'; L.fuse.classList.toggle('low', sec <= 60);
  }

  // ============ 배틀 ============
  function begin(go) {
    const s = S; clearInterval(s.beat); clearInterval(s.tickT);
    Object.assign(s, { phase: 'play', eq: s.me.q === 'e', goL: go - off, wake: Date.now() });
    const okStart = K.start({ id: s.id, goAt: s.goL, eq: s.eq, me: { uid: C.uid, tm: s.me.tm }, foe: { uid: s.op, tm: s.opp.tm, u: userOf(s.op) },
      link: { emit, ko: () => ending('k', 0), timeUp: () => ending('t', Math.round(K.ratio() * 1000)), quit, build, result } });
    hideLobby();
    if (!okStart) { closeRun('x'); toast('파티를 읽지 못해서 시작하지 못했어요'); return; }
    s.beat = setInterval(() => { if (S === s && Date.now() - s.lastPut >= BEAT_PLAY - 200) send(0); }, BEAT_PLAY);
    s.tickT = setInterval(tick, 100);
    send(0);
  }
  const pack = () => ({ ev: S.ev, n: S.n, k: S.ack, s: K.snap(), w: TS() });
  // 묶어 보내기: gap ms 안에 또 생긴 일은 한 번에
  function send(gap) {
    if (!S || S.phase !== 'play' || S.over) return;
    const s = S, at = Math.max(Date.now() + gap, (s.lastPut || 0) + GAP);
    if (s.sendT && s.sendAt <= at) return;
    clearTimeout(s.sendT); s.sendAt = at;
    s.sendT = setTimeout(() => { s.sendT = 0; if (S === s && !s.over) put(pack()); }, Math.max(0, at - Date.now()));
  }
  function emit(ev) { if (!S || S.over) return; S.n = +ev.split('|')[0]; S.ev.push(ev); if (S.ev.length > EV_MAX) S.ev.shift(); send(30); }   // 30ms: 같은 순간에 생긴 일은 같이
  function receive() {
    if (S.phase !== 'play') return;
    (S.opp.ev || []).forEach((e) => { const n = +String(e).split('|')[0]; if (n > S.got) { S.got = n; S.queue.push(e); } });
  }
  function pump() {   // 상대 소식을 순서대로. 폭주·각성으로 멈춘 동안에는 기다려요
    let did = false;
    while (S && !S.e && S.queue.length && !K.busy()) { const e = S.queue.shift(); S.ack = +e.split('|')[0]; did = true; try { K.play(e); } catch (x) { console.warn('실시간 배틀 소식 처리 실패', x); } }
    if (!S || S.over) return;
    if (did) send(ACK_GAP);
    const o = S.opp;
    if (o && o.s && !S.e && !S.queue.length && o.s !== S.sSeen && (o.k || 0) >= S.n && !K.busy()) { S.sSeen = o.s; K.apply(o.s); }
  }
  // 이모지: 무대의 😊 를 누르면 4개가 펼쳐져요 (친구 판 자리를 없애서 여기에). 상대 이모지는 상대 얼굴 옆 말풍선
  function build(stage) {
    const w = el('div', 'arlv-emo'), b = el('button', 'arlv-emo__b', '😊'), list = el('div', 'arlv-emo__l'); b.type = 'button'; b.setAttribute('aria-label', '이모지 보내기'); b.setAttribute('aria-expanded', 'false'); list.hidden = true;
    const s = S; let last = 0;
    const show = (v) => { list.hidden = !v; b.setAttribute('aria-expanded', String(v)); };
    b.addEventListener('click', () => show(list.hidden));
    EMO.forEach((x, i) => { const y = el('button', '', x); y.type = 'button'; y.setAttribute('aria-label', x + ' 보내기'); y.addEventListener('click', () => { show(false); if (S !== s || s.over || Date.now() - last < EMO_GAP) return; last = Date.now(); s.y++; put({ y: `${s.y}:${i}` }); bubble('me', x); sfx('tok', 4); }); list.appendChild(y); });
    w.appendChild(b); w.appendChild(list); stage.appendChild(w);
    const cb = el('div', 'arlv-combo'); cb.id = 'arlvCombo'; cb.hidden = true; stage.appendChild(cb);   // 상대 콤보: 상대 얼굴 아래
    const lost = el('div', 'arlv-lost', '상대 연결이 끊겼어요…'); lost.id = 'arlvLost'; lost.hidden = true; stage.appendChild(lost);
    s.oppY = s.opp && s.opp.y ? +s.opp.y.split(':')[0] : 0;
  }
  function bubble(side, t) { const st = $('arbStage'); if (!st) return; const o = st.querySelector('.arlv-bub--' + side); if (o) o.remove(); const d = el('div', 'arlv-bub arlv-bub--' + side, t); st.appendChild(d); setTimeout(() => d.remove(), 2200); }

  function drawPlay() {
    const s = S, o = s.opp; pump(); if (S !== s || s.over) return;
    if (o && o.y) { const [n, i] = o.y.split(':').map(Number); if (n > s.oppY) { s.oppY = n; if (EMO[i]) { bubble('foe', EMO[i]); sfx('tok', 2); } } }
    judge(); if (S !== s || s.over) return;
    // 상대 소식이 없으면: 8초 '끊김' 표시, 25초 무효. 내가 막 돌아왔으면 돌아온 때부터 세요
    const quiet = Math.min(now() - tms(o && o.t), Date.now() - Math.max(s.wake, s.goL)), lost = $('arlvLost');
    if (lost) lost.hidden = quiet < LOST_MS;
    if (quiet > VOID_MS && !s.e) { put({ e: 'x' }); done('x'); }
  }
  // ---------- 승부 ----------
  function ending(e, r) { if (!S || S.over || S.e) return; const s = S; s.e = e; s.r = r; s.endAt = Date.now(); clearTimeout(s.sendT); s.sendT = 0; put(Object.assign(pack(), { e, r })); judge(); }
  function judge() {
    const s = S, o = s.opp || {}, oe = o.e || '', wait = Date.now() - (s.endAt || 0);
    if (oe === 'x') { done('x'); return; }
    if (oe === 'q') { done('w', { oq: true }); return; }
    if (!s.e) {
      if (oe === 'k') { s.e = 'w'; put({ e: 'w' }); done('w', { ko: true }); }
      else if (oe === 't') { ending('t', Math.round(K.ratio() * 1000)); }
      return;
    }
    if (s.e === 'k') { if (oe === 'k') done('d'); else if (oe || wait > KO_WAIT) done('l', { ko: true }); return; }
    if (s.e === 't') {
      if (oe === 'k') done('w', { ko: true });
      else if (oe === 't' || wait > TIME_WAIT) { const x = oe === 't' ? o.r : Math.round(K.foeRatio() * 1000); done(s.r > x ? 'w' : s.r < x ? 'l' : 'd'); }
    }
  }
  function quit() { if (!S || S.over || S.phase !== 'play') return; S.e = 'q'; put({ e: 'q' }); closeRun('l'); }   // 결과 화면은 arena.js 가 (화면을 나간 거면 없이)
  let last = null;   // 결과 화면에 쓸 방금 판 { id, op, rec }
  function closeRun(res) {
    const s = S; s.over = true;
    const win = res === 'd' ? 'd' : res === 'w' ? s.sd : s.sd === 'a' ? 'b' : 'a';
    roomEnd(s, res === 'x' ? { st: 'x' } : { st: 'e', w: win });
    const rec = Promise.resolve(s.recP).then(() => { if (!s.rec) return null; const r = Object.assign({}, s.rec); if (res !== 'x') r[res]++; return r; });
    last = { id: s.id, op: s.op, rec };
    drop();
  }
  function done(res, o) { if (!S || S.over) return; closeRun(res); K.end(res, o); }

  // ---------- 결과 카드 ----------
  async function result(box, b, res, o) {
    const l = last, rm = document.documentElement.dataset.rm === '1', win = res === 'w', rec = await l.rec.catch(() => null);
    if (!box || box.hidden || !box.childElementCount) return;
    const MS = window.AppMonster, r = el('div', 'arres ' + (win ? 'arres--win' : 'arres--lose'));
    if (win && !rm) {
      const cf = el('div', 'arres__conf'); cf.appendChild(el('div', 'arres__rays'));
      for (let i = 0; i < 26; i++) { const p = el('i'); p.style.left = (Math.random() * 100) + '%'; p.style.background = ['#ffcf4a', '#ff6a4a', '#6ad0ff', '#9be08b', '#ff8ad9'][i % 5]; p.style.animationDelay = (Math.random() * 0.9) + 's'; p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg'); cf.appendChild(p); }
      r.appendChild(cf);
    }
    const card = el('div', 'arres__card'), rib = el('div', 'arres__rib'), T = { w: ['VICTORY', '승리!'], l: ['DEFEAT', '패배…'], d: ['DRAW', '비겼어요!'], x: ['NO GAME', '무효'] }[res];
    rib.appendChild(el('small', '', T[0])); rib.appendChild(el('b', '', T[1])); card.appendChild(rib);
    const ped = el('div', 'arres__ped'), big = win || res === 'x' ? b.me : b.foe, sml = big === b.me ? b.foe : b.me, eqv = res === 'd' || res === 'x';
    const h = el('div', 'arres__hero' + (big === b.foe && !eqv ? ' arres__hero--foe' : '')), q = el('div', eqv ? 'arres__hero' : 'arres__loser');
    h.appendChild(MS.sprite(big.m, big.stage, eqv ? 0.95 : 1.3, eqv ? 'idle' : 'happy')); q.appendChild(MS.sprite(sml.m, sml.stage, eqv ? 0.95 : 0.7, 'idle'));
    if (win || res === 'x') { ped.appendChild(h); ped.appendChild(q); } else { ped.appendChild(q); ped.appendChild(h); }
    card.appendChild(ped);
    const nm = nameOf(l.op), say = el('div', 'arres__quote'), qb = el('div', 'arres__qb'); say.appendChild(K.faceEl(b.foe.bot, 'arres__face'));
    qb.appendChild(el('small', '', `vs ${nm}`));
    qb.appendChild(el('p', '', res === 'x' ? '상대 연결이 끊겨서 이번 판은 없던 걸로 했어요.' : o.oq ? '상대가 포기했어요.' : o.quit ? '이번 판을 포기했어요.' : res === 'd' ? '끝까지 똑같았어요!' : o.ko ? (win ? '상대 몬스터를 모두 쓰러뜨렸어요!' : '내 몬스터가 모두 쓰러졌어요.') : (win ? '남은 체력이 더 많아서 이겼어요!' : '남은 체력에서 밀렸어요.')));
    say.appendChild(qb); card.appendChild(say);
    const pc = (side) => { const t = b[side + 'Team']; return Math.round(t.reduce((a, f) => a + Math.max(0, f.hp), 0) / t.reduce((a, f) => a + f.max, 0) * 100) + '%'; };
    const sec = Math.max(0, Math.round((b.endAt - b.t0) / 1000)), chips = el('div', 'arres__chips');
    [['푼 퍼즐', b.solved + '개'], ['최고 콤보', '×' + b.maxCombo], ['남은 체력', `${pc('me')} : ${pc('foe')}`], ['걸린 시간', sec >= 60 ? `${Math.floor(sec / 60)}분 ${sec % 60}초` : sec + '초']].forEach(([k, v]) => { const c = el('div', 'arres__chip'); c.appendChild(el('small', '', k)); c.appendChild(el('b', '', v)); chips.appendChild(c); });
    card.appendChild(chips);
    const rw = el('div', 'arres__rw arlv-rec'); if (rec) rw.appendChild(el('b', '', recText(rec))); rw.appendChild(el('small', '', res === 'x' ? '무효 판은 기록에 안 남아요' : '친선전이라 점수와 골드는 그대로예요')); card.appendChild(rw);
    const btns = el('div', 'arres__btns'), again = el('button', 'btn arlv-again', '한 판 더'), out = el('button', 'btn btn--sub', '나가기'); again.type = out.type = 'button';
    again.addEventListener('click', () => { again.disabled = true; rematch(l).finally(() => { again.disabled = false; }); }); out.addEventListener('click', K.close);
    again.dataset.op = l.op;
    btns.appendChild(again); btns.appendChild(out); card.appendChild(btns);
    r.appendChild(card); box.appendChild(r); paint();
  }

  function tick() { if (!S) return; if (S.phase === 'lobby') { if (S.made && L) drawLobby(); } else drawPlay(); }

  // ============ 받은 신청 ============
  let invites = [], iUnsub = null, iUid = '', hush = {};
  const fresh = (r) => !r.atMs || now() - r.atMs < LOBBY_MS;
  function listen() {
    if (!on()) { if (iUnsub) iUnsub(); iUnsub = null; iUid = ''; invites = []; drawBar(); return; }
    if (iUnsub && iUid === C.uid) return;
    if (iUnsub) iUnsub();
    iUid = C.uid;
    iUnsub = col(COL).where('b', '==', C.uid).where('st', '==', 'p').onSnapshot(async (q) => {
      invites = q.docs.map((d) => Object.assign({ id: d.id }, d.data(), { atMs: tms(d.data().at) })).sort((x, y) => y.atMs - x.atMs);
      if (invites.length && !users) await loadUsers();
      drawBar(); paint();
    }, (e) => { console.warn('실시간 배틀 신청 불러오기 실패', e); iUnsub = null; iUid = ''; });
  }
  function drawBar() {
    const s = screen(), r = invites.find((x) => fresh(x) && !hush[x.id]), old = document.querySelector('.rcbar--live');
    const show = r && !S && !opening && !K.inBattle() && !QUIET.includes(s) && !document.querySelector(`.arlv-again[data-op="${r.a}"]`);
    if (!show) { if (old) old.remove(); return; }
    if (old && old.dataset.id === r.id) return;
    if (old) old.remove();
    const b = el('div', 'rcbar rcbar--live'); b.dataset.id = r.id; b.setAttribute('role', 'status');
    b.appendChild(el('i', 'arlv-ic', '⚡'));
    const t = el('div', 'rc__t'); t.appendChild(el('b', '', `${nameOf(r.a)}님의 도전!`)); t.appendChild(el('small', '', '실시간 몬스터 배틀')); b.appendChild(t);
    const g = el('button', 'btn rc__go', '들어가기'), x = el('button', 'btn btn--sub rc__go', '거절'); g.type = x.type = 'button';
    g.addEventListener('click', () => accept(r)); x.addEventListener('click', () => { hush[r.id] = 1; roomEnd(r, { st: 'x' }); drawBar(); });
    b.appendChild(g); b.appendChild(x); document.body.appendChild(b);
    if (!document.hidden) sfx('bell');
  }
  let pend = null;
  function accept(r) { if (screen() === 'arena') { join(r); drawBar(); return; } pend = r; location.hash = '#arena'; }
  window.addEventListener('screenchange', (e) => {
    if (e.detail !== 'arena' && S && S.phase === 'lobby') closeLobby();
    setTimeout(() => { if (pend && e.detail === 'arena') { const r = pend; pend = null; join(r); } if (e.detail === 'arena' && wantTab) { wantTab = false; K.setTab('fr'); } drawBar(); }, 0);
  });
  // 폰 알림을 누르면 '#arlive' → 결투장 친구 탭 (신청 띠가 떠 있어요)
  let wantTab = false;
  function alias() { if (location.hash === '#arlive') { wantTab = true; history.replaceState(history.state, '', '#arena'); if (screen() === 'arena') setTimeout(() => { wantTab = false; if (!K.inBattle()) K.setTab('fr'); }, 0); } }
  alias(); window.addEventListener('popstate', alias);

  // 친구 목록의 '⚡ 실시간' 버튼
  function button(u) {
    const b = el('button', 'btn arfr__live'); b.type = 'button'; b.dataset.live = u.uid;
    b.addEventListener('click', () => challenge(u.uid)); paintOne(b); return b;
  }
  function paintOne(b) { const inv = invites.some((x) => x.a === b.dataset.live && fresh(x)); b.textContent = inv ? '⚡ 들어가기' : '⚡ 실시간'; b.classList.toggle('on', inv); }
  function paint() {
    document.querySelectorAll('[data-live]').forEach(paintOne);
    document.querySelectorAll('.arlv-again').forEach((b) => { const inv = invites.some((x) => x.a === b.dataset.op && fresh(x)); b.textContent = inv ? '⚡ 친구가 기다려요!' : '한 판 더'; b.classList.toggle('on', inv); });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (S) S.hid = Date.now(); return; }
    if (!S) { drawBar(); return; }
    const away = S.hid ? Date.now() - S.hid : 0; S.hid = 0; S.wake = Date.now();
    if (S.phase === 'lobby') { if (away > HERE_MS && S.want) { S.want = false; put({ w: TS(), rd: null }); } else put({ w: TS() }); } else send(0);
    tick();
  });
  setInterval(() => { if (!document.hidden && invites.length) { drawBar(); paint(); } }, 10e3);
  const boot = () => listen();
  window.addEventListener('cloud:ready', boot);
  if (window.AppAuth) window.AppAuth.onChange(() => setTimeout(boot, 0));
  boot();

  // covered: 뒤로 가기·화면 끝 밀기를 막을 때인지 (대기실이거나 실시간 배틀 중)
  window.AppArenaLive = { button, challenge, covered: () => (S ? S.phase : ''), _debug: { get S() { return S; }, get invites() { return invites; }, now } };
})();
