// 2048 단독 버전 (서버·로그인 없이 기기 안에서만 동작해요)
// - 최고 점수/최고 타일, 진행 중인 판은 localStorage 에 저장돼서 앱을 껐다 켜도 이어져요
// - ES module 을 쓰지 않아서 file:// 나 Android WebView 에서도 그대로 열려요
(() => {
  'use strict';

  // ============ 설정 (숫자는 여기서만 바꾸면 돼요) ============
  const SIZE = 4;
  const WIN_TILE = 2048;
  const SWIPE_MIN = 24;     // 이 거리(px) 이상 밀어야 스와이프로 인정
  // 타일 움직임: 기본 / 간략 (간략은 빠르게 이동하고 효과 없이 단순하게). 설정 화면에서 바꾸고 이 기기에 기억해요
  const MOTION_KEY = 'game2048.motion';
  let lite = false;
  try { lite = localStorage.getItem(MOTION_KEY) === 'lite'; } catch (e) { /* 저장소를 못 써도 게임은 돼요 */ }
  // 화면 고르기 (일반 모드만): 'now' 지금 화면 / 'classic' 처음의 2048 — 이 게임이 시작된 추억카드뽑기의 2048 화면·타일 그림 그대로 (css/classic.css, images/classic/)
  // 화면만 달라요. 판·점수·최고 점수·미션·보상은 일반 모드 하나라서, 두던 판 중간에 바꿔도 그대로 이어져요
  const SKIN_KEY = 'game2048.skin';
  let skin = 'now';
  try { if (localStorage.getItem(SKIN_KEY) === 'classic') skin = 'classic'; } catch (e) { /* 무시 */ }
  const classic = () => skin === 'classic' && mode === 'normal' && !duelCtx;
  const animMs = () => (lite ? 70 : classic() ? 110 : 150);   // 타일 이동 시간 (css 의 --tms 로 같은 값이 들어가요)
  const SETTLE_GAP = 24;   // 이동이 끝까지 간 뒤에 합치기·새 타일을 처리해요 (애니메이션은 다음 화면 갱신부터 시작해서 딱 맞추면 도착 전에 끊겨 보여요)
  let sliding = false;      // 타일이 미끄러지는 중인지 (조커 처리 중에는 눌러 둔 방향을 기억하지 않아요)
  let pend = '';            // 이동 중에 눌린 마지막 방향 한 번을 기억해 뒀다가 바로 이어서 해요
  const FOUR_RATE = 0.1;    // 새 타일이 4 로 나올 확률
  const STORE_KEY = 'game2048.v1';
  // 타일 이미지는 js/themes.js 의 테마가 정해요 (파일 이름이 타일 숫자, 범위를 넘으면 big). 없으면 색깔 타일로 나와요.

  const $ = (id) => document.getElementById(id);

  // ============ 저장 ============
  let saved = { best: 0, bestTile: 0, plays: 0, game: null, challenge: null, runs: {} };   // challenge: 오늘의 도전 { day, game, done, score, tile }
  // 기록이 바뀌면 알려줘요 (클라우드 저장 쪽에서 이 이벤트를 들어요)
  const emit = (name, detail) => { try { window.dispatchEvent(new CustomEvent(name, { detail })); } catch (e) { /* 무시 */ } };
  try { saved = Object.assign(saved, JSON.parse(localStorage.getItem(STORE_KEY) || '{}')); } catch (e) { /* 저장소를 못 써도 게임은 돼요 */ }
  // 시즌: 최고 점수는 한 달마다 새로 시작해요 (season.js). 지난 시즌 기록은 pseason/pbest 에 남아요
  function rollover() {
    const cur = window.AppSeason ? window.AppSeason.key() : '';
    if (!cur) return false;
    if (!saved.season) { saved.season = cur; return true; }   // 시즌이 생기기 전 기록은 이번 시즌으로 이어가요
    if (saved.season === cur) return false;
    if ((saved.best || 0) > 0 && (!saved.pseason || saved.season > saved.pseason || (saved.season === saved.pseason && saved.best > (saved.pbest || 0)))) { saved.pseason = saved.season; saved.pbest = saved.best; }
    saved.season = cur; saved.best = 0; saved.bestJk = false;
    return true;
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)); } catch (e) { /* 무시 */ }
  }

  if (rollover()) save();   // 앱을 연 사이에 달이 바뀌었으면 새 시즌으로

  // ============ 게임 ============
  const DIRS = { left: [0, -1], up: [-1, 0], right: [0, 1], down: [1, 0] };
  let tiles = [];          // { v, r, c, el }
  let score = 0, maxTile = 0;
  let over = false, locked = false, winShown = false;
  let undoSnap = null;
  let freeUndo = false;         // 처음의 2048 화면의 '되돌리기 (1)' 을 이 판에서 썼는지 (판마다 1번 공짜, 조커 1장 쓴 것으로 세요)
  let jk = 0, picking = null;   // 이번 판에 쓴 조커 수 / 지우기·올리기에서 타일을 고르는 중인 조커
  // 신기록 폭죽 (일반 모드 + 일반 규칙 듀얼·토너먼트): bb = 이 판을 시작할 때의 최고 점수, nr = 이 판에서 이미 터뜨렸는지. 판당 한 번, 기록이 0이면 안 터져요 (js/record-fx.js)
  let bb = 0, nr = false;
  const JOKER_MAX = 3;          // 한 판에 쓸 수 있는 조커 수
  let toastTimer = null;
  // 모드: 'normal' 평소 게임 / 'challenge' 오늘의 도전 (하루 한 판, 모두 같은 시작과 같은 새 타일 순서)
  let mode = 'normal', rngState = 0;
  // 기록 도전 모드: 'timeattack' 3분 안에 최고 점수 / 'limit' 100수 안에 최고 점수. 조커 없이, 이어하기 없이 한 번에 끝나요
  const RUN_SECONDS = 180, RUN_MOVES = 100;
  const RUN_KIND = { timeattack: 'ta', limit: 'ml' };
  const isRun = () => mode === 'timeattack' || mode === 'limit';
  let runMoves = 0, runStart = 0, runTimer = null;
  let duelCtx = null;   // 듀얼 중이면 { id, seed, label } — 같은 시작 배치·같은 새 타일 순서로, 한 번만 해요 (기록은 듀얼 쪽으로 가요)
  // 일반 규칙 듀얼·토너먼트(시간·수 제한 없음)는 더 못 움직일 때까지 끝까지 두면 내 최고 점수·최고 타일에도 들어가요 (endDuelNormal).
  // 도중에 나가거나 앱이 꺼져서 그 점수로 끝난 판, 타임어택·수 제한 듀얼은 듀얼 점수로만 쓰고 기록에는 안 넣어요
  const weekNow = () => (window.AppWeekly ? window.AppWeekly.key() : today());
  const today = () => (window.AppGold ? window.AppGold.dayKey() : new Date().toISOString().slice(0, 10));
  function hashSeed(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rand() {
    if (mode !== 'challenge' && !duelCtx) return Math.random();
    rngState = (rngState + 0x6D2B79F5) >>> 0;
    let t = rngState; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  function setPos(t) { t.el.style.setProperty('--r', t.r); t.el.style.setProperty('--c', t.c); }

  // 처음의 2048 타일 그림 (고른 타일 테마와 상관없이 원래 그림. 지금 12귀월 그림은 나중에 새로 그린 거라 따로 둬요)
  const CLASSIC_TILES = { dir: './images/classic/', values: Array.from({ length: 14 }, (_, i) => 2 ** (i + 1)) };
  const imgFor = (v) => window.AppThemes.imgOf(v, classic() ? CLASSIC_TILES : undefined);

  function paint(t) {
    t.el.dataset.v = t.v > WIN_TILE ? 'big' : String(t.v);
    window.AppThemes.face(t.el.firstChild, t.v, classic() ? CLASSIC_TILES : undefined);   // 숫자 (한자 숫자 테마면 한자)
    t.el.classList.toggle('long', String(t.v).length >= 4);
    const img = imgFor(t.v);
    t.el.classList.toggle('has-img', !!img);
    // CSS 변수 안의 url() 은 CSS 파일 위치 기준이라, 페이지 기준 절대 주소로 바꿔 넣어요
    if (img) t.el.style.setProperty('--img', `url("${new URL(img, document.baseURI).href}")`);
    else t.el.style.removeProperty('--img');
  }

  // 합쳐진 타일 효과: 숫자가 클수록 크게 통통, 128부터 빛 고리, 512부터 반짝임 (모션 줄이기 설정이면 크기 변화 없이 조용히)
  const calm = () => !!(window.AppMotion ? window.AppMotion.reduce() : (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches));
  function addFx(el, cls, ms) { const i = document.createElement('i'); i.className = cls; el.appendChild(i); setTimeout(() => i.remove(), ms); return i; }
  function popFx(t) {   // 강제 리플로우 없이 (웹 애니메이션 + 삽입되는 요소의 CSS 애니메이션만 써서 폰에서도 가벼워요)
    if (lite) return;   // 간략 모드: 합쳐져도 아무 효과 없이
    const el = t.el, v = t.v, pop = v <= 16 ? 1.12 : v <= 64 ? 1.16 : v <= 256 ? 1.2 : 1.26;
    el.classList.add('is-pop'); clearTimeout(el._pt); el._pt = setTimeout(() => el.classList.remove('is-pop'), 260);
    if (calm()) return;
    const sp = el.firstChild;
    if (classic()) {   // 처음의 2048: 크기와 상관없이 똑같이 한 번 통통
      if (sp && sp.animate) sp.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)', offset: 0.5 }, { transform: 'scale(1)' }], { duration: 160, easing: 'ease-out' });
      return;
    }
    if (sp && sp.animate) sp.animate([{ transform: 'scale(1)' }, { transform: `scale(${pop})`, offset: 0.42 }, { transform: 'scale(1)' }], { duration: 200, easing: 'ease-out' });
    if (v >= 128) addFx(el, 'ring', 500);
    if (v >= 512) {
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI * 2 * i) / 4 + Math.PI / 4 + Math.random() * 0.4, d = 38 + Math.random() * 14, sp2 = addFx(el, 'spark', 700);
        sp2.style.setProperty('--dx', `${Math.cos(a) * d}px`); sp2.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      }
    }
  }

  // 테마 그림을 미리 읽어 두면 처음 그 숫자가 나올 때 끊기지 않아요 (폰은 그림을 풀어 그리는 데 시간이 걸려요)
  let kept = [];
  function preloadImgs() {
    try {
      const T = window.AppThemes; if (!T || !T.imgOf) return;
      const seen = new Set(); kept = [];
      for (let k = 1; k <= 17; k++) {
        const u = imgFor(Math.pow(2, k)); if (!u || seen.has(u)) continue;
        seen.add(u); const im = new Image(); im.src = new URL(u, document.baseURI).href; if (im.decode) im.decode().catch(() => {}); kept.push(im);
      }
    } catch (e) { /* 미리 읽기는 없어도 돼요 */ }
  }

  function makeTile(v, r, c, cls) {
    const el = document.createElement('div');
    el.className = 'tile' + (cls ? ' ' + cls : '');
    el.appendChild(document.createElement('span'));
    const t = { v, r, c, el };
    paint(t); setPos(t);
    $('tiles').appendChild(el);
    tiles.push(t);
    if (v > maxTile) maxTile = v;
    return t;
  }

  function cellMap() {
    const m = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
    tiles.forEach((t) => { m[t.r][t.c] = t; });
    return m;
  }

  function addRandomTile() {
    const m = cellMap(), empty = [];
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (!m[r][c]) empty.push([r, c]);
    if (!empty.length) return;
    const [r, c] = empty[Math.floor(rand() * empty.length)];
    makeTile(rand() < FOUR_RATE ? 4 : 2, r, c, 'is-new');
  }

  function canMove() {
    const m = cellMap();
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      if (!m[r][c]) return true;
      if (c + 1 < SIZE && m[r][c + 1] && m[r][c + 1].v === m[r][c].v) return true;
      if (r + 1 < SIZE && m[r + 1][c] && m[r + 1][c].v === m[r][c].v) return true;
    }
    return false;
  }

  const snapshot = () => ({ tiles: tiles.map((t) => ({ v: t.v, r: t.r, c: t.c })), score, maxTile, rs: rngState });

  function restore(s) {
    $('tiles').innerHTML = ''; tiles = []; maxTile = 0;
    s.tiles.forEach((t) => makeTile(t.v, t.r, t.c));
    score = s.score; maxTile = s.maxTile;
    if (Number.isInteger(s.rs)) rngState = s.rs >>> 0;   // 되돌리면 새 타일 순서도 되돌아가요
  }

  function move(dirName) {
    if (locked) { if (sliding && !over) pend = dirName; return; }
    if (over) return;
    const [dr, dc] = DIRS[dirName];
    const m = cellMap(), before = snapshot();
    let moved = false;
    const dead = [], grown = [];

    for (let i = 0; i < SIZE; i++) {
      const line = [];
      for (let k = 0; k < SIZE; k++) {
        const idx = (dr + dc > 0) ? SIZE - 1 - k : k;   // 움직이는 쪽 가장자리 칸부터
        line.push(dr === 0 ? [i, idx] : [idx, i]);
      }
      const out = [];
      let merged = null;
      line.forEach(([r, c]) => {
        const t = m[r][c];
        if (!t) return;
        const last = out[out.length - 1];
        if (last && last.v === t.v && merged !== last) {
          t.r = last.r; t.c = last.c;
          dead.push(t);
          last.v *= 2; grown.push(last); merged = last;
          score += last.v; moved = true;
        } else {
          const [tr, tc] = line[out.length];
          if (t.r !== tr || t.c !== tc) moved = true;
          t.r = tr; t.c = tc; out.push(t);
        }
      });
    }

    if (!moved) return;
    undoSnap = before; locked = true; sliding = true;
    if (isRun()) { runMoves++; if (mode === 'timeattack' && !runStart) startClock(); }
    emit('game2048:move');
    tiles.forEach(setPos);
    updateHud();

    setTimeout(() => {
      dead.forEach((t) => t.el.remove());
      tiles = tiles.filter((t) => !dead.includes(t));
      grown.forEach((t) => {
        paint(t);
        if (t.v > maxTile) maxTile = t.v;
        popFx(t);
      });
      if (grown.length) {
        emit('game2048:merge', { values: grown.map((t) => t.v) });
        // 처음 만든 타일이면 도감에 새로 등록돼요 (최고 타일은 이 다음에 기록돼요)
        const top = Math.max(...grown.map((t) => t.v));
        if (top > (saved.bestTile || 0)) {
          const nm = classic() ? '' : window.AppThemes.get().names[top];
          toast(nm ? `새 타일 발견! ${top} · ${nm}` : `새 타일 발견! ${top}`);
          emit('game2048:discover', { value: top });
        }
      }
      addRandomTile();
      locked = false; sliding = false;
      afterMove();
      if (pend) { const d = pend; pend = ''; if (!over && !$('modal').classList.contains('show')) move(d); }
    }, animMs() + SETTLE_GAP);
  }

  function afterMove() {
    if (duelCtx && mode === 'normal') { duelGain(); checkNewBest(); updateHud(); if (!canMove()) endDuelNormal(); return; }
    if (isRun()) { runAfterMove(); return; }
    emit('game2048:score', { score, gain: undoSnap ? Math.max(0, score - undoSnap.score) : 0 });
    recordBest();
    checkNewBest();
    if (maxTile >= WIN_TILE && !winShown) { winShown = true; saveGame(); updateHud(); showModal('🎉 2048 달성!', true); emit('game2048:win'); return; }
    if (!canMove()) {
      over = true; saved.plays = (saved.plays || 0) + 1;
      if (mode === 'challenge') endChallenge();
      saveGame(); updateHud(); showModal(mode === 'challenge' ? '오늘의 도전 끝' : '게임 오버', false); emit('game2048:over'); emit('game2048:record'); emit('game2048:xp', { score, kind: mode });   // 몬스터 경험치 (monster.js) — 일반 판·오늘의 도전 모두
      return;
    }
    saveGame(); updateHud();
  }

  // ============ 기록 · 저장 ============
  function recordBest() {
    let changed = rollover();   // 켜 둔 채로 달이 바뀐 경우
    if (changed) { if (!saved.best) bb = 0; updateHud(); }   // 판 도중에 새 시즌이 되면 이번 판은 폭죽 없이
    if (score > saved.best) { saved.best = score; saved.bestJk = mode === 'normal' && jk > 0; changed = true; }   // 조커를 쓴 판의 기록은 (조커사용) 표시가 붙어요
    if (maxTile > saved.bestTile) { saved.bestTile = maxTile; changed = true; }
    if (changed) { save(); emit('game2048:record'); }
  }

  // 이 판에서 처음으로 내 최고 기록을 넘는 순간 한 번만 알려요 (다른 기기 기록이 더 높으면 그것까지 넘어야 해요)
  function checkNewBest() {
    if (mode !== 'normal' || nr || bb <= 0) return;   // 일반 규칙 듀얼·토너먼트도 (끝까지 두면 기록이 돼요)
    if (score > bb && score >= (saved.best || 0)) { nr = true; updateHud(); emit('game2048:newbest', { score, prev: bb }); }
  }

  function saveGame() {
    if (isRun() || duelCtx || left) return;   // 기록 도전 판·듀얼 판(막 나온 판도)은 저장하지 않아요 (일반 판이 덮어써지면 안 돼요)
    // 끝난 판은 이어하지 않고 지워요 (다음에 켜면 새 판)
    const g = over ? null : { ...snapshot(), jk, fu: freeUndo, winShown, bb, nr };
    if (mode === 'challenge') { if (saved.challenge) saved.challenge.game = g; }
    else saved.game = g;
    save();
  }

  // ============ 화면 ============
  function updateHud() {
    $('score').textContent = score;
    $('maxTile').textContent = maxTile || '-';
    if (isRun()) {
      const left = mode === 'timeattack' ? Math.max(0, RUN_SECONDS - (runStart ? Math.floor((Date.now() - runStart) / 1000) : 0)) : RUN_MOVES - runMoves;
      $('bestLbl').textContent = mode === 'timeattack' ? '남은 시간' : '남은 수';
      $('best').textContent = mode === 'timeattack' ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : String(left);
      $('best').parentNode.classList.toggle('hud__box--low', mode === 'timeattack' ? left <= 10 : left <= 10);
    } else {   // 일반 판·일반 규칙 듀얼(끝까지 두면 기록에 들어가요)
      $('bestLbl').textContent = classic() ? '내 최고' : '최고 점수';
      $('best').textContent = Math.max(saved.best, score) || '-';
      $('best').parentNode.classList.remove('hud__box--low');
    }
    $('best').parentNode.classList.toggle('hud__box--rec', mode === 'normal' && nr);   // 신기록 중: 최고 점수 칸이 금색으로 빛나며 점수를 따라 올라가요
    if (classic()) updateClassic();
    updateJokers();
    if (duelCtx && !duelCtx.rt && !duelCtx.tn) emit('game2048:duelhud');   // 보통 듀얼: 위쪽 상대 카드의 내 점수·줄다리기 (app.js oppTick)
  }

  // 처음의 2048 화면에만 있는 칸: 상대 최고(친구들 중 이번 시즌 최고 점수)와 되돌리기 (1)
  let otherBest = 0;
  function updateClassic() {
    const left = freeUndo || jk >= JOKER_MAX ? 0 : 1;
    $('otherBest').textContent = otherBest || '-';
    $('undoBtn').textContent = `↩ 되돌리기 (${left})`;
    $('undoBtn').disabled = !left || !undoSnap || over;
  }
  async function loadOtherBest() {
    const C = window.AppCloud;
    if (!C || !C.loadAll || !C.uid) return;
    try {
      const list = await C.loadAll();
      otherBest = list.reduce((m, u) => (u.uid === C.uid ? m : Math.max(m, window.AppSeason.bestOf(u))), 0);
      if (classic()) updateClassic();
    } catch (e) { /* 못 받으면 '-' 로 둬요 */ }
  }

  function updateJokers() {
    const have = window.AppGold ? window.AppGold.jokers() : {};
    document.querySelectorAll('#jokers [data-joker]').forEach((b) => {
      const k = b.dataset.joker, n = have[k] || 0;
      b.querySelector('i').textContent = n;
      b.classList.toggle('joker--empty', n <= 0);
      b.classList.toggle('joker--on', picking === k);
      b.disabled = over || jk >= JOKER_MAX;
    });
    $('jkNote').textContent = picking ? (picking === 'erase' ? '없앨 타일을 눌러 주세요' : '한 단계 올릴 타일을 눌러 주세요')
      : `이번 판 조커 ${jk}/${JOKER_MAX}${jk ? ' · (조커사용)' : ''}`;
  }

  function showModal(title, win) {
    $('modalTitle').textContent = title;
    if ($('modalMonXp')) $('modalMonXp').hidden = true;   // 몬스터 경험치 줄은 monster.js 가 판 끝에 채워요
    if (duelCtx) {
      $('modalStats').innerHTML = `점수 <b>${score}</b> · 최고 타일 <b>${maxTile}</b>${mode === 'normal' ? `<br>최고 점수 <b>${Math.max(saved.best, score)}</b>${nr ? ' ★' : ''}` : ''}`;
      $('modalNote').textContent = runNote;
      $('continueBtn').style.display = 'none';
      $('modal').classList.add('show');
      return;
    }
    if (isRun()) {
      const rb = (saved.runs[RUN_KIND[mode]] || {});
      $('modalStats').innerHTML = `점수 <b>${score}</b> · 최고 타일 <b>${maxTile}</b><br>이번 주 내 최고 <b>${rb.w === weekNow() ? rb.s : score}</b>`;
      $('modalNote').textContent = runNote;
      $('continueBtn').style.display = 'none';
      $('modal').classList.add('show');
      return;
    }
    $('modalStats').innerHTML = `점수 <b>${score}</b> · 최고 타일 <b>${maxTile}</b><br>최고 점수 <b>${Math.max(saved.best, score)}</b>${mode === 'normal' && jk ? '<br>(조커사용)' : ''}`;
    $('modalNote').textContent = mode === 'challenge' && over ? '오늘은 한 판만 도전할 수 있어요. 내일 오전 6시에 새 도전이 열려요.' : (win && maxTile >= WIN_TILE ? '계속해서 더 높이 도전할 수 있어요!' : '');
    $('continueBtn').style.display = win ? '' : 'none';
    $('modal').classList.add('show');
  }

  function newGame() {
    if (isRun()) { startRun(); return; }
    left = false;
    $('modal').classList.remove('show');
    $('tiles').innerHTML = '';
    tiles = []; score = 0; maxTile = 0; over = false; locked = false; sliding = false; pend = ''; winShown = false;
    undoSnap = null; jk = 0; freeUndo = false; picking = null; board().classList.remove('picking');
    bb = saved.best || 0; nr = false;
    addRandomTile(); addRandomTile();
    saveGame(); updateHud();
  }

  // ============ 조커카드 (일반 모드에서만, 한 판에 3장까지) ============
  const board = () => $('board');
  function setPicking(k) { picking = k; board().classList.toggle('picking', !!k); updateJokers(); }
  const tileAt = (el) => tiles.find((t) => t.el === el);

  async function useJoker(kind) {
    if (mode !== 'normal' || duelCtx || over || locked) return;
    const A = window.AppGold;
    if (!A) return;
    if (picking === kind) { setPicking(null); return; }   // 한 번 더 누르면 취소
    setPicking(null);
    if (jk >= JOKER_MAX) { toast(`조커는 한 판에 ${JOKER_MAX}장까지 쓸 수 있어요`); return; }
    if ((A.jokers()[kind] || 0) <= 0) { toast('조커카드가 없어요. 상점에서 살 수 있어요'); return; }
    if (kind === 'undo' && !undoSnap) { toast('되돌릴 수가 없어요'); return; }
    if (kind === 'shuffle' && tiles.length < 2) { toast('섞을 타일이 모자라요'); return; }
    if (kind === 'erase' || kind === 'upgrade') { setPicking(kind); return; }
    await consume(kind, () => { if (kind === 'undo') doUndo(); else doShuffle(); });
  }

  // 조커를 하나 쓰고(저장이 끝난 뒤에) 효과를 적용해요
  async function consume(kind, apply) {
    locked = true;
    try { await window.AppGold.useJoker(kind); }
    catch (e) { locked = false; toast(e && e.user ? e.message : '조커를 쓰지 못했어요. 잠시 뒤에 다시 눌러 주세요'); return; }
    locked = false;
    jk++; apply();
  }

  // 처음의 2048 화면의 되돌리기: 원래처럼 판마다 1번 공짜예요.
  // 순위는 지금 화면과 같이 쓰니까, 되돌리기 조커를 쓴 것과 똑같이 한 판 3장에 들어가고 기록에 (조커사용) 이 붙어요. 가진 조커는 줄지 않아요
  function useFreeUndo() {
    if (!classic() || locked || over || freeUndo || jk >= JOKER_MAX || !undoSnap) return;
    freeUndo = true; jk++; doUndo();
  }

  function doUndo() {
    restore(undoSnap); undoSnap = null;
    emit('game2048:undo');
    saveGame(); updateHud();
  }
  function doShuffle() {
    const cells = [];
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) cells.push([r, c]);
    for (let i = cells.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [cells[i], cells[k]] = [cells[k], cells[i]]; }
    tiles.forEach((t, i) => { t.r = cells[i][0]; t.c = cells[i][1]; setPos(t); });
    undoSnap = null; afterMove();
  }
  async function pickTile(el) {
    const kind = picking, t = tileAt(el.closest('.tile'));
    if (!kind || !t) return;
    setPicking(null);
    await consume(kind, () => {
      undoSnap = null;
      if (kind === 'erase') { t.el.remove(); tiles = tiles.filter((x) => x !== t); }
      else {
        t.v *= 2; paint(t); if (t.v > maxTile) maxTile = t.v;
        popFx(t);
      }
      afterMove();
    });
  }

  // 지난 판 이어하기 (저장된 값이 이상하면 무시하고 새 판)
  function resumeFrom(g) {
    try {
      if (!g || !Array.isArray(g.tiles) || !g.tiles.length) return false;
      if (!g.tiles.every((t) => Number.isInteger(t.r) && Number.isInteger(t.c) && t.r >= 0 && t.r < SIZE && t.c >= 0 && t.c < SIZE && t.v >= 2)) return false;
      restore(g);
      jk = Math.max(0, Math.min(JOKER_MAX, g.jk | 0)); freeUndo = !!g.fu; winShown = !!g.winShown; undoSnap = null; over = false;
      // 예전에 저장된 판(bb 없음)은 이미 기록을 가진 판이면 다시 터뜨리지 않아요
      if (Number.isFinite(g.bb)) { bb = Math.max(0, g.bb); nr = !!g.nr; } else { bb = saved.best || 0; nr = score >= bb && bb > 0; }
      return true;
    } catch (e) { return false; }
  }
  function resume() {
    if (!resumeFrom(saved.game)) return false;
    if (!canMove()) { over = true; saved.game = null; save(); showModal('게임 오버', false); }
    updateHud();
    return true;
  }

  // ============ 기록 도전 (타임어택 · 수 제한) ============
  let runNote = '';
  function stopClock() { clearInterval(runTimer); runTimer = null; }
  function startClock(at) {
    runStart = at || Date.now();   // 실시간 듀얼은 정해진 시작 시각(at)부터 시간이 가요
    stopClock();
    runTimer = setInterval(() => {
      if (!$('screen-game').classList.contains('active')) { stopClock(); runStart = 0; return; }   // 화면을 나가면 그 판은 없던 일이에요
      updateHud();
      if (Date.now() - runStart >= RUN_SECONDS * 1000 && !locked) endRun();
    }, 250);
  }
  // 일반 듀얼: 시간·수 제한 없이 더 못 움직일 때까지 (같은 시작 배치, 저장·이어하기 없음)
  function startDuelNormal() {
    clearBoard();
    rngState = duelCtx.seed >>> 0;
    bb = saved.best || 0; nr = false;   // 이번 시즌 최고 점수를 넘으면 신기록 폭죽
    addRandomTile(); addRandomTile();
    updateHud();
  }
  function endDuelNormal() {
    if (over) return;
    over = true;
    recordBest();   // 끝까지 둔 일반 규칙 판이라 최고 점수·최고 타일에 넣어요 (조커가 없는 판이라 (조커사용) 표시도 없어요)
    runNote = (nr ? '최고 점수도 새로 썼어요! ' : '') + '듀얼 점수를 올리는 중이에요. 결과는 듀얼 화면에서 봐요.';
    emit('game2048:duel', { id: duelCtx.id, score });
    emit('game2048:xp', { score, kind: duelCtx.tn ? 'tourney' : 'duel' });   // 끝까지 둔 일반 규칙 듀얼·토너먼트도 몬스터 경험치
    updateHud();
    showModal('더 못 움직여요', false);
  }
  // 실시간 듀얼: 한 수마다 판을 통째로 적어 둬요. 폰 홈 화면에 나갔다가 앱이 새로 켜져도 그 자리에서 이어서 해요 (app.js rtResume)
  // 새 타일 순서(rs)까지 같이 적어서 다시 켠다고 유리해지지 않고, 시간도 시작 시각(go)부터 그대로 흘러요
  const RUN_KEY = 'game2048.duelRun';
  function keepRun() {
    if (!duelCtx || !duelCtx.rt || over) return;
    const { id, seed, label, go, a, b, name } = duelCtx;
    try { localStorage.setItem(RUN_KEY, JSON.stringify({ id, seed, label, go, a, b, name, uid: saved.owner || '', n: runMoves, g: snapshot() })); } catch (e) { /* 저장 공간 없음 */ }
  }
  const dropRun = () => { try { localStorage.removeItem(RUN_KEY); } catch (e) { /* 무시 */ } };
  function startRun() {
    stopClock();
    clearBoard();
    runMoves = 0; runStart = 0;
    if (duelCtx) rngState = duelCtx.seed >>> 0;
    if (duelCtx && duelCtx.run) { restore(duelCtx.run.g); runMoves = duelCtx.run.n; dsc = score; }   // 하던 판 이어서 (이미 보낸 이벤트 점수는 다시 안 보내요)
    else { addRandomTile(); addRandomTile(); }
    keepRun();
    if (duelCtx && duelCtx.go && mode === 'timeattack') startClock(duelCtx.go);   // 실시간 듀얼: 첫 수를 기다리지 않고 둘이 같은 시각부터
    updateHud();
  }
  function runAfterMove() {
    duelGain();
    updateHud();
    if (mode === 'limit' && runMoves >= RUN_MOVES) { endRun(); return; }
    if (mode === 'timeattack' && runStart && Date.now() - runStart >= RUN_SECONDS * 1000) { endRun(); return; }
    if (!canMove()) endRun();
  }
  function endRun() {
    if (over) return;
    over = true; stopClock();
    if (duelCtx && duelCtx.rt) dropRun();
    if (duelCtx) {   // 듀얼 판: 주간 기록·최고 타일에는 넣지 않고 듀얼로만 보내요
      runNote = '듀얼 점수를 올리는 중이에요. 결과는 듀얼 화면에서 봐요.';
      emit('game2048:duel', { id: duelCtx.id, score });
      emit('game2048:xp', { score, kind: duelCtx.tn ? 'tourney' : 'duel' });   // 타임어택·수 제한 규칙 듀얼·토너먼트도 몬스터 경험치
      emit('game2048:run', { kind: RUN_KIND[mode], duel: true, tn: !!duelCtx.tn, score });   // 오늘 미션 '타임어택이나 수 제한 한 판'은 듀얼·토너먼트 판도 쳐요 (주간 기록에는 안 넣어요)
      updateHud();
      showModal(mode === 'timeattack' ? (Date.now() - runStart >= RUN_SECONDS * 1000 ? '시간 끝!' : '더 못 움직여요') : (runMoves >= RUN_MOVES ? '수를 다 썼어요!' : '더 못 움직여요'), false);
      if (duelCtx.rt) emit('game2048:rtover');   // 상대가 아직 하는 중이면 창 대신 상대 판 구경으로 (duel-live.js)
      return;
    }
    const kind = RUN_KIND[mode], wk = weekNow();
    const cur = saved.runs[kind] && saved.runs[kind].w === wk ? saved.runs[kind].s : 0;
    const isBest = score > cur;
    if (isBest) { saved.runs[kind] = { w: wk, s: score }; save(); }
    if (maxTile > saved.bestTile) { saved.bestTile = maxTile; save(); emit('game2048:record'); }
    runNote = isBest ? '이번 주 새 기록이에요! 주간 순위는 \'우리 기록\'에서 볼 수 있어요.' : '주간 순위는 \'우리 기록\'에서 볼 수 있어요.';
    emit('game2048:run', { kind, week: wk, score });
    updateHud();
    showModal(mode === 'timeattack' ? (Date.now() - runStart >= RUN_SECONDS * 1000 ? '시간 끝!' : '더 못 움직여요') : (runMoves >= RUN_MOVES ? '수를 다 썼어요!' : '더 못 움직여요'), false);
  }

  // ============ 오늘의 도전 ============
  function endChallenge() {
    const ch = saved.challenge; if (!ch) return;
    ch.done = true; ch.score = score; ch.tile = maxTile; ch.game = null; save();
    emit('game2048:challenge', { day: ch.day, score, tile: maxTile });
  }
  let dsc = 0;   // 듀얼 판에서 베팅 이벤트로 이미 보낸 점수
  function duelGain() {
    if (!duelCtx) return;
    try { localStorage.setItem('game2048.duelLive', JSON.stringify({ id: duelCtx.id, score })); } catch (e) { /* 저장 공간 없음 */ }   // 앱이 갑자기 꺼져도 다음에 이 점수로 끝낼 수 있게
    const gain = Math.max(0, score - dsc); dsc = score; if (gain) emit('game2048:dscore', { gain });
    if (duelCtx.rt) keepRun();
    if (duelCtx.rt) emit('game2048:rtmove', snap());   // 실시간 듀얼: 새 타일까지 놓인 보드를 상대에게 (duel-live.js)
  }
  // 지금 보드 한 줄 요약 { b: 16칸(칸마다 log2 를 36진수 한 글자, 빈칸 '0'), s: 점수, mt: 최고 타일, n: 움직인 수 }
  function snap() {
    const g = new Array(SIZE * SIZE).fill('0');
    tiles.forEach((t) => { g[t.r * SIZE + t.c] = Math.round(Math.log2(t.v)).toString(36); });
    return { b: g.join(''), s: score, mt: maxTile, n: runMoves };
  }
  function clearBoard() { pend = ''; $('modal').classList.remove('show'); $('tiles').innerHTML = ''; tiles = []; score = 0; dsc = 0; maxTile = 0; over = false; locked = false; winShown = false; undoSnap = null; jk = 0; freeUndo = false; picking = null; bb = 0; nr = false; board().classList.remove('picking'); }
  function applyModeUI() {
    const ch = mode === 'challenge', run = isRun();
    const title = document.querySelector('#screen-game .topbar__title'), hint = document.querySelector('#screen-game .hint');
    const sg = $('screen-game');   // 듀얼·토너먼트·오늘의 도전 판이면 화면 배경을 그 모드 색으로 (app.css '판 두는 화면') — 보드·타일은 그대로
    if (sg) sg.dataset.play = duelCtx ? (duelCtx.tn ? 'tn' : 'duel') : ch ? 'ch' : '';
    if (sg) sg.dataset.rt = duelCtx && duelCtx.rt ? '1' : '';   // 실시간 듀얼: 위쪽에 상대 미니 보드·점수 줄다리기 (duel-live.css)
    if (title) title.textContent = duelCtx ? (duelCtx.tn ? '토너먼트' : '듀얼') : ch ? '오늘의 도전' : mode === 'timeattack' ? '타임어택' : mode === 'limit' ? '수 제한' : classic() ? '처음의 2048' : '2048';
    if (hint) hint.textContent = duelCtx ? `${duelCtx.tn ? duelCtx.label + ' · ' : ''}${mode === 'timeattack' ? `${RUN_SECONDS / 60}분, 첫 수부터 시간이 가요` : mode === 'limit' ? `딱 ${RUN_MOVES}수` : '더 못 움직일 때까지'} · 단 한 번이에요!` : ch ? '오늘 하루 한 판만! 모두 같은 시작 배치로 겨뤄요.' : mode === 'timeattack' ? `${RUN_SECONDS / 60}분 안에 최고 점수! 첫 수를 움직이면 시간이 시작돼요.` : mode === 'limit' ? `딱 ${RUN_MOVES}수! 수가 다 떨어지기 전에 최고 점수를 만들어요.` : '밀어서 같은 숫자를 합쳐요. 2048 을 만들어 보세요!';
    $('restartBtn').style.display = ch || duelCtx ? 'none' : '';
    $('jokers').style.display = ch || run || duelCtx ? 'none' : ''; $('jkNote').style.display = ch || run || duelCtx ? 'none' : '';
    $('againBtn').textContent = duelCtx ? '듀얼 화면으로' : ch ? '홈으로' : run ? '다시 하기' : '새 판';
    applySkin();
  }
  // ============ 화면 고르기 (지금 화면 / 처음의 2048) ============
  function applySkin() {
    const c = classic(), sg = $('screen-game'), normal = mode === 'normal' && !duelCtx;
    sg.dataset.skin = c ? 'classic' : '';
    document.documentElement.dataset.classic = c && sg.classList.contains('active') ? '1' : '0';   // 화면 밖에 있는 전구 줄·알림 글까지 옛날 모습으로 (게임 화면을 보는 동안만)
    $('clTabs').hidden = $('clTitle').hidden = $('otherBox').hidden = $('undoBtn').hidden = !c;
    $('skinBtn').hidden = !normal || c;
    document.documentElement.style.setProperty('--tms', animMs() + 'ms');
    if (c && sg.classList.contains('active')) loadOtherBest();
  }
  function setSkin(v) {
    skin = v === 'classic' ? 'classic' : 'now';
    try { localStorage.setItem(SKIN_KEY, skin); } catch (e) { /* 무시 */ }
    setPicking(null);
    applyModeUI(); tiles.forEach(paint); preloadImgs(); updateHud();
  }

  function loadChallenge() {
    const day = today();
    if (!saved.challenge || saved.challenge.day !== day) saved.challenge = { day, game: null, done: false, score: 0, tile: 0 };   // 어제 하던 판은 버려요
    const ch = saved.challenge;
    clearBoard();
    if (ch.done) { score = ch.score || 0; maxTile = ch.tile || 0; over = true; updateHud(); showModal('오늘의 도전 완료', false); return; }
    if (resumeFrom(ch.game)) { if (!canMove()) { over = true; endChallenge(); saveGame(); showModal('오늘의 도전 끝', false); } updateHud(); return; }
    rngState = hashSeed('2048-challenge-' + day);
    addRandomTile(); addRandomTile();
    saveGame(); updateHud();
  }
  let left = false;   // 듀얼 판을 막 나왔는지: 보드에 끝난 듀얼 판이 남아 있으니, 일반으로 들어가면 저장해 둔 일반 판을 다시 불러와요
  function setMode(m, ctx) {
    const nd = ctx && ctx.duel && ['timeattack', 'limit', 'normal'].includes(m) ? ctx.duel : null;   // 듀얼 판이면 { id, seed, label, tn(토너먼트 경기면 true) }
    if (m !== 'challenge' && !nd) m = 'normal';   // 타임어택·수 제한은 듀얼에서만 해요
    if (!nd && m === mode && m === 'normal' && !duelCtx && !left) return;
    if (m === 'challenge' && m === mode && saved.challenge && saved.challenge.day === today()) { if (saved.challenge.done) { updateHud(); showModal('오늘의 도전 완료', false); } return; }
    saveGame();   // 지금 하던 일반 판 저장 (듀얼 판이었다면 저장하지 않아요)
    stopClock();
    duelCtx = nd; left = false;
    mode = m;
    if (m === 'challenge') loadChallenge();
    else if (isRun()) startRun();
    else if (duelCtx) startDuelNormal();
    else { clearBoard(); if (!resume()) newGame(); }
    applyModeUI();
  }

  function start() {
    const bg = $('cells');
    for (let i = 0; i < SIZE * SIZE; i++) bg.appendChild(Object.assign(document.createElement('div'), { className: 'cell' }));
    if (!resume()) newGame();
    applyModeUI();

    window.addEventListener('keydown', (e) => {
      const map = { ArrowLeft: 'left', ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', a: 'left', w: 'up', d: 'right', s: 'down' };
      const d = map[e.key];
      if (!d || $('modal').classList.contains('show')) return;
      if (!$('screen-game').classList.contains('active')) return;   // 게임 화면일 때만 키 입력 받기
      e.preventDefault(); move(d);
    });

    // 게임 화면에서는 손가락을 움직여도 페이지가 스크롤되지 않게 막아요 (아이폰은 CSS 만으로는 안 막혀요).
    // 탭(조커·버튼 누르기)은 그대로 되고, 스와이프는 여전히 보드 위에서만 인식해요.
    // 게임 화면 바깥 여백(아이폰 홈 막대 근처)에서 시작해도 막히도록 문서 전체에서 받아요.
    document.addEventListener('touchmove', (e) => {
      if ($('screen-game').classList.contains('active') && e.cancelable) e.preventDefault();
    }, { passive: false });
    // 아이폰은 화면 왼쪽·오른쪽 끝에서 밀면 '뒤로 가기'로 알아들어서, 판을 밀다가 홈 화면이 스르륵 나왔다가 돌아오곤 했어요.
    // 실시간 듀얼이 특히 심했어요: 시작이 누름이 아니라 3·2·1 타이머라, 아이폰이 바로 앞의 듀얼 화면을 건너뛰고 홈까지 돌아가요.
    // 판을 두는 화면에서는 끝에서 시작한 손짓을 아이폰에 넘기지 않아요 (touchstart 를 막아야 해요. 보드 밀기는 pointer 라 그대로 되고, 버튼 누르기도 그대로예요)
    // 대기실·3·2·1 화면도 똑같이 막아요: 카드를 두드리다가 뒤로 가기가 되면 홈으로 나갔다가 판이 열렸어요
    const EDGE = 32, covered = () => ['rtLobby', 'duelVs'].some((id) => $(id) && !$(id).hidden) || !!(window.AppArenaLive && window.AppArenaLive.covered()) || !!(window.AppSpear && window.AppSpear.covered());
    document.addEventListener('touchstart', (e) => {
      if (!e.cancelable || e.touches.length !== 1 || !(document.documentElement.classList.contains('lock-scroll') || covered())) return;
      const x = e.touches[0].clientX;
      if ((x > EDGE && x < window.innerWidth - EDGE) || (e.target.closest && e.target.closest('button, a, input, textarea, select, [data-back], [data-go]'))) return;
      e.preventDefault();
    }, { passive: false });
    // 그래도 페이지가 내려가 버리면(빈 곳 두 번 누르기 등) 바로 맨 위로 돌려놔요. 스크롤이 막혀 있어서 스스로는 못 올라오거든요
    let scrollFix = 0;
    window.addEventListener('scroll', () => {
      if (scrollFix || !document.documentElement.classList.contains('lock-scroll') || (window.scrollY || 0) <= 0) return;   // 게임 화면·피라미드 층 판 (app.js 가 lock-scroll 을 붙여요)
      scrollFix = requestAnimationFrame(() => { scrollFix = 0; if (document.documentElement.classList.contains('lock-scroll')) window.scrollTo(0, 0); });
    }, { passive: true });

    const board = $('board');
    let sx = 0, sy = 0, tracking = false;
    board.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; tracking = true; });
    board.addEventListener('pointercancel', () => { tracking = false; });
    board.addEventListener('pointerup', (e) => {
      if (!tracking) return;
      tracking = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (picking) { if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN && e.target.closest && e.target.closest('.tile')) pickTile(e.target); return; }   // 조커로 타일 고르기
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
      move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    });

    document.querySelectorAll('#jokers [data-joker]').forEach((b) => b.addEventListener('click', () => useJoker(b.dataset.joker)));
    window.addEventListener('gold:change', updateJokers);
    $('restartBtn').addEventListener('click', () => {   // 하던 판을 그만두고 새 판: 그때까지 점수만큼 몬스터 경험치 (끝난 판은 이미 받았어요)
      if (mode === 'normal' && !duelCtx && !over && score > 0) emit('game2048:xp', { score, kind: 'quit' });
      newGame();
    });
    $('againBtn').addEventListener('click', () => { if (mode === 'challenge' || duelCtx) { $('modal').classList.remove('show'); emit('game2048:exit'); } else newGame(); });
    $('undoBtn').addEventListener('click', useFreeUndo);
    $('skinBtn').addEventListener('click', () => { if (!locked) setSkin('classic'); });
    $('clNow').addEventListener('click', () => { if (!locked) setSkin('now'); });
    window.addEventListener('screenchange', applySkin);
    window.addEventListener('cloud:ready', () => { if (document.documentElement.dataset.classic === '1') loadOtherBest(); });
    $('continueBtn').addEventListener('click', () => $('modal').classList.remove('show'));
  }

  // 기기 '동작 줄이기'(prefers-reduced-motion): 켜져 있으면 연출을 조용하게(흔들림·날아가기 없이) 보여줘요.
  // 그래도 다 보고 싶으면 설정의 '연출 다 보기' 로 무시할 수 있어요 (이 기기에만 저장)
  const FORCE_KEY = 'game2048.motionForce';
  const rmq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const osReduce = () => !!(rmq && rmq.matches);
  const forced = () => { try { return localStorage.getItem(FORCE_KEY) === '1'; } catch (e) { return false; } };
  window.AppMotion = {
    osReduce,
    forced,
    reduce: () => osReduce() && !forced(),                       // 조용한 연출로 보여줘야 하는지
    lite: () => lite || (osReduce() && !forced())                 // 타일 간략 연출인지 (설정 '타일 움직임 간략' 또는 동작 줄이기) — 타일 말고 다른 연출엔 쓰지 않아요
  };
  function applyMotion() {
    const rm = window.AppMotion.reduce();
    document.documentElement.dataset.rm = rm ? '1' : '0';
    const row = document.getElementById('motionForceRow'), sw = document.getElementById('optMotionForce'), note = document.getElementById('motionOsNote');
    if (row) row.hidden = !(osReduce() || forced());
    if (sw) sw.checked = forced();
    if (note) note.hidden = !osReduce();
    document.documentElement.dataset.motion = lite ? 'lite' : 'full';
    document.documentElement.style.setProperty('--tms', animMs() + 'ms');
    document.querySelectorAll('#motionChips [data-motion]').forEach((b) => b.classList.toggle('on', (b.dataset.motion === 'lite') === lite));
  }
  document.querySelectorAll('#motionChips [data-motion]').forEach((b) => b.addEventListener('click', () => {
    lite = b.dataset.motion === 'lite';
    try { localStorage.setItem(MOTION_KEY, lite ? 'lite' : 'full'); } catch (e) { /* 무시 */ }
    applyMotion();
  }));
  const forceSw = document.getElementById('optMotionForce');
  if (forceSw) forceSw.addEventListener('change', () => {
    try { if (forceSw.checked) localStorage.setItem(FORCE_KEY, '1'); else localStorage.removeItem(FORCE_KEY); } catch (e) { /* 무시 */ }
    applyMotion();
  });
  if (rmq) { if (rmq.addEventListener) rmq.addEventListener('change', applyMotion); else if (rmq.addListener) rmq.addListener(applyMotion); }   // 기기 설정을 바꾸면 바로 따라가요
  applyMotion();

  // 다른 파일(cloud.js)이 기록을 읽고 합칠 수 있게 열어 둬요 — 기록은 올라가기만 해요
  window.Game2048 = {
    records() {
      if (rollover()) { save(); updateHud(); }
      return { best: saved.best || 0, bestTile: saved.bestTile || 0, plays: saved.plays || 0, bestJk: !!saved.bestJk, season: saved.season || '', pseason: saved.pseason || '', pbest: saved.pbest || 0 };
    },
    apply(r) {
      if (r.pseason && (!saved.pseason || r.pseason > saved.pseason || (r.pseason === saved.pseason && (r.pbest || 0) > (saved.pbest || 0)))) { saved.pseason = r.pseason; saved.pbest = r.pbest || 0; }   // 지난 시즌 기록은 더 최근/높은 쪽
      if ((r.best || 0) > (saved.best || 0)) saved.bestJk = !!r.bestJk;   // 더 높은 쪽 기록의 표시를 따라가요
      saved.best = Math.max(saved.best || 0, r.best || 0);
      saved.bestTile = Math.max(saved.bestTile || 0, r.bestTile || 0);
      saved.plays = Math.max(saved.plays || 0, r.plays || 0);
      if (!nr && score < saved.best) bb = Math.max(bb, saved.best);   // 다른 기기에서 받은 기록이 더 높으면 이번 판은 그 기록을 넘어야 폭죽
      save(); updateHud();
    },
    repaint() { tiles.forEach(paint); },
    setMode,
    get skin() { return skin; },
    setSkin,   // 일반 모드 화면: 'now' | 'classic'(처음의 2048)
    get mode() { return mode; },
    // 이 기기 기록이 누구 것인지: 다른 계정이 쓰던 기기에서 로그인하면 그 기록은 합치지 않고 버려서, 이 계정 기록만 받아요 (바뀌었으면 true)
    // 로그인 없이 하던 기록(주인 표시가 없는 기록)은 처음 로그인한 계정이 이어받아요
    claim(uid) {
      const switched = !!(saved.owner && saved.owner !== uid);
      if (switched) {
        stopClock(); duelCtx = null; mode = 'normal';
        saved = { best: 0, bestTile: 0, plays: 0, game: null, challenge: null, runs: {}, season: window.AppSeason ? window.AppSeason.key() : '' };
        clearBoard(); newGame(); applyModeUI();
      }
      saved.owner = uid; save();
      return switched;
    },
    // 이번 시즌 최고 점수와 플레이 횟수를 0으로 (최고 타일·지난 시즌 기록·주간 모드 기록은 그대로)
    resetRecord() { saved.best = 0; saved.bestJk = false; saved.plays = 0; save(); updateHud(); },
    get duel() { return duelCtx; },
    // 이 계정이 하던 실시간 듀얼 판 (없거나 끝난 지 오래면 null)
    savedRun() {
      try {
        const r = JSON.parse(localStorage.getItem(RUN_KEY) || 'null');
        if (!r) return null;
        const ok = r.id && r.a && r.b && r.go > 0 && Number.isInteger(r.n) && r.g && Array.isArray(r.g.tiles) && r.g.tiles.length
          && r.g.tiles.every((t) => t.r >= 0 && t.r < SIZE && t.c >= 0 && t.c < SIZE && t.v >= 2);
        if (!ok || Date.now() - r.go > RUN_SECONDS * 1000 + 600e3) { dropRun(); return null; }   // 너무 오래됐으면 예전처럼 마지막 점수로 끝나요 (duel.js flush)
        return r;
      } catch (e) { return null; }
    },
    snap,   // 실시간 듀얼: 지금 보드 요약 (duel-live.js)
    get over() { return over; },
    // 판 도중에 실수로 화면을 나가지 않게 막을 때 쓰는 값: 'duel'(듀얼 진행 중) | 'run'(타임어택·수 제한 진행 중) | ''(막을 필요 없음)
    get leaveGuard() { if (over) return ''; if (duelCtx) return 'duel'; if (isRun() && runMoves > 0) return 'run'; return ''; },
    // 듀얼 화면을 떠나면 그 판은 끝난 걸로 해요 (돌아와서 시간을 다시 쓰지 못하게)
    // 아직 끝나지 않은 판이면 지금까지의 점수를 돌려줘요 (한 번뿐인 도전이라 그 점수로 끝나요)
    leaveDuel() {
      if (!duelCtx) return null;
      const r = over ? null : { id: duelCtx.id, score };
      if (r && score > 0) emit('game2048:xp', { score, kind: duelCtx.tn ? 'tourney' : 'duel' });   // 도중에 나가도 그 점수로 끝나니 경험치도 그만큼
      try { localStorage.removeItem('game2048.duelLive'); } catch (e) { /* 무시 */ }
      if (duelCtx.rt) dropRun();
      over = true; stopClock(); duelCtx = null; left = true;
      return r;
    },
    runBest(kind) { const r = saved.runs && saved.runs[kind]; return r && r.w === weekNow() ? r.s : 0; },
    // 오늘의 도전 상태 { done, started, score }
    challengeState() {
      const ch = saved.challenge && saved.challenge.day === today() ? saved.challenge : null;
      return { done: !!(ch && ch.done), started: !!(ch && (ch.done || ch.game)), score: ch ? (ch.done ? ch.score : (ch.game ? ch.game.score : 0)) : 0 };
    }   // 테마를 바꾸면 보드 위 타일 그림도 바꿔요
  };
  window.addEventListener('themechange', () => { window.Game2048.repaint(); preloadImgs(); });
  preloadImgs();

  start();
})();
