// 실시간 듀얼 (12/21) — 둘이 같은 시각에 같은 판(타임어택 3분)을 두면서 서로의 보드를 봐요
// - 대결 자체는 보통 듀얼과 같아요 (game2048_duels 문서에 rt: true, 점수·레이팅·압살 그대로). 여기는 대기실과 보드 중계만 맡아요
// - 중계 문서: game2048_duel_live/{대결 id}_{a|b} — 각자 자기 문서만 써요 (규칙)
//   { d: 대결 id, sd: 'a'|'b', u: 내 uid, ent: 대기실에 들어온 서버 시각, w: 마지막 신호(나가면 null), rd: 준비를 누른 서버 시각(취소하면 null),
//     b: 보드 16칸(칸마다 log2 를 36진수 한 글자, 빈칸 '0'), s: 점수, mt: 최고 타일, n: 움직인 수, e: 끝났는지, t: 마지막으로 쓴 서버 시각 }
// - 시작 시각 = 두 사람의 rd 중 늦은 쪽 + 4.5초 (서버 시각이라 둘이 똑같이 계산해요). 기기 시계 차이는 내 문서를 쓸 때 돌아오는 서버 시각으로 맞춰요
// - 대기실 장난(12/23): 대기실에 있는 동안엔 b·mt·n 이 비어 있어서 여기에 실어요 (규칙을 바꾸지 않아도 돼요). 판이 시작되면 진짜 보드로 덮여요
//   n: 상대 카드를 두드린 횟수(기싸움), mt: 한마디를 보낸 횟수, b: 마지막 한마디 기호 한 글자 (미니 보드가 빈칸으로 읽는 기호만: SAYS 는 app.js)
// - 보드는 한 수마다 보내되 0.4초 안의 수는 묶어서 한 번 (3분 판 하나에 쓰기 200~400번)
// - 판 화면(B 배치): 힌트·점수판 자리에 상대 미니 보드 + 점수 줄다리기 + 남은 시간 (#rtPanel, css/duel-live.css)
(() => {
  'use strict';

  const COL = 'game2048_duel_live';
  const LOBBY_MS = 5 * 60e3;   // 대기실에서 이만큼 기다려도 안 모이면 닫아요 (대결은 그대로 남아서 다음에 다시 만나면 돼요)
  const HERE_MS = 20e3;        // 상대 신호가 이 안이면 대기실에 있는 걸로 봐요
  const BEAT_LOBBY = 8e3, BEAT_PLAY = 5e3;   // 가만히 있을 때도 보내는 신호 간격
  const SEND_GAP = 400;        // 보드는 0.4초에 한 번까지만 보내요
  const LOST_MS = 15e3;        // 판 중에 상대 소식이 이만큼 없으면 '연결 끊김'
  const DEAD_MS = 2200;        // '더 못 움직여요!' 를 보여주는 시간
  const WATCH_MIN = 5e3;       // 남은 시간이 이보다 적으면 구경 없이 바로 결과 창
  const LEAD_MS = 4500;        // 둘 다 준비되고 시작까지 (3·2·1)
  const RUN_MS = 180e3;        // 타임어택 3분 (game.js RUN_SECONDS 와 같아요)
  const POKE_GAP = 450;        // 대기실에서 두드린 횟수는 이만큼 모아서 한 번에 보내요
  const POKE_MAX = 999;        // 한 대기실에서 두드릴 수 있는 횟수
  const SAY_GAP = 700;         // 한마디는 이 간격으로만
  const FLASH_MIN = 256;       // 상대가 이 숫자 이상을 처음 만들면 미니 보드가 반짝

  const C = window.AppCloud;
  const $ = (id) => document.getElementById(id);
  const on = () => !!(C && C.enabled && C.loaded && C.uid && window.firebase && firebase.firestore);
  const col = () => firebase.firestore().collection(COL);
  const TS = () => firebase.firestore.FieldValue.serverTimestamp();
  const tms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);
  const nf = (n) => Number(n || 0).toLocaleString('ko-KR');

  // ---------- 시계: 서버 시각 ≈ 이 기기 시각 + off ----------
  let off = 0, offRtt = Infinity, sentAt = 0;
  const now = () => Date.now() + off;
  function clockFrom(x) {
    if (!x.exists || x.metadata.hasPendingWrites || !sentAt) return;
    const t = tms(x.data().t), got = Date.now(), sa = sentAt, rtt = got - sa;
    sentAt = 0;
    if (!t || rtt < 0 || rtt > 10e3 || rtt >= offRtt) return;   // 가장 빨리 돌아온 쓰기로 맞춰요 (그게 제일 정확해요)
    off = t - (sa + got) / 2; offRtt = rtt;
  }

  // ---------- 한 대결의 연결 (한 번에 하나) ----------
  let S = null;   // { d, sd, os, me, opp, unsubs, phase: 'lobby'|'play'|'done', cb, at, want, beat, tickT, view, ... }
  const sides = (d) => { const sd = d.a === C.uid ? 'a' : 'b'; return { sd, os: sd === 'a' ? 'b' : 'a' }; };
  function put(f) {
    if (!S) return Promise.resolve();
    sentAt = Date.now(); S.lastPut = sentAt;
    return col().doc(S.d.id + '_' + S.sd).update(Object.assign({ t: TS() }, f)).catch((e) => console.warn('실시간 듀얼 쓰기 실패', e));
  }
  function listenBoth() {
    const mk = (sd, key) => col().doc(S.d.id + '_' + sd).onSnapshot((x) => {
      if (!S) return;
      if (key === 'me') clockFrom(x);
      S[key] = x.exists ? x.data() : null;
      tick();
    }, (e) => console.warn('실시간 듀얼 구독 실패', e));
    S.unsubs.push(mk(S.sd, 'me'), mk(S.os, 'opp'));
  }
  function stop() {
    if (!S) return;
    S.unsubs.forEach((u) => { try { u(); } catch (e) { /* 무시 */ } });
    clearInterval(S.beat); clearInterval(S.tickT); clearTimeout(S.sendT); clearTimeout(S.pokeT);
    S = null;
    const p = $('rtPanel'); if (p) p.hidden = true;
    const w = $('rtWatch'); if (w) w.hidden = true;
  }

  // ---------- 대기실 ----------
  // 들어가면 내 문서를 새로 쓰고(ent·w), 둘 다 준비(rd)되면 cb 에 go(시작 시각)가 실려 와요
  async function enter(d, cb) {
    stop();
    if (!on()) throw new Error('로그인 후에 쓸 수 있어요.');
    const { sd, os } = sides(d), s = { d, sd, os, me: null, opp: null, unsubs: [], phase: 'lobby', cb, at: Date.now(), want: false, poke: 0, says: 0, sym: '', sayAt: 0 };
    S = s;
    sentAt = Date.now();
    await col().doc(d.id + '_' + sd).set({ d: d.id, sd, u: C.uid, ent: TS(), w: TS(), rd: null, b: '', s: 0, mt: 0, n: 0, e: false, t: TS() });
    if (S !== s) return;   // 그사이 나갔어요
    listenBoth();
    s.beat = setInterval(() => put({ w: TS() }), BEAT_LOBBY);
    s.tickT = setInterval(tick, 500);
  }
  const here = (x) => !!(x && tms(x.w) && now() - tms(x.w) < HERE_MS);
  function lobby() {
    if (!S) return null;
    const oppHere = here(S.opp);
    const rdM = S.me ? tms(S.me.rd) : 0, rdO = oppHere && S.opp ? tms(S.opp.rd) : 0;
    const go = rdM && rdO ? Math.max(rdM, rdO) + LEAD_MS : 0;
    const o = oppHere && S.opp ? S.opp : {};
    return { oppHere, poke: S.poke, oppPoke: Number(o.n) || 0, oppSays: Number(o.mt) || 0, oppSym: String(o.b || ''), meReady: S.want, oppReady: !!rdO, go, goLocal: go ? go - off : 0, left: Math.max(0, LOBBY_MS - (Date.now() - S.at)) };
  }
  function ready(v) { if (!S || S.phase !== 'lobby') return; S.want = !!v; put({ rd: v ? TS() : null }); tick(); }
  // 대기실 장난: 상대 카드 두드리기(모아서 보내요) · 한마디. 보냈으면 true
  function poke() {
    if (!S || S.phase !== 'lobby' || !S.me || !here(S.opp) || S.poke >= POKE_MAX) return false;
    S.poke++;
    if (!S.pokeT) S.pokeT = setTimeout(() => { if (!S || S.phase !== 'lobby') return; S.pokeT = 0; put({ n: S.poke, w: TS() }); }, POKE_GAP);
    return true;
  }
  function say(sym) {
    if (!S || S.phase !== 'lobby' || !S.me || Date.now() - S.sayAt < SAY_GAP) return false;
    S.sayAt = Date.now(); S.says++; S.sym = sym;
    put({ mt: S.says, b: sym, w: TS() });
    return true;
  }
  function leave() { if (!S) return; if (S.phase === 'lobby') put({ w: null, rd: null }); stop(); }

  // ---------- 판 ----------
  // app.js 가 3·2·1 이 끝나면 불러요. view = { name, av: 상대 사진 요소 }
  function play(d, goLocal, view) {
    if (!S || S.d.id !== d.id) {   // 대기실 연결이 없으면 (드물게) 새로 붙어요
      stop();
      if (!on()) return;
      const { sd, os } = sides(d);
      S = { d, sd, os, me: null, opp: null, unsubs: [], phase: 'play', at: Date.now(), want: true };
      listenBoth();
    }
    clearInterval(S.beat); clearInterval(S.tickT); clearTimeout(S.pokeT);
    Object.assign(S, { phase: 'play', goLocal, view, lead: 0, oppMt: 0, sent: '', ended: false, watch: false, doneAt: 0, cb: null });
    drawPanel();
    const g = window.Game2048, sn = g && g.snap ? g.snap() : null;
    if (sn) send(sn, true);
    S.beat = setInterval(() => { if (S && S.phase === 'play' && Date.now() - (S.lastPut || 0) >= BEAT_PLAY - 300) put({ w: TS() }); }, BEAT_PLAY);
    S.tickT = setInterval(tick, 250);
  }
  // 보드 보내기: 0.4초 안에 또 오면 마지막 것만 묶어서 한 번
  function send(sn, now0) {
    if (!S || S.phase !== 'play') return;
    S.pend = sn;
    if (S.sendT) return;
    const wait = now0 ? 0 : Math.max(0, SEND_GAP - (Date.now() - (S.lastPut || 0)));
    S.sendT = setTimeout(() => {
      if (!S) return;
      S.sendT = 0;
      const x = S.pend; S.pend = null;
      if (x) put({ b: x.b, s: x.s, mt: x.mt, n: x.n, w: TS() });
    }, wait);
  }
  // 내 판이 끝났어요: 마지막 보드와 끝남 표시를 바로 보내고, 상대는 계속 봐요
  function finishMine() {
    if (!S || S.phase !== 'play' || S.ended) return;
    S.ended = true;
    clearTimeout(S.sendT); S.sendT = 0; S.pend = null;
    const g = window.Game2048, x = g && g.snap ? g.snap() : null;
    put(Object.assign(x ? { b: x.b, s: x.s, mt: x.mt, n: x.n } : {}, { e: true, w: TS() }));
    clearInterval(S.beat);
  }
  window.addEventListener('game2048:rtmove', (e) => { if (S && S.phase === 'play' && !S.ended) send(e.detail || {}); });
  window.addEventListener('game2048:duel', (e) => { const x = e.detail || {}; if (S && S.d.id === x.id) finishMine(); });

  // ---------- 폰 홈 화면·다른 앱에 갔다 왔을 때 ----------
  // 폰이 앱을 재우면 신호가 멈춰서 상대에겐 '연결 끊김'으로 보여요. 돌아오면 기다리지 않고 바로 신호와 보드를 보내요
  let hidAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hidAt = Date.now(); return; }
    const away = hidAt ? Date.now() - hidAt : 0; hidAt = 0;
    if (!S) return;
    if (S.phase === 'lobby') {
      if (!S.me) return;
      // 오래 비웠다 오면 준비를 풀어요: 둘 다 옛날에 눌러 둔 준비로 계산하면 시작 시각이 이미 지나 있어서 시간이 깎인 채 시작돼요
      if (away > HERE_MS && S.want) { S.want = false; put({ w: TS(), rd: null }); } else put({ w: TS() });
    } else if (S.phase === 'play' && !S.ended) {
      const g = window.Game2048, x = g && g.snap ? g.snap() : null;
      if (x) send(x, true);
    }
    tick();
  });

  // ---------- 내가 먼저 끝났을 때: 나가지 않고 상대 판을 크게 구경해요 ----------
  // 자리를 바꿔요: 위쪽 작은 보드 = 끝난 내 판, 큰 보드(#rtWatch) = 상대 판. 상대도 끝나거나 시간이 다 되면 결과 창이 떠요
  const leftMs = () => RUN_MS - (Date.now() - S.goLocal);
  const isLost = (o) => !o.e && (!tms(o.t) || now() - tms(o.t) > LOST_MS) && Date.now() - S.goLocal > LOST_MS;
  window.addEventListener('game2048:rtover', () => {
    if (!S || S.phase !== 'play' || S.watch || !S.opp || S.opp.e || isLost(S.opp) || leftMs() < WATCH_MIN) return;
    // 먼저 '더 못 움직여요!' 를 내 보드 위에 잠깐 보여주고, 상대 판으로 바꿔요
    const s = S;
    $('modal').classList.remove('show');
    $('rtDeadPt').textContent = nf(window.Game2048.snap().s) + '점';
    $('rtDeadNext').textContent = `곧 ${(S.view && S.view.name) || '상대'}님 판을 보여드려요`;
    $('rtDead').hidden = false;
    setTimeout(() => { $('rtDead').hidden = true; if (S === s) watchStart(); }, DEAD_MS);
  });
  function watchStart() {
    S.watch = true;
    $('screen-game').dataset.rt = 'watch';
    $('rtwName').textContent = (S.view && S.view.name) || '상대';
    $('rtWatch').hidden = false;
    [cellsOf(), bigCells()].forEach((els) => els.forEach((el) => { el._v = ''; }));
    drawPanel();
  }
  function watchEnd(text) {
    S.watch = false;   // 보드는 그대로 두고 결과 창만 띄워요
    $('modalTitle').textContent = '둘 다 끝났어요!';
    $('modalNote').textContent = text;
    $('againBtn').textContent = '결과 보기';
    $('modal').classList.add('show');
  }

  // ---------- 화면 갱신 ----------
  function tick() {
    if (!S) return;
    if (S.phase === 'lobby') { if (S.cb) S.cb(lobby()); return; }
    // 판 화면을 떠났으면 (도중에 나가면 그 점수로 끝나요) 끝남을 보내고 연결을 끊어요
    const sg = $('screen-game');
    if (!sg || !sg.classList.contains('active')) { finishMine(); put({ w: null }); stop(); return; }
    drawPanel();
    if (S.watch) {
      const o = S.opp || {}, name = (S.view && S.view.name) || '상대';
      if (o.e) { if (!S.doneAt) S.doneAt = Date.now(); else if (Date.now() - S.doneAt > 1200) watchEnd('듀얼 화면에서 결과를 확인해요.'); }   // 마지막 보드를 잠깐 보고
      else if (leftMs() < -5000) watchEnd(`${name}님의 마지막 소식이 아직 안 왔어요. 듀얼 화면에서 기다리면 결과가 나와요.`);
    }
  }

  // 미니 보드 칸 16개 (처음 한 번 만들어요)
  const bigCells = () => cellsOf('rtwTiles', 'rtwCells');   // 구경할 때 큰 보드
  function cellsOf(tid, cid) {
    const tl = $(tid || 'rtTiles');
    if (tl && !tl.children.length) {
      const cells = $(cid || 'rtCells');
      for (let i = 0; i < 16; i++) {
        cells.appendChild(Object.assign(document.createElement('div'), { className: 'cell' }));
        const t = document.createElement('div'); t.className = 'tile'; t.hidden = true;
        t.style.setProperty('--r', Math.floor(i / 4)); t.style.setProperty('--c', i % 4);
        t.appendChild(document.createElement('span')); tl.appendChild(t);
      }
    }
    return tl ? [...tl.children] : [];
  }
  function paintTile(el, v) {
    const T = window.AppThemes;
    el.dataset.v = v > 2048 ? 'big' : String(v);
    if (T && T.face) T.face(el.firstChild, v); else el.firstChild.textContent = v;
    el.classList.toggle('long', String(v).length >= 4);
    const img = T && T.imgOf ? T.imgOf(v) : '';
    el.classList.toggle('has-img', !!img);
    if (img) el.style.setProperty('--img', `url("${new URL(img, document.baseURI).href}")`);
    else el.style.removeProperty('--img');
  }
  function drawBoard(b, big) {
    (big ? bigCells() : cellsOf()).forEach((el, i) => {
      const k = parseInt((b || '')[i] || '0', 36) || 0, v = k ? Math.pow(2, k) : 0;
      if (String(v) === el._v) return;
      el._v = String(v);
      el.hidden = !v;
      if (v) paintTile(el, v);
    });
  }
  function pop(cls, text) {   // 줄다리기 위 짧은 글자 (역전!·256!)
    const f = $('rtFlip'); if (!f) return;
    f.textContent = text; f.className = 'rtp__flip ' + cls;
    void f.offsetWidth; f.classList.add('show');
    clearTimeout(f._t); f._t = setTimeout(() => f.classList.remove('show'), 1400);
  }
  function face(av) { const box = $('rtAv'); box.hidden = false; box.textContent = ''; if (av) box.appendChild(av); }   // 상대 사진 (이어서 할 때는 친구 목록을 읽은 뒤에 app.js 가 넣어요)
  function drawPanel() {
    if (!S || S.phase !== 'play') return;
    const p = $('rtPanel'); if (!p) return;
    if (p.hidden) {
      p.hidden = false;
      face(S.view && S.view.av);
      $('rtName').textContent = (S.view && S.view.name) || '상대';
      drawBoard(''); cellsOf().forEach((el) => { el._v = ''; });
    }
    const o = S.opp || {}, g = window.Game2048, mine = g && g.snap ? g.snap().s : 0, theirs = Number(o.s) || 0;
    // 상대 보드 (아직 시작 전이면 비어 있어요)
    if ($('screen-game').dataset.rt === 'watch') { drawBoard(g.snap().b); drawBoard(o.b || '', true); } else drawBoard(o.b || '');
    // 상대가 256 이상을 처음 만들면 반짝
    const mt = Number(o.mt) || 0;
    if (mt > S.oppMt) {
      if (S.oppMt && mt >= FLASH_MIN) { const bd = $(S.watch ? 'rtwBoard' : 'rtBoard'); bd.classList.remove('flash'); void bd.offsetWidth; bd.classList.add('flash'); clearTimeout(bd._t); bd._t = setTimeout(() => bd.classList.remove('flash'), 1000); pop('rtp__flip--opp', `${S.view && S.view.name ? S.view.name + ' ' : ''}${mt}!`); }
      S.oppMt = mt;
    }
    // 점수·줄다리기 (둘 다 0 이면 가운데)
    $('rtMe').textContent = nf(mine); $('rtOpp').textContent = nf(theirs);
    const pct = Math.max(8, Math.min(92, ((mine + 1) / (mine + theirs + 2)) * 100));
    $('rtTug').style.width = pct + '%';
    p.classList.toggle('rtp--ahead', mine > theirs); p.classList.toggle('rtp--behind', mine < theirs);
    // 역전: 둘 다 점수가 났고 앞선 사람이 바뀌면
    const lead = mine > theirs ? 1 : mine < theirs ? -1 : 0;
    if (lead && S.lead && lead !== S.lead && mine && theirs) pop(lead > 0 ? 'rtp__flip--me' : 'rtp__flip--opp', lead > 0 ? '역전!' : '역전당했어요!');
    if (lead) S.lead = lead;
    // 남은 시간 (내 판 기준: 같은 시각에 시작해서 둘이 같아요)
    const left = Math.max(0, Math.ceil(leftMs() / 1000));
    $('rtTime').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    $('rtTime').parentNode.classList.toggle('low', left <= 10);
    // 상대 상태: 끝남 / 연결 끊김 / 하는 중
    const lost = isLost(o), wt = $('screen-game').dataset.rt === 'watch';
    if (wt) { $('rtName').textContent = '내 판'; $('rtLive').textContent = '끝!'; $('rtLive').className = 'rtp__live rtp__live--end'; $('rtAv').hidden = true; }
    const lv = $(wt ? 'rtwLive' : 'rtLive');
    lv.textContent = o.e ? '끝!' : lost ? '끊김' : 'LIVE';
    lv.className = 'rtp__live' + (o.e ? ' rtp__live--end' : lost ? ' rtp__live--lost' : '');
    $('rtLost').hidden = !lost || wt; $('rtwLost').hidden = !lost || !wt;
  }

  // ---------- 듀얼 화면 목록: 상대가 대기실에 있는지 (진행 중인 실시간 대결만) ----------
  let wKey = '', wUnsub = null, wMap = new Map();
  function watch(ids, cb) {
    ids = (ids || []).slice(0, 10).sort();
    const key = ids.join(',');
    if (key === wKey) return;
    if (wUnsub) { try { wUnsub(); } catch (e) { /* 무시 */ } }
    wUnsub = null; wKey = key; wMap = new Map();
    if (!ids.length || !on()) return;
    wUnsub = col().where('d', 'in', ids).onSnapshot((qs) => {
      wMap = new Map(qs.docs.map((x) => [x.id, x.data()]));
      if (cb) cb();
    }, (e) => console.warn('실시간 듀얼 목록 구독 실패', e));
  }
  const waiting = (id, sd) => { const x = wMap.get(id + '_' + sd); return !!(x && here(x)); };

  window.AppDuelLive = {
    LOBBY_MS, LEAD_MS, RUN_MS,
    enter, lobby, ready, poke, say, leave, play, face, stop, watch, waiting,
    get active() { return S ? { id: S.d.id, phase: S.phase } : null },
    serverNow: now
  };
})();
