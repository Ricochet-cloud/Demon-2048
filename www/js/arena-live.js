// 실시간 몬스터 배틀 (12/28 사용자 "리얼 실시간 몬스터배틀") — 친구와 같은 시각에 3분 동안 직접 싸우는 친선전 (점수·골드·경험치 없음, 맞대결 기록만)
// 여기는 신청·대기실·중계·결과를 맡고, 배틀 자체는 arena.js '실시간 배틀' 부분(AppArena.live)이에요
// - 방: game2048_arena_live/{판} { a 신청한 사람, b 받은 사람, at 서버 시각, st: 'p' 기다림·하는 중 | 'e' 끝 | 'x' 취소·무효, w: 'a'|'b'|'d'(비김) }
//   끝난 방이 곧 맞대결 기록이에요. 판 이름은 '<이름>-<번호>', 한 판 더는 번호만 +1 (둘이 동시에 눌러도 같은 방에서 만나요)
// - 중계: game2048_arena_side/{판}_{a|b} — 각자 자기 문서만 써요 (규칙)
//   { d 판, sd, u, t 마지막으로 쓴 서버 시각, w 있음(나가면 null), rd 준비를 누른 서버 시각(취소하면 null), q 전투력 'e' 맞추기 | 'r' 키운 그대로 (a 가 고르고 b 는 본 값을 적어요),
//     tm 파티 글(arena.js liveRec), y 대기실 한마디 '번호:글 자리', ev 내가 한 일 최근 40개, n 마지막 번호, k 상대 소식을 여기까지 했어요, s 내 상태(liveSnap), e 끝 표시, r 남은 체력 천분율 }
// - 시작 = 둘의 rd 중 늦은 쪽 + 4.5초 (서버 시각). 전투력을 바꾸면 준비가 풀리고, 두 사람의 q 가 같을 때만 시작해요
// - 맞추는 법: 맞은 사람이 자기 체력을 정해요. 상대 체력은 내 공격이 상대에게 닿은 뒤(k)에 온 s 로 고쳐요
// - 구경 (12/28 2단계): 방에 g(배틀을 시작한 서버 시각)가 있으면 '배틀 중'. 구경꾼은 두 사람의 중계 문서를 같이 받아서 왼쪽 a · 오른쪽 b 로 똑같이 틀어요
//   game2048_arena_watch/{판}_{uid} — 구경꾼마다 자기 문서: { d 판, u, t, w 있음(나가면 null), y 마지막 응원 '번호:이모지:편', ca·cb 각 편에 보낸 응원 수 }. 두 사람 화면에도 응원과 구경꾼 수가 떠요
// - 픽창 (12/29 3단계, 화면은 arena-pick.js): q 가 대문자('E'·'R')면 시작 전에 번갈아 골라요. 중계 문서에 칸이 더 있어요
//   { pn 고를 수 있는 수(4까지), pk 고른 몬스터 글 차례대로, pt 마지막으로 고른 서버 시각, hv 지금 고민하는 몬스터 '번호:단계', fo 지난 판에 진 사람이 정한 순서 'f' 먼저 | 's' 나중 }
//   차례·남은 시간·시작 시각은 두 문서만 보고 plan() 이 계산해요 (두 화면과 구경꾼이 같은 답). pk 칸이 없는 친구(예전 앱)와는 바로 시작만 돼요
// - 끝 표시 e: k 다 쓰러짐 · t 시간 끝 · q 포기 · w 내가 이김(k 를 받고) · x 무효(25초 동안 소식 없음)
(() => {
  'use strict';
  const COL = 'game2048_arena_live', SIDE = 'game2048_arena_side', WATCH = 'game2048_arena_watch';
  const LOBBY_MS = 5 * 60e3, LEAD_MS = 4500, BUILD_MS = 3200, HERE_MS = 20e3;   // BUILD_MS = 시작 몇 ms 전에 배틀 화면을 여는지 (3·2·1 자리)
  const BEAT_LOBBY = 8e3, BEAT_PLAY = 2500, GAP = 300, ACK_GAP = 500, EV_MAX = 40;
  const LOST_MS = 8e3, VOID_MS = 25e3, KO_WAIT = 4e3, TIME_WAIT = 8e3, SAY_GAP = 700;
  const QUIET = ['game', 'coopplay', 'pyrplay', 'tourney', 'login', ''];   // 신청 띠를 안 띄우는 화면
  const SAYS = [['덤벼!', '덤벼!!'], ['떨려', '떨린다…'], ['살살~', '살살 해 줘…'], ['파이팅', '좋은 승부 하자!'], ['각성각', '오늘은 각성각이야']];
  const EMO = ['😆', '😱', '🔥', '👍'], EMO_GAP = 1500;
  const PICK_LEAD = 1500, COIN_MS = 2800, TURN_MS = 15e3, BOOM_MS = 1500, VS_MS = 3000, BEAT_PICK = 5e3;   // 픽창: 들어가기 전 · 순서 정하기 · 한 마리 고르는 시간 · 확정 연출 · 대진 화면
  const CHEER = ['👏', '🔥', '💪', '😂'], CHEER_MS = 700, BEAT_WATCH = 15e3, SEE_MS = 40e3;   // CHEER_MS: 여러 번 누른 응원을 묶어 보내는 간격, SEE_MS: 이만큼 소식이 없으면 구경꾼에서 빼요
  const GAME_MS = 9 * 60e3, SEEK_MS = 15 * 60e3, DEAD_MS = 30e3, CATCH_UP = 8;   // GAME_MS: 배틀 한 판이 가장 길어도 이 안에 끝나요, CATCH_UP: 소식이 이만큼 밀리면 건너뛰고 지금 상태로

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
  async function loadUsers(force) { try { users = new Map((await C.loadAll(force)).map((u) => [u.uid, u])); } catch (e) { users = users || new Map(); } }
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
  async function record(op, me = C.uid) {
    const r = { w: 0, l: 0, d: 0 };
    const [x, y] = await Promise.all([col(COL).where('a', '==', me).where('b', '==', op).get(), col(COL).where('a', '==', op).where('b', '==', me).get()]);
    [[x, 'a'], [y, 'b']].forEach(([q, sd]) => q.docs.forEach((d) => { const v = d.data(); if (v.st !== 'e') return; if (v.w === 'd') r.d++; else if (v.w === sd) r.w++; else r.l++; }));
    return r;
  }
  // ---------- 전투력(e 맞추기 · r 그대로)과 시작 방식(대문자 = 픽창)을 한 글자로 ----------
  const isEq = (q) => String(q).toLowerCase() === 'e', isPick = (q) => q === 'E' || q === 'R';
  let lastQ = 'E';
  // 픽창 계산: F 먼저 고르는 편, seq 차례(1·2·2·2·1), n 지금까지 고른 수, turn 이번 차례, due 이번 차례가 끝나는 시각, go 배틀 시작 시각(다 골랐을 때만). 시각은 모두 서버 시각
  function plan(A1, B1, id) {
    const F = A1.fo ? (A1.fo === 'f' ? 'a' : 'b') : B1.fo ? (B1.fo === 'f' ? 'b' : 'a') : K.hash(id + '#coin') % 2 ? 'a' : 'b', T = F === 'a' ? 'b' : 'a';
    const N = Math.max(1, Math.min(4, A1.pn || 1, B1.pn || 1)), seq = Array.from({ length: N * 2 }, (_, i) => (((i + 1) >> 1) % 2 ? T : F));
    const pk = { a: (A1.pk || []).slice(0, N), b: (B1.pk || []).slice(0, N) }, n = pk.a.length + pk.b.length, start = Math.max(tms(A1.rd), tms(B1.rd)) + PICK_LEAD + COIN_MS;
    const wait = (pk.a.length && !tms(A1.pt)) || (pk.b.length && !tms(B1.pt));   // 방금 고른 내 시각이 아직 서버에서 안 왔어요
    const last = wait ? now() : n ? Math.max(tms(A1.pt), tms(B1.pt)) : start;
    return { F, N, seq, n, pk, start, turn: seq[n] || '', due: last + (n ? BOOM_MS : 0) + TURN_MS, go: n >= seq.length && !wait ? last + BOOM_MS + VS_MS + BUILD_MS : 0, chose: A1.fo ? 'a' : B1.fo ? 'b' : '' };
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
    if (W) leaveW();   // 구경하다가 신청을 받거나 걸면 구경은 그만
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
    const s = S = { id: r.id, sd, op, unsubs: [], phase: 'lobby', at: Date.now(), me: null, opp: null, want: false, q: '', eqA: lastQ, y: 0, oppY: -1, ev: [], n: 0, got: 0, ack: 0, queue: [], sSeen: '', e: '', rec: null, recP: null, seenOpp: false };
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
      // 한 판 더: 지난 판에 진 사람이 고르는 순서를 정해요 (처음엔 '나중에')
      const pv = /^(.+)-(\d+)$/.exec(r.id);
      if (pv && +pv[2] > 1) { try { const d = await col(COL).doc(`${pv[1]}-${+pv[2] - 1}`).get(), v = d.exists ? d.data() : {}; s.lost = v.w === 'a' ? v.b : v.w === 'b' ? v.a : ''; } catch (e) { /* 동전으로 */ } }
      if (S !== s) return;
      s.pool = K.pool(); s.fo = s.lost === C.uid ? 's' : '';
      sentAt = Date.now();
      const doc = { d: r.id, sd, u: C.uid, t: TS(), w: TS(), rd: null, q: 'e', tm: K.rec(), y: '', ev: [], n: 0, k: 0, s: '', e: '', r: 0 }, ref = col(SIDE).doc(r.id + '_' + sd);
      try { await ref.set(Object.assign({ pn: Math.min(4, s.pool.length), pk: [], pt: null, hv: '', fo: s.fo }, doc, { q: sd === 'a' ? s.eqA : 'e' })); }
      catch (e) { if (e.code !== 'permission-denied') throw e; s.old = true; s.eqA = s.eqA.toLowerCase(); await ref.set(doc); }   // 보안 규칙이 예전 것이면 픽창 없이
    } catch (e) {
      console.warn('실시간 배틀 방 열기 실패', e);
      if (S === s) { drop(); hideLobby(); toast('방을 열지 못했어요. 인터넷 연결이나 보안 규칙을 확인해 주세요.'); }
      return;
    }
    if (S !== s) return;
    s.made = true; s.q = sd === 'a' ? s.eqA : 'e';
    const er = (e) => console.warn('실시간 배틀 구독 실패', e), os = sd === 'a' ? 'b' : 'a';
    s.unsubs.push(col(SIDE).doc(r.id + '_' + sd).onSnapshot((x) => { if (S !== s) return; clockFrom(x); s.me = x.exists ? x.data() : null; tick(); }, er));
    s.unsubs.push(col(SIDE).doc(r.id + '_' + os).onSnapshot((x) => { if (S !== s) return; s.opp = x.exists ? x.data() : null; if (s.opp) receive(); tick(); }, er));
    s.unsubs.push(col(COL).doc(r.id).onSnapshot((x) => { if (S !== s || !x.exists) return; if ((s.phase === 'lobby' || s.phase === 'pick') && x.data().st !== 'p') { const seen = s.seenOpp, pk = s.phase === 'pick'; closeLobby(true); toast(pk ? `${nameOf(op)}님이 나가서 이번 판은 취소됐어요` : seen ? `${nameOf(op)}님이 대기실을 나갔어요` : `${nameOf(op)}님이 지금은 어렵대요`); } }, er));
    s.beat = setInterval(() => put({ w: TS() }), BEAT_LOBBY);
    s.tickT = setInterval(tick, 250);
  }

  // ============ 대기실 ============
  let L = null;   // 대기실 화면 조각들
  const here = (o) => !!(o && tms(o.w) && now() - tms(o.w) < HERE_MS);
  const eqNow = () => (S.sd === 'a' ? S.eqA : (S.opp && S.opp.q) || 'e');   // 신청한 사람이 고른 전투력·시작 방식
  function goAt() {   // 둘 다 같은 전투력으로 준비했으면 시작 시각(서버), 아니면 0
    const a = S.me, b = S.opp; if (!a || !b || !S.want || !here(b)) return 0;
    const x = tms(a.rd), y = tms(b.rd); return x && y && a.q === b.q ? Math.max(x, y) + (isPick(a.q) ? PICK_LEAD + BUILD_MS : LEAD_MS) : 0;   // 둘 다 이 시각 BUILD_MS 전에 화면을 열어요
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
    const setQ = (k) => { if (S !== s || s.eqA === k || s.phase !== 'lobby') return; s.eqA = lastQ = k; s.want = false; s.q = k; put({ q: k, rd: null }); sfx('click'); tick(); };
    const pair = (list, on) => { const g = el('div'); opt.appendChild(g); return list.map(([k, a, b]) => { const x = el('button'); x.type = 'button'; x.dataset.k = k; x.appendChild(el('b', '', a)); x.appendChild(el('small', '', b)); x.addEventListener('click', () => on(k)); g.appendChild(x); return x; }); };
    const ob = pair([['e', '맞추고 싸우기', '모두 3단, 전투력도 똑같이'], ['r', '키운 그대로', '키운 만큼 유리해요']], (k) => setQ(isPick(s.eqA) ? k.toUpperCase() : k));
    opt.appendChild(el('p', '', '몬스터'));
    const pb = pair([['p', '픽창에서 고르기', '번갈아 한 마리씩'], ['f', '내 파티로 바로', '지금 파티 그대로']], (k) => {
      if (k === 'p' && (s.old || (here(s.opp) && !('pk' in s.opp)))) { toast(s.old ? '보안 규칙을 새로 올려야 픽창을 쓸 수 있어요' : `${nameOf(s.op)}님 앱이 예전 버전이라 픽창을 못 써요`); return; }
      setQ(k === 'p' ? s.eqA.toUpperCase() : s.eqA.toLowerCase());
    });
    ob.concat(pb).forEach((x) => { x.disabled = s.sd !== 'a'; });
    const fo = el('p', 'arlv-fo'), fb = [['f', '먼저'], ['s', '나중에']].map(([k, t]) => { const x = el('button', '', t); x.type = 'button'; x.dataset.k = k; x.addEventListener('click', () => { if (S !== s || s.fo === k || s.lost !== C.uid || s.phase !== 'lobby') return; s.fo = k; s.want = false; put({ fo: k, rd: null }); sfx('click'); tick(); }); return x; });
    fo.appendChild(el('span')); fb.forEach((x) => fo.appendChild(x)); fo.hidden = true; opt.appendChild(fo); box.appendChild(opt);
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
    L = { box, me, opp, rec, ob, pb, fo, fb, msg, rd, fuse, left, key: {} };
    party('me', K.rec()); party('opp', null);
  }
  // 카드 아래 파티: 내 파티는 다, 상대는 먼저 나오는 한 마리만 (나머지는 ?)
  function party(side, tm) {
    const eq = isEq(eqNow()), key = eq + JSON.stringify(tm); if (L.key[side] === key) return; L.key[side] = key;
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
    if (S && (S.phase === 'lobby' || S.phase === 'pick')) { const s = S; if (s.pv) { s.pv.close(); s.pv = null; } if (!byOther) { put({ w: null, rd: null }); roomEnd(s, { st: 'x' }); } drop(); }
    hideLobby(); drawBar(); paint();
  }
  function drawLobby() {
    const s = S, o = s.opp, eq = eqNow(), oh = here(o);
    // 신청한 사람이 전투력을 바꾸면 내 준비는 풀려요 (모르고 시작하지 않게)
    if (s.sd === 'b' && s.want && o && o.q !== s.q) { s.want = false; put({ rd: null }); toast('싸우는 방식이 바뀌었어요. 확인하고 다시 준비해 주세요'); }
    if (s.sd === 'a' && isPick(s.eqA) && here(o) && !('pk' in o)) { s.eqA = s.eqA.toLowerCase(); s.want = false; s.q = s.eqA; put({ q: s.q, rd: null }); }   // 친구 앱이 예전 버전이면 픽창 없이
    const left = LOBBY_MS - (Date.now() - s.at), go = goAt();
    if (go && go - now() < BUILD_MS) { if (isPick(eq)) beginPick(); else begin(go); return; }
    if (left <= 0) { closeLobby(); toast('시간이 지나서 대기실을 닫았어요'); return; }
    const ok = oh && !!tms(o.rd) && o.q === eq, sm = s.want ? 'ok' : 'here', so = ok ? 'ok' : oh ? 'here' : 'away';
    if (so !== L.box.dataset.opp) { if (L.box.dataset.opp === 'away') sfx('smash'); else if (so === 'ok') sfx('pound', 3); }
    if (oh) s.seenOpp = true;
    L.box.dataset.me = sm; L.box.dataset.opp = so;
    L.me.set(sm, sm === 'ok' ? '준비 완료!' : '대기실에 있어요'); L.opp.set(so, so === 'ok' ? '준비 완료!' : so === 'here' ? '대기실에 있어요' : '아직 안 왔어요');
    party('me', K.rec()); party('opp', oh ? o.tm : null);
    L.ob.forEach((b) => { const v = b.dataset.k === eq.toLowerCase(); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); });
    L.pb.forEach((b) => { const v = (b.dataset.k === 'p') === isPick(eq); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); });
    L.fo.hidden = !(isPick(eq) && s.lost);
    if (!L.fo.hidden) { const mine = s.lost === C.uid, v = mine ? s.fo : (o && o.fo) || 's'; L.fo.firstChild.textContent = mine ? '지난 판에 졌으니 순서를 골라요' : `지난 판에 진 ${nameOf(s.op)}님이 ${v === 'f' ? '먼저' : '나중에'} 골라요`; L.fb.forEach((b) => { b.hidden = !mine; b.classList.toggle('on', b.dataset.k === v); }); }
    if (o && o.y) { const [n, i] = o.y.split(':').map(Number); if (s.oppY >= 0 && n > s.oppY && SAYS[i]) { L.opp.say(SAYS[i][1]); sfx('tok', 4); } s.oppY = n; } else if (o) s.oppY = 0;
    const nm = nameOf(s.op);
    L.rd.disabled = !s.made || !!(go && isPick(eq)); L.rd.textContent = s.want ? '준비 취소' : '준비 완료'; L.rd.classList.toggle('btn--sub', s.want);
    const m = !s.made ? '대기실에 들어가는 중이에요...' : go ? '곧 시작해요!' : !oh ? (s.seenOpp ? `${nm}님을 기다리는 중이에요.` : night() ? `밤이라 폰 알림은 안 가요. ${nm}님이 앱을 켜면 신청이 보여요.` : `${nm}님에게 알림을 보냈어요. 들어오면 같이 준비를 눌러요.`)
      : s.want ? `${nm}님이 준비를 누르면 바로 시작해요.` : ok ? `${nm}님은 준비됐어요! 준비를 누르면 시작해요.` : '둘 다 준비하면 바로 시작해요.';
    if (L.msg.textContent !== m) L.msg.textContent = m;
    const sec = Math.ceil(left / 1000); L.left.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} 뒤에 대기실이 닫혀요`;
    L.fuse.firstChild.style.width = (left / LOBBY_MS * 100) + '%'; L.fuse.classList.toggle('low', sec <= 60);
  }

  // ============ 픽창 ============
  const fi = (rec, uid, eq) => K.read([rec], uid, eq)[0] || null;
  // 화면에 넘길 모습. L = 왼쪽 편('a'|'b'), hv = 고민 중인 몬스터 id 를 몬스터로 바꾸는 법
  function pickView(p, L, uids, docs, eq) {
    const R = L === 'a' ? 'b' : 'a', sd = (x) => (x === L ? 'L' : 'R'), hv = (x) => { const [id, st] = String(docs[x].hv || '').split(':'), m = id && window.AppMonster.monOf(id), stage = eq ? 3 : +st || 1; return p.turn === x && m ? { m, stage, type: A.typeOf(id), name: window.AppMonster.nameOf(m, stage) } : null; };
    const t = now(), intro = t < p.start;
    return { eq, N: p.N, seq: p.seq.map(sd), n: p.n, turn: intro || !p.turn ? '' : sd(p.turn), left: Math.max(0, p.due - Math.max(t, p.due - TURN_MS)), first: sd(p.F), chose: p.chose && sd(p.chose), intro,
      pk: { L: p.pk[L].map((r) => fi(r, uids[L], eq)).filter(Boolean), R: p.pk[R].map((r) => fi(r, uids[R], eq)).filter(Boolean) }, hv: { L: hv(L), R: hv(R) }, vs: !!p.go && t > p.go - BUILD_MS - VS_MS };
  }
  function beginPick() {
    const s = S; clearInterval(s.beat); clearInterval(s.tickT); hideLobby();
    s.phase = 'pick'; s.wake = Date.now(); s.eq = isEq(s.me.q);
    const pool = s.pool.map((rec) => { const f = fi(rec, C.uid, s.eq); return f && Object.assign(f, { rec }); }).filter(Boolean);
    s.poolF = pool;
    s.pv = window.AppArenaPick.open({ names: { L: nameOf(C.uid), R: nameOf(s.op) }, me: true, pool, onPick: (id) => doPick(id), onHover: (id) => { s.hv = id; hover(); }, onAw: setAw, onSk: setSk, onOut: () => { closeLobby(); toast('이번 판을 취소했어요'); } });
    if (s.sd === 'a') { s.g = true; col(COL).doc(s.id).update({ g: TS() }).catch(() => null); }   // 친구들이 픽창부터 구경할 수 있어요
    s.beat = setInterval(() => put({ w: TS() }), BEAT_PICK);
    s.tickT = setInterval(tick, 200); tick();
  }
  // 지금 고민하는 몬스터 알리기 (0.4초에 한 번까지)
  function hover() {
    const s = S; if (!s || s.phase !== 'pick' || s.hvT) return;
    s.hvT = setTimeout(() => { s.hvT = 0; const f = s.poolF.find((x) => x.m.id === s.hv), v = f ? `${s.hv}:${f.stage}` : ''; if (S === s && s.phase === 'pick' && s.me && s.me.hv !== v && plan2(s).turn === s.sd) put({ hv: v }); }, Math.max(0, 400 - (Date.now() - s.lastPut)));
  }
  const plan2 = (s) => (s.sd === 'a' ? plan(s.me, s.opp, s.id) : plan(s.opp, s.me, s.id));
  // 고를 수 있는 몬스터: 아직 아무도 안 고른 것. 하나도 없으면(몬스터가 적은 친구) 상대가 고른 것도 돼요
  function free(s, p) { const mine = p.pk[s.sd].map((r) => r.split(':')[0]), op = p.pk[s.sd === 'a' ? 'b' : 'a'].map((r) => r.split(':')[0]), x = s.poolF.filter((f) => !mine.includes(f.m.id)), y = x.filter((f) => !op.includes(f.m.id)); return y.length ? y : x; }
  function doPick(id) {
    const s = S; if (!s || s.phase !== 'pick' || !s.me || !s.opp) return;
    const p = plan2(s), k = p.pk[s.sd].length, f = free(s, p).find((x) => x.m.id === id);
    if (p.turn !== s.sd || now() < p.start || !f || s.pkN === k + 1) return;
    s.pkN = k + 1; s.hv = '';
    put({ pk: p.pk[s.sd].concat(f.rec), pt: TS(), hv: '', w: TS() });
  }
  // 이번 판에만 쓰는 각성 속성과 기술. 고른 뒤에도 마지막 픽 전까지 바꿀 수 있어요. 상대 화면에는 안 보여 줘요
  const setAw = (id, t) => setRec(id, 5, t[0]);
  const setSk = (id, slot, v) => setRec(id, slot === 2 ? 3 : 4, v);   // 2단 기술은 번호, 3단 기술은 id
  // 몬스터 글 '번호:단계:전투력:2단 기술:3단 기술:각성' 에서 i 번째 칸 바꾸기
  function setRec(id, i, v) {
    const s = S, f = s && s.phase === 'pick' && s.poolF.find((x) => x.m.id === id); if (!f || !s.me || !s.opp) return;
    const r = f.rec.split(':'); r[i] = v; const rec = r.join(':'), g = fi(rec, C.uid, s.eq); if (!g) return;
    Object.assign(f, g, { rec });
    const p = plan2(s), my = p.pk[s.sd];
    if (p.n < p.seq.length && my.some((r) => r.split(':')[0] === id)) put({ pk: my.map((r) => (r.split(':')[0] === id ? f.rec : r)) });
  }
  function drawPick() {
    const s = S; if (!s.me || !s.opp) return;
    const p = plan2(s), os = s.sd === 'a' ? 'b' : 'a';
    if (p.go && p.go - now() < BUILD_MS) { begin(p.go); return; }
    s.pv.draw(Object.assign(pickView(p, s.sd, { [s.sd]: C.uid, [os]: s.op }, { [s.sd]: s.me, [os]: s.opp }, s.eq), { free: free(s, p).map((f) => f.m.id) }));
    if (p.turn === s.sd && now() > p.due) { const L1 = free(s, p), id = (L1.find((f) => f.m.id === s.hv) || L1[0]).m.id; doPick(id); }   // 시간이 다 되면 고민하던 것, 없으면 파티 앞에서부터
    if (Math.min(now() - tms(s.opp.t), Date.now() - s.wake) > VOID_MS) { closeLobby(); toast(`${nameOf(s.op)}님 연결이 끊겨서 이번 판은 취소했어요`); }
  }

  // ============ 배틀 ============
  const teamOf = (o) => (isPick(o.q) && o.pk && o.pk.length ? o.pk : o.tm);   // 픽창에서 골랐으면 고른 순서대로
  function begin(go) {
    const s = S; clearInterval(s.beat); clearInterval(s.tickT);
    Object.assign(s, { phase: 'play', eq: isEq(s.me.q), goL: go - off, wake: Date.now() });
    const okStart = K.start({ id: s.id, goAt: s.goL, eq: s.eq, me: { uid: C.uid, tm: teamOf(s.me) }, foe: { uid: s.op, tm: teamOf(s.opp), u: userOf(s.op) },
      link: { emit, ko: () => ending('k', 0), timeUp: () => ending('t', Math.round(K.ratio() * 1000)), quit, build, result } });
    hideLobby(); if (s.pv) { s.pv.close(); s.pv = null; }
    if (okStart) {
      if (s.sd === 'a' && !s.g) col(COL).doc(s.id).update({ g: TS() }).catch(() => null);   // 이제 친구들이 구경할 수 있어요
      crowd(s.id, s.unsubs, (n) => { const e = $('arlvEye'); if (e && S === s) { e.hidden = !n; e.lastChild.textContent = n; } }, (sd, i, who) => { if (S === s && !s.over) floatCheer(sd === s.sd ? 'me' : 'foe', i, who); }, (who) => { if (S === s && !s.over) seen(who); });
    }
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
    const eye = el('span', 'arlv-eye'); eye.id = 'arlvEye'; eye.hidden = true; eye.title = '구경하는 친구'; eye.appendChild(el('i', '', '👀')); eye.appendChild(el('b', '', '0'));
    w.appendChild(b); w.appendChild(list); w.appendChild(eye); stage.appendChild(w);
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

  function tick() { if (!S) return; if (S.phase === 'lobby') { if (S.made && L) drawLobby(); } else if (S.phase === 'pick') drawPick(); else drawPlay(); }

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
    const s = screen(), old = document.querySelector('.rcbar--live'), free = !S && !opening && !QUIET.includes(s);
    const r = free && (!K.inBattle() || W) && invites.find((x) => fresh(x) && !hush[x.id] && !document.querySelector(`.arlv-again[data-op="${x.a}"]`));
    const g = !r && free && !K.inBattle() && !W && !(s === 'arena' && $('arlvNow')) && playing().find((x) => !hush[x.id]);   // 신청이 먼저, 없으면 지금 하는 배틀
    const key = r ? r.id : g ? 'w' + g.id : '';
    if (!key) { if (old) old.remove(); return; }
    if (old && old.dataset.id === key) { old.classList.toggle('rcbar--top', !!W); return; }
    if (old) old.remove();
    const b = el('div', 'rcbar rcbar--live' + (W ? ' rcbar--top' : '')); b.dataset.id = key; b.setAttribute('role', 'status');
    b.appendChild(el('i', 'arlv-ic', r ? '⚡' : '👀'));
    const t = el('div', 'rc__t'); t.appendChild(el('b', '', r ? `${nameOf(r.a)}님의 도전!` : `${nameOf(g.a)} vs ${nameOf(g.b)}`)); t.appendChild(el('small', '', r ? '실시간 몬스터 배틀' : '지금 실시간 배틀 중이에요!')); b.appendChild(t);
    const go = el('button', 'btn rc__go', r ? '들어가기' : '구경하기'), x = el('button', r ? 'btn btn--sub rc__go' : 'rc__x', r ? '거절' : '✕'); go.type = x.type = 'button'; if (g) x.setAttribute('aria-label', '닫기');
    go.addEventListener('click', () => accept(r || g, !!g)); x.addEventListener('click', () => { hush[(r || g).id] = 1; if (r) roomEnd(r, { st: 'x' }); drawBar(); });
    b.appendChild(go); b.appendChild(x); document.body.appendChild(b);
    if (!document.hidden && r) sfx('bell');
  }
  let pend = null;
  const enter = (r, see) => { if (see) watch(r); else join(r); };
  function accept(r, see) { if (screen() === 'arena') { enter(r, see); drawBar(); return; } pend = [r, see]; location.hash = '#arena'; }
  window.addEventListener('screenchange', (e) => {
    if (e.detail !== 'arena' && S && S.phase !== 'play') closeLobby();
    if (e.detail !== 'arena' && W) leaveW(true);
    setTimeout(() => { if (pend && e.detail === 'arena') { const [r, see] = pend; pend = null; enter(r, see); } if (e.detail === 'arena' && wantTab) { wantTab = false; K.setTab('fr'); } drawBar(); }, 0);
  });

  // ============ 구경 (12/28 2단계) ============
  // ---------- 지금 하는 배틀 찾기 ----------
  let games = [], gUnsub = null, gUid = '', dead = {};   // dead: 들어가 보니 둘 다 사라진 배틀
  const playing = () => games.filter((r) => now() - r.gMs < GAME_MS && !dead[r.id] && r.a !== C.uid && r.b !== C.uid);
  function seek() {
    if (gUnsub && on() && gUid === C.uid) return;
    if (gUnsub) gUnsub();
    gUnsub = null; games = []; if (!on()) return;
    gUid = C.uid;
    gUnsub = col(COL).where('at', '>', firebase.firestore.Timestamp.fromMillis(now() - SEEK_MS)).onSnapshot(async (q) => {
      games = q.docs.map((d) => Object.assign({ id: d.id }, d.data(), { gMs: tms(d.data().g) })).filter((r) => r.st === 'p' && r.gMs).sort((x, y) => y.gMs - x.gMs);
      if (games.length && !users) await loadUsers();
      drawBar(); paint(); paintNow();
    }, (e) => { console.warn('실시간 배틀 목록 불러오기 실패', e); gUnsub = null; });
  }
  // 친구 결투 탭 맨 위 '지금 배틀 중' 카드 (띠를 닫아도 여기서 들어올 수 있어요)
  function nowBox() { const b = el('div', 'arlv-now'); b.id = 'arlvNow'; fillNow(b); return b; }
  function fillNow(b) {
    const G = playing(); b.hidden = !G.length; b.textContent = ''; if (!G.length) return;
    b.appendChild(el('h3', '', '👀 지금 실시간 배틀 중'));
    G.forEach((r) => {
      const w = el('div', 'arlv-now__r'), go = el('button', 'btn', '구경하기'); go.type = 'button'; go.addEventListener('click', () => watch(r));
      w.appendChild(K.faceEl({ ghost: true, u: userOf(r.a) }, 'arlv-now__f')); w.appendChild(el('b', '', nameOf(r.a))); w.appendChild(el('i', '', 'VS')); w.appendChild(el('b', '', nameOf(r.b))); w.appendChild(K.faceEl({ ghost: true, u: userOf(r.b) }, 'arlv-now__f')); w.appendChild(go); b.appendChild(w);
    });
  }
  function paintNow() { const b = $('arlvNow'); if (b) fillNow(b); }

  // ---------- 구경꾼과 응원 (두 사람 화면에서도 같이 써요) ----------
  // count(몇 명, 문서들), cheer(편, 이모지 번호, 누가), came(누가). 처음 받은 것은 지난 응원이라 띄우지 않아요
  function crowd(id, unsubs, count, cheer, came) {
    let base = null, docs = [], asked = false;
    const draw = () => { const L = docs.filter((v) => tms(v.w) && now() - tms(v.w) < SEE_MS); count(L.length, docs, L); };
    unsubs.push(col(WATCH).where('d', '==', id).onSnapshot(async (q) => {
      docs = q.docs.map((d) => d.data({ serverTimestamps: 'estimate' }));
      if (docs.some((v) => users && !users.has(v.u)) && !asked) { asked = true; await loadUsers(true); }   // 앱을 켠 뒤에 새로 온 친구 이름
      const nx = {};
      docs.forEach((v) => {
        const p = base && base[v.u], [n, i, sd] = String(v.y || '').split(':'); nx[v.u] = { n: +n || 0, w: !!v.w };
        if (!base || v.u === C.uid) return;
        if (v.w && !(p && p.w)) came(userOf(v.u));
        const k = Math.min(4, (+n || 0) - (p ? p.n : 0)); if (CHEER[+i]) for (let j = 0; j < k; j++) setTimeout(() => cheer(sd, +i, userOf(v.u)), j * 160);
      });
      base = nx; draw();
    }, (e) => console.warn('구경꾼 불러오기 실패', e)));
    const t = setInterval(draw, 5e3); unsubs.push(() => clearInterval(t));
  }
  function floatCheer(side, i, who) {
    const st = $('arbStage'); if (!st || st.querySelectorAll('.arlv-chr').length > 11) return;
    const d = el('div', `arlv-chr arlv-chr--${side}`, CHEER[i]); d.style.setProperty('--x', Math.round(Math.random() * 60 - 30) + 'px'); d.appendChild(el('small', '', who.nickname || '친구'));
    st.appendChild(d); setTimeout(() => d.remove(), 1700);
  }
  function seen(who) { const st = $('arbStage'); if (!st) return; const o = st.querySelector('.arlv-came'); if (o) o.remove(); const d = el('div', 'arlv-came', `👀 ${who.nickname || '친구'}님이 구경 왔어요`); st.appendChild(d); setTimeout(() => d.remove(), 2600); }

  // ---------- 구경 한 판 (한 번에 하나) ----------
  let W = null;
  const SD = { a: 'me', b: 'foe' };   // 왼쪽 = 신청한 사람
  function leaveW(gone) {   // gone: 화면을 나가는 중 (배틀 화면은 arena.js 가 치워요)
    if (!W) return;
    const w = W; W = null;
    w.unsubs.forEach((u) => { try { u(); } catch (e) { /* 무시 */ } });
    clearInterval(w.beat); clearInterval(w.tickT); clearTimeout(w.chT);
    if (w.made) col(WATCH).doc(w.id + '_' + C.uid).update({ t: TS(), w: null }).catch(() => null);
    if (w.load) w.load.remove();
    if (w.pv) w.pv.close();
    if (!gone) K.close();
    drawBar();
  }
  function putW(f) { const w = W; if (!w || !w.made) return; sentAt = Date.now(); w.lastPut = sentAt; col(WATCH).doc(w.id + '_' + C.uid).update(Object.assign({ t: TS() }, f)).catch((e) => console.warn('구경 쓰기 실패', e)); }
  async function watch(r) {
    if (!on()) { toast('로그인하면 구경할 수 있어요'); return; }
    if (S || opening || (K.inBattle() && !W)) return;
    leaveW(); if (!users) await loadUsers();
    if (S || W) return;
    K.close(); K.setTab('fr');
    const w = W = { id: r.id, a: r.a, b: r.b, unsubs: [], d: { a: null, b: null }, got: { a: 0, b: 0 }, done: { a: 0, b: 0 }, seen: { a: '', b: '' }, oy: { a: -1, b: -1 }, best: { a: 0, b: 0 }, q: [], at: Date.now(), my: { n: 0, a: 0, b: 0 }, sum: { a: 0, b: 0 }, feed: [], room: null };
    w.load = el('div', 'arlv-load', `${nameOf(r.a)} vs ${nameOf(r.b)} 배틀을 불러오는 중이에요...`); w.load.setAttribute('role', 'status'); document.body.appendChild(w.load);
    const er = (e) => console.warn('구경 구독 실패', e);
    record(r.b, r.a).then((x) => { w.rec = x; }).catch(() => null);
    ['a', 'b'].forEach((sd) => w.unsubs.push(col(SIDE).doc(r.id + '_' + sd).onSnapshot((x) => { if (W !== w) return; w.d[sd] = x.exists ? x.data() : null; take(sd); tickW(); }, er)));
    w.unsubs.push(col(COL).doc(r.id).onSnapshot((x) => { if (W !== w || !x.exists) return; w.room = x.data(); if (w.room.st !== 'p' && !w.endAt) w.endAt = Date.now(); tickW(); }, er));
    w.tickT = setInterval(tickW, 100);
    const ref = col(WATCH).doc(r.id + '_' + C.uid);
    try {
      const old = await ref.get(); if (W !== w) return;
      if (old.exists) { const v = old.data(); w.my = { n: +String(v.y || '').split(':')[0] || 0, a: v.ca || 0, b: v.cb || 0 }; sentAt = Date.now(); await ref.update({ t: TS(), w: TS() }); }
      else { sentAt = Date.now(); await ref.set({ d: r.id, u: C.uid, t: TS(), w: TS(), y: '', ca: 0, cb: 0 }); }
      if (W !== w) { ref.update({ t: TS(), w: null }).catch(() => null); return; }
      w.made = true;
      w.unsubs.push(ref.onSnapshot((x) => { if (W === w) { clockFrom(x); w.clock = w.clock || !x.metadata.hasPendingWrites; } }, er));
      crowd(r.id, w.unsubs, (n, docs, L) => { if (W !== w) return; w.sum = { a: 0, b: 0 }; docs.forEach((v) => { if (v.u !== C.uid) { w.sum.a += v.ca || 0; w.sum.b += v.cb || 0; } }); w.who = L; drawCrowd(); }, (sd, i, who) => { if (W === w && !w.over) floatCheer(SD[sd], i, who); }, (who) => { if (W === w && !w.over) seen(who); });
      w.beat = setInterval(() => putW({ w: TS() }), BEAT_WATCH);
    } catch (e) { console.warn('구경 자리 만들기 실패', e); w.clock = true; }   // 응원만 못 할 뿐 보는 건 돼요
  }
  // 새 소식 받기. 중간이 비었으면(40개 넘게 밀림) 지금 상태로 건너뛰어요
  function take(sd) {
    const w = W, o = w.d[sd]; if (!w.on || !o) return;
    (o.ev || []).forEach((e) => { const n = +String(e).split('|')[0]; if (n <= w.got[sd]) return; if (n > w.got[sd] + 1) w.skip = true; w.got[sd] = n; w.q.push([sd, n, e]); });
  }
  // 배틀 시작 시각 (서버). 아직 고르는 중이면 0
  const goOf = (w) => (isPick(w.d.a.q) ? plan(w.d.a, w.d.b, w.id).go : Math.max(tms(w.d.a.rd), tms(w.d.b.rd)) + LEAD_MS);
  function pickW() {   // 고르는 중이면 픽창을 그대로
    const w = W, p = plan(w.d.a, w.d.b, w.id);
    if (w.load) { w.load.remove(); w.load = null; }
    if (!w.pv) w.pv = window.AppArenaPick.open({ names: { L: nameOf(w.a), R: nameOf(w.b) }, me: false, onOut: () => leaveW() });
    w.pv.draw(pickView(p, 'a', { a: w.a, b: w.b }, w.d, isEq(w.d.a.q)));
  }
  function openW(mid) {   // 배틀 화면 열기. mid = 도중부터 (지금 상태로 바로)
    const w = W, A1 = w.d.a, B1 = w.d.b, go = goOf(w) - off, side = (sd) => ({ uid: w[sd], tm: teamOf(w.d[sd]), u: userOf(w[sd]) });
    w.q = []; w.skip = false; w.seen = { a: '', b: '' }; w.oy = { a: +String(A1.y).split(':')[0] || 0, b: +String(B1.y).split(':')[0] || 0 };
    ['a', 'b'].forEach((sd) => { w.got[sd] = w.done[sd] = mid ? w.d[sd].n || 0 : 0; });
    w.re = true;   // 다시 여는 거라 '나가기'가 아니에요
    const ok = K.watch({ id: w.id, goAt: mid ? Date.now() + 200 : go, eq: isEq(A1.q), a: side('a'), b: side('b'), mid, snaps: mid && A1.s && B1.s ? { me: A1.s, foe: B1.s } : null, end: mid ? endOf('a') || endOf('b') || go + 180e3 : 0,
      link: { quit: () => { if (W === w && !w.re) leaveW(true); }, build: buildW, result: resultW } });
    w.re = false; w.on = ok;
    if (w.load) { w.load.remove(); w.load = null; } if (w.pv) { w.pv.close(); w.pv = null; }
    if (!ok) { leaveW(); toast('배틀을 불러오지 못했어요'); return; }
    drawBar(); if (!mid) { take('a'); take('b'); }
  }
  // 그 사람 화면 기준으로 끝나는 시각 (이 기기 시계). 예전 앱이면 0
  function endOf(sd) { const o = w0(sd), l = +String((o && o.s) || '').split(':')[5]; return l >= 0 && tms(o.t) ? tms(o.t) - off + l * 100 : 0; }
  const w0 = (sd) => W && W.d[sd];
  function tickW() {
    const w = W; if (!w || w.over) return;
    const A1 = w.d.a, B1 = w.d.b;
    if (!w.on) {
      const late = Date.now() - w.at;
      if (w.endAt || (late > 8000 && !w.pv)) { const pk = w.pv; leaveW(); toast(w.endAt ? (pk ? '고르다가 취소된 배틀이에요' : '방금 끝난 배틀이에요') : '배틀을 불러오지 못했어요'); return; }
      if (A1 && B1 && w.clock && quiet() > DEAD_MS) { stopped(); return; }
      if (A1 && B1 && tms(A1.rd) && tms(B1.rd) && w.room && (w.clock || late > 2500)) { const go = goOf(w); if (isPick(A1.q) && (!go || go - now() > BUILD_MS)) pickW(); else openW(now() > go - 1200); }
      return;
    }
    if (w.skip || w.q.length > CATCH_UP) { if (!w.endAt) { openW(true); return; } }
    while (w.q.length && !K.busy()) {
      const [sd, n, e] = w.q.shift(); w.done[sd] = n;
      try { const t = K.play(e, SD[sd]); if (e.split('|')[1] === 'a') w.best[sd] = Math.max(w.best[sd], +e.split('|')[3] || 0); if (t) say(sd, t); } catch (x) { console.warn('구경 소식 처리 실패', x); }
    }
    // 체력 맞추기: 그 사람이 상대 공격을 (내가 튼 만큼) 다 받고 적은 값일 때만
    [['a', 'b'], ['b', 'a']].forEach(([sd, os]) => {
      const o = w.d[sd]; if (!o) return;
      if (o.s && !w.q.length && !w.endAt && o.s !== w.seen[sd] && (o.k || 0) >= w.done[os] && !K.busy()) { w.seen[sd] = o.s; K.apply(o.s, SD[sd]); const t = endOf(sd); if (t && sd === 'a') K.clock(t); }
      const [n, i] = String(o.y || '').split(':').map(Number); if (n > w.oy[sd]) { w.oy[sd] = n; if (EMO[i]) bubble(SD[sd], EMO[i]); }
    });
    drawW();
    if (w.endAt) {   // 끝: 남은 소식을 다 틀고, 진 쪽 끝 표시(e)가 오면 결과
      const wait = Date.now() - w.endAt, win = w.room.w, lose = win === 'a' ? 'b' : 'a', e = win === 'a' || win === 'b' ? (w.d[lose] || {}).e : '-';
      if (((w.q.length || K.busy() || !e) && wait < 4000)) return;
      w.over = true; clearInterval(w.tickT);
      const res = w.room.st === 'x' ? 'x' : win === 'a' ? 'w' : win === 'b' ? 'l' : 'd';
      K.end(res, { ko: e === 'k', oq: e === 'q', quit: e === 'q' }); return;
    }
    if (quiet() > DEAD_MS && Date.now() - (w.wake || w.at) > DEAD_MS) stopped();
  }
  const quiet = () => Math.min(...['a', 'b'].map((sd) => now() - tms((W.d[sd] || {}).t)));   // 두 사람 다 소식이 없는 시간
  function stopped() { dead[W.id] = 1; leaveW(); paintNow(); toast('두 사람 연결이 끊긴 배틀이에요'); }
  // ---------- 구경 화면: 판 자리에 응원 줄다리기 · 두 사람 기록 · 중계 · 응원 단추 ----------
  function buildW(stage, box) {
    const w = W, P = {}; w.P = P;
    ['a', 'b'].forEach((sd) => { const c = el('div', 'arlv-combo arlv-combo--' + SD[sd]); c.hidden = true; stage.appendChild(c); P['c' + sd] = c; });
    const p = el('div', 'arlv-w'), top = el('div', 'arlv-w__top'), live = el('span', 'arlv-w__live', 'LIVE'), tm = el('b', '', ''); P.eye = el('span', 'arlv-w__eye', '👀 1명'); tm.id = 'arbTime';
    top.appendChild(live); top.appendChild(P.eye); top.appendChild(el('small', '', '남은 시간')); top.appendChild(tm); p.appendChild(top);
    const tug = el('div', 'arlv-w__tug'); P.tug = el('i'); P.ta = el('b'); P.tb = el('b'); tug.appendChild(P.tug); tug.appendChild(P.ta); tug.appendChild(el('span', '', '응원')); tug.appendChild(P.tb); p.appendChild(tug);
    const two = el('div', 'arlv-w__two');
    ['a', 'b'].forEach((sd) => {
      const c = el('div', 'arlv-w__side arlv-w__side--' + sd), h = el('p'); h.appendChild(el('b', '', nameOf(w[sd]))); c.appendChild(h);
      const st = el('div', 'arlv-w__st'); [['s', '푼 퍼즐'], ['m', '최고 콤보']].forEach(([k, t]) => { const x = el('span'); x.appendChild(el('small', '', t)); P[k + sd] = x.appendChild(el('b', '', '0')); st.appendChild(x); }); c.appendChild(st);
      const g = el('div', 'arlv-w__ch'); CHEER.forEach((e, i) => { const x = el('button', '', e); x.type = 'button'; x.setAttribute('aria-label', `${nameOf(w[sd])} 응원 ${e}`); x.addEventListener('click', () => cheer(sd, i)); g.appendChild(x); }); c.appendChild(g);
      two.appendChild(c);
    });
    p.appendChild(two);
    P.feed = el('div', 'arlv-w__feed'); P.feed.setAttribute('aria-label', '중계'); p.appendChild(P.feed);
    const out = el('button', 'btn btn--sub arlv-w__out', '구경 그만하기'); out.type = 'button'; out.addEventListener('click', () => leaveW()); p.appendChild(out);
    box.appendChild(p);
    if (!w.feed.length) w.feed = [['', '배틀을 구경해요. 응원하면 두 사람 화면에도 보여요!']];
    drawFeed(); drawCrowd();
  }
  function say(sd, t) { W.feed.push([sd, t]); if (W.feed.length > 12) W.feed.shift(); drawFeed(true); }
  function drawFeed(fresh) {
    const w = W, f = w && w.P && w.P.feed; if (!f) return; f.textContent = '';
    w.feed.slice().reverse().forEach(([sd, t], i) => { const x = el('p', (sd ? 'arlv-w__f--' + sd : '') + (fresh && !i ? ' new' : '')); if (sd) x.appendChild(el('b', '', nameOf(w[sd]))); x.appendChild(el('span', '', t)); f.appendChild(x); });
  }
  const total = () => ({ a: W.sum.a + W.my.a, b: W.sum.b + W.my.b });
  function drawCrowd() {
    const w = W, P = w && w.P; if (!P) return; const t = total(), n = Math.max(1, (w.who || []).length), names = (w.who || []).filter((v) => v.u !== C.uid).map((v) => nameOf(v.u));
    P.eye.textContent = `👀 ${n}명` + (names.length ? ` · ${names.slice(0, 2).join(', ')}${names.length > 2 ? ' 외' : ''}` : '');
    P.ta.textContent = t.a; P.tb.textContent = t.b; P.tug.style.width = (t.a + t.b ? 12 + 76 * t.a / (t.a + t.b) : 50) + '%';
  }
  function drawW() {
    const P = W.P, b = K.state(); if (!P || !b) return;
    [['a', b.solved, b.combo], ['b', b.live.solved, b.live.combo]].forEach(([sd, s, c]) => { W.best[sd] = Math.max(W.best[sd], c); const k = `${s}:${W.best[sd]}:${c}`; if (P['k' + sd] === k) return; P['k' + sd] = k; P['s' + sd].textContent = s + '개'; P['m' + sd].textContent = '×' + W.best[sd]; P['c' + sd].hidden = c < 2; P['c' + sd].textContent = c + '콤보!'; });
    if (!K.busy()) K.time();
  }
  function cheer(sd, i) {   // 누르는 대로 내 화면에 바로, 서버에는 묶어서
    const w = W; if (!w || w.over || !w.made) return;
    w.my.n++; w.my[sd]++; w.last = `${w.my.n}:${i}:${sd}`; floatCheer(SD[sd], i, userOf(C.uid)); sfx('tok', 3 + i); drawCrowd();
    if (!w.chT) w.chT = setTimeout(() => { w.chT = 0; if (W === w) putW({ y: w.last, ca: w.my.a, cb: w.my.b, w: TS() }); }, Math.max(60, CHEER_MS - (Date.now() - (w.lastPut || 0))));
  }
  function resultW(box, b, res, o) {
    const w = W; if (!w || !box || box.hidden) return;
    const MS = window.AppMonster, win = res === 'w' ? 'a' : res === 'l' ? 'b' : '', r = el('div', 'arres arres--win'), card = el('div', 'arres__card'), rib = el('div', 'arres__rib'), t = total();
    rib.appendChild(el('small', '', win ? 'WINNER' : res === 'd' ? 'DRAW' : 'NO GAME')); rib.appendChild(el('b', '', win ? nameOf(w[win]) + ' 승리!' : res === 'd' ? '비겼어요!' : '무효')); card.appendChild(rib);
    const ped = el('div', 'arres__ped'); [['me', 'a'], ['foe', 'b']].forEach(([s, sd]) => { const big = win === sd, x = el('div', win && !big ? 'arres__loser' : 'arres__hero' + (s === 'foe' && win ? ' arres__hero--foe' : '')); x.appendChild(MS.sprite(b[s].m, b[s].stage, !win ? 0.95 : big ? 1.3 : 0.7, big ? 'happy' : 'idle')); ped.appendChild(x); }); card.appendChild(ped);
    const lose = win === 'a' ? 'b' : 'a', q = el('div', 'arres__quote'), qb = el('div', 'arres__qb'); q.appendChild(K.faceEl(b[SD[win || 'a']].bot, 'arres__face'));
    qb.appendChild(el('small', '', `${nameOf(w.a)} vs ${nameOf(w.b)}`)); qb.appendChild(el('p', '', !win ? (res === 'd' ? '끝까지 똑같았어요!' : '연결이 끊겨서 이번 판은 없던 걸로 했어요.') : o.oq ? `${nameOf(w[lose])}님이 포기했어요.` : o.ko ? `${nameOf(w[lose])}님의 몬스터를 모두 쓰러뜨렸어요!` : '남은 체력이 더 많아서 이겼어요!')); q.appendChild(qb); card.appendChild(q);
    const ch = el('div', 'arres__chips'); [['푼 퍼즐', `${b.solved} : ${b.live.solved}`], ['최고 콤보', `${w.best.a} : ${w.best.b}`], ['남은 체력', `${K.pct(b, 'me')}% : ${K.pct(b, 'foe')}%`], ['받은 응원', `${t.a} : ${t.b}`]].forEach(([k, v]) => { const c = el('div', 'arres__chip'); c.appendChild(el('small', '', k)); c.appendChild(el('b', '', v)); ch.appendChild(c); }); card.appendChild(ch);
    if (w.rec) { const x = Object.assign({}, w.rec); if (win === 'a') x.w++; else if (win) x.l++; else if (res === 'd') x.d++; const rw = el('div', 'arres__rw arlv-rec'); rw.appendChild(el('b', '', `${x.w} : ${x.l}`)); rw.appendChild(el('small', '', `${nameOf(w.a)} : ${nameOf(w.b)} 맞대결 기록`)); card.appendChild(rw); }
    const bt = el('div', 'arres__btns'), nx = el('button', 'btn arlv-next', ''), out = el('button', 'btn btn--sub', '나가기'); nx.type = out.type = 'button'; nx.dataset.pair = [w.a, w.b].sort().join(); nx.dataset.id = w.id;
    nx.addEventListener('click', () => { const g = nextOf(nx); if (g) watch(g); }); out.addEventListener('click', () => leaveW()); bt.appendChild(nx); bt.appendChild(out); card.appendChild(bt);
    r.appendChild(card); box.appendChild(r); paint();
  }
  const nextOf = (b) => playing().find((g) => g.id !== b.dataset.id && [g.a, g.b].sort().join() === b.dataset.pair);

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
    document.querySelectorAll('.arfr__live').forEach(paintOne);   // [data-live] 로 찾으면 안 돼요: 둘이서 한 판 화면(#screen-coopplay)도 data-live 를 써서 화면이 통째로 지워졌어요
    document.querySelectorAll('.arlv-again').forEach((b) => { const inv = invites.some((x) => x.a === b.dataset.op && fresh(x)); b.textContent = inv ? '⚡ 친구가 기다려요!' : '한 판 더'; b.classList.toggle('on', inv); });
    document.querySelectorAll('.arlv-next').forEach((b) => { const g = nextOf(b); b.disabled = !g; b.textContent = g ? '👀 다음 판 구경' : '다음 판 기다리는 중'; b.classList.toggle('on', !!g); });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (S) S.hid = Date.now(); if (W) W.hid = Date.now(); return; }
    if (W) { if (W.hid && Date.now() - W.hid > 3000 && !W.over) W.skip = true; W.hid = 0; W.wake = Date.now(); putW({ w: TS() }); tickW(); }
    if (!S) { drawBar(); return; }
    const away = S.hid ? Date.now() - S.hid : 0; S.hid = 0; S.wake = Date.now();
    if (S.phase === 'lobby') { if (away > HERE_MS && S.want) { S.want = false; put({ w: TS(), rd: null }); } else put({ w: TS() }); } else if (S.phase === 'pick') put({ w: TS() }); else send(0);
    tick();
  });
  setInterval(() => { if (!document.hidden && (invites.length || games.length)) { drawBar(); paint(); if ($('arlvNow') && $('arlvNow').querySelectorAll('.arlv-now__r').length !== playing().length) paintNow(); } }, 10e3);
  const boot = () => { listen(); seek(); };
  window.addEventListener('cloud:ready', boot);
  if (window.AppAuth) window.AppAuth.onChange(() => setTimeout(boot, 0));
  boot();

  // covered: 뒤로 가기·화면 끝 밀기를 막을 때인지 (대기실이거나 실시간 배틀 중)
  window.AppArenaLive = { button, challenge, nowBox, covered: () => (S ? S.phase : ''), _debug: { get S() { return S; }, get invites() { return invites; }, get W() { return W; }, get games() { return games; }, now } };
})();
