// 새해 종 만들기 (12/26) — 12월 31일 하루 동안 다 같이 점수를 모아 종을 채우고, 1월 1일 0시에 그 종을 쳐요. 화면 #nybell, 홈 카드 #homeBell, 모양은 css/newyear-bell.css
// - 모으기(31일 오전 6시 ~ 밤 11시 50분) → 카운트다운(~ 0시) → 종소리·폭죽·새해 선물(1월 3일 밤 12시까지). 시각은 모두 한국 시간이에요
// - 세는 점수는 주간 순위(weekly.js)와 같아요: 일반·오늘의 도전·듀얼·토너먼트. 둘이서 한 판은 안 세요
// - 내가 보탠 점수는 owned 의 'nyb:<점수>' 한 칸, 받은 선물은 'nyc:<선물 id>' (gold.js addBell·claimBell). 규칙·함수는 안 바꿔요
// - 목표는 GOAL.fixed 점이에요 (처음엔 지난주 하루 평균의 2배로 계산했는데 너무 높아서 12/31 저녁에 낮췄어요). 목표의 1/3 마다 선물이 하나씩 열려요
// - 목표를 못 채워도 0시 종은 울리고, 채운 데까지의 선물을 받아요
(() => {
  'use strict';
  const at = (s) => Date.parse(s + '+09:00');
  const T = { soon: at('2026-12-30T06:00:00'), make: at('2026-12-31T06:00:00'), count: at('2026-12-31T23:50:00'), zero: at('2027-01-01T00:00:00'), ring: at('2027-01-02T00:00:00'), end: at('2027-01-04T00:00:00') };
  const GOAL = { fixed: 150000, week: '2026-12-21', times: 2, min: 90000, max: 900000, step: 30000 };   // fixed 가 있으면 그 점수가 목표(12/31 저녁 51만 → 15만으로 낮춤), 0이면 지난주로 계산 (둘 다 3으로 나누어떨어지게)
  const TITLE = 'ny-bell', TITLE_NAME = '제야의 종지기';
  // need: 목표의 몇 분의 몇을 채우면 (0 = 모두에게). tk: 뽑기권 종류 (gold.js EGG_TK)
  const GIFTS = [
    { id: 'all', need: 0, gold: 2027 },
    { id: 's1', need: 1 / 3, gold: 500 },
    { id: 's2', need: 2 / 3, tk: 'e', n: 3 },
    { id: 's3', need: 1, tk: 'h', n: 1 }
  ];
  const KEY = 'game2048.nybell.v1';

  const C = window.AppCloud, G = window.AppGold, $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const num = (n) => Math.round(n).toLocaleString('ko-KR');
  const man = (n) => `${+(n / 10000).toFixed(1)}만`;
  const egg = (k) => `./images/monsters/egg-${k === 'e' ? 'n' : k}.webp`;
  const giftName = (g) => (g.gold ? `${num(g.gold)}골드` : `${G.EGG_TK[g.tk]} ${g.n}장`);
  const snd = (name, arg, opt) => { if (window.AppSound && window.AppSound.play) window.AppSound.play(name, arg, opt); };
  const calm = () => !!(window.AppMotion && window.AppMotion.reduce());
  const on = () => { const s = document.querySelector('.screen--nybell'); return !!s && s.classList.contains('active'); };
  const loggedIn = () => { const A = window.AppAuth; return !!(A && A.enabled && A.user && C && C.enabled); };
  function phase(t) {
    t = t == null ? Date.now() : t;
    return t < T.soon || t >= T.end ? 'off' : t < T.make ? 'soon' : t < T.count ? 'make' : t < T.zero ? 'count' : 'after';
  }
  const titleRow = () => { const S = window.SHOP; return S && S.titles ? S.titles.find((x) => x.id === TITLE) : null; };
  const titleName = () => (titleRow() || { name: TITLE_NAME }).name;

  // ============ 내 점수 모으기 (weekly.js 와 같은 방식: 기기에 모아 뒀다가 몇 초 뒤에 올려요) ============
  let S = { owner: null, pending: 0 };
  try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 무시 */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 무시 */ } };
  let lastGain = 0, timer = null, chain = Promise.resolve();
  function flush() {
    chain = chain.then(async () => {
      clearTimeout(timer);
      if (!C.enabled || !C.loaded || !S.pending || phase() === 'off' || (S.owner && S.owner !== C.uid)) return;
      const d = S.pending;
      await G.addBell(d);
      S.pending -= d; S.owner = C.uid; save();
    }).catch((e) => console.warn('새해 종 점수 저장 실패', e));
    return chain;
  }
  function gain(g) { S.pending += g; save(); clearTimeout(timer); timer = setTimeout(flush, 5000); }
  window.addEventListener('game2048:score', (e) => {
    lastGain = 0;
    const g = (e.detail && e.detail.gain) || 0;
    if (!g || !C.enabled || phase() !== 'make') return;
    lastGain = g; gain(g);
  });
  window.addEventListener('game2048:dscore', (e) => { const g = (e.detail && e.detail.gain) || 0; if (g && C.enabled && phase() === 'make') gain(g); });
  window.addEventListener('game2048:undo', () => { if (!lastGain) return; const g = lastGain; lastGain = 0; gain(-g); });   // 되돌리기로 얻은 점수는 빼요
  ['game2048:over', 'game2048:duel'].forEach((n) => window.addEventListener(n, () => flush()));
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else if (on()) { lockScreen(); beat(); refresh(true); } });
  window.addEventListener('cloud:ready', () => {
    if (S.owner && S.owner !== C.uid) S.pending = 0;   // 다른 계정 점수는 버려요
    S.owner = C.uid; save(); flush(); home();
  });

  // ============ 다 같이 모은 점수 ============
  const RE = /^nyb:(\d{1,8})$/;
  const bellOf = (owned) => (owned || []).reduce((m, x) => { const r = RE.exec(String(x)); return r ? Math.max(m, +r[1]) : m; }, 0);
  let users = null;
  const myScore = () => Math.max(0, bellOf(G.ownedList()) + (S.owner === C.uid ? S.pending : 0));
  // { goal, total, part: 0~1, list: [{ uid, name, s, me }] }. 아직 못 읽었으면 null
  function sum() {
    if (!users) return null;
    const week = users.reduce((a, u) => a + Math.max(0, window.AppWeekly.scoreOf(u, GOAL.week)), 0);
    const goal = GOAL.fixed || Math.min(GOAL.max, Math.max(GOAL.min, Math.round(week / 7 * GOAL.times / GOAL.step) * GOAL.step));
    const list = users.map((u) => ({ uid: u.uid, name: u.nickname || '친구', me: u.uid === C.uid, s: u.uid === C.uid ? myScore() : bellOf(u.owned) }));
    if (!list.some((x) => x.me)) list.push({ uid: C.uid, name: C.nickname || '나', me: true, s: myScore() });
    list.sort((a, b) => b.s - a.s);
    const total = list.reduce((a, x) => a + x.s, 0);
    return { goal, total, part: Math.min(1, total / goal), list: list.filter((x) => x.s > 0 || x.me) };
  }
  async function refresh(force) {
    if (!loggedIn()) return;
    try { users = await C.loadAll(!!force); } catch (e) { return; }
    paintHome(); if (on() && !busy) draw();
  }
  const has = (id) => G.ownedList().includes('nyc:' + id);
  const giftsLeft = (x) => (phase() !== 'after' ? [] : GIFTS.filter((g) => !has(g.id) && (!g.need || (x && x.total >= x.goal * g.need - 0.5))));
  const titleLeft = () => phase() === 'after' && myScore() > 0 && !G.ownedList().includes('title:' + TITLE);

  // ============ 종각 (그림은 188×380 도트를 화면 폭에 맞춰 키워요) ============
  const DIR = './images/newyear/';
  let scene = null, tap = 0;
  function buildScene() {
    const s = el('div', 'nb'); s.setAttribute('aria-hidden', 'true');
    const cv = el('canvas', 'nb__fx'); cv.width = 188; cv.height = 285;
    const hang = el('div', 'nb__hang'), dark = el('img', 'nb__dark'), gold = el('img', 'nb__gold'), line = el('i', 'nb__line'), log = el('img', 'nb__log');
    dark.src = DIR + 'bell-dark.webp'; gold.src = DIR + 'bell.webp'; log.src = DIR + 'log.webp';
    [dark, gold, log].forEach((i) => { i.alt = ''; i.draggable = false; });
    hang.append(dark, gold, line);
    s.append(cv, el('div', 'nb__waves'), hang, log, btn('nb__tap', '', () => { if (phase() === 'after' && Date.now() - tap > 700) ring(true); }));
    s.querySelector('.nb__tap').tabIndex = -1;
    return s;
  }
  function paintScene(p, part) {
    if (!scene) { scene = buildScene(); $('nbScene').appendChild(scene); }
    scene.dataset.sky = p === 'after' ? 'boom' : p === 'count' ? 'late' : 'day';
    const f = p === 'after' ? 1 : p === 'soon' ? 0 : part || 0;      // 0시가 되면 새해 빛으로 다 채워져요
    const cut = f >= 1 ? 0 : (20 + 104 * (1 - f)) / 128 * 100;
    scene.querySelector('.nb__gold').style.clipPath = `inset(${cut.toFixed(2)}% 0 0 0)`;
    const line = scene.querySelector('.nb__line'); line.hidden = !(f > 0 && f < 1); line.style.top = cut.toFixed(2) + '%';
    scene.classList.toggle('is-full', f >= 1);
  }
  // 종 치기: 나무가 뒤로 갔다가 '뎅—'
  let hitT = 0;
  function ring(mine) {
    if (!scene) return;
    tap = Date.now();
    const log = scene.querySelector('.nb__log'), hang = scene.querySelector('.nb__hang'), quiet = calm();
    log.classList.remove('go'); hang.classList.remove('hit'); void scene.offsetWidth;
    if (!quiet) log.classList.add('go');
    clearTimeout(hitT);
    hitT = setTimeout(() => {
      if (!on()) return;
      snd('temple', 0, { duck: 0.7 });
      hang.classList.add('hit');
      const w = scene.querySelector('.nb__waves'); w.textContent = '';
      for (let i = 0; i < (quiet ? 1 : 4); i++) { const r = el('i'); r.style.animationDelay = i * 0.35 + 's'; w.appendChild(r); }
      if (mine) burst();
    }, quiet ? 0 : 420);
  }

  // ---------- 폭죽 (도트 캔버스) ----------
  const COL = ['#ffd257', '#ff6a5e', '#6fe39a', '#7cd0ff', '#ffa0e0'];
  let shells = [], conf = [], raf = 0, nextB = 0, party = 0;
  function burst(t) {
    const k = Math.floor(Math.random() * 5);
    shells.push({ x: 28 + Math.random() * 132, y: 98 + Math.random() * 110, r: 16 + Math.random() * 16, k, t: t || performance.now(), rot: Math.random() });
    if (!t) return;
    snd('nypop', Math.random());
  }
  function paintFx(now) {
    const cv = scene.querySelector('canvas'), g = cv.getContext('2d');
    g.clearRect(0, 0, 188, 285);
    shells = shells.filter((s) => now - s.t < 1700);
    shells.forEach((s) => {
      const a = Math.max(0, (now - s.t) / 1700), grow = 1 - Math.pow(1 - a, 3);
      for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 16; i++) {
        const th = i * Math.PI / 8 + s.rot + ring * 0.2;
        for (let tail = 0; tail < 3; tail++) {
          const r = s.r * grow * (1 - ring * 0.3) - tail * 2.4; if (r < 1) continue;
          g.globalAlpha = Math.max(0, (1 - a) * (1 - tail * 0.3));
          g.fillStyle = tail === 0 && a < 0.5 ? '#fffdf0' : COL[(s.k + (ring + i) % 2) % 5];
          const z = tail === 0 ? 2 : 1;
          g.fillRect(Math.round(s.x + r * Math.cos(th)), Math.round(s.y + r * Math.sin(th) + a * a * 14), z, z);
        }
      }
    });
    conf.forEach((c) => { g.globalAlpha = 0.9; g.fillStyle = COL[c.k]; g.fillRect(Math.round(c.x + Math.sin(now / 400 + c.p) * 4), Math.round(c.y), 2, 2); });
    g.globalAlpha = 1;
  }
  let prev = 0;
  function loop(now) {
    raf = 0;
    if (!on() || phase() !== 'after' || !scene) return;
    const dt = Math.min(60, now - prev);
    if (dt >= 30) {                                    // 도트라 1초에 30번이면 충분해요
      prev = now;
      if (now > nextB) { burst(now); nextB = now + (now - party < 20000 ? 350 + Math.random() * 600 : 1800 + Math.random() * 1600); }
      conf.forEach((c) => { c.y += dt * c.v; if (c.y > 285 && now - party < 20000) c.y = 74; });
      conf = conf.filter((c) => c.y <= 285);
      paintFx(now);
    }
    raf = requestAnimationFrame(loop);
  }
  function fireworks() {
    if (calm()) {                                      // 동작 줄이기: 활짝 핀 폭죽을 가만히 보여줘요
      const now = performance.now(); shells = [[34, 120, 24], [150, 116, 22], [154, 180, 18], [32, 194, 18]].map(([x, y, r], i) => ({ x, y, r, k: i, t: now - 500, rot: 0 })); conf = []; paintFx(now); return;
    }
    party = performance.now(); nextB = 0; prev = 0;
    conf = Array.from({ length: 46 }, (_, i) => ({ x: Math.random() * 188, y: 74 - Math.random() * 160, v: 0.02 + Math.random() * 0.025, k: i % 5, p: i }));
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function show() { fireworks(); ring(false); }        // 0시, 그리고 새해에 이 화면을 열 때

  // ============ 함께 기다리는 친구 · 화면 켜 두기 (카운트다운 동안만) ============
  let waiting = [], unwatch = null, beatT = 0, lock = null;
  function beat() { if (on() && phase() === 'count' && loggedIn() && !document.hidden) C.bellHere().catch(() => {}); }
  async function lockScreen() {
    if (lock || !on() || phase() !== 'count' || document.hidden || !navigator.wakeLock) return;
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); if (!on()) unlock(); } catch (e) { lock = null; }
  }
  function unlock() { if (lock) { lock.release().catch(() => {}); lock = null; } }
  function waitOn() {
    if (unwatch || !loggedIn()) return;
    beat(); beatT = setInterval(beat, 60e3); lockScreen();
    unwatch = C.watchCafe((list) => {
      waiting = list.filter((h) => h.hi && h.hi.to === 'nybell' && Date.now() - h.at < 150e3).map((h) => h.uid);
      if (on() && phase() === 'count' && !busy) paintWait();
    });
  }
  function waitOff() {
    if (!unwatch) return;
    unwatch(); unwatch = null; clearInterval(beatT); unlock(); waiting = [];
    if (loggedIn()) C.cafeHere(false).catch(() => {});
  }
  function paintWait() {
    const b = $('nbWait'); if (!b) return;
    const names = waiting.map((u) => (u === C.uid ? C.nickname || '나' : ((users || []).find((x) => x.uid === u) || {}).nickname || '친구'));
    b.textContent = names.length > 1 ? `지금 ${names.length}명이 함께 기다려요: ${names.join(', ')}` : '친구들도 곧 올 거예요';
  }

  // ============ 화면 ============
  let env = {}, busy = false, gift = null, err = '', last = phase(), tick = 0, poll = 0, shown = -1;
  const list = (x) => { const f = el('div', 'nbfr'); x.list.forEach((r) => { const d = el('div', r.me ? 'me' : ''); d.append(el('span', '', r.name), el('b', '', num(r.s))); f.appendChild(d); }); return f; };
  function bar(x) {
    const b = el('div', 'nbbar'), i = el('i'); i.style.width = (x.part * 100).toFixed(1) + '%'; b.appendChild(i);
    const row = el('div', 'nbsteps');
    GIFTS.filter((g) => g.need).forEach((g) => {
      const ok = x.total >= x.goal * g.need - 0.5, s = el('span', ok ? 'ok' : '');
      s.append(el('b', '', man(x.goal * g.need) + (ok ? ' ✓' : '')), el('em', '', giftName(g).replace('몬스터 알', '알')));
      row.appendChild(s);
    });
    const w = el('div'); w.append(b, row); return w;
  }
  const left = () => Math.max(0, Math.ceil((T.zero - Date.now()) / 1000));
  function paintLeft() {
    const n = left(), c = $('nbLeft'); if (!c || n === shown) return;
    shown = n;
    const hot = n <= 10 && n > 0;
    c.textContent = hot ? n : `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
    c.classList.toggle('is-hot', hot);
    if (hot) { snd('nytick', n); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
  }

  function draw() {
    const box = $('nbBox'); if (!box || !on()) return;
    const p = phase(), x = sum();
    paintScene(p, x ? x.part : 0);
    box.textContent = ''; shown = -1;
    const say = (cls, text) => box.appendChild(el('p', 'nbsay' + (cls ? ' ' + cls : ''), text));
    if (p === 'off') { say('big', Date.now() < T.soon ? '12월 31일에 열려요' : '이벤트가 끝났어요'); return; }
    if (!loggedIn()) { say('big', '로그인하면 함께할 수 있어요'); return; }
    if (p === 'soon') {
      say('big', '31일 오전 6시에 시작해요');
      const c = el('div', 'nbpn'); c.appendChild(el('p', '', '31일 하루 동안 다 같이 낸 점수로 새해 종을 채우고, 1월 1일 0시에 함께 종을 쳐요. 일반·오늘의 도전·듀얼·토너먼트에서 낸 점수를 모두 세요.')); box.appendChild(c); return;
    }
    if (p === 'make') {
      const c = el('div', 'nbpn');
      if (x) { const h = el('div', 'nbpn__h'); h.append(el('b', '', num(x.total) + '점'), el('span', '', `목표 ${num(x.goal)}점`)); c.append(h, bar(x), list(x)); }
      else c.appendChild(el('p', '', '모은 점수를 불러오고 있어요…'));
      box.appendChild(c);
      box.appendChild(btn('btn btn--wide nbgo', '한 판 하러 가기', () => { if (env.go) env.go('modes'); }));
      say('', '밤 11시 50분까지 모아요 · 0시에 종을 쳐요');
      return;
    }
    if (p === 'count') {
      say('', '새해까지');
      const c = el('div', 'nbcd'); c.id = 'nbLeft'; box.appendChild(c); paintLeft();
      const q = el('div', 'nbpn nbpn--c');
      if (x) { const h = el('p'); h.append(el('b', '', x.part >= 1 ? '종이 완성됐어요!' : `종을 ${Math.floor(x.part * 100)}% 채웠어요`), document.createTextNode(` 다 같이 ${num(x.total)}점`)); q.appendChild(h); }
      const w = el('p'); w.id = 'nbWait'; q.appendChild(w); box.appendChild(q); paintWait();
      say('', '이 화면을 켜 두면 0시에 종이 울려요'); say('', '소리를 켜 두세요');
      return;
    }
    const t = el('div', 'nbtl'); t.setAttribute('aria-label', '2027'); [...'2027'].forEach((d, i) => { const b = el('i', '', d); b.style.animationDelay = 0.25 + i * 0.14 + 's'; t.appendChild(b); }); box.appendChild(t);
    const m = el('div', 'nbpn nbpn--c nbhny'); m.append(el('b', '', '새해 복 많이 받으세요!'), el('p', '', '종을 누르면 나도 칠 수 있어요')); box.appendChild(m);
    const n = giftsLeft(x).length || titleLeft();
    const b = btn('btn btn--wide nbgo', n ? '새해 선물 받기' : '새해 선물을 모두 받았어요', () => { gift = 'open'; err = ''; draw(); refresh(true); });
    b.disabled = !n; box.appendChild(b);
    if (gift) box.appendChild(drawGift(x));
  }

  function drawGift(x) {
    const done = gift !== 'open', pop = el('div', 'nypop'), c = el('div', 'nypop__c nbgift');
    c.append(el('h3', '', '2027년 1월 1일'), el('b', 'nypop__n', done ? '새해 선물을 받았어요' : '새해 선물이 왔어요'));
    const row = (img, name, why, ok) => {
      const r = el('div', 'nbr' + (ok ? '' : ' no')), i = el('i', 'nbr__im' + (img ? '' : ' nbr__im--gold')), s = el('span');
      if (img) i.style.backgroundImage = `url(${img})`;
      s.append(el('b', '', name), document.createTextNode(why)); r.append(i, s); c.appendChild(r);
    };
    GIFTS.forEach((g) => {
      const ok = !g.need || (x && x.total >= x.goal * g.need - 0.5);
      row(g.tk ? egg(g.tk) : '', giftName(g), !g.need ? '모두에게 드리는 새해 선물' : x ? `${man(x.goal * g.need)} 점${ok ? ' 달성' : '까지 못 채웠어요'}${ok && g.need === 1 ? ', 종 완성' : ''}` : '확인하고 있어요', ok);
    });
    row(DIR + 'bell.webp', `칭호 '${titleName()}'`, myScore() > 0 ? '점수를 보탠 친구만' : '점수를 보탠 친구만 받아요', myScore() > 0);
    if (err) c.appendChild(el('p', 'nyerr', err));
    if (!done) {
      const b = btn('btn', busy ? '받는 중…' : x ? '모두 받기' : '불러오는 중…', claim); b.disabled = busy || !x; c.appendChild(b);
      const no = btn('btn btn--sub', '나중에', () => { gift = null; draw(); }); no.disabled = busy; c.appendChild(no);
      c.appendChild(el('p', 'nbgift__s', '1월 3일 밤 12시까지 받을 수 있어요'));
    } else {
      if (gift.title && titleRow() && env.saveTitle && !(env.title && env.title() === TITLE)) {
        const w = btn('btn', '칭호 달기', async () => { w.disabled = true; try { await env.saveTitle(TITLE); if (env.toast) env.toast('칭호를 달았어요'); draw(); } catch (e) { w.disabled = false; if (env.toast) env.toast('저장하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); } });
        c.appendChild(w);
      }
      c.appendChild(btn('btn btn--sub', '확인', () => { gift = null; draw(); }));
    }
    pop.appendChild(c); return pop;
  }
  async function claim() {
    if (busy) return;
    busy = true; err = ''; draw();
    try {
      await flush();                                   // 밤 11시 50분 전에 모았지만 아직 못 올린 점수가 있으면 먼저 올려요
      users = await C.loadAll(true);
      const x = sum(), got = await G.claimBell(giftsLeft(x), myScore() > 0 ? TITLE : '');
      gift = got; snd('record');
    } catch (e) { err = e && e.user ? e.message : '지금은 받을 수 없어요. 잠시 뒤에 다시 눌러 주세요.'; }
    busy = false; draw(); home();
  }

  function open(e) {
    env = e || env; draw(); refresh(true); flush();
    clearInterval(tick); clearInterval(poll);
    tick = setInterval(step, 200); poll = setInterval(() => { if (phase() !== 'after' && !document.hidden) refresh(true); }, 30e3);
    if (phase() === 'count') waitOn();
    if (phase() === 'after' && loggedIn()) show();
  }
  function leave() {
    clearInterval(tick); clearInterval(poll); clearTimeout(hitT); tick = poll = 0;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    shells = []; conf = []; gift = null; err = ''; waitOff();
  }

  // ============ 시간이 넘어갈 때 (모으기 → 카운트다운 → 0시) ============
  function step() {
    const p = phase();
    if (p === 'count' && on()) paintLeft();
    if (p === last) return;
    const was = last; last = p;
    if (p === 'after' && window.AppXmas) window.AppXmas.apply(true);   // 눈·알록달록 전구를 기다리지 않고 0시에 바로 노란 조명으로 바꿔요
    if (on()) {
      if (p === 'count') { flush(); waitOn(); }
      if (p === 'after') waitOff();
      draw(); if (p === 'after' && loggedIn()) show();
      refresh(true);
    } else {
      if (loggedIn() && was === 'make' && p === 'count') { flush(); note('새해 카운트다운이 시작됐어요! 홈에서 들어와요'); }
      if (loggedIn() && p === 'after') note('새해 복 많이 받으세요! 홈에 새해 선물이 있어요');
      home();
    }
  }
  function note(msg) { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 4000); }
  setInterval(step, 1000);

  // ============ 홈 카드 ============
  function paintHome() {
    const box = $('homeBell'); if (!box) return;
    const p = phase(), x = sum(), gl = giftsLeft(x).length || titleLeft();
    box.hidden = !loggedIn() || p === 'off' || (p === 'after' && !gl && Date.now() >= T.ring);
    box.textContent = ''; if (box.hidden) return;
    const part = p === 'after' ? 1 : p === 'soon' || !x ? 0 : x.part;
    const im = el('span', 'nbmini'), g = el('i'); g.style.clipPath = `inset(${part >= 1 ? 0 : ((20 + 104 * (1 - part)) / 128 * 100).toFixed(1)}% 0 0 0)`; im.appendChild(g);
    const t = el('span', 'nyhome__t'); t.appendChild(el('b', '', p === 'after' ? '2027 새해 종' : '새해 종 만들기'));
    t.appendChild(document.createTextNode(p === 'soon' ? '31일 오전 6시에 시작해요' : p === 'count' ? '0시까지 카운트다운 중!' : p === 'after' ? (gl ? '새해 선물이 도착했어요' : '종 치러 놀러 오세요') : x ? `지금 ${num(x.total)}점` : '다 같이 점수를 모아요'));
    if (p === 'make' && x) { const b = el('span', 'nbmini__bar'), i = el('i'); i.style.width = (x.part * 100).toFixed(1) + '%'; b.appendChild(i); t.appendChild(b); }
    box.append(im, t, el('span', 'btn nyhome__b' + (p === 'soon' || (p === 'after' && !gl) ? ' btn--sub' : ''), p === 'count' ? '들어가기' : gl ? '받기' : '보기'));
  }
  function home() { paintHome(); if (phase() !== 'off') refresh(false); }

  window.addEventListener('screenchange', (e) => { if (e.detail === 'home') home(); if (e.detail !== 'nybell') leave(); });
  window.addEventListener('gold:change', () => { paintHome(); if (on() && !busy) draw(); });

  window.AppBell = { open, home, flush, _debug: { phase, sum, T, GIFTS, GOAL } };
})();
