// 실시간 듀얼 구경 (1/1 사용자 "듀얼도 실시간 배틀 구경할 수 있게") — 친구 둘이 하는 실시간 듀얼을 두 보드 나란히 보며 응원해요
// - 지금 하는 판 찾기: 앱은 이미 이번 시즌 듀얼을 실시간으로 받고 있어서(duel.js) 따로 읽지 않아요. 둘 다 시작한 rt 대결이 보이면 중계 문서 두 장을 한 번만 읽어 시작 시각을 확인해요
//   → 화면 위쪽 띠(.dwbar)와 듀얼 화면 맨 위 '지금 실시간 듀얼 중' 카드(#duelNow)
// - 구경 화면(#duelwatch): 두 사람의 중계 문서(game2048_duel_live, duel-live.js)를 구경하는 동안만 구독해요. 왼쪽 주황 = 신청한 사람 a, 오른쪽 파랑 = 받은 사람 b
// - 응원: game2048_duel_watch/{대결 id}_{uid} — 구경꾼마다 자기 문서만 써요 (규칙)
//   { d 대결 id, u, t 서버 시각, w 있음(나가면 null), y 마지막 응원 '번호:이모지:편', ca·cb 각 편에 보낸 응원 수 }. 두는 두 사람 화면에도 구경꾼 수와 응원이 떠요
//   규칙을 아직 안 넣었으면 응원만 숨기고 구경은 그대로 돼요
(() => {
  'use strict';
  const LIVE = 'game2048_duel_live', WATCH = 'game2048_duel_watch';
  const C = window.AppCloud, D = window.AppDuel, RT = window.AppDuelLive;
  if (!C || !D || !RT) return;
  const LOST_MS = 15e3, LATE_MS = 10e3, DEAD_MS = 30e3, LOAD_MS = 8e3, END_MS = 1500;   // LATE_MS: 시간이 다 된 뒤 마지막 점수를 기다리는 시간, DEAD_MS: 둘 다 이만큼 소식이 없으면 그만 봐요
  const SEE_MS = 40e3, BEAT = 15e3, CHEER_MS = 700;   // SEE_MS: 이만큼 소식이 없으면 구경꾼에서 빼요, CHEER_MS: 여러 번 누른 응원을 묶어 보내는 간격
  const CHEER = ['👏', '🔥', '💪', '😂'], BIG = 128;   // BIG: 이 숫자부터 중계 글에 나와요
  const QUIET = ['game', 'coopplay', 'pyrplay', 'tourney', 'login', 'boot', 'duel', 'duelwatch', ''];   // 띠를 안 띄우는 화면 (듀얼 화면은 카드가 있어요)
  const SIDES = ['a', 'b'];

  const $ = (id) => document.getElementById(id);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const on = () => !!(C.enabled && C.loaded && C.uid && window.firebase && firebase.firestore);
  const col = (c) => firebase.firestore().collection(c);
  const TS = () => firebase.firestore.FieldValue.serverTimestamp();
  const tms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);
  const nf = (n) => Number(n || 0).toLocaleString('ko-KR');
  const sfx = (n, v) => { if (window.AppSound) window.AppSound.play(n, v); };
  const toast = (m) => { const t = $('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3400); };
  const screen = () => { const s = document.querySelector('.screen.active'); return (s && s.dataset.screen) || ''; };
  const face = (u) => window.AppUI.avatarEl(u.avatar, u.nickname, u.frame, u.photo);

  let users = new Map();
  async function loadUsers(force) { try { users = new Map((await C.loadAll(force)).map((u) => [u.uid, u])); } catch (e) { /* 이름 없이 '친구'로 보여요 */ } }
  const userOf = (uid) => users.get(uid) || { uid };
  const nameOf = (uid) => userOf(uid).nickname || '친구';

  // ============ 지금 하는 판 ============
  const seen = {};   // 대결 id → { go: 시작 시각(서버), 0 이면 아직 모름 · dead: 볼 수 없는 판 }
  const hush = {};   // 띠를 닫은 판
  let games = [];
  async function check(d) {
    const s = seen[d.id] = { go: 0 };
    try {
      const [a, b] = await Promise.all(SIDES.map((sd) => col(LIVE).doc(d.id + '_' + sd).get()));
      const ra = a.exists ? tms(a.data().rd) : 0, rb = b.exists ? tms(b.data().rd) : 0;
      if (ra && rb) s.go = Math.max(ra, rb) + RT.LEAD_MS;
      if (!s.go || RT.serverNow() - Math.max(tms(a.data().t), tms(b.data().t)) > DEAD_MS) s.dead = true;   // 혼자 시작한 판은 중계가 없고, 둘 다 사라진 판은 볼 게 없어요
      if (!users.has(d.a) || !users.has(d.b)) await loadUsers();
    } catch (e) { s.dead = true; }
    seek();
  }
  const same = (x, y) => x.length === y.length && x.every((d, i) => d.id === y[i].id);
  function seek() {
    const L = on() ? D.playing() : [];
    L.forEach((d) => { if (!seen[d.id]) check(d); });
    const nx = L.filter((d) => { const s = seen[d.id]; return s.go && !s.dead && RT.serverNow() < s.go + RT.RUN_MS; }).sort((x, y) => seen[y.id].go - seen[x.id].go);   // 방금 시작한 판부터
    if (!same(nx, games)) { games = nx; drawNow(); }
    drawBar();
  }
  function watchBtn(d, cls) { const b = el('button', cls, '구경하기'); b.type = 'button'; b.dataset.go = 'duelwatch'; b.addEventListener('click', () => open(d)); return b; }   // 화면은 app.js 의 data-go 가 바꿔요
  function drawBar() {
    const old = document.querySelector('.dwbar'), busy = QUIET.includes(screen()) || RT.active || window.Game2048.duel || (window.AppArena && window.AppArena.live && window.AppArena.live.inBattle()) || document.querySelector('.rcbar');   // 몬스터 배틀·레이드 띠가 먼저
    const d = busy ? null : games.find((x) => !hush[x.id]);
    if (!d) { if (old) old.remove(); return; }
    if (old && old.dataset.id === d.id) return;
    if (old) old.remove();
    const b = el('div', 'dwbar'), t = el('div', 'dwbar__t'), x = el('button', 'dwbar__x', '✕'); b.dataset.id = d.id; b.setAttribute('role', 'status');
    b.appendChild(el('i', 'dwbar__ic', '⚔️')); t.appendChild(el('b', '', `${nameOf(d.a)} vs ${nameOf(d.b)}`)); t.appendChild(el('small', '', '지금 실시간 듀얼 중이에요!')); b.appendChild(t);
    b.appendChild(watchBtn(d, 'btn dwbar__go')); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.addEventListener('click', () => { hush[d.id] = 1; drawBar(); }); b.appendChild(x);
    document.body.appendChild(b);
  }
  function drawNow() {   // 듀얼 화면 맨 위 카드 (띠를 닫아도 여기서 들어올 수 있어요)
    const box = $('duelNow'), list = $('duelNowList'); if (!box) return;
    box.hidden = !games.length; list.textContent = '';
    games.forEach((d) => {
      const r = el('div', 'dwnow');
      r.appendChild(face(userOf(d.a))); r.appendChild(el('b', '', nameOf(d.a))); r.appendChild(el('i', '', 'VS')); r.appendChild(el('b', '', nameOf(d.b))); r.appendChild(face(userOf(d.b)));
      r.appendChild(watchBtn(d, 'btn dwnow__go')); list.appendChild(r);
    });
  }

  // ============ 구경꾼과 응원 (구경 화면과 두는 사람 화면이 같이 써요) ============
  // h = { count(있는 사람들 문서, 모든 문서), cheer(편, 이모지 번호, 누가), came(누가) }. 처음 받은 것은 지난 응원이라 띄우지 않아요. 끊는 함수를 돌려줘요
  function crowd(id, now, h) {
    let base = null, docs = [], asked = false;
    const draw = () => h.count(docs.filter((v) => tms(v.w) && now() - tms(v.w) < SEE_MS), docs);
    const un = col(WATCH).where('d', '==', id).onSnapshot(async (q) => {
      docs = q.docs.map((x) => x.data({ serverTimestamps: 'estimate' }));
      const was = base, nx = {};
      docs.forEach((v) => { nx[v.u] = { n: +String(v.y || '').split(':')[0] || 0, w: !!v.w }; });
      base = nx;
      if (docs.some((v) => !users.has(v.u)) && !asked) { asked = true; await loadUsers(true); }
      draw();
      if (was) docs.forEach((v) => {
        if (v.u === C.uid) return;
        const p = was[v.u], [n, i, sd] = String(v.y || '').split(':');
        if (v.w && !(p && p.w)) h.came(userOf(v.u));
        const k = Math.min(4, (+n || 0) - (p ? p.n : 0));
        if (CHEER[+i] && SIDES.includes(sd)) for (let j = 0; j < k; j++) setTimeout(() => h.cheer(sd, +i, userOf(v.u)), j * 160);
      });
    }, (e) => console.warn('듀얼 구경꾼 불러오기 실패', e));
    const t = setInterval(draw, 5e3);
    return () => { clearInterval(t); un(); };
  }
  function floatCheer(box, cls, i, who) {
    if (!box || box.querySelectorAll('.dwchr').length > 11) return;
    const e = el('div', 'dwchr ' + cls, CHEER[i]); e.style.setProperty('--x', Math.round(Math.random() * 50 - 25) + 'px'); e.appendChild(el('small', '', who));
    box.appendChild(e); setTimeout(() => e.remove(), 1700);
  }

  // ---------- 두는 사람 화면: 상대 카드에 구경꾼 수, 그 위로 응원 (판은 가리지 않아요) ----------
  let P = null;   // { id, off }
  function playerSide() {
    const act = RT.active, id = act && act.phase === 'play' && on() ? act.id : '';
    if (P && P.id === id) return;
    if (P) { P.off(); P = null; $('rtEye').hidden = true; document.querySelectorAll('#rtPanel > :is(.dwchr, .dwcame)').forEach((e) => e.remove()); }
    if (!id) return;
    const d = D.byId(id), my = d ? D.sideOf(d) : 'a', box = $('rtPanel');
    P = { id, off: crowd(id, RT.serverNow, {
      count: (L) => { $('rtEye').hidden = !L.length; $('rtEye').textContent = '👀 ' + L.length; },
      cheer: (sd, i, who) => floatCheer(box, sd === my ? 'dwchr--a' : 'dwchr--b', i, who.nickname || '친구'),
      came: (who) => { const o = box.querySelector('.dwcame'); if (o) o.remove(); const e = el('div', 'dwcame', `👀 ${who.nickname || '친구'}님이 구경 왔어요`); box.appendChild(e); setTimeout(() => e.remove(), 2600); }
    }) };
  }

  // ============ 구경 한 판 ============
  let W = null;
  const left = () => W.go + RT.RUN_MS - W.now();
  function open(d) {
    leave();
    if (!on()) return;
    hush[d.id] = 1;   // 보다가 나온 판은 띠로 또 부르지 않아요 (듀얼 화면 카드로는 다시 들어올 수 있어요)
    const w = W = { d, x: { a: null, b: null }, off: -Infinity, go: 0, at: Date.now(), un: [], top: { a: 0, b: 0 }, lost: {}, stuck: {}, lead: '', feed: [], my: { n: 0, a: 0, b: 0 }, sum: { a: 0, b: 0 } };
    w.now = () => Date.now() + (w.off === -Infinity ? 0 : w.off);
    SIDES.forEach((sd) => w.un.push(col(LIVE).doc(d.id + '_' + sd).onSnapshot((q) => {
      if (W !== w) return;
      w.x[sd] = q.exists ? q.data() : null;
      if (w.x[sd]) w.off = Math.max(w.off, tms(w.x[sd].t) - Date.now());   // 서버가 쓴 뒤에 받으니, 가장 빨리 온 소식이 서버 시계에 가장 가까워요
      tick();
    }, (e) => console.warn('듀얼 구경 구독 실패', e))));
    w.tickT = setInterval(tick, 250);
    build(); say('', '듀얼을 구경해요. 응원하면 두 사람 화면에도 보여요!');
    (users.has(d.a) && users.has(d.b) ? Promise.resolve() : loadUsers()).then(() => { if (W === w) heads(); });
    join(w);
  }
  async function join(w) {
    const ref = w.ref = col(WATCH).doc(w.d.id + '_' + C.uid);
    try {
      const old = await ref.get(); if (W !== w) return;
      if (old.exists) { const v = old.data(); w.my = { n: +String(v.y || '').split(':')[0] || 0, a: v.ca || 0, b: v.cb || 0 }; await ref.update({ t: TS(), w: TS() }); }
      else await ref.set({ d: w.d.id, u: C.uid, t: TS(), w: TS(), y: '', ca: 0, cb: 0 });
    } catch (e) { console.warn('듀얼 구경 자리 만들기 실패', e); if (W === w) $('dwBody').dataset.cheer = 'off'; return; }   // 응원만 못 할 뿐 보는 건 돼요
    if (W !== w) { ref.update({ t: TS(), w: null }).catch(() => null); return; }
    w.made = true;
    w.beat = setInterval(() => put({ w: TS() }), BEAT);
    w.un.push(crowd(w.d.id, w.now, {
      count: (L, all) => { if (W !== w) return; w.who = L; w.sum = { a: 0, b: 0 }; all.forEach((v) => { if (v.u !== C.uid) { w.sum.a += v.ca || 0; w.sum.b += v.cb || 0; } }); drawCheer(); },
      cheer: (sd, i, who) => { if (W === w && !w.over) floatCheer($('dwBd-' + sd), '', i, who.nickname || '친구'); },
      came: (who) => { if (W === w && !w.over) say('', `👀 ${who.nickname || '친구'}님이 구경 왔어요`); }
    }));
    drawCheer();
  }
  function put(f) { if (W && W.made) W.ref.update(Object.assign({ t: TS() }, f)).catch((e) => console.warn('듀얼 구경 쓰기 실패', e)); }
  function leave() {
    const w = W; if (!w) return;
    if (w.chT) { clearTimeout(w.chT); sendCheer(); }
    W = null;
    w.un.forEach((u) => { try { u(); } catch (e) { /* 무시 */ } });
    clearInterval(w.beat); clearInterval(w.tickT); clearTimeout(w.endT);
    if (w.made) w.ref.update({ t: TS(), w: null }).catch(() => null);
    $('dwRes').hidden = true;
    document.querySelectorAll('.wf, .wf__cv, .wf__flash, .smash__kang, .crush__pop, .crush__boom, .crush__stamp, .crush__redflash').forEach((e) => e.remove());   // 승리 모션 도중에 나갔을 때
  }
  const out = (m) => { leave(); if (m) toast(m); if (screen() === 'duelwatch') $('dwBack').click(); };

  // ---------- 응원 ----------
  function cheer(sd, i) {
    const w = W; if (!w || !w.made || w.over) return;
    w.my.n++; w.my[sd]++; w.y = `${w.my.n}:${i}:${sd}`;
    floatCheer($('dwBd-' + sd), '', i, '나'); sfx('tok', 4); drawCheer();
    if (!w.chT) w.chT = setTimeout(() => { if (W === w) sendCheer(); }, CHEER_MS);
  }
  function sendCheer() { W.chT = 0; put({ w: TS(), y: W.y, ca: W.my.a, cb: W.my.b }); }
  function drawCheer() {
    const w = W; if (!w) return;
    const a = w.sum.a + w.my.a, b = w.sum.b + w.my.b, L = w.who || [], names = L.filter((v) => v.u !== C.uid).map((v) => nameOf(v.u));
    $('dwEye').textContent = `👀 ${Math.max(1, L.length)}명` + (names.length ? ` · ${names.slice(0, 2).join(', ')}${names.length > 2 ? ' 외' : ''}` : '');
    $('dwCa').textContent = a; $('dwCb').textContent = b; $('dwCtug').style.width = (a + b ? 12 + 76 * a / (a + b) : 50) + '%';
  }

  // ---------- 화면 ----------
  function build() {
    $('dwBody').dataset.cheer = 'on'; $('dwRes').hidden = true; $('dwFeed').textContent = ''; $('dwTime').textContent = '-:--'; $('dwGap').textContent = ''; $('dwTug').style.width = '50%';
    SIDES.forEach((sd) => {
      const bd = $('dwBd-' + sd); bd.querySelectorAll('.dwchr').forEach((e) => e.remove());
      RT.paint('dwTiles-' + sd, 'dwCells-' + sd, '', true); $('dwSt-' + sd).hidden = true; $('dwPt-' + sd).textContent = '0';
      const g = $('dwCh-' + sd); g.textContent = '';
      CHEER.forEach((e, i) => { const b = el('button', '', e); b.type = 'button'; b.addEventListener('click', () => cheer(sd, i)); g.appendChild(b); });
    });
    heads(); drawCheer();
  }
  function heads() {
    SIDES.forEach((sd) => {
      const u = userOf(W.d[sd]), c = $('dwCard-' + sd), av = $('dwAv-' + sd), nm = $('dwNm-' + sd);
      c.className = 'dw__card dw__card--' + sd; window.AppUI.dressCard(c, u);
      av.textContent = ''; av.appendChild(face(u)); nm.textContent = ''; nm.appendChild(window.AppUI.nameLine(u, '', true));
      [...$('dwCh-' + sd).children].forEach((b, i) => b.setAttribute('aria-label', `${nameOf(W.d[sd])} 응원 ${CHEER[i]}`));
    });
  }
  function say(sd, t) {   // 중계 글: 새 글이 위로
    const f = $('dwFeed'), p = el('p', (sd ? 'dw__f--' + sd + ' ' : '') + 'new');
    if (sd) p.appendChild(el('b', '', nameOf(W.d[sd]))); p.appendChild(el('span', '', t)); f.prepend(p);
    while (f.children.length > 12) f.lastChild.remove();
  }
  const score = (sd) => Number((W.x[sd] || {}).s) || 0;
  function tick() {
    const w = W; if (!w || w.over) return;
    const { a, b } = w.x;
    if (!w.go) {
      if (a && b && tms(a.rd) && tms(b.rd)) { w.go = Math.max(tms(a.rd), tms(b.rd)) + RT.LEAD_MS; w.mid = w.now() - w.go > 3000; } else { if (Date.now() - w.at > LOAD_MS) out('듀얼을 불러오지 못했어요'); return; }
      if (left() < -LATE_MS) { out('방금 끝난 듀얼이에요'); return; }
    }
    const L = left(), t = Math.max(0, Math.ceil(Math.min(RT.RUN_MS, L) / 1000)), pre = Math.ceil((w.go - w.now()) / 1000);
    $('dwTime').textContent = pre > 0 ? `${pre}초 뒤 시작` : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; $('dwTime').classList.toggle('low', pre <= 0 && t <= 10);
    SIDES.forEach((sd) => {
      const o = w.x[sd] || {}, st = $('dwSt-' + sd), mt = Number(o.mt) || 0;
      if (pre > 0) return;   // 대기실 동안엔 같은 칸에 장난이 실려 있어요
      RT.paint('dwTiles-' + sd, 'dwCells-' + sd, o.b || ''); $('dwPt-' + sd).textContent = nf(o.s);
      if (mt > w.top[sd]) {
        if (mt >= BIG && !(w.mid && !w.top[sd])) {   // 도중에 들어왔으면 이미 만들어 둔 숫자는 알리지 않아요
          say(sd, `${nf(mt)} 타일 완성!`);
          const bd = $('dwBd-' + sd); bd.classList.remove('flash'); void bd.offsetWidth; bd.classList.add('flash');
        }
        w.top[sd] = mt;
      }
      const lost = !o.e && w.now() - tms(o.t) > LOST_MS && L > 0;
      if (o.e && !w.stuck[sd]) { w.stuck[sd] = true; if (L > 1500) say(sd, `판이 끝났어요. ${nf(o.s)}점!`); }
      if (lost !== !!w.lost[sd]) { w.lost[sd] = lost; if (lost) say(sd, '연결이 끊겼어요…'); else if (!o.e) say(sd, '다시 돌아왔어요!'); }
      st.hidden = !(o.e || lost); st.textContent = o.e ? '끝!' : '연결 끊김…';
    });
    if (pre > 0) return;
    if (L > 0 && Date.now() - w.at > LOST_MS && SIDES.every((sd) => !(w.x[sd] || {}).e && w.now() - tms((w.x[sd] || {}).t) > DEAD_MS)) { seen[w.d.id].dead = true; out('두 사람 연결이 모두 끊긴 듀얼이에요'); return; }
    const sa = score('a'), sb = score('b'), lead = sa > sb ? 'a' : sb > sa ? 'b' : '';
    $('dwTug').style.width = Math.max(8, Math.min(92, ((sa + 1) / (sa + sb + 2)) * 100)) + '%';
    $('dwGap').textContent = lead ? `${nf(Math.abs(sa - sb))}점 차` : '동점';
    SIDES.forEach((sd) => $('dwCard-' + sd).classList.toggle('is-lead', lead === sd));
    if (lead && w.lead && lead !== w.lead && sa + sb >= 400) say(lead, '역전!');
    if (lead) w.lead = lead;
    [[60, '1분 남았어요'], [10, '10초 남았어요!']].forEach(([s, m]) => { if (t <= s && t > s - 5 && !w['s' + s]) { w['s' + s] = true; say('', m); } });
    const both = !!(a && a.e && b && b.e);
    if ((both || L < -LATE_MS) && !w.endT) w.endT = setTimeout(() => { if (W === w) finish(both); }, both ? END_MS : 0);   // 마지막 보드를 잠깐 보고
  }

  // ---------- 결과: 이긴 사람이 고른 승리 모션까지 똑같이 ----------
  function finish(sure) {
    const w = W, sa = score('a'), sb = score('b'), win = !sure || sa === sb ? '' : sa > sb ? 'a' : 'b', box = $('dwRes'), H = {}, ok = $('dwOk');
    w.over = true; clearInterval(w.tickT); box.hidden = false; ok.classList.remove('show');
    $('dwHead').textContent = sure ? '⚡ 실시간 듀얼 결과' : '마지막으로 본 점수';
    SIDES.forEach((sd) => {
      const h = H[sd] = $('dwR-' + sd); h.className = 'duelrv__side duelrv__side--' + (sd === 'a' ? 'l' : 'r'); h.textContent = ''; window.AppUI.duelProfile(h, userOf(w.d[sd]));
      h.appendChild(el('div', 'duelrv__sc', nf(score(sd)))); h.appendChild(el('div', 'duelrv__tag', !sure ? (w.x[sd] && w.x[sd].e ? '' : '연결 끊김') : win ? '' : '무승부'));
    });
    $('dwNote').textContent = sure ? (w.made ? `응원 ${nf(w.sum.a + w.my.a)} : ${nf(w.sum.b + w.my.b)}` : '') : '아직 점수가 다 안 올라왔어요. 결과는 듀얼 랭킹에 나중에 반영돼요.';
    if (!win) { ok.classList.add('show'); return; }
    const X = win === 'a' ? 'b' : 'a', fx = window.WinFx ? window.WinFx.of(userOf(w.d[win]).owned || []) : '', crush = D.crushed({ d: { m: w.d.m, sa, sb }, s: { k: 'done', w: win } });
    if (fx) window.WinFx.preload(fx);
    setTimeout(() => {
      if (W !== w) return;
      H[win].classList.add('duelrv__side--win'); H[X].classList.add('duelrv__side--lose'); H[win].lastChild.textContent = crush ? '압살승!' : '승리!'; H[X].lastChild.textContent = '패배'; if (crush) H[win].lastChild.classList.add('duelrv__tag--crush');
      const ms = window.AppUI.playWin(fx, H[X], H[win], box.querySelector('.duelrv__box'), crush);
      setTimeout(() => ok.classList.add('show'), Math.max(0, ms - 300));
    }, 900);
  }

  window.addEventListener('screenchange', (e) => { if (e.detail !== 'duelwatch') leave(); if (e.detail === 'duel') drawNow(); drawBar(); });
  window.addEventListener('duel:change', seek);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && W) { put({ w: TS() }); tick(); } });
  setInterval(() => { playerSide(); seek(); }, 1000);
  window.AppDuelWatch = { get active() { return !!W; } };
})();
