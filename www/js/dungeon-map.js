// 몬스터 탐험대 지도 그리기 (12/30, 사용자 "움직임·그림 더 퀄리티 좋게"). 탐험 규칙은 dungeon.js, 여기는 보여 주기만 해요
// - 그림은 images/monsters/dungeon/*.webp (만드는 파일 /mnt/project-files/monster/dungeon/art/ art.py·walk.py·story_art.py). 한 칸 24도트
// - 화면이 켜져 있는 동안 계속 그려요(걷기·숨쉬기·날리는 것). 배틀 중이거나 다른 화면이면 멈춰요
// - 도트는 화면 점의 정수배로 키우고, 움직임은 화면 점 단위로 옮겨서 부드러워요. 빛은 네모 칸이 아니라 둥글게 번져요
(() => {
  'use strict';
  const T = 24, P = 6, DIR = './images/monsters/dungeon/', reduce = () => document.documentElement.dataset.rm === '1';
  const TYPES = ['grass', 'fire', 'water', 'elec', 'dark', 'light', 'cosmic'];
  // 미로마다: dark 바깥 색, fog 어둠 색, lit 불빛 색, wall 벽 그리는 방법, deco 바닥 장식 [그림 번호, 나올 확률, 불빛 색], air 날리는 것
  const LOOK = {
    mushroom: { dark: '#0f2a20', fog: [8, 20, 24], lit: '255,236,170', wall: 'clump', deco: [[0, 0.1], [1, 0.035], [2, 0.05], [3, 0.03, '120,200,255']], air: 'leaf' },
    lava: { dark: '#170c12', fog: [18, 6, 12], lit: '255,170,90', wall: 'clump', deco: [[1, 0.05, '255,130,40'], [0, 0.035, '190,110,255'], [2, 0.05], [3, 0.05]], air: 'ember' },
    moon: { dark: '#141230', fog: [10, 8, 30], lit: '190,205,255', wall: 'block', deco: [[0, 0.045, '255,190,90'], [1, 0.03, '110,235,255'], [2, 0.05], [3, 0.05]], air: 'wisp' },
    rainbow: { dark: '#0d0826', fog: [14, 6, 40], lit: '255,220,255', wall: 'void', deco: [[0, 0.035, '255,230,120'], [1, 0.03, '120,220,255'], [2, 0.03, '255,140,220']], air: 'star' },
    sky: { dark: '#4f7fc4', fog: [34, 52, 104], lit: '255,244,214', wall: 'void', per: 7, cliff: 1, claw: 0.035, deco: [[1, 0.05], [2, 0.05]], air: 'cloud' },   // 2부 5장. cliff = 유리 길 대신 바위섬
    // 6장. 색이 빠진 요새, 비가 거꾸로 올라가요. edge = 벽 가장자리 색(없으면 유적 색)
    fortress: { dark: '#15161d', fog: [10, 10, 20], lit: '255,232,206', wall: 'block', edge: ['#767b8a', '#535766', '#5f6474', '#484c59', '#14151b', '#22242d', '#7d8292'], deco: [[0, 0.045, '255,120,60'], [1, 0.035], [2, 0.05], [3, 0.05]], crest: 0.05, air: 'rise' },
    // 7장. 하늘이 일곱 조각으로 깨져 있고 검은 돌판이 떠 있어요. shard = 조각 색, rock = 절벽 색(없으면 하늘섬 색)
    summit: { dark: '#1a1030', fog: [14, 6, 30], lit: '236,208,255', wall: 'void', per: 7, cliff: 1, shard: ['#b8432c', '#2f74c0', '#3f8f4c', '#b08a2c', '#c9c2a4', '#2b2558', '#6a3fb4'], rock: ['#4a4358', '#352f42', '#231e2e', '#8a4cd0', '#2a2436', '#b9a8d4', '#6b6080', '#8f7fae'], deco: [[0, 0.045, '190,110,255'], [1, 0.045], [2, 0.03]], air: 'shard' }
  };
  const img = {}, P2 = ['sky', 'fortress', 'summit'];
  function pic(n) { if (!img[n]) { const i = img[n] = new Image(); i.onload = () => { i.ok = true; key = ''; }; i.src = DIR + n + '.webp'; } return img[n].ok ? img[n] : null; }
  // 탐험 몬스터 걷는 그림 (walk-<id>.webp: 96×88 칸 4개 × 앞·뒤·옆, 지도 도트의 절반 크기). 화면 배율에 맞춰 한 번 바꿔 두고 써요
  const WALK = ['sunlion', 'firemonkey', 'droplet', 'absorber'], sheets = {};
  function walker(id) { return WALK.includes(id) ? fine('walk-' + id) : null; }
  // 지도 도트의 절반 크기로 그린 그림(걷는 그림·줍는 물건·야생)은 화면 배율에 맞춰 한 번 바꿔 두고 써요. 그릴 때 칸 자리·크기에 K 를 곱해요
  function fine(n) {
    const S = pic(n); if (!S) return null; const k = n + K; if (sheets[k]) return sheets[k];
    const a = document.createElement('canvas'), b = sheets[k] = document.createElement('canvas'); a.width = S.width * K; a.height = S.height * K; b.width = a.width / 2; b.height = a.height / 2;
    const g = a.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(S, 0, 0, a.width, a.height); const q = b.getContext('2d'); q.imageSmoothingEnabled = true; q.drawImage(a, 0, 0, b.width, b.height); return b;
  }
  // items.webp: 작은 칸 20도트 여섯(열매·번개·쪽지·석판·코어·무전기) + 큰 칸 30도트 둘(계단·출구). 쪽지는 미로마다 달라요
  const NOTE = { mushroom: 2, lava: 3, moon: 3, rainbow: 5, sky: 2, fortress: 2, summit: 5 }, cell = (k, maze) => k === 'bolt' ? 1 : k === 'note' ? NOTE[maze] : 0;
  const item = (g, S, i, x, y) => g.drawImage(S, i * 20 * K, 0, 20 * K, 20 * K, x, y, 20, 20);
  // things.webp: 56도트 칸 8×3 (상자 닫힘·열림·가시 숨음·솟음·문·열쇠·상인·소굴 / 버섯·터진 버섯·금 간 바닥·용암·석상·깬 석상·발판·켜진 발판 / 대원·일어선 대원·끊긴 다리·고친 다리·레버·당긴 레버·봉화·켜진 봉화)
  // things-2.webp: 2부 물건 60도트 칸 8개 (사다리·잠긴 사다리·끊긴 다리·고친 다리·무지개 발톱 자국·일지·길드 상자·길드 깃발). 자국은 바닥에, 상자·깃발은 벽 위에만 꾸밈으로 놓아요
  const thing2 = (g, S, i, x, y, w) => g.drawImage(S, i * 30 * K, 0, 30 * K, 30 * K, x, y, w || 30, w || 30);
  const CELL = { chest: 0, trap: 2, gate: 4, key: 5, shop: 6, nest: 7, spore: 8, crack: 10, lava: 11, statue: 12, warp: 15, scout: 16, bridge: 18, plank: 19, lever: 20, beacon: 22 };
  const thing = (g, S, i, x, y, w) => g.drawImage(S, i % 8 * 28 * K, (i >> 3) * 28 * K, 28 * K, 28 * K, x, y, w || 28, w || 28);
  let H = null;   // { cv, mini, R(), typeOf(id), last }
  let key = '', base = null, lights = [], marks = [], raf = 0, t0 = 0, K = 4, cam = null, walk = null, stride = 0, rest = 0, bump = null, fx = [], air = [], iris = null, flash = 0;
  const alerts = new WeakMap(), glows = {};
  const now = () => performance.now(), wall = (R, x, y) => !R.g[y] || R.g[y][x] !== '.';
  const rnd = (R, x, y, k) => { let n = (x * 374761393 + y * 668265263 + k * 982451653 + R.f * 7919) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  function glow(c) { if (glows[c]) return glows[c]; const o = glows[c] = document.createElement('canvas'); o.width = o.height = 64; const g = o.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, `rgba(${c},.55)`); r.addColorStop(0.45, `rgba(${c},.2)`); r.addColorStop(1, `rgba(${c},0)`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return o; }

  // 깨진 하늘: 색유리 조각처럼 나눠 칠하고 금은 밝게
  function shards(g, C, n, R) {
    const s = 3, w = Math.ceil(n / s), c = document.createElement('canvas'); c.width = c.height = w; const q = c.getContext('2d'), D = q.createImageData(w, w), G = 46, rgb = C.map((v) => [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16))), m = Math.ceil(w / G) + 2, seed = [];
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) seed.push([(i - 1 + rnd(R, i, j, 90)) * G, (j - 1 + rnd(R, i, j, 91)) * G, (i * 3 + j * 5 + R.f) % 7]);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      let a = 1e9, b = 1e9, k = 0; const i0 = Math.floor(x / G), j0 = Math.floor(y / G); for (let j = j0 - 1; j < j0 + 4; j++) for (let i = i0 - 1; i < i0 + 4; i++) { const e = i >= 0 && j >= 0 && i < m && seed[j * m + i]; if (!e) continue; const d = Math.hypot(x - e[0], y - e[1]); if (d < a) { b = a; a = d; k = e[2]; } else if (d < b) b = d; }
      const z = b - a, o = (y * w + x) * 4, v = rnd(R, x, y, 92), l = z < 1.4 ? 0 : (0.5 + Math.min(0.3, z / 60)) * (v < 0.03 ? 1.7 : v < 0.1 ? 1.2 : 1), p = rgb[k]; for (let t = 0; t < 3; t++) D.data[o + t] = l ? Math.min(255, p[t] * l) : [226, 196, 255][t]; D.data[o + 3] = 255;
    }
    q.putImageData(D, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, w * s, w * s);
  }

  // ============ 바닥·벽 (층마다 한 번) ============
  function ground(R) {
    const k = R.rid + R.f + R.maze; if (key === k) return base;
    const L = LOOK[R.maze], S = pic(R.maze); if (!S) return null;
    key = k; lights = []; marks = []; base = document.createElement('canvas'); const n = R.g.length; base.width = base.height = (n + P * 2) * T;
    const g = base.getContext('2d'), h = (x, y, q) => rnd(R, x, y, q), W = (x, y) => wall(R, x, y); g.fillStyle = L.dark; g.fillRect(0, 0, base.width, base.height);
    const each = (fn) => { for (let y = -P; y < n + P; y++) for (let x = -P; x < n + P; x++) fn(x, y, (x + P) * T, (y + P) * T); }, m = (a, b) => ((a % b) + b) % b;
    const bow = L.wall === 'void', per = bow ? 7 : 3, CL = L.cliff;
    if (L.shard) shards(g, L.shard, base.width, R);
    else if (CL) { each((x, y, X, Y) => {   // 하늘: 아래로 갈수록 옅은 구름바다
      if (!W(x, y)) return; for (let q = 0; q < 3; q++) { const a = h(x, y, q) * 24 | 0, b = h(x, y, q + 9) * 24 | 0, w = 8 + (h(x, y, q + 20) * 18 | 0); g.fillStyle = q ? 'rgba(150,190,240,.28)' : 'rgba(255,255,255,.2)'; g.fillRect(X + a - w / 2, Y + b, w, 2); g.fillRect(X + a - w / 4, Y + b - 2, w / 2, 2); }
      if (h(x, y, 40) < 0.2) g.drawImage(S, (3 + (h(x, y, 41) * 3 | 0)) * 18, 170, 16, 16, X + (h(x, y, 42) * 8 | 0), Y + (h(x, y, 43) * 8 | 0), 16, 16);
    }); }
    else if (bow) each((x, y, X, Y) => {   // 우주: 별과 작은 행성
      if (!W(x, y)) return;
      for (let q = 0; q < 6; q++) { const v = h(x, y, q), a = h(x, y, q + 9) * 23 | 0, b = h(x, y, q + 20) * 23 | 0; g.fillStyle = v < 0.25 ? '#ffffff' : v < 0.55 ? '#9d86e8' : '#4a378e'; g.fillRect(X + a, Y + b, 1, 1); if (v < 0.05) { g.fillRect(X + a - 1, Y + b, 3, 1); g.fillRect(X + a, Y + b - 1, 1, 3); } }
      if (h(x, y, 40) < 0.07 && W(x, y - 1) && W(x - 1, y) && W(x + 1, y)) g.drawImage(S, (3 + (h(x, y, 41) * 3 | 0)) * 18, 170, 16, 16, X + 4, Y + 4, 16, 16);
    });
    each((x, y, X, Y) => {
      if (W(x, y)) return;
      g.drawImage(S, m(x, per) * T, m(y, per) * T, T, T, X, Y, T, T);
      if (bow) return;
      if (W(x, y - 1)) [0.42, 0.42, 0.36, 0.3, 0.24, 0.18, 0.13, 0.08, 0.04].forEach((a, i) => { g.fillStyle = `rgba(20,8,24,${a})`; g.fillRect(X, Y + i, T, 1); });
      if (W(x - 1, y)) [0.26, 0.22, 0.17, 0.12, 0.07, 0.03].forEach((a, i) => { g.fillStyle = `rgba(20,8,24,${a})`; g.fillRect(X + i, Y, 1, T); });
      if (W(x + 1, y)) [0.14, 0.1, 0.05].forEach((a, i) => { g.fillStyle = `rgba(20,8,24,${a})`; g.fillRect(X + T - 1 - i, Y, 1, T); });
    });
    const rk = L.rock || ['#8a90ac', '#6b7192', '#4b5078', '#3c4068', '#5a5f84', '#ffffff', '#a9aec6', '#dfe3f2'];
    if (CL) each((x, y, X, Y) => {   // 떠 있는 바위: 밝은 가장자리와 아래로 드리운 절벽
      if (W(x, y)) return; const o = (a, b) => W(x + a, y + b), q = (c, ...r) => { g.fillStyle = c; g.fillRect(...r); };
      if (o(0, 1)) { for (let i = 0; i < 24; i += 3) { const d = 8 + (h(x * 8 + i, y, 60) * 7 | 0); q(rk[0], X + i, Y + T, 3, d); q(rk[1], X + i, Y + T + 4, 3, d - 4); q(rk[2], X + i + 2, Y + T, 1, d); q(rk[3], X + i, Y + T + d - 2, 3, 2); } q(rk[4], X, Y + T, T, 1); }
      if (o(0, -1)) q(rk[5], X, Y, T, 1); if (o(-1, 0)) { q(rk[5], X, Y, 1, T); q(rk[0], X - 1, Y, 1, T); } if (o(1, 0)) { q(rk[6], X + T - 1, Y, 1, T); q(rk[1], X + T, Y, 1, T); } if (o(0, 1)) q(rk[7], X, Y + T - 1, T, 1);
    });
    else if (bow) each((x, y, X, Y) => {   // 유리 길의 두께와 빛나는 가장자리
      if (W(x, y)) return;
      const o = (a, b) => W(x + a, y + b);
      if (o(0, 1)) { g.drawImage(S, m(x, per) * T, m(y, per) * T + 12, T, 5, X, Y + T, T, 5); g.fillStyle = 'rgba(48,16,110,.42)'; g.fillRect(X, Y + T, T, 5); g.fillStyle = 'rgba(48,16,110,.5)'; g.fillRect(X, Y + T + 4, T, 1); [0.34, 0.24, 0.15, 0.08, 0.04].forEach((a, i) => { g.fillStyle = `rgba(200,150,255,${a})`; g.fillRect(X, Y + T + 5 + i * 2, T, 2); }); }
      g.fillStyle = '#ffffff'; if (o(0, -1)) g.fillRect(X, Y, T, 1); if (o(0, 1)) g.fillRect(X, Y + T - 1, T, 1); if (o(-1, 0)) g.fillRect(X, Y, 1, T); if (o(1, 0)) g.fillRect(X + T - 1, Y, 1, T);
      [0.3, 0.16, 0.07].forEach((a, i) => { g.fillStyle = `rgba(214,180,255,${a})`; if (o(0, -1)) g.fillRect(X, Y - 1 - i, T, 1); if (o(-1, 0)) g.fillRect(X - 1 - i, Y, 1, T); if (o(1, 0)) g.fillRect(X + T + i, Y, 1, T); });
    });
    if (L.crest) each((x, y) => { if (W(x, y) && W(x, y + 1) && !W(x, y + 2) && h(x, y, 56) < L.crest * 3) marks.push({ x, y, i: h(x, y, 57) < 0.75 ? 7 : 6 }); });
    // 바닥 장식
    each((x, y, X, Y) => {
      if (W(x, y) || (x === R.stairs[0] && y === R.stairs[1])) return;
      if (L.claw && h(x, y, 55) < L.claw) { marks.push({ x, y, i: 4 }); lights.push({ x: x + 0.5, y: y + 0.5, c: '200,180,255', s: h(x, y, 53) * 9 }); return; }
      let u = h(x, y, 50); for (const [i, p, c] of L.deco) { if (u < p) { const dx = X + 1 + (h(x, y, 51) * 7 | 0), dy = Y + 3 + (h(x, y, 52) * 5 | 0); g.drawImage(S, i * 18, bow ? 170 : 109, 16, 16, dx, dy, 16, 16); if (c) lights.push({ x: (dx + 8) / T - P, y: (dy + 9) / T - P, c, s: h(x, y, 53) * 9 }); break; } u -= p; }
    });
    if (!bow) for (let y = -P; y < n + P; y++) {
      for (let x = -P; x < n + P; x++) if (W(x, y)) {
        const X = (x + P) * T, Y = (y + P) * T; g.drawImage(S, 72 + m(x, 3) * T, m(y, 3) * T, T, T, X, Y, T, T);
        if (!W(x, y + 1)) g.drawImage(S, m(x, 3) * T, 72, T, 13, X, Y + 11, T, 13);
        if (L.wall !== 'block') continue;
        const q = (c, ...r) => { g.fillStyle = c; g.fillRect(...r); }, ht = W(x, y + 1) ? T : 11;
        const E = L.edge || ['#a79ce0', '#7a70b4', '#8c82c8', '#6a609e', '#241f48', '#3a3464', '#8c82c8'];
        if (!W(x, y - 1)) { q(E[0], X, Y, T, 1); q(E[1], X, Y + 1, T, 2); } if (!W(x - 1, y)) { q(E[2], X, Y, 1, ht); q(E[3], X + 1, Y, 1, ht); } if (!W(x + 1, y)) { q(E[4], X + T - 1, Y, 1, ht); q(E[5], X + T - 2, Y, 1, ht); } if (!W(x, y + 1)) q(E[6], X, Y + 10, T, 1);
      }
      if (L.wall === 'clump') for (let x = -P; x < n + P; x++) if (W(x, y)) {   // 덤불·바위 뭉치를 겹쳐서 벽 가장자리가 네모나지 않게
        const X = (x + P) * T, Y = (y + P) * T, open = [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => !W(x + a, y + b))), rows = !W(x, y + 1) ? [5] : [5, 17];
        rows.forEach((cy, j) => { for (let i = 0; i < 2; i++) { if (!open && h(x, y, 60 + i + j * 2) < 0.72) continue; const v = h(x, y, 70 + i + j * 2) * 4 | 0; g.drawImage(S, v * 26, 86, 26, 22, X + 6 + i * 12 - 13 + (h(x, y, 80 + i + j * 2) * 3 - 1.5 | 0), Y + cy - 11 + (h(x, y, 90 + i + j * 2) * 3 - 1 | 0), 26, 22); } });
      }
    }
    return base;
  }

  // ============ 날리는 것 ============
  function drift(g, L, dt, ox, oy, W, HH, t) {
    const want = reduce() ? 6 : 18; while (air.length < want) air.push({ x: Math.random(), y: Math.random(), s: Math.random(), p: Math.random() * 9 }); air.length = want;
    const v = reduce() ? 0.25 : 1, mod = (a, b) => ((a % b) + b) % b;
    air.forEach((a, i) => {
      if (L.air === 'rise') a.y -= dt * 0.00022 * (0.7 + a.s) * v;
      if (L.air === 'leaf') { a.y += dt * 0.00004 * (1 + a.s) * v; a.x += Math.sin(t / 900 + a.p) * dt * 0.00003 * v; } else if (L.air === 'ember') { a.y -= dt * 0.00006 * (0.6 + a.s) * v; a.x += Math.sin(t / 500 + a.p) * dt * 0.00004 * v; } else if (L.air === 'wisp') { a.y -= dt * 0.000014 * v; a.x += Math.sin(t / 1400 + a.p) * dt * 0.00004 * v; }
      const x = mod(a.x * W * 1.3 - ox * (0.9 + a.s * 0.3), W + 20) - 10, y = mod(a.y * HH * 1.3 - oy * (0.9 + a.s * 0.3), HH + 20) - 10, X = Math.round(x * K) / K, Y = Math.round(y * K) / K, b = 0.5 + 0.5 * Math.sin(t / 420 + a.p * 3);
      if (L.air === 'leaf') { const f = Math.sin(t / 240 + a.p); g.globalAlpha = 0.9; if (i % 3) { g.fillStyle = i % 2 ? '#f0a848' : '#a8d860'; g.fillRect(X, Y, f > 0 ? 3 : 2, f > 0 ? 2 : 3); g.fillStyle = i % 2 ? '#c8702c' : '#5c9c40'; g.fillRect(X, Y + 1, 1, 1); } else { g.globalAlpha = b * 0.7; g.fillStyle = '#fff6b8'; g.fillRect(X, Y, 1, 1); } }
      else if (L.air === 'ember') { g.globalAlpha = 0.35 + b * 0.65; g.fillStyle = a.s < 0.5 ? '#ff8a34' : '#ffd264'; const q = a.s > 0.7 ? 2 : 1; g.fillRect(X, Y, q, q); }
      else if (L.air === 'wisp') { if (i % 3) { g.globalAlpha = b * 0.6; g.fillStyle = '#c8d4ff'; g.fillRect(X, Y, 1, 1); } else { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25 + b * 0.35; g.drawImage(glow('120,210,255'), X - 6, Y - 6, 14, 14); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.9; g.fillStyle = '#e8fbff'; g.fillRect(X, Y, 2, 2); } }
      else if (L.air === 'rise') { g.globalAlpha = 0.25 + a.s * 0.35; g.fillStyle = '#c4d2e6'; g.fillRect(X, Y, 1, 4 + a.s * 5); }
      else if (L.air === 'cloud') { a.x += dt * 0.00001 * (1 + a.s) * v; if (i % 3) { g.globalAlpha = 0.35 + b * 0.3; g.fillStyle = '#ffffff'; g.fillRect(X, Y, 2, 1); } else if (!(i % 6)) { g.globalAlpha = 0.16; g.fillStyle = '#ffffff'; g.fillRect(X - 16, Y, 34, 5); g.fillRect(X - 9, Y - 4, 20, 4); g.fillRect(X - 12, Y + 5, 26, 3); } }
      else if (L.air === 'shard') { a.y -= dt * 0.00003 * (0.4 + a.s) * v; const z = 1 + (i % 3); g.globalAlpha = 0.35 + b * 0.55; g.fillStyle = ['#ff7a5a', '#6ab8ff', '#7ae08a', '#ffd95a', '#ffffff', '#b06cff', '#ff8ae0'][i % 7]; g.fillRect(X, Y, z, 1); g.fillRect(X, Y + 1, Math.max(1, z - 1), 1); }
      else { g.globalAlpha = b; g.fillStyle = ['#ffffff', '#ffe9a0', '#a8e4ff', '#ffb8ea'][i % 4]; g.fillRect(X, Y, 1, 1); if (b > 0.6) { g.fillRect(X - 1, Y, 3, 1); g.fillRect(X, Y - 1, 1, 3); } if (b > 0.88) { g.fillRect(X - 2, Y, 5, 1); g.fillRect(X, Y - 2, 1, 5); } }
    });
    g.globalAlpha = 1;
  }

  // ============ 한 장 그리기 ============
  const pxs = (g, x, y, rows, pal) => rows.forEach((r, j) => [...r].forEach((c, i) => { if (pal[c]) { g.fillStyle = pal[c]; g.fillRect(x + i, y + j, 1, 1); } }));
  const shade = (g, x, y, rx, ry) => { g.fillStyle = 'rgba(16,6,24,.2)'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(16,6,24,.3)'; g.beginPath(); g.ellipse(x, y, rx * 0.68, ry * 0.64, 0, 0, 7); g.fill(); };
  const fogCv = document.createElement('canvas');
  function paint(t, dt) {
    const R = H && H.R(), cv = H && H.cv; if (!R || !cv.width) return;
    const g = cv.getContext('2d'), L = LOOK[R.maze], W = cv.width / K, HH = cv.height / K, u = walk ? Math.max(0, Math.min(1, (t - walk.t0) / walk.ms)) : 1, mix = (a, b) => a + (b - a) * u;
    const mx = walk ? mix(walk.me[0], R.me[0]) : R.me[0], my = walk ? mix(walk.me[1], R.me[1]) : R.me[1], snap = (v) => Math.round(v * K) / K;
    if (!cam || Math.hypot(cam[0] - mx, cam[1] - my) > 3 || reduce()) cam = [mx, my]; else { const q = 1 - Math.exp(-dt / 110); cam[0] += (mx - cam[0]) * q; cam[1] += (my - cam[1]) * q; }
    const ox = snap((cam[0] + 0.5) * T - W / 2), oy = snap((cam[1] + 0.5) * T - HH / 2);
    g.setTransform(K, 0, 0, K, 0, 0); g.imageSmoothingEnabled = false; g.fillStyle = L.dark; g.fillRect(0, 0, W, HH);
    const b = ground(R); if (b) g.drawImage(b, -ox - P * T, -oy - P * T);
    const at = (x, y) => [snap(x * T - ox), snap(y * T - oy)], nt = H.night && H.night(), nv = nt ? nt.v : 0, nap = !!nt && nt.s === 2, vis = (x, y) => Math.hypot(x - mx, y - my) < 5.6 - (R.fog ? 3 : 0) - nv * 1.7, beat = reduce() ? 0 : Math.sin(t / 260), IT = fine('items'), TG = fine('things'), T2 = P2.includes(R.maze) ? fine('things-2') : null, dim = Math.max(R.fog ? Math.min(1, R.fog / 3) : 0, nv * 0.72);
    // 장식 불빛 (촛불·용암·수정)
    g.globalCompositeOperation = 'lighter';
    lights.forEach((q) => { const [X, Y] = at(q.x, q.y); if (X < -40 || Y < -40 || X > W + 40 || Y > HH + 40) return; const z = 46 + (reduce() ? 0 : Math.sin(t / 170 + q.s) * 3 + Math.sin(t / 71 + q.s * 2) * 1.5); g.globalAlpha = 0.8; g.drawImage(glow(q.c), X - z / 2, Y - z / 2, z, z); });
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (T2) marks.forEach((q) => { const [X, Y] = at(q.x, q.y); if (X < -40 || Y < -40 || X > W + 40 || Y > HH + 40) return; if (q.i === 4) thing2(g, T2, 4, X, Y + 1, 24); else thing2(g, T2, q.i, X - 2, Y - 4, 28); });
    // 용암: 금이 간 바닥 → 녹은 바닥
    if (TG) (R.hot || []).forEach((h) => { const z = H.heat(h); if (!z) return; const [X, Y] = at(h.x, h.y), m = z === 2; thing(g, TG, m ? 11 : 10, X, Y, 24); if (m) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 + beat * 0.15; g.drawImage(glow('255,120,40'), X - 10, Y - 10, 44, 44); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } });
    if (TG && !R.open && R.quest && R.f !== H.last) { const [X, Y] = at(...R.stairs), br = R.quest.k === 'bridge'; if (T2) thing2(g, T2, br ? 2 : 1, X - 3, Y - 6); else if (br) thing(g, TG, 18, X - 2, Y - 3); else if (IT) { g.globalAlpha = 0.45; g.drawImage(IT, 120 * K, 0, 30 * K, 30 * K, X - 3, Y - 7, 30, 30); g.globalAlpha = 1; pxs(g, X + 8, Y + 4, ['.kkkk.', 'k....k', 'k....k', 'yyyyyy', 'yykkyy', 'yyyyyy'], { k: '#d8d0e8', y: '#ffd95a' }); } }
    if (R.open && IT) {
      const [X, Y] = at(...R.stairs), out = R.f === H.last; if (T2 && !out) thing2(g, T2, R.quest && R.quest.k === 'bridge' ? 3 : 0, X - 3, Y - 6); else g.drawImage(IT, (120 + (out ? 30 : 0)) * K, 0, 30 * K, 30 * K, X - 3, Y - 7, 30, 30);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55 + beat * 0.12; g.drawImage(glow(out ? '255,226,120' : L.lit), X - 16, Y - 16, 56, 56);
      if (out) { const p = g.createLinearGradient(0, Y - 40, 0, Y + 16); p.addColorStop(0, 'rgba(255,240,170,0)'); p.addColorStop(1, 'rgba(255,240,170,.55)'); g.globalAlpha = 0.8 + beat * 0.15; g.fillStyle = p; g.fillRect(X + 4, Y - 40, 16, 56); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      if (vis(...R.stairs) && (R.me[0] !== R.stairs[0] || R.me[1] !== R.stairs[1])) pxs(g, X + 8, snap(Y - 15 + beat * 1.5), out ? ['...k...', '..kyk..', '.kyyyk.', 'kyyyyyk', 'kkkkkkk'] : ['kkkkkkk', 'kyyyyyk', '.kyyyk.', '..kyk..', '...k...'], { k: '#3a1c10', y: '#ffe27a' });
    }
    // 뒤에 있는 것부터
    const list = [];
    R.items.forEach((i) => list.push([i.y - 0.1, () => { if (!IT) return; const [X, Y] = at(i.x, i.y), f = reduce() ? 0 : Math.sin(t / 380 + i.x) * 1.6; shade(g, X + 12, Y + 20, 6 - f * 0.5, 2.2); if (T2 && i.k === 'note' && R.maze !== 'summit') thing2(g, T2, 5, X - 1, snap(Y + f - 6), 26); else item(g, IT, cell(i.k, R.maze), X + 2, snap(Y + f)); const s = (t / 1500 + i.x * 0.37) % 1; if (s < 0.22) { const q = s < 0.11 ? 2 : 1; g.fillStyle = '#ffffff'; g.fillRect(X + 15 - q, Y + 6, q * 2 + 1, 1); g.fillRect(X + 15, Y + 6 - q, 1, q * 2 + 1); } }]));
    if (TG) R.things.forEach((q) => {
      const p = walk && q.k === 'statue' && q.p || [q.x, q.y], x = mix(p[0], q.x), y = mix(p[1], q.y), [X, Y] = at(x, y); if (X < -40 || Y < -40 || X > W + 40 || Y > HH + 40) return;
      let i = CELL[q.k], sh = TG, flat = q.k === 'trap' || q.k === 'warp', dx = 0, warn = 0; const f = reduce() ? 0 : Math.sin(t / 380 + q.x) * 1.4, small = q.k === 'key' || q.k === 'plank';
      if (q.k === 'chest' && q.open) i = 1; if (q.k === 'trap') { const z = H.spike(q); if (z === 2) i = 3; else if (z) { warn = 1; if (!reduce()) dx = Math.sin(t / 28) * 0.8; } } if (q.k === 'spore' && q.s) i = q.s > 2 ? 8 : 9; if ((q.k === 'statue' || q.k === 'scout' || q.k === 'lever' || q.k === 'beacon') && q.on) i++;
      if (q.k === 'chain' || q.k === 'flame') { sh = fine(q.k); i = q.on ? 1 : 0; if (!sh) return; }
      list.push([flat ? -99 : q.y - 0.02, () => {
        if (!flat) shade(g, X + 12, Y + 21, small ? 6 : 10, 3); g.globalAlpha = q.k === 'spore' && q.s > 2 ? 0.5 : 1; if (small) thing(g, TG, i, X - 2, snap(Y + f - (i === 19 ? 10 : 5))); else { const sw = q.k === 'spore' && q.s && q.s < 3 && !reduce() ? 1 + Math.sin(t / 60) * 0.06 : 1, w = 28 * sw; thing(g, sh, i, snap(X + 12 - w / 2 + dx), snap(Y + (flat ? 12 - w / 2 : 25 - w)), w); } g.globalAlpha = 1;
        const c = { chest: q.open ? '' : q.rich ? '255,226,120' : '', shop: '255,190,90', warp: '200,160,255', beacon: q.on ? '110,190,255' : '', lever: q.on ? '130,255,150' : '', chain: q.on ? '' : '176,108,255', flame: q.on ? '' : '220,90,200', statue: q.on ? '90,240,255' : '', nest: '255,90,90', key: '255,226,120', trap: warn ? '255,70,50' : '' }[q.k]; if (c) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45 + beat * 0.15; g.drawImage(glow(c), X - 10, Y - 12, 44, 44); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
        if (q.q && !q.on) pxs(g, X + 9, snap(Y - 14 + beat * 1.5), ['kkkkkkk', 'kyyyyyk', '.kyyyk.', '..kyk..', '...k...'], { k: '#3a1c10', y: '#ffe27a' });
      }]);
    });
    const blob = (id, x0, y0, x, y, o) => {
      const mv = u < 1 && (x0 !== x || y0 !== y), X0 = mv ? mix(x0, x) : x, Y0 = mv ? mix(y0, y) : y; if (!vis(X0, Y0)) return;
      const S = fine(o.boss ? 'boss' : 'wild'); if (!S) return; const w = o.boss ? 46 : 34, row = o.boss ? 0 : Math.max(0, TYPES.indexOf(H.typeOf(id))), ph = (t + o.seed * 777) % 2600;   // 칸: 가로 눈 뜸·감음, 세로 타입
      const zz = nap && !o.boss && !o.love, f = zz || !reduce() && !mv && ph < 140 ? 1 : 0, sq = reduce() ? 0 : mv ? Math.sin(u * Math.PI) * 0.09 - 0.04 : Math.sin(t / 330 + o.seed * 2) * 0.035, hop = mv && !reduce() ? Math.sin(u * Math.PI) * 6 : 0, [X, Y] = at(X0, Y0);
      list.push([Y0 + (o.back || 0), () => {
        shade(g, X + 12, Y + 21, (o.boss ? 13 : 9) - hop * 0.5, o.boss ? 4 : 3); if (o.boss && !reduce()) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 + beat * 0.2; g.drawImage(glow('255,90,90'), X - 14, Y - 20, 52, 52); g.globalCompositeOperation = 'source-over'; }
        g.globalAlpha = o.weak ? 0.55 : 1; g.save(); g.translate(X + 12, snap(Y + 23 - hop)); g.scale((o.face < 0 ? -1 : 1) * (1 - sq), 1 + sq); g.drawImage(S, f * w * K, row * w * K, w * K, w * K, -w / 2, -w, w, w); g.restore(); g.globalAlpha = 1;
        if (o.love) pxs(g, X + 9, snap(Y - 17 - hop + beat), ['.kk.kk.', 'kppkppk', 'kpppppk', '.kpppk.', '..kpk..', '...k...'], { k: '#5a1430', p: '#ff7aa8' });
        if (zz) for (let i = 0; i < 2; i++) { const j = reduce() ? 0.4 + i * 0.3 : (t / 1500 + i * 0.5 + o.seed * 0.2) % 1; g.globalAlpha = 1 - j * 0.7; pxs(g, snap(X + 16 + j * 6), snap(Y - 6 - j * 12), i ? ['www', '.w.', 'www'] : ['wwww', '..w.', '.w..', 'wwww'], { w: '#ffffff' }); g.globalAlpha = 1; }
        const al = o.al && t - o.al; if (al && al < 900) { const j = al < 120 ? al / 120 : 1, yy = snap(Y - (o.boss ? 32 : 20) - j * 5 + (al < 260 ? Math.sin(al / 26) : 0)); pxs(g, X + 8, yy, ['.kkkkk.', 'kwwwwwk', 'kwwrwwk', 'kwwrwwk', 'kwwrwwk', 'kwwwwwk', 'kwwrwwk', 'kwwwwwk', '.kkwkk.', '...k...'], { k: '#2a1220', w: '#fff8ea', r: '#e8382c' }); }
      }]);
    };
    R.foes.forEach((e, k) => { const o = walk && walk.foes[k] || [e.x, e.y]; blob(e.id, o[0], o[1], e.x, e.y, { boss: e.boss || e.mid, weak: e.skip > 0, face: e.face || 1, seed: k + 1, al: alerts.get(e) }); });
    R.pals.forEach((p, i) => { const b2 = R.tail[i], o = walk && walk.tail[i] || b2, h = i ? R.tail[i - 1] : R.me; if (b2) blob(p.id, o[0], o[1], b2[0], b2[1], { love: 1, face: b2[0] <= h[0] ? 1 : -1, seed: 5 + i, back: -0.05 - i * 0.01 }); });
    list.push([my, () => {
      const go = walk && u < 1, st = (stride + (u * 2 | 0)) % 4, row = { d: 0, u: 1, r: 2, l: 2 }[R.dir], V = walker(R.mon), S = V || (WALK.includes(R.mon) ? null : pic('hero')); if (!S) return; let [X, Y] = at(mx, my);
      if (bump) { const q = (t - bump.t0) / 150; if (q < 1) { const a = Math.sin(q * Math.PI) * 3; X = snap(X + bump.a * a); Y = snap(Y + bump.b * a); } else bump = null; }
      shade(g, X + 12, Y + 21, V ? 10 : 8, 3); g.save(); g.translate(X + 12, Y + (V ? 24 - 44 : -7)); if (R.dir === 'l') g.scale(-1, 1);
      if (V) { const w = 48 * K, h = 44 * K, f = go ? [1, 2, 3, 2][st] : 0;
        // 서 있을 때 숨쉬기: 걷는 칸은 안 쓰고(들썩여 보임) 발은 붙인 채 몸만 2.6초에 한 번 살짝 커져요. 화면 점 단위로 맞춰서 도트가 안 떨려요
        if (go || !rest) rest = t; const br = go || reduce() ? 0 : (1 - Math.cos((t - rest) / 2600 * 2 * Math.PI)) / 2, H2 = Math.round(h * 0.035 * br), W2 = Math.round(w * 0.008 * br) * 2;
        g.drawImage(V, f * w, row * h, w, h, -24 - W2 / 2 / K, -H2 / K, 48 + W2 / K, 44 + H2 / K); }
      else g.drawImage(S, (go ? 2 + st : (t % 3400) < 130 ? 1 : 0) * 24, row * 30, 24, 30, -12, 0, 24, 30);
      g.restore();
    }]);
    list.sort((p, q) => p[0] - q[0]).forEach((q) => q[1]());
    drift(g, L, dt, ox, oy, W, HH, t);
    if (nt && nt.s === 1) { const D = pic('dragon-shadow'); if (D) { const z = W * 1.5, zh = z * D.height / D.width, p = nt.p, y = HH + zh * 0.2 - p * (HH + zh * 1.3); g.globalAlpha = 0.6; g.drawImage(D, snap(W / 2 - z / 2 + (p - 0.5) * W * 0.3), snap(y), z, zh); g.globalAlpha = 1; } }   // 용이 지나가요
    if (nv) { g.globalAlpha = nv * 0.38; g.fillStyle = '#0c1440'; g.fillRect(0, 0, W, HH); g.globalAlpha = 1; }
    // 둥글게 번지는 빛: 칸마다 어두운 정도를 작은 그림에 적고 부드럽게 늘려요
    const x0 = Math.floor(ox / T) - 1, y0 = Math.floor(oy / T) - 1, fw = Math.ceil(W / T) + 3, fh = Math.ceil(HH / T) + 3; if (fogCv.width !== fw || fogCv.height !== fh) { fogCv.width = fw; fogCv.height = fh; }
    const fg = fogCv.getContext('2d'), D = fg.createImageData(fw, fh), seen = (x, y) => R.seen[y] && R.seen[y][x] === '1', breathe = reduce() ? 0 : Math.sin(t / 900) * 0.08;
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
      const x = x0 + i, y = y0 + j, d = Math.hypot(x - mx, y - my) + breathe; let s = 0; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) if (seen(x + a, y + c)) s++;
      const a = smooth(2.4 - dim * 1.2, 6 - dim * 3.1, d) * (s ? 0.66 + dim * 0.3 : 0.94 + dim * 0.05), q = (j * fw + i) * 4; D.data[q] = L.fog[0]; D.data[q + 1] = L.fog[1]; D.data[q + 2] = L.fog[2]; D.data[q + 3] = a * 255;
    }
    fg.putImageData(D, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(fogCv, x0 * T - ox, y0 * T - oy, fw * T, fh * T);
    { const [X, Y] = at(mx, my); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.3; g.drawImage(glow(L.lit), X + 12 - 78, Y + 8 - 78, 156, 156); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    g.imageSmoothingEnabled = false;
    const wd = H.wind && H.wind(); if (wd && wd.s) {   // 용의 숨결: 바람 줄기와 밀려날 방향 화살표
      const [dx, dy] = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[wd.d], hard = wd.s === 2, len = hard ? 46 : 20, sp = hard ? 0.62 : 0.2, n = reduce() ? 6 : hard ? 34 : 16, mod = (a, b2) => ((a % b2) + b2) % b2;
      g.fillStyle = '#ffffff'; for (let i = 0; i < n; i++) { const s = (i * 0.618) % 1, w = W + 100, hh = HH + 100, k2 = reduce() ? 0 : t * sp * (0.7 + s * 0.6), x = mod(i * 97 + dx * k2, w) - 50, y = mod(i * 61 + dy * k2, hh) - 50, z = len * (0.6 + s * 0.6); g.globalAlpha = (hard ? 0.55 : 0.3) * (0.5 + s * 0.5); g.fillRect(snap(x), snap(y), dx ? z : 1, dy ? z : 1); }
      const [X, Y] = at(mx, my), pal = { k: '#1c2c5c', y: hard ? '#ffffff' : '#ffe27a' }, A2 = { r: ['kk...', 'kyk..', 'kyyk.', 'kyyyk', 'kyyk.', 'kyk..', 'kk...'], l: ['...kk', '..kyk', '.kyyk', 'kyyyk', '.kyyk', '..kyk', '...kk'], u: ['...k...', '..kyk..', '.kyyyk.', 'kyyyyyk', 'kkkkkkk'], d: ['kkkkkkk', 'kyyyyyk', '.kyyyk.', '..kyk..', '...k...'] }[wd.d];
      for (let i = 0; i < 3; i++) { g.globalAlpha = reduce() ? 1 : 0.35 + 0.65 * Math.max(0, Math.sin(t / 130 - i * 0.9)); g.save(); g.translate(snap(X + 12 + dx * (24 + i * 15)), snap(Y + 8 + dy * (26 + i * 15))); g.scale(2, 2); pxs(g, -Math.round(A2[0].length / 2), -Math.round(A2.length / 2), A2, pal); g.restore(); } g.globalAlpha = 1;
    }
    const ey = H.eye && H.eye(); if (ey && ey.s) {   // 왕의 시선: 하늘에서 눈이 천천히 열려요
      const o = ey.s === 1 ? smooth(0, 1, ey.p) * 0.75 : ey.p > 0.88 ? (1 - ey.p) / 0.12 : 1, X = W / 2, Y = 46, w = 46, h = 17 * o, hard = ey.s === 2; if (hard) { g.globalAlpha = 0.34 * o; g.fillStyle = '#3a0a4c'; g.fillRect(0, 0, W, HH); g.globalAlpha = 1; }
      const lid = (c, a, b2) => { g.fillStyle = c; g.beginPath(); g.moveTo(X - a, Y); g.quadraticCurveTo(X, Y - b2 * 2, X + a, Y); g.quadraticCurveTo(X, Y + b2 * 2, X - a, Y); g.fill(); };
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.9 * o; g.drawImage(glow('255,180,60'), X - 90, Y - 60, 180, 120); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      lid('#0b0612', w + 5, h + 3); lid(hard ? '#ffc23a' : '#b9822c', w, h); g.save(); g.beginPath(); g.moveTo(X - w, Y); g.quadraticCurveTo(X, Y - h * 2, X + w, Y); g.quadraticCurveTo(X, Y + h * 2, X - w, Y); g.clip();
      g.fillStyle = hard ? '#fff1b0' : '#e0b050'; g.beginPath(); g.arc(X, Y, 15, 0, 7); g.fill(); g.fillStyle = '#0b0612'; g.beginPath(); g.ellipse(X, Y, hard ? 4 : 7, 14, 0, 0, 7); g.fill(); g.restore();
    }
    fx = fx.filter((q) => {
      const v = (t - q.t0) / q.ms; if (v >= 1) return false; if (v < 0) return true; const [X, Y] = at(q.x, q.y);
      if (q.k === 'dust') { g.globalAlpha = (1 - v) * 0.7; g.fillStyle = q.c; [[-4, 0], [0, -1], [4, 0]].forEach(([a, b2], i) => { const z = 2 + Math.round(v * 2) - (i === 1 ? 1 : 0); g.fillRect(snap(X + 12 + a * (0.5 + v) - z / 2), snap(Y + 21 + b2 - v * 4 - z / 2), z, z); }); }
      else if (q.k === 'spore') { for (let i = 0; i < 22; i++) { const a = i * 2.4, z = (8 + (i * 7) % 34) * Math.sqrt(v), s = 5 - (i % 3); g.globalAlpha = (1 - v) * 0.6; g.fillStyle = i % 2 ? '#b8e86a' : '#e6f7b0'; g.fillRect(snap(X + 12 + Math.cos(a) * z), snap(Y + 10 + Math.sin(a) * z * 0.8), s, s); } }
      else if (q.k === 'hurt') { g.globalAlpha = (1 - v) * 0.4; g.fillStyle = '#ff2a2a'; g.fillRect(0, 0, W, HH); g.globalAlpha = 1 - v; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, z = 5 + v * 16; g.fillStyle = i % 2 ? '#ff6a4a' : '#ffe0c0'; g.fillRect(snap(X + 12 + Math.cos(a) * z), snap(Y + 8 + Math.sin(a) * z), 2, 2); } }
      else { g.globalAlpha = 1 - v * v; if (q.k === 'pick' && TG && CELL[q.i] != null) thing(g, TG, q.i === 'chest' ? 1 : CELL[q.i], X + 1, snap(Y - 8 - v * 16), 22); else if (q.k === 'pick' && IT) item(g, IT, cell(q.i, R.maze), X + 2, snap(Y - 8 - v * 16)); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + 0.4, z = 6 + v * 15; if (q.k === 'heal') { g.fillStyle = i % 2 ? '#a8ffb0' : '#ffffff'; const hx = snap(X + 3 + i * 3), hy = snap(Y + 16 - v * 24 - (i * 5) % 9); g.fillRect(hx - 1, hy, 3, 1); g.fillRect(hx, hy - 1, 1, 3); } else { g.fillStyle = i % 2 ? '#fff6b0' : '#ffffff'; g.fillRect(snap(X + 12 + Math.cos(a) * z), snap(Y + 4 + Math.sin(a) * z * 0.8), v < 0.5 ? 2 : 1, v < 0.5 ? 2 : 1); } } }
      g.globalAlpha = 1; return true;
    });
    if (flash) { const v = (t - flash) / 260; if (v < 1) { g.fillStyle = `rgba(255,255,255,${Math.sin(v * Math.PI) * 0.6})`; g.fillRect(0, 0, W, HH); } else flash = 0; }
    if (iris) {
      const v = Math.max(0, Math.min(1, (t - iris.t0) / iris.ms)), [X, Y] = at(iris.x, iris.y), full = Math.hypot(W, HH), r = full * (iris.open ? v * v : (1 - v) ** 2);
      g.fillStyle = '#120c1d'; g.beginPath(); g.rect(0, 0, W, HH); if (r > 0.5) g.moveTo(X + 12 + r, Y + 8), g.arc(X + 12, Y + 8, r, 0, 7, true); g.fill('evenodd'); if (r > 2) { g.strokeStyle = '#ffd95a'; g.lineWidth = 2; g.beginPath(); g.arc(X + 12, Y + 8, r, 0, 7); g.stroke(); }
      if (v >= 1) { const c = iris.cb; if (iris.open) iris = null; else iris.t0 = Infinity, iris.shut = 1; if (c) { if (iris) iris.cb = null; c(); } }
      if (iris && iris.shut) { g.fillStyle = '#120c1d'; g.fillRect(0, 0, W, HH); }
    }
    const S0 = R.steps + '|' + R.f + '|' + R.foes.length + '|' + R.items.length + '|' + R.open + '|' + R.things.length + '|' + (R.quest ? R.quest.got : 0) + '|' + (R.seen[0] || '').length; if (S0 !== H.mk) { H.mk = S0; mini(R); }
  }
  function mini(R) {
    const c = H.mini, n = R.g.length; if (!c) return; if (c.width !== n) c.width = c.height = n;
    const g = c.getContext('2d'); g.clearRect(0, 0, n, n); const dot = (x, y, k) => { g.fillStyle = k; g.fillRect(x, y, 1, 1); }, seen = (x, y) => R.seen[y][x] === '1';
    R.g.forEach((r, y) => [...r].forEach((q, x) => { if (q === '.' && seen(x, y)) dot(x, y, '#a894c8'); }));
    R.items.forEach((i) => { if (seen(i.x, i.y)) dot(i.x, i.y, i.k === 'note' ? '#fff3a0' : '#ff9ad0'); }); if (R.open && seen(...R.stairs)) dot(...R.stairs, '#5fd4ff');
    R.things.forEach((q) => { if (q.q && !q.on) { dot(q.x, q.y, '#ffe14a'); return; } if (!seen(q.x, q.y)) return; const c = { gate: '#ff9a4a', key: '#ffe9a0', shop: '#7affa0', nest: '#ff5a4a', warp: '#c79aff' }[q.k] || (q.k === 'chest' && !q.open && '#ffc23a'); if (c) dot(q.x, q.y, c); });
    if (!R.fog) R.foes.forEach((e) => { if (e.mid || Math.hypot(e.x - R.me[0], e.y - R.me[1]) < 5.3) dot(e.x, e.y, '#ff5a4a'); }); dot(...R.me, '#ffe14a');
  }

  // ============ 돌리기 ============
  function loop(t) {
    raf = 0; if (!H || !H.cv.isConnected || !H.on()) { t0 = 0; return; }
    const dt = Math.min(60, t0 ? t - t0 : 16); t0 = t;
    // 한 칸 걷기가 끝나면 그 자리에서 바로 다음 칸을 이어서 (칸 사이에 멈칫하지 않게)
    for (let i = 0; walk && t >= walk.t0 + walk.ms && i < 3; i++) { const w = walk; walk = null; stride = (stride + 2) % 4; carry = w.t0 + w.ms; w.done(); carry = 0; }
    paint(t, dt); if (!raf) raf = requestAnimationFrame(loop);
  }
  let carry = 0;
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  const api = {
    // o = { cv, mini, R: 지금 탐험, typeOf, last: 마지막 층, on: 그려도 되는지 }
    attach(o) { H = o; cam = null; walk = null; iris = null; fx = []; key = ''; [WALK.includes(o.R().mon) ? 'walk-' + o.R().mon : 'hero', 'wild', 'boss', 'items', 'things', o.R().maze, ...(P2.includes(o.R().maze) ? ['things-2'] : []), ...(o.R().maze === 'summit' ? ['flame'] : []), ...(o.R().maze === 'fortress' ? ['chain', 'dragon-shadow'] : [])].forEach(pic); api.size(); kick(); },
    size() {
      if (!H) return; const cv = H.cv, w = cv.parentNode.clientWidth, h = cv.parentNode.clientHeight, dpr = window.devicePixelRatio || 1; if (!w || !h) return;
      K = Math.max(1, Math.round(5 / 3 * dpr)); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; paint(now(), 0);
    },
    fit() { const c = H && H.cv; if (c && c.isConnected && c.width && c.parentNode.clientHeight !== parseInt(c.style.height, 10)) api.size(); },   // 글이 두 줄이 되면 지도 칸 높이가 바뀌어요
    move(from, done) { const t = now(); walk = Object.assign({ t0: carry && t - carry < 80 ? carry : t, ms: reduce() ? 1 : 155, done }, from); kick(); },
    moving: () => !!walk, stop() { walk = null; },
    bump(a, b) { bump = { a, b, t0: now() }; }, alert(e) { alerts.set(e, now()); },
    fx(k, x, y, i) { const R = H && H.R(); if (k === 'dust' && reduce()) return; fx.push({ k, x, y, i, t0: now(), ms: { dust: 380, pick: 620, heal: 800, spore: 900, hurt: 420 }[k], c: R ? { mushroom: '#e8d0a0', lava: '#b89098', moon: '#d8d0f0', rainbow: '#ffffff', sky: '#ffffff', fortress: '#b4b8c4' }[R.maze] : '#fff' }); },
    iris(open, x, y, cb) { iris = { open, x, y, cb, t0: now(), ms: reduce() ? 1 : open ? 480 : 380 }; kick(); }, flash() { if (!reduce()) flash = now(); },
    wake: kick, pic, fresh() { cam = null; }
  };
  window.DunMap = api;
})();
