// 둘이서 한 판의 판 계산 (12/24) — 화면·저장과 상관없는 순수 함수만 있어요. coop.js 가 쓰고, tools/coop-sim.js 가 난이도를 잴 때도 써요
// 판에 덧붙는 것은 판 문서의 x 에 모여 있어요 (없는 예전 판은 다음 수부터 생겨요)
//   x = { v: 이 덧붙임이 맞는 판 번호, r: 덧붙임용 무작위 수,
//         h: 하트 두 칸 [i, j] 또는 null, hs: 하트가 나온 차례 'a'|'b', ht: 하트가 사라지는 수, hn: 다음 하트가 나올 수 있는 수, hc: 하트 콤보 횟수,
//         st: 돌덩이(화면에서는 칸에 앉은 타르 방울) { 칸: 남은 두드림 }, sm: 방해꾼이 이미 나온 숫자, sq: 아직 못 놓은 돌덩이,
//         e: 필살기 게이지(0~FULL), pw: 필살기 쓴 횟수, lm: 마지막에 합친 사람,
//         ms: 미션 세 개 [{ k 종류, a 숫자, c 목표, s 지금, z 됨 }], ml: 몇 번째 미션 묶음 }
// 업데이트 안 된 앱이 두면 x.v 가 판 번호와 어긋나요 → 자리가 있는 것(하트·돌덩이)만 치우고 게이지·미션은 이어가요 (ext)
(() => {
  'use strict';
  const FULL = 200;                       // 필살기 게이지
  const G_MERGE = 1, G_RELAY = 2;         // 합친 수마다 · 친구가 합친 다음에 내가 이어서 합치면
  const G_HEART = 10, G_MISSION = 15, G_STONE = 5;
  const P_HEART = 50, P_MISSION = 100, P_STONE = 30;   // 점수. 친구 차례에 나온 하트를 합치면 점수·게이지가 두 배
  const HEART_LIFE = 40, HEART_GAP = 20;
  const STONE_AT = 256, STONE_HP = 2, STONE_TWO = 512;     // 256 부터 새 최고 숫자를 만들 때마다 방해꾼 (512 부터는 두 개씩)
  const SMALL = 4;                        // 필살기가 치우는 가장 큰 숫자

  const enc = (b) => b.map((v) => (v ? Math.round(Math.log2(v)).toString(36) : '0')).join('');
  const dec = (s) => Array.from({ length: 16 }, (_, i) => { const k = parseInt((s || '')[i] || '0', 36) || 0; return k ? Math.pow(2, k) : 0; });
  const cellAt = (dir, line, k) => (dir === 'L' ? line * 4 + k : dir === 'R' ? line * 4 + 3 - k : dir === 'U' ? k * 4 + line : (3 - k) * 4 + line);
  // 밀기: { b: 새 보드, go: [{ from, to, die }], grown: [합쳐진 칸], gain, moved }. st 의 돌덩이는 움직이지 않고 길을 막아요
  function slide(b, dir, st) {
    const out = new Array(16).fill(0), go = [], grown = [];
    let gain = 0, moved = false;
    for (let line = 0; line < 4; line++) {
      let k = 0, open = -1;   // open: 아직 이번 수에 안 합쳐진 마지막 칸
      for (let j = 0; j < 4; j++) {
        const from = cellAt(dir, line, j), v = b[from];
        if (st && st[from]) { k = j + 1; open = -1; continue; }
        if (!v) continue;
        if (open >= 0 && out[open] === v) {
          out[open] = v * 2; gain += v * 2; grown.push(open); go.push({ from, to: open, die: true }); open = -1; moved = true;
        } else {
          const to = cellAt(dir, line, k++);
          out[to] = v; open = to; go.push({ from, to, die: false });
          if (to !== from) moved = true;
        }
      }
    }
    return { b: out, go, grown, gain, moved };
  }
  const canMove = (b, st) => ['L', 'R', 'U', 'D'].some((d) => slide(b, d, st).moved);
  // 새 타일: 정해진 순서(r)를 따라가요. 앱을 껐다 켜도 같은 수를 두면 같은 자리에 같은 타일이 나와요
  function rnd(r) {
    r = (r + 0x6D2B79F5) >>> 0;
    let t = r; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return { r, x: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
  }
  function spawn(b, r, st) {
    const e = []; b.forEach((v, i) => { if (!v && !(st && st[i])) e.push(i); });
    if (!e.length) return { b, r, i: -1 };
    const p = rnd(r), q = rnd(p.r), i = e[Math.floor(p.x * e.length)], nb = b.slice();
    nb[i] = q.x < 0.9 ? 2 : 4;
    return { b: nb, r: q.r, i };
  }

  // ---------- 둘만의 미션 ----------
  // a·c 는 [첫 묶음, 둘째 묶음, 셋째 묶음부터]
  const MISSION = {
    three: { a: [16, 32, 64], c: [3, 3, 3], name: (m) => `${m.a} 세 개`, how: (m) => `${m.a} 타일 세 개를 한꺼번에 판에 모아요` },
    multi: { a: [3, 3, 3], c: [1, 2, 4], name: () => '한 번에 3쌍', how: (m) => `한 수에 세 쌍을 합쳐요${m.c > 1 ? ` (${m.c}번)` : ''}` },
    chain: { a: [0, 0, 0], c: [8, 10, 12], name: () => '연속 합치기', how: (m) => `쉬지 않고 ${m.c}수 이어서 합쳐요` },
    corner: { a: [0, 0, 0], c: [20, 30, 40], name: () => '구석 지키기', how: (m) => `제일 큰 타일을 약속 구석에 ${m.c}수 동안 지켜요` },
    heart: { a: [0, 0, 0], c: [1, 2, 3], name: () => '하트 콤보', how: (m) => `하트 타일을 ${m.c}번 합쳐요` },
    both: { a: [64, 128, 256], c: [2, 2, 2], name: (m) => `각자 ${m.a}`, how: (m) => `둘이 각자 ${m.a}을 한 번씩 만들어요` },
    fast: { a: [32, 32, 64], c: [2, 3, 2], name: (m) => `30수에 ${m.a}`, how: (m) => `30수 안에 ${m.a}를 ${m.c}번 만들어요` }
  };
  function pickMissions(r, level) {
    const pool = Object.keys(MISSION), lv = Math.min(2, level), out = [];
    while (out.length < 3) {
      const p = rnd(r); r = p.r;
      const k = pool.splice(Math.floor(p.x * pool.length), 1)[0], M = MISSION[k];
      out.push({ k, a: M.a[lv], c: M.c[lv], s: 0, z: false });
    }
    return { r, ms: out };
  }
  // 미션 하나를 한 수만큼 진행. i = { b 놓인 뒤 보드, made 합쳐져 나온 숫자들, sd, n, k 약속 구석, heart }
  function advance(m, i) {
    if (m.z) return m;
    const o = Object.assign({}, m);
    if (m.k === 'three') o.s = Math.min(m.c, i.b.filter((v) => v === m.a).length);
    else if (m.k === 'multi') { if (i.made.length >= m.a) o.s++; }
    else if (m.k === 'chain') o.s = i.made.length ? m.s + 1 : 0;
    else if (m.k === 'corner') o.s = i.b[[0, 3, 12, 15][i.k]] === Math.max(...i.b) ? m.s + 1 : 0;
    else if (m.k === 'heart') { if (i.heart) o.s++; }
    else if (m.k === 'both') { if (i.made.includes(m.a)) { o['w' + i.sd] = 1; o.s = (o.wa || 0) + (o.wb || 0); } }
    else if (m.k === 'fast') {   // 앞으로 굴러가는 30수: 만든 때를 적어 두고 30수가 지난 것은 빼요
      o.w = (m.w || []).filter((n) => i.n - n < 30).concat(i.made.filter((v) => v === m.a).map(() => i.n)).slice(-m.c); o.s = o.w.length;
    }
    if (o.s >= o.c) { o.s = o.c; o.z = true; }
    return o;
  }

  // ---------- 덧붙임 ----------
  // 판 문서에 맞는 x (저장된 것이 없거나 어긋났으면 바로잡은 것)
  function ext(d) {
    const x = d.x;
    if (!x) {
      const p = pickMissions((d.r ^ 0x5bd1e995) >>> 0, 0);
      return { v: d.v, r: p.r, h: null, hs: '', ht: 0, hn: d.n + 8, hc: 0, st: {}, sm: Math.max(STONE_AT / 2, d.mt), sq: 0, e: 0, pw: 0, lm: '', ms: p.ms, ml: 0 };
    }
    if (x.v !== d.v) return Object.assign({}, x, { v: d.v, h: null, hs: '', hn: d.n + 8, st: {}, sq: 0, sm: Math.max(x.sm, d.mt) });
    return x;
  }

  // 한 수: 움직일 수 없으면 null. 차례(t·l)는 건드리지 않아요
  // { d: 바뀐 칸들, sl, sp, ev: { heart: 0|1|2, at, made, hit: [돌덩이 칸], broke: [], stone: 새 돌덩이 칸|-1, newHeart, done: [끝낸 미션], nextSet, plus: 덤 점수 } }
  function step(d, dir, sd) {
    const x0 = ext(d), b = dec(d.g), sl = slide(b, dir, x0.st);
    if (!sl.moved) return null;
    const x = Object.assign({}, x0, { v: d.v + 1, st: Object.assign({}, x0.st) }), n = d.n + 1, made = sl.grown.map((i) => sl.b[i]);
    const ev = { heart: 0, at: -1, made, hit: [], broke: [], stone: -1, newHeart: false, done: [], nextSet: false, plus: 0 };
    let e = x.e;
    if (made.length) { e += x.lm && x.lm !== sd ? G_RELAY : G_MERGE; x.lm = sd; }
    // 하트: 붙은 타일을 따라가요. 둘이 합쳐지면 콤보
    if (x.h) {
      const to = x.h.map((i) => sl.go.find((g) => g.from === i).to);
      if (to[0] === to[1]) {
        ev.heart = x.hs !== sd ? 2 : 1; ev.at = to[0]; ev.plus += P_HEART * ev.heart; e += G_HEART * ev.heart;
        x.hc++; x.h = null; x.hn = n + HEART_GAP;
      } else if (n >= x.ht) { x.h = null; x.hn = n + HEART_GAP / 2; } else x.h = to;
    }
    // 돌덩이: 바로 옆에서 합칠 때마다 한 번씩 두드려요
    sl.grown.forEach((i) => [i % 4 ? i - 1 : -1, i % 4 < 3 ? i + 1 : -1, i - 4, i + 4].forEach((j) => {
      if (!x.st[j]) return;
      ev.hit.push(j); x.st[j]--;
      if (!x.st[j]) { delete x.st[j]; ev.broke.push(j); ev.plus += P_STONE; e += G_STONE; }
    }));
    const sp = spawn(sl.b, d.r, x.st), nb = sp.b, mt = Math.max(d.mt, ...made, 0);
    // 방해꾼: 새 최고 숫자를 만들면 돌덩이 하나. 약속 구석과 그 옆은 피해요
    if (mt > x.sm) { if (mt >= STONE_AT) x.sq += mt >= STONE_TWO ? 2 : 1; x.sm = mt; }
    if (x.sq) {
      const c = [0, 3, 12, 15][d.k], free = nb.map((v, i) => i).filter((i) => !nb[i] && !x.st[i] && Math.abs((i >> 2) - (c >> 2)) + Math.abs((i & 3) - (c & 3)) > 1);
      if (free.length >= 3) { const p = rnd(x.r); x.r = p.r; ev.stone = free[Math.floor(p.x * free.length)]; x.st[ev.stone] = STONE_HP; x.sq--; }
    }
    // 새 하트: 새로 나온 타일과, 떨어져 있는 같은 숫자 타일에
    if (!x.h && n >= x.hn && sp.i >= 0) {
      const same = nb.map((v, i) => i).filter((i) => i !== sp.i && nb[i] === nb[sp.i] && Math.abs((i >> 2) - (sp.i >> 2)) + Math.abs((i & 3) - (sp.i & 3)) > 1);
      if (same.length) { const p = rnd(x.r); x.r = p.r; x.h = [sp.i, same[Math.floor(p.x * same.length)]]; x.hs = sd; x.ht = n + HEART_LIFE; ev.newHeart = true; }
    }
    // 미션: 세 개를 다 하면 다음 수에 새 묶음이 나와요
    if (x.ms.every((m) => m.z)) { x.ml++; const p = pickMissions(x.r, x.ml); x.r = p.r; x.ms = p.ms; ev.nextSet = true; }
    x.ms = x.ms.map((m) => {
      const o = advance(m, { b: nb, made, sd, n, k: d.k, heart: ev.heart });
      if (o.z && !m.z) { ev.done.push(o); ev.plus += P_MISSION; e += G_MISSION; }
      return o;
    });
    x.e = Math.min(FULL, e);
    return { sl, sp, ev, d: { p: { g: d.g, r: d.r, s: d.s, mt: d.mt, x: x0 }, g: enc(nb), r: sp.r, s: d.s + sl.gain + ev.plus, mt, n, ['n' + sd]: (d['n' + sd] || 0) + 1, d: dir, by: sd, v: d.v + 1, x } };
  }

  // 필살기: 2와 4를 모두 치워요. 쓸 수 없으면 null
  function power(d) {
    const x0 = ext(d), b = dec(d.g);
    if (x0.e < FULL) return null;
    const gone = b.map((v, i) => i).filter((i) => b[i] && b[i] <= SMALL), nb = b.map((v) => (v <= SMALL ? 0 : v));
    if (!gone.length || !canMove(nb, x0.st)) return null;
    const x = Object.assign({}, x0, { v: d.v + 1, e: 0, pw: x0.pw + 1 });
    if (x.h && x.h.some((i) => gone.includes(i))) { x.h = null; x.hn = d.n + HEART_GAP / 2; }
    return { gone, d: { p: null, g: enc(nb), v: d.v + 1, x } };
  }

  const api = { FULL, STONE_HP, HEART_LIFE, P_HEART, P_MISSION, P_STONE, MISSION, enc, dec, slide, canMove, spawn, ext, step, power };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.AppCoopRules = api;
})();
