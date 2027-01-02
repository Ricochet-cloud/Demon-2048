// 창 던지기 친구와 실시간 (1/2 사용자 "둘 다 접속해서 실시간") — 신청·대기실·30초 2048·중계·결과. 던지기 계산과 그림은 spear.js
// 친선전이라 점수·골드는 없고 맞대결 기록만 남아요. 틀은 실시간 몬스터 배틀(arena-live.js)과 같아요
// - 방: game2048_spear/{판} { a 신청한 사람, b 받은 사람, at 서버 시각, st: 'p' 기다림·하는 중 | 'e' 끝 | 'x' 취소·무효, w: 'a'|'b' }. 끝난 방이 곧 맞대결 기록. 한 판 더는 번호만 +1
// - 중계: game2048_spear_side/{판}_{a|b} — 각자 자기 문서만 써요 (규칙)
//   { d 판, sd, u, t 마지막으로 쓴 서버 시각, w 있음(나가면 null), rd 준비 누른 서버 시각, tm 선수 '번호:단계:계산 버전', y 한마디·이모지 '번호:자리',
//     mt 30초 2048 최고 타일(하는 중), mf 30초 2048 결과 '타일:점수', sp 고른 창 t|h|c (이긴 사람만), ev 내가 던진 창 글 차례대로, am 겨누는 모습 '차례:각도:힘', e 'q' 포기 | 'x' 무효 }
// - 30초 2048 시작 = 둘의 rd 중 늦은 쪽 + 4초. 이긴 사람(큰 타일 → 점수 → 판 이름으로 정한 동전)이 먼저 던지고 창을 골라요
// - 맞고 안 맞고는 두 폰이 같은 창 글(ev)로 똑같이 계산해요 (spear.js 맨 위 설명). 그래서 체력은 주고받지 않아요
(() => {
  'use strict';
  const COL = 'game2048_spear', SIDE = 'game2048_spear_side';
  const LOBBY_MS = 5 * 60e3, HERE_MS = 20e3, LEAD_MS = 4000, MINI_MS = 30e3, PICK_MS = 10e3, BEAT = 5e3, LOST_MS = 9e3, VOID_MS = 25e3, TURN_VOID_MS = 50e3, AIM_GAP = 300, TOP_GAP = 600;
  const QUIET = ['game', 'coopplay', 'pyrplay', 'tourney', 'login', ''];   // 신청 띠를 안 띄우는 화면
  const SAYS = [['덤벼!', '덤벼!!'], ['간다', '머리 조심해라'], ['살살~', '살살 해 줘…'], ['파이팅', '좋은 승부 하자!']], EMO = ['😆', '😱', '🔥', '👍'];
  const C = window.AppCloud, SP = window.AppSpear, MS = window.AppMonster;
  if (!C || !SP || !MS) return;
  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const btn = (c, t, f) => { const b = el('button', c, t); b.type = 'button'; b.addEventListener('click', f); return b; };
  const on = () => !!(C.enabled && C.loaded && C.uid && window.firebase && firebase.firestore) && !(window.AppAdmin && window.AppAdmin.flag && window.AppAdmin.flag('spear') === false);
  const col = (c) => firebase.firestore().collection(c), TS = () => firebase.firestore.FieldValue.serverTimestamp(), tms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);
  const sfx = (n, v) => { if (window.AppSound) window.AppSound.play(n, v); };
  const toast = (m) => { const t = $('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3400); };
  const screen = () => { const s = document.querySelector('.screen.active'); return (s && s.dataset.screen) || ''; };
  const night = () => { const h = new Date(Date.now() + 9 * 3600e3).getUTCHours(); return h >= 23 || h < 8; };   // 서버 함수가 알림을 안 보내는 시간
  const hash = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
  const warn = (t) => (e) => console.warn('창 던지기 ' + t, e);

  let users = null;
  async function loadUsers(force) { try { users = new Map((await C.loadAll(force)).map((u) => [u.uid, u])); } catch (e) { users = users || new Map(); } }
  const userOf = (uid) => (users && users.get(uid)) || { uid }, nameOf = (uid) => userOf(uid).nickname || '친구';

  // ---------- 시계: 서버 시각 ≈ 이 기기 시각 + off ----------
  let off = 0, offRtt = Infinity, sentAt = 0;
  const now = () => Date.now() + off;
  function clockFrom(x) {
    if (!x.exists || x.metadata.hasPendingWrites || !sentAt) return;
    const t = tms(x.data().t), got = Date.now(), sa = sentAt, rtt = got - sa; sentAt = 0;
    if (!t || rtt < 0 || rtt > 10e3 || rtt >= offRtt) return; off = t - (sa + got) / 2; offRtt = rtt;
  }

  // ---------- 맞대결 기록: 친구 uid → { w, l } ----------
  async function records() {
    const r = {}, me = C.uid, add = (q, mine, other) => q.docs.forEach((d) => { const v = d.data(); if (v.st !== 'e') return; const x = r[v[other]] || (r[v[other]] = { w: 0, l: 0 }); if (v.w === mine) x.w++; else x.l++; });
    const [x, y] = await Promise.all([col(COL).where('a', '==', me).get(), col(COL).where('b', '==', me).get()]); add(x, 'a', 'b'); add(y, 'b', 'a'); return r;
  }
  const recText = (r) => (r && r.w + r.l ? `맞대결 ${r.w}승 ${r.l}패` : '첫 맞대결!');

  // ============ 한 판의 연결 (한 번에 하나) ============
  let S = null, last = null, opening = false;
  function put(f) {
    if (!S || !S.made) return Promise.resolve();
    sentAt = Date.now(); return col(SIDE).doc(S.id + '_' + S.sd).update(Object.assign({ t: TS(), w: TS() }, f)).catch(warn('쓰기 실패'));
  }
  const roomEnd = (s, f) => col(COL).doc(s.id).update(f).catch(() => null);   // 상대가 먼저 적었으면 규칙이 막아요 (그걸로 충분해요)
  function drop() { const s = S; S = null; if (!s) return; s.unsubs.forEach((u) => { try { u(); } catch (e) { /* 무시 */ } }); clearInterval(s.beat); clearInterval(s.tickT); clearTimeout(s.amT); clearTimeout(s.mtT); const r = $('spReact'); if (r) r.textContent = ''; }
  const other = (sd) => (sd === 'a' ? 'b' : 'a');

  function canStart() { if (!on()) { toast('로그인하면 할 수 있어요'); return false; } return !S && !opening; }
  async function challenge(op) {
    if (!canStart()) return; const inv = invites.find((x) => x.a === op && fresh(x)); if (inv) { join(inv); return; }   // 친구가 먼저 신청했으면 그 방으로
    await openRoom({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + '-1', a: C.uid, b: op }, true);
  }
  const join = (r) => (canStart() ? openRoom(r, false) : null);
  async function rematch(prev) {   // 번호만 올린 방. 상대가 먼저 만들었으면 그 방으로
    if (!canStart()) return; const m = /^(.+)-(\d+)$/.exec(prev.id), id = `${m[1]}-${+m[2] + 1}`; let r = invites.find((x) => x.id === id);
    if (!r) { try { const d = await col(COL).doc(id).get(); if (d.exists && d.data().st === 'p') r = Object.assign({ id }, d.data()); else if (d.exists) { challenge(prev.op); return; } } catch (e) { /* 새로 만들어 봐요 */ } }
    if (r) join(r); else openRoom({ id, a: C.uid, b: prev.op }, true);
  }
  async function openRoom(r, make) {
    opening = true; if (!users) await loadUsers(); if (!users.has(r.a === C.uid ? r.b : r.a)) await loadUsers(true);
    const sd = r.a === C.uid ? 'a' : 'b', op = r[other(sd)], s = S = { id: r.id, sd, op, unsubs: [], phase: 'lobby', at: Date.now(), wake: Date.now(), me: null, opp: null, want: false, y: 0, oppY: -1, ev: [], seenOpp: false, rec: null }; opening = false;
    SP.menu(); showLobby(); drawBar();
    s.recP = records().then((x) => { s.rec = x[op] || { w: 0, l: 0 }; if (S === s && L) L.rec.textContent = recText(s.rec); }).catch(() => null);
    try {
      if (make) {
        try { await col(COL).doc(r.id).set({ a: r.a, b: r.b, at: TS(), st: 'p', w: '' }); }
        catch (e) {   // 한 판 더를 둘이 동시에 눌렀을 때: 먼저 생긴 방으로
          const d = await col(COL).doc(r.id).get(); if (!d.exists || d.data().st !== 'p' || d.data().b !== C.uid) throw e;
          if (S === s) { drop(); hideLobby(); await openRoom(Object.assign({ id: r.id }, d.data()), false); } return;
        }
      }
      if (S !== s) { if (make) roomEnd(r, { st: 'x' }); return; }
      sentAt = Date.now(); await col(SIDE).doc(r.id + '_' + sd).set({ d: r.id, sd, u: C.uid, t: TS(), w: TS(), rd: null, tm: tmOf(SP.me), y: '', mt: 0, mf: '', sp: '', ev: [], am: '', e: '' });
    } catch (e) { warn('방 열기 실패')(e); if (S === s) { drop(); hideLobby(); toast('방을 열지 못했어요. 인터넷 연결이나 보안 규칙을 확인해 주세요.'); } return; }
    if (S !== s) return; s.made = true;
    const er = warn('구독 실패');
    s.unsubs.push(col(SIDE).doc(r.id + '_' + sd).onSnapshot((x) => { if (S !== s) return; clockFrom(x); s.me = x.exists ? x.data() : null; tick(); }, er));
    s.unsubs.push(col(SIDE).doc(r.id + '_' + other(sd)).onSnapshot((x) => { if (S !== s) return; s.opp = x.exists ? x.data() : null; tick(); }, er));
    s.unsubs.push(col(COL).doc(r.id).onSnapshot((x) => { if (S !== s || !x.exists) return; s.room = x.data(); if (s.room.st !== 'p' && !s.roomAt) s.roomAt = Date.now(); if (s.phase === 'lobby' && s.room.st !== 'p') { const seen = s.seenOpp; closeLobby(true); toast(seen ? `${nameOf(op)}님이 대기실을 나갔어요` : `${nameOf(op)}님이 지금은 어렵대요`); } else tick(); }, er));
    s.beat = setInterval(() => put({}), BEAT); s.tickT = setInterval(tick, 250);
  }
  const VER = '2';   // 던지기 계산이 바뀌면 올려요. 앱 버전이 다르면 두 화면의 결과가 달라지니 시작하지 않아요
  const tmOf = (p) => p.m.id + ':' + p.stage + ':' + VER, oldApp = (o) => !!o && String(o.tm).split(':')[2] !== VER;
  const readTm = (t) => { const [id, st] = String(t || '').split(':'), m = MS.monOf(id); return m && m.art ? { m, stage: Math.max(1, Math.min(3, +st || 1)) } : { m: MS.monOf('acorn'), stage: 1 }; };

  // ============ 대기실 ============
  let L = null;
  const here = (o) => !!(o && tms(o.w) && now() - tms(o.w) < HERE_MS);
  const goAt = () => { const a = S.me, b = S.opp, x = a && tms(a.rd), y = b && tms(b.rd); return S.want && x && y && here(b) && !oldApp(b) ? Math.max(x, y) + LEAD_MS : 0; };
  function showLobby() {
    hideLobby(); const s = S, box = el('div', 'rtlobby sp-lob'); box.id = 'spLobby'; box.dataset.me = 'here'; box.dataset.opp = 'away';
    const bg = el('div', 'rtl__bg'); bg.setAttribute('aria-hidden', 'true'); ['rtl__half rtl__half--a', 'rtl__half rtl__half--b', 'rtl__seam'].forEach((c) => bg.appendChild(el('i', c))); box.appendChild(bg);
    const head = el('div', 'rtl__head'); head.appendChild(el('b', '', '창 던지기 대결')); head.appendChild(el('small', '', '30초 2048로 먼저 던질 사람을 정해요')); box.appendChild(head);
    const ar = el('div', 'rtl__arena'), ta = el('div', 'rtl__team rtl__team--a'), tb = el('div', 'rtl__team rtl__team--b'), vs = el('div', 'rtl__vs'); vs.setAttribute('aria-hidden', 'true'); vs.appendChild(el('b', '', 'V')); vs.appendChild(el('b', '', 'S'));
    const me = window.AppLobbyCard(userOf(C.uid), '나'), opp = window.AppLobbyCard(userOf(s.op), '상대'); ta.appendChild(me.el); tb.appendChild(opp.el); ar.appendChild(ta); ar.appendChild(vs); ar.appendChild(tb); box.appendChild(ar);
    const tug = el('div', 'rtl__tug'), rec = el('span', '', '맞대결 기록 불러오는 중'); tug.appendChild(el('i')); tug.appendChild(rec); box.appendChild(tug);
    const mine = el('div', 'sp-lob__me'); mine.appendChild(el('p', '', '내 선수 (누가 나가도 맞는 크기와 체력은 똑같아요)')); mine.appendChild(SP.strip((p) => { if (S !== s) return; me.mon(p.m, p.stage); s.want = false; put({ tm: tmOf(p), rd: null }); tick(); })); box.appendChild(mine);
    const foot = el('div', 'rtl__foot'), ctl = el('div', 'rtl__ctl'), msg = el('p', 'rtlobby__msg', '대기실에 들어가는 중이에요...'), says = el('div', 'rtl__says'); msg.setAttribute('role', 'status');
    SAYS.forEach(([b, t], i) => says.appendChild(btn('rtl__say', b, () => { if (S !== s || !s.made || Date.now() - (s.sayAt || 0) < 700) return; s.sayAt = Date.now(); put({ y: `${++s.y}:${i}` }); me.say(t); sfx('tok', 4); })));
    const btns = el('div', 'rtlobby__btns'), rd = btn('btn sp-ready', '준비 완료', () => { if (S !== s || !s.made || s.phase !== 'lobby') return; s.want = !s.want; put(s.want ? { rd: TS(), tm: tmOf(SP.me) } : { rd: null }); if (s.want) sfx('pound', 3); tick(); }); rd.disabled = true;
    btns.appendChild(rd); btns.appendChild(btn('btn btn--sub', '나가기', () => closeLobby()));
    const fuse = el('div', 'rtl__fuse'); fuse.setAttribute('aria-hidden', 'true'); fuse.appendChild(el('i')); const left = el('small', 'rtlobby__left');
    [msg, says, btns, fuse, left].forEach((x) => ctl.appendChild(x)); foot.appendChild(ctl); box.appendChild(foot);
    me.set('here', '대기실에 있어요'); opp.set('away', '아직 안 왔어요'); me.mon(SP.me.m, SP.me.stage); opp.mon(null); document.body.appendChild(box); L = { box, me, opp, rec, msg, rd, fuse, left, tm: '' };
  }
  function hideLobby() { if (L) { L.box.remove(); L = null; } }
  function closeLobby(byOther) { if (S && S.phase === 'lobby') { if (!byOther) { put({ w: null, rd: null }); roomEnd(S, { st: 'x' }); } drop(); } hideLobby(); drawBar(); }
  function drawLobby() {
    const s = S, o = s.opp, oh = here(o), left = LOBBY_MS - (Date.now() - s.at), go = goAt(), nm = nameOf(s.op);
    if (go && go - now() < LEAD_MS - 400) { beginMini(go); return; }
    if (left <= 0) { closeLobby(); toast('시간이 지나서 대기실을 닫았어요'); return; }
    const ok = oh && !!tms(o.rd), sm = s.want ? 'ok' : 'here', so = ok ? 'ok' : oh ? 'here' : 'away';
    if (so !== L.box.dataset.opp) { if (L.box.dataset.opp === 'away') sfx('smash'); else if (so === 'ok') sfx('pound', 3); } if (oh) s.seenOpp = true;
    L.box.dataset.me = sm; L.box.dataset.opp = so; L.me.set(sm, sm === 'ok' ? '준비 완료!' : '대기실에 있어요'); L.opp.set(so, so === 'ok' ? '준비 완료!' : so === 'here' ? '대기실에 있어요' : '아직 안 왔어요');
    if (oh && o.tm !== L.tm) { L.tm = o.tm; const p = readTm(o.tm); L.opp.mon(p.m, p.stage); }
    if (o) { const [n, i] = String(o.y || '0:0').split(':').map(Number); if (s.oppY >= 0 && n > s.oppY && SAYS[i]) { L.opp.say(SAYS[i][1]); sfx('tok', 4); } s.oppY = n; }
    const old = oh && oldApp(o); if (old && s.want) { s.want = false; put({ rd: null }); } L.rd.disabled = !s.made || old; L.rd.textContent = s.want ? '준비 취소' : '준비 완료'; L.rd.classList.toggle('btn--sub', s.want);
    const m = !s.made ? '대기실에 들어가는 중이에요...' : old ? `${nm}님과 앱 버전이 달라요. 둘 다 앱을 완전히 닫았다가 다시 켜 주세요.` : !oh ? (s.seenOpp ? `${nm}님을 기다리는 중이에요.` : night() ? `밤이라 폰 알림은 안 가요. ${nm}님이 앱을 켜면 신청이 보여요.` : `${nm}님에게 알림을 보냈어요. 들어오면 같이 준비를 눌러요.`) : s.want ? (ok ? '곧 시작해요!' : `${nm}님이 준비를 누르면 바로 시작해요.`) : ok ? `${nm}님은 준비됐어요! 준비를 누르면 시작해요.` : '둘 다 준비하면 바로 시작해요.';
    if (L.msg.textContent !== m) L.msg.textContent = m; const sec = Math.ceil(left / 1000); L.left.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} 뒤에 대기실이 닫혀요`; L.fuse.firstChild.style.width = (left / LOBBY_MS * 100) + '%'; L.fuse.classList.toggle('low', sec <= 60);
  }

  // ============ 30초 2048 → 창 고르기 → 경기 ============
  function beginMini(go) {
    const s = S; Object.assign(s, { phase: 'mini', go, wake: Date.now(), meP: readTm(s.me.tm), foeP: readTm(s.opp.tm) }); hideLobby();
    SP.mini({ me: s.meP, foe: s.foeP, goAt: go - off, foeName: nameOf(s.op), foeTop: () => (s.opp && s.opp.mt) || 2, quit,
      onTop: (x) => { if (S !== s) return; s.top = x; if (!s.mtT) s.mtT = setTimeout(() => { s.mtT = 0; if (S === s && s.phase === 'mini' && !s.mf) put({ mt: s.top }); }, TOP_GAP); },
      done: (t, p) => { if (S !== s) return; s.mf = `${t}:${p}`; put({ mt: t, mf: s.mf }); tick(); } });
  }
  function afterMini() {
    const s = S; if (!s.mf || !s.opp || !s.opp.mf) return; const [a, x] = s.mf.split(':').map(Number), [b, y] = s.opp.mf.split(':').map(Number);
    const win = a !== b ? a > b : x !== y ? x > y : (hash(s.id + '#coin') % 2 ? 'a' : 'b') === s.sd; Object.assign(s, { phase: 'gift', win, giftAt: Date.now() });
    SP.gift({ me: a, foe: b, win, wait: true, tie: a === b, quit, pick: (k) => pick(s, k) });
  }
  function pick(s, k) { if (S !== s || s.phase !== 'gift' || !s.win || s.sp) return; s.sp = k; put({ sp: k }); beginPlay(); }
  function beginPlay() {
    const s = S, k = s.win ? s.sp : s.opp.sp; s.phase = 'play'; s.wake = Date.now();
    SP.begin({ me: s.meP, foe: s.foeP, names: [nameOf(C.uid), nameOf(s.op)], first: s.win ? 0 : 1, sp: s.win ? [k, ''] : ['', k], place: hash(s.id) % 2 ? 'dusk' : 'snow', seed: s.id, mir: s.sd === 'a' ? 1 : -1,
      live: { sent(ev) { if (S !== s) return; s.ev.push(ev); put({ ev: s.ev }); }, aim(ang, pow) { if (S !== s) return; s.am = `${SP.turnNo().i}:${ang}:${pow}`; if (!s.amT) s.amT = setTimeout(() => { s.amT = 0; if (S === s && SP.turnNo().mine) put({ am: s.am }); }, AIM_GAP); }, end: (i) => { if (S === s) over(i ? 'l' : 'w'); }, quit, card } });
    const r = $('spReact'), list = el('div'); list.hidden = true; let at = 0; r.textContent = ''; const b = btn('', '😊', () => { list.hidden = !list.hidden; b.setAttribute('aria-expanded', String(!list.hidden)); }); b.setAttribute('aria-label', '이모지 보내기'); r.appendChild(b);
    EMO.forEach((x, i) => { const y = btn('', x, () => { list.hidden = true; if (S !== s || Date.now() - at < 1500) return; at = Date.now(); put({ y: `${++s.y}:${i}` }); SP.emo(0, x); sfx('tok', 4); }); y.setAttribute('aria-label', x + ' 보내기'); list.appendChild(y); }); r.appendChild(list);
  }
  function tick() {
    const s = S; if (!s || !s.made) return; if (s.phase === 'lobby') { if (L) drawLobby(); return; }
    const o = s.opp; if (!o) return;
    if (o.e === 'q') { const pl = s.phase === 'play'; over('w'); SP.stop('승리', pl ? '상대가 경기를 포기했어요' : '상대가 나가서 이겼어요'); return; }
    if (o.e === 'x' || (s.room && s.room.st === 'x')) { voided(); return; }
    const quiet = Math.min(now() - tms(o.t), Date.now() - s.wake); if (quiet > VOID_MS) { put({ e: 'x' }); voided(); return; }
    if (s.phase === 'mini') { afterMini(); if (s.phase === 'mini' && s.mf && now() - s.go > MINI_MS + 20e3) { put({ e: 'x' }); voided(); } return; }
    if (s.phase === 'gift') { if (s.win && Date.now() - s.giftAt > PICK_MS) pick(s, 't'); else if (!s.win && /^[thc]$/.test(o.sp)) beginPlay(); else if (!s.win && Date.now() - s.giftAt > PICK_MS + 20e3) { put({ e: 'x' }); voided(); } return; }
    (o.ev || []).forEach(SP.remote); const q = SP.turnNo(), [i, a, p] = String(o.am || '').split(':').map(Number); if (o.am && i === q.i) SP.remoteAim(a, p / 100);
    const [n, e] = String(o.y || '').split(':').map(Number); if (n > s.oppY) { s.oppY = n; if (EMO[e]) { SP.emo(1, EMO[e]); sfx('tok', 2); } }
    if (q.wait) SP.hint(quiet > LOST_MS ? '상대 연결이 끊겼어요…' : '상대가 겨누고 있어요');
    if (q.wait && Math.min(q.ms, Date.now() - s.wake) > TURN_VOID_MS) { put({ e: 'x' }); voided(); return; }
    if (s.room && s.room.st === 'e' && Date.now() - s.roomAt > 12e3) { const w = s.room.w === s.sd; over(w ? 'w' : 'l'); SP.stop(w ? '승리' : '아깝게 졌어요', '상대 화면에서 먼저 끝났어요'); }
  }
  function over(res) {
    const s = S; if (!s) return; if (res !== 'x') roomEnd(s, { st: 'e', w: res === 'w' ? s.sd : other(s.sd) }); else roomEnd(s, { st: 'x' });
    last = { id: s.id, op: s.op, res, rec: Promise.resolve(s.recP).then(() => { const r = Object.assign({}, s.rec || { w: 0, l: 0 }); if (res === 'w') r.w++; if (res === 'l') r.l++; return s.rec ? r : null; }) }; drop();
  }
  function voided() { const nm = nameOf(S.op); over('x'); SP.stop('무효', `${nm}님 연결이 끊겨서 없던 걸로 했어요`); }
  function quit() { if (!S || S.phase === 'lobby') return; put({ e: 'q' }); over('l'); SP.stop('포기했어요', '이번 판은 진 걸로 남아요'); }
  function card(box) {   // 결과 창 아래쪽 (spear.js result)
    const l = last; if (!l) return; const r = el('p', '', ''); box.appendChild(r); l.rec.then((x) => { r.textContent = l.res === 'x' ? '무효 판은 기록에 안 남아요' : x ? recText(x) : ''; });
    const again = btn('go sp-again', '한 판 더', () => { again.disabled = true; Promise.resolve(rematch(l)).finally(() => { again.disabled = false; }); }); again.dataset.op = l.op; box.appendChild(again); box.appendChild(btn('', '처음으로', () => SP.menu())); paint();
  }

  // ============ 받은 신청 ============
  let invites = [], iUnsub = null, iUid = '', hush = {}, pend = null;
  const fresh = (r) => !r.atMs || now() - r.atMs < LOBBY_MS;
  function listen() {
    if (!on()) { if (iUnsub) iUnsub(); iUnsub = null; iUid = ''; invites = []; drawBar(); return; }
    if (iUnsub && iUid === C.uid) return; if (iUnsub) iUnsub(); iUid = C.uid;
    iUnsub = col(COL).where('b', '==', C.uid).where('st', '==', 'p').onSnapshot(async (q) => {
      invites = q.docs.map((d) => Object.assign({ id: d.id }, d.data(), { atMs: tms(d.data().at) })).sort((x, y) => y.atMs - x.atMs); if (invites.length && !users) await loadUsers(); changed();
    }, (e) => { warn('신청 불러오기 실패')(e); iUnsub = null; iUid = ''; });
  }
  const live = () => invites.filter((x) => fresh(x) && !hush[x.id] && !(S && S.id === x.id));
  const changed = () => { drawBar(); paint(); window.dispatchEvent(new Event('spear:change')); };
  function drawBar() {
    const s = screen(), old = document.querySelector('.rcbar--spear'), busy = S || opening || QUIET.includes(s) || (window.AppArenaLive && window.AppArenaLive.covered());
    const r = !busy && on() && live().find((x) => !document.querySelector(`.sp-again[data-op="${x.a}"]`)); if (!r) { if (old) old.remove(); return; } if (old && old.dataset.id === r.id) return; if (old) old.remove();
    const b = el('div', 'rcbar rcbar--spear'), im = el('img'), t = el('div', 'rc__t'); b.dataset.id = r.id; b.setAttribute('role', 'status'); im.src = './images/sp-icon.svg'; im.alt = ''; b.appendChild(im);
    t.appendChild(el('b', '', `${nameOf(r.a)}님의 도전!`)); t.appendChild(el('small', '', '창 던지기 실시간 대결')); b.appendChild(t); b.appendChild(btn('btn rc__go', '받기', () => accept(r)));
    const x = btn('rc__x', '✕', () => { hush[r.id] = 1; roomEnd(r, { st: 'x' }); changed(); }); x.setAttribute('aria-label', '거절'); b.appendChild(x); document.body.appendChild(b); if (!document.hidden) sfx('bell');
  }
  function accept(r) { if (screen() === 'spear') { join(r); drawBar(); return; } pend = r; location.hash = '#spear'; }
  window.addEventListener('screenchange', (e) => {
    if (e.detail !== 'spear' && S) { if (S.phase === 'lobby') closeLobby(); else { put({ e: 'q' }); over('l'); } }
    setTimeout(() => { if (pend && e.detail === 'spear') { const r = pend; pend = null; join(r); } drawBar(); }, 0);
  });
  // ---------- 친구 목록 ----------
  async function list(box, ctx) {
    box.appendChild(el('p', '', '친구를 불러오는 중이에요...')); const [, rec] = await Promise.all([loadUsers(), records().catch(() => ({}))]); if (!box.isConnected) return; box.textContent = '';
    const u = [...users.values()].filter((x) => x.uid !== C.uid && x.nickname).sort((a, b) => !!live().find((i) => i.a === b.uid) - !!live().find((i) => i.a === a.uid) || (b.updatedAt || 0) - (a.updatedAt || 0)); if (!u.length) box.appendChild(el('p', '', '아직 같이 할 친구가 없어요'));
    u.forEach((x) => { const r = el('div', 'sp-fr'), t = el('div'), b = btn('', '', () => challenge(x.uid)); b.dataset.spfr = x.uid; r.appendChild(ctx.avatar(x)); t.appendChild(el('b', '', x.nickname)); t.appendChild(el('small', '', recText(rec[x.uid]))); r.appendChild(t); r.appendChild(b); box.appendChild(r); }); paint();
  }
  function paint() {
    document.querySelectorAll('[data-spfr]').forEach((b) => { const v = live().some((x) => x.a === b.dataset.spfr); b.textContent = v ? '받기' : '신청'; b.classList.toggle('hot', v); });
    document.querySelectorAll('.sp-again').forEach((b) => { b.textContent = live().some((x) => x.a === b.dataset.op) ? '친구가 기다려요!' : '한 판 더'; });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (S) S.hid = Date.now(); return; } if (!S) { drawBar(); return; } const away = S.hid ? Date.now() - S.hid : 0; S.hid = 0; S.wake = Date.now(); if (S.phase === 'lobby' && away > HERE_MS && S.want) { S.want = false; put({ rd: null }); } else put({}); tick(); });
  setInterval(() => { if (!document.hidden && invites.length) changed(); }, 10e3);
  window.addEventListener('cloud:ready', listen); if (window.AppAuth) window.AppAuth.onChange(() => setTimeout(listen, 0)); listen();

  window.AppSpearLive = { on, list, card, waiting: () => { const r = live()[0]; return r ? nameOf(r.a) : ''; }, covered: () => (S ? (S.phase === 'lobby' ? 'lobby' : 'play') : ''), _debug: { get S() { return S; }, get invites() { return invites; }, now } };
})();
