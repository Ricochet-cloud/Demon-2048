// 몬스터 결투장 1단계 — 챔피언 로드 (봇과 싸우기)
// - 퍼즐: 4×4 판에 타일이 놓여 나오고 새 타일은 안 나와요. 목표 타일(32·64·128)을 정해진 수 안에 만들면 내 몬스터가 공격해요
//   · 판은 목표 타일을 거꾸로 쪼개 흩어 놓고(+방해 타일) 너비 우선 탐색으로 '최소 몇 수에 풀리는지' 확인한 것만 써요 → 항상 풀려요
// - 배틀: 90초 또는 한쪽 체력 0. 시간이 끝나면 남은 체력 비율이 높은 쪽이 이겨요
//   · 체력 = 결투 전투력 × 3, 공격력 = 결투 전투력 ÷ 4 (BAL 한 곳에서 조정)
//   · 결투 전투력: 1단 = 등급 기본값 × 0.6, 2단 × 0.8, 3단 = 몬스터 전투력(기본값 + 훈련치) — monster.js powerOf
//   · 피해 = 공격력 × 상성(강함 1.5 · 약함 0.75) × 빠르게 풀기(5초 안 1.5) × 콤보(연속으로 풀 때마다 +10%, 최대 +50%)
//   · 타입 7개: 물 → 불 → 풀 → 번개 → 물 고리, 빛 ⇄ 어둠 서로 강함, 코스믹은 공격마다 6타입 중 하나로(받을 땐 상성 없음)
//   · 기술: 타입마다 2개, 몬스터마다 1개(계정+몬스터로 정해져요, 저장 안 함). 2단부터 생겨요. 타일을 합칠 때마다 게이지가 차요
// - 봇: 챔피언 14명(포켓몬챔피언 타일 그림). 퍼즐은 안 풀고 정해진 간격마다 공격, 공격 4번에 기술 1번
// - 보상(owned, gold.js monTx): 'mac:<n>' 처음 깬 가장 높은 챔피언 번호(첫 격파 골드), 'maw:<주 시작일 8자리>:<n>' 이번 주 진행(주간 재격파 골드)
//   · 한 주는 월요일 오전 6시에 시작(weekly.js 와 같아요). 이번 주에 깬 다음 챔피언까지만 도전할 수 있어요
// - 공개 전에는 관리자만 (app.js ARENA_PUBLIC)
(() => {
  'use strict';

  // ============ 숫자 ============
  const BAL = { hp: 3, atk: 0.25, time: 90000, fast: 5000, fastMul: 1.5, combo: 0.1, comboMax: 5, gaugeMerge: 10, botGauge: 25, resetMs: 3000 };
  const STAGE_MUL = [0.6, 0.8];   // 1단·2단 결투 전투력 = 등급 기본값 × 이 값

  // ============ 타입 ============
  const TYPES = {
    water: { name: '물', c: '#3d8be0' }, fire: { name: '불', c: '#e8602e' }, grass: { name: '풀', c: '#47a843' },
    elec: { name: '번개', c: '#e2bb1f' }, light: { name: '빛', c: '#f1dc8a' }, dark: { name: '어둠', c: '#7a52b8' },
    cosmic: { name: '코스믹', c: '#c66ce0' }
  };
  const SIX = ['water', 'fire', 'grass', 'elec', 'light', 'dark'];
  const BEATS = { water: 'fire', fire: 'grass', grass: 'elec', elec: 'water', light: 'dark', dark: 'light' };
  const mult = (a, b) => (b === 'cosmic' || a === 'cosmic' ? 1 : BEATS[a] === b ? 1.5 : BEATS[b] === a ? 0.75 : 1);
  const strongVs = (b) => (b === 'cosmic' ? SIX[Math.floor(Math.random() * 6)] : Object.keys(BEATS).find((k) => BEATS[k] === b));
  // 몬스터 21마리의 타입 (id 는 monster.js MONS)
  const MON_TYPE = {
    firemonkey: 'fire', phoenix: 'fire', dragon: 'fire', cupcat: 'fire',
    droplet: 'water', penguin: 'water', slime64: 'water',
    acorn: 'grass', mushroom: 'grass', bee: 'grass',
    wolf: 'elec', robot: 'elec', golem: 'elec',
    skull: 'dark', ghostdoll: 'dark', imp: 'dark', fox: 'dark',
    seraph: 'light', princess: 'light',
    starwhale: 'cosmic', puff: 'cosmic'
  };
  const typeOf = (id) => MON_TYPE[id] || 'cosmic';
  const SKILLS = {
    water: [{ id: 'heal', name: '치유의 물', desc: '체력 20% 회복' }, { id: 'splash', name: '물보라 방패', desc: '다음에 받는 공격 절반' }],
    fire: [{ id: 'double', name: '불꽃 연타', desc: '다음 공격 2배' }, { id: 'burn', name: '화상', desc: '5초 동안 1초마다 작은 피해' }],
    grass: [{ id: 'vine', name: '덩굴 묶기', desc: '상대 다음 공격 3초 늦춤' }, { id: 'photo', name: '광합성', desc: '10초 동안 공격할 때마다 체력 5% 회복' }],
    elec: [{ id: 'shock', name: '감전', desc: '상대 다음 공격 1번 막기' }, { id: 'haste', name: '가속', desc: '다음 퍼즐 2개가 쉬워져요' }],
    light: [{ id: 'holy', name: '성스러운 빛', desc: '상성 무시 2배 공격' }, { id: 'bless', name: '축복', desc: '체력 10% 회복 + 다음 공격 1.5배' }],
    dark: [{ id: 'curse', name: '저주', desc: '15초 동안 상대 공격력 -30%' }, { id: 'vamp', name: '흡혈', desc: '다음 공격 피해의 절반 회복' }],
    cosmic: [{ id: 'star', name: '별자리 맞추기', desc: '다음 공격이 상대에게 강한 타입으로' }, { id: 'hole', name: '블랙홀', desc: '상대 기술 게이지 절반 흡수 + 공격' }]
  };
  // 계정 + 몬스터로 기술 하나 (저장하지 않아요. 나중에 '기술 바꾸기'를 넣으면 owned 에 적기)
  function skillIdx(uid, monId) { let h = 7; for (const ch of String(uid) + ':' + monId) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 2; }

  // ============ 챔피언 로드 (봇) ============
  // tile = 포켓몬챔피언 타일 그림(images/themes/pokechamp/<tile>.webp), mon·st = 데리고 나오는 몬스터와 단계, pw = 결투 전투력, iv = 공격 간격(ms)
  const BOTS = [
    { tile: '2', name: '그린', mon: 'slime64', st: 1, pw: 50, iv: 10000, first: 30, week: 10 },
    { tile: '4', name: '목호', mon: 'dragon', st: 1, pw: 60, iv: 9500, first: 40, week: 10 },
    { tile: '8', name: '성호', mon: 'robot', st: 2, pw: 70, iv: 9000, first: 50, week: 15 },
    { tile: '16', name: '윤진', mon: 'droplet', st: 2, pw: 80, iv: 8500, first: 60, week: 15 },
    { tile: '32', name: '난천', mon: 'imp', st: 2, pw: 90, iv: 8000, first: 80, week: 20 },
    { tile: '64', name: '노간주', mon: 'acorn', st: 2, pw: 100, iv: 7500, first: 100, week: 20 },
    { tile: '128', name: '아이리스', mon: 'dragon', st: 2, pw: 110, iv: 7200, first: 120, week: 25 },
    { tile: '256', name: '카르네', mon: 'princess', st: 2, pw: 120, iv: 7000, first: 150, week: 25 },
    { tile: '512', name: '영태', mon: 'firemonkey', st: 3, pw: 130, iv: 6800, first: 180, week: 30 },
    { tile: '1024', name: '단델', mon: 'bee', st: 3, pw: 140, iv: 6500, first: 220, week: 30 },
    { tile: '2048', name: '테사', mon: 'golem', st: 3, pw: 150, iv: 6200, first: 260, week: 35 },
    { tile: '4096', name: '카지', mon: 'fox', st: 3, pw: 160, iv: 6000, first: 300, week: 40 },
    { tile: '8192', name: 'N', mon: 'seraph', st: 3, pw: 170, iv: 5800, first: 350, week: 45 },
    { tile: 'big', name: '레드', mon: 'starwhale', st: 3, pw: 180, iv: 5500, first: 500, week: 50, boss: true }
  ];
  const botImg = (b) => `./images/themes/pokechamp/${b.tile}.webp`;
  const typeImg = (t) => `./images/arena/type-${t}.webp`;

  // ============ 도우미 ============
  const $ = (id) => document.getElementById(id);
  const G = () => window.AppGold, M = () => window.AppMonster;
  const nf = (n) => Number(n || 0).toLocaleString('ko-KR');
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  const sfx = (n, a) => { try { if (window.AppSound) window.AppSound.play(n, a); } catch (e) { /* 소리는 없어도 돼요 */ } };
  const reduce = () => !!(window.AppMotion && window.AppMotion.reduce());
  let toastTimer = null;
  function toast(msg) { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400); }
  function typeTag(t, small) {
    const s = el('span', 'artype' + (small ? ' artype--s' : '')); s.style.setProperty('--tc', TYPES[t].c);
    const i = el('img'); i.src = typeImg(t); i.alt = ''; s.appendChild(i); s.appendChild(el('b', '', TYPES[t].name)); return s;
  }

  // 결투 전투력
  function battlePow(m, xp) {
    const A = M(), st = A.stageOf(m, xp), g = A.gradeOf(m.g);
    return st === 3 ? A.powerOf(m, xp) : Math.round(g.pw * STAGE_MUL[st - 1]);
  }
  // 내 함께하는 몬스터 → 싸울 준비
  function myFighter() {
    const A = M(); if (!A || !G()) return null;
    const c = A.compOf(G().ownedList()); if (!c) return null;
    const t = typeOf(c.m.id), uid = (window.AppCloud && window.AppCloud.uid) || '';
    return { m: c.m, stage: c.stage, xp: c.xp, name: A.nameOf(c.m, c.stage), type: t, pow: battlePow(c.m, c.xp), skill: c.stage >= 2 ? SKILLS[t][skillIdx(uid, c.m.id)] : null };
  }
  function botFighter(i) {
    const b = BOTS[i], A = M(), m = A.monOf(b.mon), t = typeOf(b.mon);
    return { bot: b, idx: i, m, stage: b.st, name: A.nameOf(m, b.st), type: t, pow: b.pw, skill: b.st >= 2 ? SKILLS[t][0] : null };
  }

  // ============ 진행·보상 (owned) ============
  const wkKey = () => (window.AppWeekly ? window.AppWeekly.key() : G().dayKey()).replace(/-/g, '');
  const MAC_RE = /^mac:(\d{1,2})$/, MAW_RE = /^maw:(\d{8}):(\d{1,2})$/;
  function progress(owned) {
    const wk = wkKey(); let best = 0, week = 0;
    (owned || []).forEach((x) => { let r; const s = String(x); if ((r = MAC_RE.exec(s))) best = Math.max(best, +r[1]); else if ((r = MAW_RE.exec(s)) && r[1] === wk) week = Math.max(week, +r[2]); });
    return { best, week, wk };
  }
  // n번째(1부터) 챔피언을 이겼을 때: 첫 격파면 첫 격파 골드, 아니면 이번 주 새 진행일 때 주간 골드
  async function claimWin(n) {
    let got = { gold: 0, first: false };
    await G().monTx((cur) => {
      const p = progress(cur.owned), b = BOTS[n - 1];
      got = { gold: 0, first: false };
      if (n > p.best) { got = { gold: b.first, first: true }; cur.owned = cur.owned.filter((x) => !MAC_RE.test(String(x))); cur.owned.push('mac:' + n); }
      else if (n === p.week + 1) got = { gold: b.week, first: false };
      if (n > p.week) { cur.owned = cur.owned.filter((x) => !MAW_RE.test(String(x))); cur.owned.push(`maw:${p.wk}:${n}`); }
      cur.gold += got.gold;
      return cur;
    });
    return got;
  }
  async function resetMine() { await G().monTx((cur) => { cur.owned = cur.owned.filter((x) => !MAC_RE.test(String(x)) && !MAW_RE.test(String(x))); return cur; }); }

  // ============ 퍼즐 ============
  // 판 = 16칸 배열(0 = 빈칸). dir: 0 왼 1 오른 2 위 3 아래
  const LINES = [];
  for (let d = 0; d < 4; d++) {
    const ls = [];
    for (let k = 0; k < 4; k++) {
      const l = [];
      for (let j = 0; j < 4; j++) {
        const r = d < 2 ? k : (d === 2 ? j : 3 - j), c = d < 2 ? (d === 0 ? j : 3 - j) : k;
        l.push(r * 4 + c);
      }
      ls.push(l);
    }
    LINES.push(ls);
  }
  // 값만 움직여 보기 (탐색용)
  function slideVals(b, dir) {
    const nb = b.slice(); let moved = false;
    LINES[dir].forEach((l) => {
      const v = l.map((i) => b[i]).filter((x) => x), out = [];
      for (let i = 0; i < v.length; i++) { if (v[i] === v[i + 1]) { out.push(v[i] * 2); i++; } else out.push(v[i]); }
      l.forEach((idx, j) => { const x = out[j] || 0; if (nb[idx] !== x) moved = true; nb[idx] = x; });
    });
    return moved ? nb : null;
  }
  // 목표 타일을 만드는 최소 수 (maxD 까지만, 못 만들면 0)
  function minMoves(b, T, maxD) {
    let frontier = [b], seen = new Set([b.join(',')]);
    for (let d = 1; d <= maxD; d++) {
      const nx = [];
      for (const s of frontier) for (let dir = 0; dir < 4; dir++) {
        const r = slideVals(s, dir); if (!r) continue;
        if (r.includes(T)) return d;
        const k = r.join(','); if (!seen.has(k)) { seen.add(k); nx.push(r); }
      }
      frontier = nx; if (!frontier.length) break;
    }
    return 0;
  }
  // 퍼즐 하나 만들기. lv 0 쉬움 · 1 보통 · 2 어려움
  const LV = [{ T: 32, sp: [2, 3], dec: 1, mm: [1, 3] }, { T: 64, sp: [3, 4], dec: 2, mm: [2, 4] }, { T: 128, sp: [4, 5], dec: 3, mm: [3, 6] }];
  function makePuzzle(lv, rnd) {
    rnd = rnd || Math.random;
    const L = LV[Math.max(0, Math.min(2, lv))];
    for (let tries = 0; tries < 300; tries++) {
      let parts = [L.T];
      const n = L.sp[0] + Math.floor(rnd() * (L.sp[1] - L.sp[0] + 1));
      for (let k = 0; k < n; k++) {
        const big = parts.map((v, i) => [v, i]).filter((x) => x[0] >= 8);
        if (!big.length) break;
        const [v, i] = big[Math.floor(rnd() * big.length)];
        parts.splice(i, 1, v / 2, v / 2);
      }
      const dec = L.dec;
      for (let k = 0; k < dec; k++) parts.push([2, 4, 8][Math.floor(rnd() * 3)]);
      if (parts.length > 14) continue;
      const b = new Array(16).fill(0), cells = [...Array(16).keys()];
      for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
      parts.forEach((v, i) => { b[cells[i]] = v; });
      const mm = minMoves(b, L.T, L.mm[1]);
      if (mm >= L.mm[0]) return { b, T: L.T, min: mm, limit: mm + 2 };
    }
    // 만약 못 만들면 아주 쉬운 판 (나란히 놓인 반쪽 두 개)
    const b = new Array(16).fill(0); b[5] = L.T / 2; b[6] = L.T / 2; b[0] = 2; return { b, T: L.T, min: 1, limit: 3 };
  }

  // ============ 배틀 ============
  let B = null;   // 지금 배틀

  function fighterState(f) {
    const hp = Math.round(f.pow * BAL.hp);
    return Object.assign({}, f, { hp, max: hp, atk: f.pow * BAL.atk, gauge: 0, fx: {} });
  }

  function start(i) {
    const me = myFighter(); if (!me) return;
    const foe = botFighter(i);
    stop();
    B = {
      idx: i, me: fighterState(me), foe: fighterState(foe), t0: Date.now(), end: 0, over: false, revived: false,
      combo: 0, solved: 0, maxCombo: 0, pz: null, pzAt: 0, moves: 0, easy: 0, lockUntil: 0, botN: 0, haste: 0, tick: 0, burnTick: { me: 0, foe: 0 }
    };
    B.end = B.t0 + BAL.time;
    B.foe.nextAt = B.t0 + 2500 + foe.bot.iv * 0.6;
    buildBattle();
    nextPuzzle();
    B.tick = setInterval(loop, 100);
    document.documentElement.classList.add('arena-lock');
  }
  function stop() {
    if (B && B.tick) clearInterval(B.tick);
    if (B) B.over = true;
    document.documentElement.classList.remove('arena-lock');
  }

  function nextPuzzle() {
    const lv = B.easy > 0 ? 0 : Math.min(2, Math.floor(B.solved / 3));
    if (B.easy > 0) B.easy--;
    const p = makePuzzle(lv);
    B.pz = p; B.pzAt = Date.now(); B.moves = 0;
    B.board = p.b.map((v) => (v ? { id: ++tileSeq, v } : null));
    B.start = B.board.map((t) => (t ? t.v : 0));
    drawBoard(true); drawGoal();
  }
  function resetPuzzle(auto) {
    B.combo = 0;
    B.board = B.start.map((v) => (v ? { id: ++tileSeq, v } : null)); B.moves = 0;
    B.lockUntil = Math.max(B.lockUntil, Date.now() + BAL.resetMs);
    drawBoard(true); drawGoal();
    floatTxt('me', auto ? '수 초과! 다시' : '다시', '#ffcf4a');
  }

  // 판 움직이기 (타일 id 를 따라가며)
  let tileSeq = 0;
  function moveBoard(dir) {
    const b = B.board, nb = new Array(16).fill(null), gone = []; let moved = false, merges = 0;
    LINES[dir].forEach((l) => {
      const ts = l.map((i) => b[i]).filter(Boolean), out = [];
      for (let i = 0; i < ts.length; i++) {
        if (ts[i + 1] && ts[i].v === ts[i + 1].v) { out.push({ id: ts[i].id, v: ts[i].v * 2, merged: true }); gone.push({ t: ts[i + 1], to: l[out.length - 1] }); merges++; i++; }
        else out.push({ id: ts[i].id, v: ts[i].v });
      }
      l.forEach((idx, j) => { nb[idx] = out[j] || null; });
      l.forEach((idx) => { const o = b[idx], n = nb[idx]; if ((o && o.id) !== (n && n.id) || (n && n.merged)) moved = true; });
    });
    if (!moved) return null;
    return { nb, gone, merges };
  }
  function onMove(dir) {
    if (!B || B.over) return;
    const now = Date.now();
    if (now < B.lockUntil) { floatTxt('me', B.vined && now < B.vined ? '덩굴에 묶였어요!' : '잠깐!', '#9be08b'); return; }
    const r = moveBoard(dir); if (!r) return;
    B.board = r.nb; B.moves++;
    drawBoard(false, r.gone);
    if (r.merges) { sfx('merge', B.board.filter((t) => t && t.merged).map((t) => t.v)); gain(B.me, r.merges * BAL.gaugeMerge); }
    else sfx('move');
    B.board.forEach((t) => { if (t) delete t.merged; });
    if (B.board.some((t) => t && t.v === B.pz.T)) { solved(); return; }
    if (B.moves >= B.pz.limit) setTimeout(() => { if (B && !B.over) resetPuzzle(true); }, 250);
    drawGoal();
  }
  function solved() {
    const dt = Date.now() - B.pzAt, fast = dt <= BAL.fast;
    B.solved++;
    const k = (fast ? BAL.fastMul : 1) * (1 + BAL.combo * Math.min(B.combo, BAL.comboMax));
    B.combo++; B.maxCombo = Math.max(B.maxCombo, B.combo);
    attack(B.me, B.foe, k, { fast, combo: B.combo });
    if (!B.over) setTimeout(() => { if (B && !B.over) nextPuzzle(); }, 280);
  }

  // a 가 b 를 때려요. k = 배수
  function attack(a, b, k, o) {
    o = o || {};
    const now = Date.now(), who = a === B.me ? 'me' : 'foe', tgt = a === B.me ? 'foe' : 'me';
    let t = a.type;
    if (a.type === 'cosmic') { t = a.fx.star ? strongVs(b.type) : SIX[Math.floor(Math.random() * 6)]; a.fx.star = false; }
    const mu = o.holy ? 1 : mult(t, b.type);
    let dmg = a.atk * k * mu;
    if (a.fx.double) { dmg *= 2; a.fx.double = false; }
    if (a.fx.bless) { dmg *= 1.5; a.fx.bless = false; }
    if ((a.fx.curseUntil || 0) > now) dmg *= 0.7;
    if (b.fx.block) { b.fx.block = false; anim(who, tgt, t, 0, '막았다!'); return; }
    if (b.fx.shield) { dmg *= 0.5; b.fx.shield = false; }
    dmg = Math.max(1, Math.round(dmg));
    b.hp = Math.max(0, b.hp - dmg);
    if (a.fx.vamp) { heal(a, Math.round(dmg / 2)); a.fx.vamp = false; }
    if ((a.fx.photoUntil || 0) > now) heal(a, Math.round(a.max * 0.05));
    const tag = mu > 1 ? '효과 굉장!' : mu < 1 ? '효과 별로…' : '';
    anim(who, tgt, t, dmg, [o.combo > 1 ? `콤보×${o.combo}` : '', o.fast ? '빠르다!' : '', tag].filter(Boolean).join(' '));
    drawBars();
    checkEnd();
  }
  function heal(f, n) { f.hp = Math.min(f.max, f.hp + n); floatTxt(f === B.me ? 'me' : 'foe', '+' + n, '#7fe07a'); drawBars(); }
  function gain(f, n) { f.gauge = Math.min(100, f.gauge + n); drawBars(); }

  // 기술 쓰기 (me 또는 foe)
  function useSkill(f) {
    if (!B || B.over || !f.skill || f.gauge < 100) return;
    const now = Date.now(), o = f === B.me ? B.foe : B.me, side = f === B.me ? 'me' : 'foe';
    f.gauge = 0;
    floatTxt(side, f.skill.name + '!', TYPES[f.type].c, true);
    sfx('hype');
    switch (f.skill.id) {
      case 'heal': heal(f, Math.round(f.max * 0.2)); break;
      case 'splash': f.fx.shield = true; break;
      case 'double': f.fx.double = true; break;
      case 'burn': o.fx.burnUntil = now + 5000; o.fx.burnBy = f; break;
      case 'vine':
        if (o === B.foe) B.foe.nextAt += 3000; else { B.lockUntil = Math.max(B.lockUntil, now + 3000); B.vined = now + 3000; }
        break;
      case 'photo': f.fx.photoUntil = now + 10000; break;
      case 'shock': f.fx.block = true; break;
      case 'haste': if (f === B.me) { B.easy = 2; } else B.haste = 2; break;
      case 'holy': attack(f, o, 2, { holy: true }); break;
      case 'bless': heal(f, Math.round(f.max * 0.1)); f.fx.bless = true; break;
      case 'curse': o.fx.curseUntil = now + 15000; break;
      case 'vamp': f.fx.vamp = true; break;
      case 'star': f.fx.star = true; break;
      case 'hole': o.gauge = Math.floor(o.gauge / 2); attack(f, o, 1); break;
    }
    drawBars();
  }

  function loop() {
    if (!B || B.over) return;
    const now = Date.now();
    // 봇 공격
    if (now >= B.foe.nextAt) {
      B.botN++;
      attack(B.foe, B.me, 1);
      if (B.over) return;
      gain(B.foe, BAL.botGauge);
      if (B.foe.gauge >= 100 && B.foe.skill) setTimeout(() => useSkill(B.foe), 600);
      let iv = B.foe.bot.iv + (Math.random() * 1600 - 800);
      if (B.haste > 0) { iv *= 0.6; B.haste--; }
      B.foe.nextAt = now + iv;
    }
    // 화상
    ['me', 'foe'].forEach((s) => {
      const f = B[s];
      if ((f.fx.burnUntil || 0) > now && now - B.burnTick[s] >= 1000) {
        B.burnTick[s] = now; const n = Math.max(1, Math.round(f.fx.burnBy.atk * 0.3));
        f.hp = Math.max(0, f.hp - n); floatTxt(s, '-' + n + ' 🔥', '#ff8a4a'); drawBars(); checkEnd();
      }
    });
    if (B.over) return;
    if (now >= B.end) { finish(B.me.hp / B.me.max > B.foe.hp / B.foe.max); return; }
    drawTime();
  }
  function checkEnd() {
    if (!B || B.over) return;
    if (B.foe.hp <= 0 && B.foe.bot.boss && !B.revived) {
      B.revived = true; B.foe.hp = Math.round(B.foe.max * 0.5);
      floatTxt('foe', '다시 일어났다!', '#ffcf4a', true); drawBars(); return;
    }
    if (B.foe.hp <= 0) finish(true);
    else if (B.me.hp <= 0) finish(false);
  }

  async function finish(win) {
    if (B.over) return;
    const b = B; stop();
    b.over = true;
    sfx(win ? 'win' : 'over');
    let got = null;
    if (win) { try { got = await claimWin(b.idx + 1); } catch (e) { got = { err: e.user ? e.message : '보상을 받지 못했어요. 인터넷 연결을 확인해 주세요.' }; } }
    showResult(b, win, got);
  }

  // ============ 배틀 화면 ============
  function buildBattle() {
    const box = $('arBattle'); box.textContent = ''; box.hidden = false;
    const bossBg = B.foe.bot.boss;
    const head = el('div', 'arb__head');
    head.appendChild(barEl('me')); head.appendChild(el('div', 'arb__vs', 'VS')); head.appendChild(barEl('foe'));
    box.appendChild(head);
    const stage = el('div', 'arb__stage' + (bossBg ? ' arb__stage--summit' : ''));
    const me = el('div', 'arb__mon arb__mon--me'); me.id = 'arbMe'; me.appendChild(M().sprite(B.me.m, B.me.stage, 1.05, 'idle'));
    const foe = el('div', 'arb__mon arb__mon--foe'); foe.id = 'arbFoe'; foe.appendChild(M().sprite(B.foe.m, B.foe.stage, 1.05, 'idle'));
    const face = el('img', 'arb__face'); face.src = botImg(B.foe.bot); face.alt = '';
    stage.appendChild(face); stage.appendChild(me); stage.appendChild(foe);
    const fx = el('div', 'arb__fx'); fx.id = 'arbFx'; stage.appendChild(fx);
    box.appendChild(stage);
    const goal = el('div', 'arb__goal'); goal.id = 'arbGoal'; box.appendChild(goal);
    const board = el('div', 'arpz'); board.id = 'arbBoard';
    for (let i = 0; i < 16; i++) board.appendChild(el('i', 'arpz__cell'));
    box.appendChild(board);
    const foot = el('div', 'arb__foot');
    const reset = el('button', 'btn btn--sub arb__reset', '↻ 다시'); reset.type = 'button'; reset.addEventListener('click', () => { if (B && !B.over && B.moves) resetPuzzle(false); });
    const sk = el('button', 'arb__skill'); sk.type = 'button'; sk.id = 'arbSkill';
    sk.addEventListener('click', () => useSkill(B.me));
    const quit = el('button', 'btn btn--sub arb__quit', '포기'); quit.type = 'button';
    quit.addEventListener('click', () => { if (B && !B.over) finish(false); });
    foot.appendChild(reset); foot.appendChild(sk); foot.appendChild(quit);
    box.appendChild(foot);
    bindSwipe(board);
    drawBars(); drawTime();
  }
  function barEl(side) {
    const f = B[side], w = el('div', 'arbar arbar--' + side);
    const top = el('div', 'arbar__top');
    const ti = el('img', 'arbar__type'); ti.src = typeImg(f.type); ti.alt = TYPES[f.type].name; top.appendChild(ti);
    top.appendChild(el('b', '', side === 'foe' ? f.bot.name : f.name));
    w.appendChild(top);
    const hp = el('div', 'arbar__hp'); const i = el('i'); i.id = 'arbHp-' + side; hp.appendChild(i); w.appendChild(hp);
    const sub = el('div', 'arbar__sub'); sub.id = 'arbSub-' + side; w.appendChild(sub);
    const g = el('div', 'arbar__gauge'); const gi = el('i'); gi.id = 'arbG-' + side; g.appendChild(gi); w.appendChild(g);
    return w;
  }
  function drawBars() {
    if (!B || !$('arBattle')) return;
    ['me', 'foe'].forEach((s) => {
      const f = B[s], hp = $('arbHp-' + s), g = $('arbG-' + s), sub = $('arbSub-' + s);
      if (!hp) return;
      const r = f.hp / f.max;
      hp.style.width = (r * 100) + '%'; hp.className = r < 0.25 ? 'lo' : r < 0.5 ? 'mid' : '';
      g.style.width = (f.skill ? f.gauge : 0) + '%';
      const fx = [];
      if (f.fx.shield) fx.push('💧방패'); if (f.fx.block) fx.push('⚡막기'); if (f.fx.double) fx.push('🔥×2'); if (f.fx.bless) fx.push('✨×1.5'); if (f.fx.vamp) fx.push('🌑흡혈'); if (f.fx.star) fx.push('🌌별자리');
      sub.textContent = `${nf(f.hp)} / ${nf(f.max)}` + (fx.length ? ' · ' + fx.join(' ') : '');
    });
    const sk = $('arbSkill');
    if (sk) {
      const s = B.me.skill;
      sk.disabled = !s || B.me.gauge < 100 || B.over;
      sk.textContent = s ? (B.me.gauge >= 100 ? `${s.name}!` : `${s.name} ${B.me.gauge}%`) : '기술은 2단부터';
      sk.style.setProperty('--tc', TYPES[B.me.type].c);
      sk.classList.toggle('on', !!s && B.me.gauge >= 100);
    }
  }
  function drawTime() {
    const g = $('arbTime'); if (!g || !B) return;
    const left = Math.max(0, B.end - Date.now());
    const sec = Math.ceil(left / 1000);
    g.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    g.classList.toggle('lo', sec <= 10);
    const nx = $('arbNext');
    if (nx) { const t = Math.max(0, B.foe.nextAt - Date.now()); nx.textContent = `다음 공격 ${(t / 1000).toFixed(1)}초`; }
  }
  function drawGoal() {
    const g = $('arbGoal'); if (!g || !B) return;
    g.textContent = '';
    const l = el('span', 'arb__goal-l');
    l.appendChild(document.createTextNode(`퍼즐 ${B.solved + 1} · `));
    l.appendChild(el('b', '', `${B.pz.T} 만들기`));
    l.appendChild(document.createTextNode(` (남은 수 ${Math.max(0, B.pz.limit - B.moves)})`));
    g.appendChild(l);
    const r = el('span', 'arb__goal-r'); const nx = el('small', '', ''); nx.id = 'arbNext'; r.appendChild(nx); const t = el('b', '', ''); t.id = 'arbTime'; r.appendChild(t);
    g.appendChild(r);
    drawTime();
  }
  const pos = (i) => `translate(calc(${i % 4} * (100% + var(--gap))), calc(${Math.floor(i / 4)} * (100% + var(--gap))))`;
  function drawBoard(fresh, gone) {
    const box = $('arbBoard'); if (!box) return;
    if (fresh) box.querySelectorAll('.arpz__t').forEach((e) => e.remove());
    const live = new Set();
    B.board.forEach((t, i) => {
      if (!t) return;
      live.add(String(t.id));
      let e = box.querySelector(`.arpz__t[data-id="${t.id}"]`);
      if (!e) { e = el('div', 'arpz__t arpz__t--new'); e.dataset.id = t.id; box.appendChild(e); }
      e.textContent = t.v; e.dataset.v = Math.min(t.v, 4096);
      e.style.transform = pos(i);
      e.classList.toggle('arpz__t--goal', t.v === B.pz.T);
      if (t.merged) { e.classList.remove('arpz__t--pop'); void e.offsetWidth; e.classList.add('arpz__t--pop'); }
    });
    (gone || []).forEach((g) => { const e = box.querySelector(`.arpz__t[data-id="${g.t.id}"]`); if (e) { if (g.to >= 0) e.style.transform = pos(g.to); e.classList.add('arpz__t--gone'); live.add(String(g.t.id)); setTimeout(() => e.remove(), 130); } });
    box.querySelectorAll('.arpz__t').forEach((e) => { if (!live.has(e.dataset.id)) e.remove(); });
  }
  function bindSwipe(box) {
    let sx = 0, sy = 0, on = false;
    box.addEventListener('pointerdown', (e) => { on = true; sx = e.clientX; sy = e.clientY; try { box.setPointerCapture(e.pointerId); } catch (x) { /* 무시 */ } });
    box.addEventListener('pointerup', (e) => {
      if (!on) return; on = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      onMove(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 0 : 1) : (dy < 0 ? 2 : 3));
    });
    box.addEventListener('pointercancel', () => { on = false; });
  }
  document.addEventListener('keydown', (e) => {
    if (!B || B.over || $('arBattle').hidden) return;
    const d = { ArrowLeft: 0, ArrowRight: 1, ArrowUp: 2, ArrowDown: 3, a: 0, d: 1, w: 2, s: 3 }[e.key];
    if (d != null) { e.preventDefault(); onMove(d); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); useSkill(B.me); }
  });
  document.addEventListener('touchmove', (e) => { if (document.documentElement.classList.contains('arena-lock') && e.cancelable) e.preventDefault(); }, { passive: false });

  // 때리는 연출: 공격하는 쪽이 앞으로, 맞는 쪽 흔들림 + 숫자
  function anim(from, to, t, dmg, tag) {
    const a = $(from === 'me' ? 'arbMe' : 'arbFoe'), b = $(to === 'me' ? 'arbMe' : 'arbFoe'), fx = $('arbFx');
    if (!a || !b || !fx) return;
    if (!reduce()) { a.classList.remove('hit-go'); void a.offsetWidth; a.classList.add('hit-go'); }
    setTimeout(() => {
      if (!reduce()) { b.classList.remove('hit-ow'); void b.offsetWidth; b.classList.add('hit-ow'); }
      const burst = el('img', 'arb__burst arb__burst--' + to); burst.src = typeImg(t); burst.alt = ''; fx.appendChild(burst); setTimeout(() => burst.remove(), 700);
      floatTxt(to, dmg ? '-' + dmg : tag, dmg ? '#fff36b' : '#9fe6ff', true);
      if (dmg && tag) floatTxt(to, tag, '#ffcf4a');
      sfx(dmg ? 'smash' : 'click');
    }, reduce() ? 0 : 160);
  }
  function floatTxt(side, txt, color, big) {
    const fx = $('arbFx'); if (!fx || !txt) return;
    const n = fx.querySelectorAll('.arb__num--' + side).length;
    const d = el('div', 'arb__num arb__num--' + side + (big ? ' arb__num--big' : ''), txt);
    d.style.color = color; d.style.setProperty('--dy', (n * 22) + 'px');
    fx.appendChild(d); setTimeout(() => d.remove(), 1100);
  }

  function showResult(b, win, got) {
    const box = $('arBattle'); if (!box) return;
    const r = el('div', 'arres' + (win ? ' arres--win' : ''));
    r.appendChild(el('div', 'arres__big', win ? '승리!' : '패배…'));
    const vs = el('div', 'arres__vs');
    const a = el('div', 'arres__mon' + (win ? '' : ' ko')); a.appendChild(M().sprite(b.me.m, b.me.stage, 0.8, win ? 'happy' : 'idle'));
    const c = el('div', 'arres__mon' + (win ? ' ko' : '')); c.appendChild(M().sprite(b.foe.m, b.foe.stage, 0.8, 'idle'));
    vs.appendChild(a); vs.appendChild(el('span', '', 'VS')); vs.appendChild(c);
    r.appendChild(vs);
    const row = (k, v) => { const d = el('div', 'arres__row'); d.appendChild(el('span', '', k)); d.appendChild(el('b', '', v)); r.appendChild(d); };
    row('상대', `${b.foe.bot.name} · ${b.foe.name}`);
    row('푼 퍼즐', `${b.solved}개 · 최고 콤보 ×${b.maxCombo}`);
    row('남은 체력', `${Math.round(b.me.hp / b.me.max * 100)}%`);
    if (win) row('보상', got && got.err ? got.err : got && got.gold ? `🪙 ${nf(got.gold)}골드 (${got.first ? '첫 격파' : '이번 주 진행'})` : '이번 주에 이미 받았어요');
    const nx = BOTS[b.idx + 1];
    if (win && nx) row('다음 상대', nx.name);
    if (win && !nx) row('챔피언 로드', '끝까지 깼어요! 다음 주 월요일에 다시 열려요');
    const btns = el('div', 'arres__btns');
    const again = el('button', 'btn btn--sub', win ? '다시 하기' : '다시 도전'); again.type = 'button'; again.addEventListener('click', () => start(b.idx));
    btns.appendChild(again);
    if (win && nx) { const go = el('button', 'btn', '다음 상대'); go.type = 'button'; go.addEventListener('click', () => start(b.idx + 1)); btns.appendChild(go); }
    const out = el('button', 'btn btn--sub', '나가기'); out.type = 'button'; out.addEventListener('click', close); btns.appendChild(out);
    r.appendChild(btns);
    box.appendChild(r);
    if (win) renderLobby();
  }
  function close() { stop(); B = null; const box = $('arBattle'); if (box) { box.hidden = true; box.textContent = ''; } renderLobby(); }

  // ============ 입구 화면 ============
  let pickIdx = -1;
  function renderLobby() {
    if (!$('arenaScreen')) return;
    const me = myFighter(), mine = $('arMine');
    mine.textContent = '';
    if (!me) {
      mine.appendChild(el('p', 'foot', '함께하는 몬스터가 있어야 결투장에 들어갈 수 있어요.'));
      const b = el('button', 'btn', '🥚 알뽑기 하러 가기'); b.type = 'button'; b.dataset.go = 'mon'; mine.appendChild(b);
    } else {
      const s = el('div', 'armine__spr'); s.appendChild(M().sprite(me.m, me.stage, 0.9, 'idle')); mine.appendChild(s);
      const info = el('div', 'armine__info');
      const n = el('div', 'armine__name'); n.appendChild(el('b', '', me.name)); n.appendChild(typeTag(me.type)); info.appendChild(n);
      info.appendChild(el('p', '', `⚔️ 결투 전투력 ${nf(me.pow)} · ${me.stage}단` + (me.stage < 3 ? ` (×${STAGE_MUL[me.stage - 1]})` : '')));
      info.appendChild(el('p', '', `체력 ${nf(Math.round(me.pow * BAL.hp))} · 공격 ${nf(Math.round(me.pow * BAL.atk))}`));
      info.appendChild(el('p', 'armine__sk', me.skill ? `기술 「${me.skill.name}」 ${me.skill.desc}` : '기술은 2단으로 진화하면 생겨요'));
      mine.appendChild(info);
    }
    const p = progress(G() ? G().ownedList() : []);
    $('arWeek').textContent = `이번 주 ${p.week} / ${BOTS.length}`;
    const road = $('arRoad'); road.textContent = '';
    BOTS.forEach((b, i) => {
      const n = i + 1, st = n <= p.week ? 'ok' : n === p.week + 1 ? 'now' : 'lock';
      const c = el('button', 'arroad__b arroad__b--' + st + (pickIdx === i ? ' on' : '')); c.type = 'button';
      const im = el('img'); im.src = botImg(b); im.alt = b.name; c.appendChild(im);
      const t = el('img', 'arroad__ty'); t.src = typeImg(typeOf(b.mon)); t.alt = ''; c.appendChild(t);
      c.appendChild(el('span', '', st === 'ok' ? '✓ ' + b.name : st === 'now' ? b.name : '?'));
      c.addEventListener('click', () => { pickIdx = i; renderLobby(); });
      road.appendChild(c);
    });
    if (pickIdx < 0 || pickIdx > p.week) pickIdx = Math.min(p.week, BOTS.length - 1);
    road.children[pickIdx] && road.children[pickIdx].classList.add('on');
    renderDetail(me, p);
  }
  function renderDetail(me, p) {
    const box = $('arDet'); box.textContent = '';
    const i = pickIdx, b = BOTS[i], f = botFighter(i), open = i <= p.week;
    const top = el('div', 'ardet__top');
    const face = el('img', 'ardet__face'); face.src = botImg(b); face.alt = ''; top.appendChild(face);
    const s = el('div', 'ardet__spr'); s.appendChild(M().sprite(f.m, f.stage, 0.75, 'idle')); top.appendChild(s);
    const info = el('div', 'ardet__info');
    const nm = el('div', 'armine__name'); nm.appendChild(el('b', '', `${b.boss ? '최종 ' : ''}챔피언 ${b.name}`)); info.appendChild(nm);
    const ml = el('div', 'armine__name'); ml.appendChild(el('span', '', f.name)); ml.appendChild(typeTag(f.type, true)); info.appendChild(ml);
    info.appendChild(el('p', '', `⚔️ ${b.pw} · ${(b.iv / 1000).toFixed(1)}초마다 공격` + (f.skill ? ` · 기술 「${f.skill.name}」` : '')));
    if (b.boss) info.appendChild(el('p', '', '체력이 0이 되면 한 번 다시 일어나요'));
    top.appendChild(info);
    box.appendChild(top);
    if (me) {
      const give = me.type === 'cosmic' ? '공격마다 운' : '×' + mult(me.type, f.type), take = f.type === 'cosmic' ? '공격마다 운' : '×' + mult(f.type, me.type);
      box.appendChild(el('p', 'ardet__mu', `상성: 내 공격 ${give} · 받는 공격 ${take}`));
    }
    const n = i + 1;
    const rw = n > p.best ? `첫 격파 🪙 ${b.first}` : n === p.week + 1 ? `이번 주 🪙 ${b.week}` : '이번 주 보상 받음';
    box.appendChild(el('p', 'ardet__rw', rw));
    const go = el('button', 'btn btn--wide ardet__go', open ? (n <= p.week ? '다시 싸우기' : '⚔️ 도전!') : '앞 챔피언을 먼저 이겨요'); go.type = 'button';
    go.disabled = !open || !me;
    go.addEventListener('click', () => start(i));
    box.appendChild(go);
  }
  function renderChart() {
    const box = $('arChart'); if (!box || box.childElementCount) return;
    const ring = el('div', 'archart__ring');
    ['water', 'fire', 'grass', 'elec', 'water'].forEach((t, k) => { if (k) ring.appendChild(el('span', 'archart__arr', '→')); ring.appendChild(typeTag(t, true)); });
    box.appendChild(ring);
    const ld = el('div', 'archart__ring'); ld.appendChild(typeTag('light', true)); ld.appendChild(el('span', 'archart__arr', '⇄')); ld.appendChild(typeTag('dark', true)); ld.appendChild(el('small', '', '서로 강함'));
    box.appendChild(ld);
    const co = el('div', 'archart__ring'); co.appendChild(typeTag('cosmic', true)); co.appendChild(el('small', '', '공격마다 6타입 중 하나로 · 받을 땐 상성 없음'));
    box.appendChild(co);
    box.appendChild(el('p', 'foot', '화살표 쪽을 이겨요: 강함 ×1.5 · 약함 ×0.75'));
  }

  function open() {
    if (B && !B.over) return;
    if ($('arBattle')) { $('arBattle').hidden = true; $('arBattle').textContent = ''; }
    B = null;
    renderChart(); renderLobby();
  }

  window.addEventListener('screenchange', (e) => { if (e.detail !== 'arena' && B) { stop(); B = null; const box = $('arBattle'); if (box) { box.hidden = true; box.textContent = ''; } } });
  document.addEventListener('click', (e) => { if (e.target.id === 'arReset') resetMine().then(() => { toast('결투장 진행을 지웠어요'); renderLobby(); }); });

  window.AppArena = {
    open, TYPES, MON_TYPE, SKILLS, BOTS, BAL, typeOf, mult,
    _debug: { makePuzzle, minMoves, slideVals, progress, claimWin, start, finish: (w) => B && finish(w), state: () => B, myFighter, botFighter }
  };
})();
