// 결투장 폭주 날씨 (12/24 사용자: 폭주 기술을 쓰면 그 몬스터 속성의 날씨로): 여기는 보이는 것만. 시간·공격력 보너스는 arena.js WX
// show(무대, 타입, { from: 'me'|'foe', boss: 설산 무대, rm: 동작 줄이기 }) → 쓴 몬스터 자리에서 하늘이 동그랗게 퍼지며 바뀌어요. 이미 날씨가 있으면 그 위를 덮어요
// hide(무대) → 0.7초 동안 옅어지며 원래 하늘로
// 층: .arwx--back(몬스터 뒤 — 하늘 그림 + 바닥 색) · .arwx--front(몬스터 앞 — 비·꽃잎 같은 작은 알갱이, 몬스터가 가려지지 않게 적고 옅게)
//   하늘 그림은 무대 그림의 하늘 자리에만 보여요: images/arena/wx-sky.webp(콜로세움)·wx-sky-summit.webp(설산) 가 하늘 모양 가리개. 무대 그림을 바꾸면 이것도 새로 만들어야 해요
// 동작 줄이기면 움직이지 않는 그림 한 장으로
(() => {
  'use strict';
  const LIST = {
    fire: { icon: '☀️', name: '쨍쨍 햇볕' }, water: { icon: '🌧️', name: '소나기' }, grass: { icon: '🍃', name: '꽃바람' }, elec: { icon: '⛈️', name: '천둥번개' },
    light: { icon: '🌈', name: '무지개' }, dark: { icon: '🌫️', name: '검은 안개' }, cosmic: { icon: '🌠', name: '별똥별 밤' }
  };
  const FPS = 15, PX = 2;   // 화면 2px = 그림 1칸
  const rnd = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const R = Math.round;
  const dot = (x, c, X, Y, w, h) => { x.fillStyle = c; x.fillRect(R(X), R(Y), w || 1, h || 1); };
  // 위에서 아래로 색 띠 (띠 사이는 바둑판 점으로 이어요)
  function bands(W, H, cols) {
    const c = cv(W, H), x = c.getContext('2d'), n = cols.length, bh = H / n;
    for (let j = 0; j < H; j++) {
      const k = Math.min(n - 1, Math.floor(j / bh)), f = j / bh - k; dot(x, cols[k], 0, j, W, 1);
      if (k < n - 1 && f > 0.5) { x.fillStyle = cols[k + 1]; const st = f > 0.8 ? 2 : 4; for (let i = (j % 2) * (st / 2); i < W; i += st) x.fillRect(i, j, 1, 1); }
    }
    return c;
  }
  // 뭉게구름: 동그라미를 겹친 모양, cols = [그늘, 몸, 빛]
  function cloud(w, h, seed, cols) {
    const c = cv(w, h), x = c.getContext('2d'), r = rnd(seed), P = [], n = Math.max(4, R(w / 9));
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, q = (0.45 + 0.55 * Math.sin(Math.PI * u)) * h * (0.42 + r() * 0.2); P.push([u * (w - h * 0.6) + h * 0.3, h - q * 0.9, q]); }
    const D = x.createImageData(c.width, c.height), C = cols.map((k) => [parseInt(k.slice(1, 3), 16), parseInt(k.slice(3, 5), 16), parseInt(k.slice(5, 7), 16)]);
    for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
      let s = -1;
      for (const [a, b, q] of P) { const dx = i - a, dy = (j - b) * 1.15, d = Math.hypot(dx, dy) / q; if (d < 1) s = Math.max(s, (-dy * 0.8 - dx * 0.35) / q); }
      if (s < -0.99) continue;
      const k = C[s > 0.42 ? 2 : s > -0.12 ? 1 : 0], o = (j * c.width + i) * 4; D.data[o] = k[0]; D.data[o + 1] = k[1]; D.data[o + 2] = k[2]; D.data[o + 3] = 255;
    }
    x.putImageData(D, 0, 0); return c;
  }
  // 구름 여러 개가 옆으로 흘러요: L = [{ c, x, y, v }]
  const drift = (x, W, L, t) => L.forEach((o) => { const span = W + o.c.width * 2, p = (((o.x + o.v * t) % span) + span) % span - o.c.width; x.drawImage(o.c, R(p), R(o.y)); });
  const disc = (x, c, X, Y, r) => { x.fillStyle = c; for (let j = -r; j <= r; j++) { const w = Math.floor(Math.sqrt(r * r - j * j + r * 0.6)); x.fillRect(R(X) - w, R(Y) + j, w * 2 + 1, 1); } };
  const line = (x, c, X0, Y0, X1, Y1, w) => { const n = Math.max(1, R(Math.max(Math.abs(X1 - X0), Math.abs(Y1 - Y0)))); x.fillStyle = c; for (let i = 0; i <= n; i++) x.fillRect(R(X0 + (X1 - X0) * i / n), R(Y0 + (Y1 - Y0) * i / n), w || 1, w || 1); };

  // 날씨마다 make(W, H, S 하늘 높이) → { back(x, t), front(x, t) }. t = 초
  const MAKE = {
    fire(W, H, S) {   // 쨍쨍한 햇볕: 큰 해와 돌아가는 햇살, 앞에는 비스듬한 빛줄기와 뜨거운 티끌
      const sky = bands(W, S, ['#2f8fe0', '#4aa8ec', '#72c0ee', '#a8d6e4', '#f0dca0', '#ffc46a']), r = rnd(5), X = W * 0.73, Y = S * 0.42, q = Math.max(9, R(S * 0.2));
      const cl = [{ c: cloud(54, 13, 3, ['#f0b070', '#ffe2ac', '#fffbe8']), x: 40, y: S * 0.62, v: 1.2 }, { c: cloud(40, 10, 9, ['#f0b070', '#ffe2ac', '#fffbe8']), x: 190, y: S * 0.5, v: 0.9 }];
      const P = Array.from({ length: 16 }, () => [r() * W, r(), 0.16 + r() * 0.2, r() * 6]);
      return {
        back(x, t) {
          x.drawImage(sky, 0, 0);
          for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + t * 0.12, l = q * (i % 2 ? 2.5 : 3.6), w = 0.075; x.fillStyle = i % 2 ? 'rgba(255,240,170,.45)' : 'rgba(255,248,200,.6)'; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a - w) * l, Y + Math.sin(a - w) * l); x.lineTo(X + Math.cos(a + w) * l, Y + Math.sin(a + w) * l); x.fill(); }
          disc(x, 'rgba(255,236,150,.5)', X, Y, q + 4 + R(Math.sin(t * 2))); disc(x, '#ffd23a', X, Y, q); disc(x, '#ffe978', X - 1, Y - 1, q - 2); disc(x, '#fffbd8', X - 2, Y - 2, R(q * 0.55));
          drift(x, W, cl, t);
        },
        front(x, t) {
          for (let i = 0; i < 4; i++) { const a = 0.1 + 0.06 * Math.sin(t * 0.8 + i * 1.9), b = W * (0.08 + i * 0.2); x.fillStyle = `rgba(255,236,150,${a.toFixed(2)})`; x.beginPath(); x.moveTo(X + i * 5, 0); x.lineTo(X + i * 5 + 7, 0); x.lineTo(b + 34, H); x.lineTo(b + 6, H); x.fill(); }
          P.forEach(([a, b, v, s]) => { const y = H - ((b + t * v) % 1) * H * 0.75; dot(x, Math.sin(t * 3 + s) > 0 ? '#fff2a8' : '#ffb03a', a + Math.sin(t + s) * 4, y, 1, 1); });
        }
      };
    },
    water(W, H, S) {   // 소나기: 먹구름 두 겹 + 비스듬한 빗줄기, 바닥에 튀는 물방울과 동그란 물결
      const sky = bands(W, S, ['#1c2a44', '#263a5a', '#325070', '#456884', '#5c8298']), r = rnd(11);
      const A = [0, 1, 2, 3, 4].map((i) => ({ c: cloud(80 + r() * 30, 24, 20 + i, ['#22304a', '#34486a', '#4a6284']), x: i * 62, y: -9 + r() * 5, v: 5 })), Bk = [0, 1, 2, 3].map((i) => ({ c: cloud(66 + r() * 30, 18, 40 + i, ['#38506e', '#54708e', '#7492aa']), x: i * 80, y: S * 0.26 + r() * 6, v: 2.5 }));
      const D = Array.from({ length: 84 }, () => [r() * (W + 40), r(), 1.5 + r() * 0.7, 5 + R(r() * 4)]), E = Array.from({ length: 13 }, () => [r() * W, H * (0.62 + r() * 0.36), r(), 1.4 + r() * 0.7]);
      const rain = (x, t, a, c, k) => D.slice(a[0], a[1]).forEach(([p, q, v, l]) => { const u = (q + t * v) % 1, y = u * (H + 20) - 10, X = p - u * H * 0.28; line(x, c, X, y, X - l * 0.28 * k, y + l * k); });
      return {
        back(x, t) { x.drawImage(sky, 0, 0); drift(x, W, Bk, t); drift(x, W, A, t); rain(x, t * 0.8, [0, 46], 'rgba(170,205,235,.6)', 0.8); },
        front(x, t) {
          rain(x, t, [42, 84], 'rgba(200,228,255,.62)', 1.2);
          E.forEach(([X, Y, o, v]) => { const u = (o + t * v) % 1; if (u < 0.3) { dot(x, '#e8f6ff', X - 2 - u * 4, Y - 2 - u * 6); dot(x, '#e8f6ff', X + 2 + u * 4, Y - 2 - u * 6); dot(x, '#cfe8fa', X, Y - 1 - u * 9); } else { const w = R(2 + u * 6); x.fillStyle = `rgba(190,225,250,${(0.75 * (1 - u)).toFixed(2)})`; x.fillRect(R(X) - w, R(Y), 2, 1); x.fillRect(R(X) + w - 1, R(Y), 2, 1); x.fillRect(R(X) - w + 2, R(Y) - 1, w * 2 - 3, 1); x.fillRect(R(X) - w + 2, R(Y) + 1, w * 2 - 3, 1); } });
        }
      };
    },
    grass(W, H, S) {   // 꽃바람: 연한 봄 하늘에 꽃잎·잎사귀가 바람 타고 날아가요
      const sky = bands(W, S, ['#58b8d8', '#7cccd8', '#a4dfd4', '#cdeccc', '#f6e2d8', '#ffcfdc']), r = rnd(23);
      const cl = [0, 1, 2].map((i) => ({ c: cloud(52 + i * 12, 15, 60 + i, ['#f0b4cc', '#ffe0ea', '#ffffff']), x: i * 95 + 20, y: S * (0.16 + i * 0.2), v: 7 - i * 1.5 }));
      const C = [['#ff9cc4', '#ffd6e6'], ['#ffb8d4', '#fff0f6'], ['#6cc860', '#b4ec90']], P = Array.from({ length: 44 }, (_, i) => [r(), r(), 0.16 + r() * 0.16, r() * 6.28, i % 4 === 3 ? 2 : i % 2]);
      const pet = (x, t, a, b) => P.slice(a, b).forEach(([p, q, v, s, k]) => { const u = (p + t * v) % 1, X = u * (W + 30) - 15, Y = q * H * 0.95 + Math.sin(t * 1.8 + s) * 8 + u * 14 - 7, f = Math.floor(t * 5 + s * 3) % 4; const [c, l] = C[k]; if (f === 0) { dot(x, c, X, Y, 3, 2); dot(x, l, X, Y, 2, 1); } else if (f === 1) { dot(x, c, X, Y, 2, 3); dot(x, l, X, Y, 1, 2); } else if (f === 2) { dot(x, c, X, Y + 1, 3, 1); dot(x, l, X + 1, Y, 2, 1); } else dot(x, c, X, Y, 2, 2); });
      const wind = (x, t, c, k) => { for (let i = 0; i < 3; i++) { const u = (t * 0.45 + i * 0.37 + k) % 1, X = u * (W + 120) - 60, Y = H * (0.12 + ((i * 0.31 + k) % 0.75)); x.fillStyle = c; for (let j = 0; j < 34; j++) x.fillRect(R(X + j), R(Y + Math.sin(j * 0.16 + i) * 3), 1, 1); } };
      return { back(x, t) { x.drawImage(sky, 0, 0); drift(x, W, cl, t); wind(x, t, 'rgba(255,255,255,.75)', 0); pet(x, t, 0, 20); }, front(x, t) { wind(x, t, 'rgba(255,255,255,.4)', 0.45); pet(x, t, 20, 44); } };
    },
    elec(W, H, S) {   // 천둥번개: 무거운 구름 사이로 2~3초에 한 번 번개 (번쩍임은 눈부시지 않게 옅게)
      const sky = bands(W, S, ['#17122e', '#251c44', '#38295c', '#54406e', '#7a6070']), r = rnd(31);
      const A = [0, 1, 2, 3, 4].map((i) => ({ c: cloud(84 + r() * 26, 26, 80 + i, ['#1c1636', '#2e2450', '#4a3c70']), x: i * 64, y: -8 + r() * 5, v: 7 })), Bk = [0, 1, 2, 3].map((i) => ({ c: cloud(66 + r() * 26, 18, 95 + i, ['#352a56', '#4e4070', '#6e5e8c']), x: i * 82, y: S * 0.26 + r() * 7, v: 3.5 }));
      const bolt = (k) => { const q = rnd(k * 97 + 3), P = [[W * (0.14 + q() * 0.72), S * 0.12]]; while (P[P.length - 1][1] < S * 1.02) { const [a, b] = P[P.length - 1]; P.push([a + (q() - 0.5) * 20, b + 5 + q() * 7]); } const j = 1 + R(q() * 2), s = q() < 0.5 ? -1 : 1, F = [P[j], [P[j][0] + s * 9, P[j][1] + 7], [P[j][0] + s * 12, P[j][1] + 15]]; return [P, F]; };
      const TT = 2.6, at = (t) => { const k = Math.floor(t / TT), u = t - k * TT; return [k, u]; };
      const Z = Array.from({ length: 9 }, () => [r() * W, H * (0.5 + r() * 0.48), r() * 3]);
      return {
        back(x, t, still) {
          const [k, u] = at(t), on = still || (u > 0.1 && u < 0.5 && !(u > 0.22 && u < 0.28));
          x.drawImage(sky, 0, 0); if (on) { x.fillStyle = 'rgba(200,180,255,.2)'; x.fillRect(0, 0, W, S); }
          drift(x, W, Bk, t);
          if (on) bolt(k).forEach((P, n) => { for (let i = 1; i < P.length; i++) { line(x, n ? '#ffd23a' : '#ffb820', P[i - 1][0] - 1, P[i - 1][1], P[i][0] - 1, P[i][1], n ? 1 : 3); } if (!n) for (let i = 1; i < P.length; i++) line(x, '#fffbd0', P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], 1); });
          drift(x, W, A, t);
        },
        front(x, t, still) {
          const [, u] = at(t); if (!still && u > 0.1 && u < 0.24) { x.fillStyle = 'rgba(255,250,210,.13)'; x.fillRect(0, 0, W, H); }
          Z.forEach(([X, Y, o]) => { const v = (t + o) % 3; if (v < 0.35 || still) { const f = Math.floor(v * 15) % 2 ? 1 : -1; dot(x, '#ffe14a', X, Y, 2, 1); dot(x, '#fff8c0', X + 1, Y + f, 1, 1); dot(x, '#ffe14a', X + 2, Y + f, 2, 1); dot(x, '#ffe14a', X + 4, Y, 1, 1); } });
        }
      };
    },
    light(W, H, S) {   // 무지개: 맑게 갠 하늘에 큰 무지개, 반짝이는 빛 알갱이
      const sky = bands(W, S, ['#5aaef0', '#7cc2f4', '#a2d6f8', '#c8e8fa', '#ecf6f2', '#fff4d0']), r = rnd(43), rb = cv(W, S), q = rb.getContext('2d'), C = ['#ff6a6a', '#ffa64a', '#ffe45a', '#7ad86a', '#5ab8f8', '#9a7af0'];
      const cx = W / 2, cy = S * 1.35, big = S * 1.16, bw = Math.max(2, S * 0.045);
      for (let j = 0; j < S; j++) for (let i = 0; i < W; i++) { const d = Math.hypot((i - cx) * 0.78, j - cy), k = Math.floor((big - d) / bw); if (k >= 0 && k < 6) dot(q, C[k], i, j); }
      const cl = [{ c: cloud(56, 16, 121, ['#b8d4f0', '#eaf4ff', '#ffffff']), x: 30, y: S * 0.6, v: 1.5 }, { c: cloud(44, 13, 123, ['#b8d4f0', '#eaf4ff', '#ffffff']), x: 215, y: S * 0.55, v: 1.2 }, { c: cloud(36, 10, 127, ['#b8d4f0', '#eaf4ff', '#ffffff']), x: 130, y: S * 0.1, v: 2 }];
      const P = Array.from({ length: 22 }, () => [r() * W, r() * H, r() * 6.28, r()]);
      const star = (x, X, Y, s) => { dot(x, '#ffffff', X, Y); if (s > 0.3) { x.fillStyle = '#fff2b0'; x.fillRect(R(X) - 1, R(Y), 1, 1); x.fillRect(R(X) + 1, R(Y), 1, 1); x.fillRect(R(X), R(Y) - 1, 1, 1); x.fillRect(R(X), R(Y) + 1, 1, 1); } if (s > 0.8) { x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect(R(X) - 3, R(Y), 2, 1); x.fillRect(R(X) + 2, R(Y), 2, 1); x.fillRect(R(X), R(Y) - 3, 1, 2); x.fillRect(R(X), R(Y) + 2, 1, 2); } };
      return {
        back(x, t) { x.drawImage(sky, 0, 0); x.globalAlpha = 0.82 + 0.12 * Math.sin(t * 1.4); x.drawImage(rb, 0, 0); x.globalAlpha = 1; drift(x, W, cl, t); },
        front(x, t) { P.forEach(([X, Y, o, v]) => { const s = Math.sin(t * 2.2 + o); if (s > 0) star(x, X, ((Y - t * (3 + v * 4)) % H + H) % H, s); }); }
      };
    },
    dark(W, H, S) {   // 검은 안개: 가려진 해와 낮게 깔린 보랏빛 안개 (안개는 발밑에만 짙게)
      const sky = bands(W, S, ['#07040f', '#0e081c', '#180e2c', '#26153c', '#38204c']), r = rnd(53), X = W * 0.73, Y = S * 0.44, q = Math.max(8, R(S * 0.18));
      const fog = (n, a, seed, h) => Array.from({ length: n }, (_, i) => { const c = cloud(100 + r() * 50, h, seed + i, a); return { c, x: i * 88, y: 0, v: 0 }; });
      const A = fog(4, ['#1a1028', '#2a1a40', '#40285c'], 140, 20), F = fog(4, ['#24153a', '#3a2358', '#5a3a80'], 160, 24), G = fog(4, ['#140b22', '#24163a', '#38225a'], 180, 20), E = Array.from({ length: 5 }, () => [r() * W, S * (0.2 + r() * 0.65), r() * 5]);
      const P = Array.from({ length: 14 }, () => [r() * W, r(), 0.06 + r() * 0.1, r() * 6]);
      return {
        back(x, t) {
          x.drawImage(sky, 0, 0); const w = R(Math.sin(t * 1.6));
          disc(x, 'rgba(150,60,220,.25)', X, Y, q + 6 + w); disc(x, 'rgba(200,110,255,.5)', X, Y, q + 3); disc(x, '#e8b8ff', X, Y, q + 1); disc(x, '#08040f', X + 1, Y, q);
          drift(x, W, A.map((o, i) => Object.assign({}, o, { y: S * (0.5 + (i % 2) * 0.14), v: 4 + i })), t);
          E.forEach(([a, b, o]) => { const v = (t + o) % 5; if (v < 1.6 && !(v > 0.8 && v < 0.9)) { dot(x, '#ff5a8a', a, b, 2, 1); dot(x, '#ff5a8a', a + 5, b, 2, 1); } });   // 안개 속 눈빛
        },
        front(x, t) {
          x.globalAlpha = 0.42; drift(x, W, F.map((o, i) => Object.assign({}, o, { y: H - 18 + Math.sin(t * 0.9 + i) * 2, v: 9 })), t);
          x.globalAlpha = 0.5; drift(x, W, G.map((o, i) => Object.assign({}, o, { y: H - 11 + Math.cos(t * 0.8 + i) * 2, v: -6 })), t); x.globalAlpha = 1;
          P.forEach(([a, b, v, s]) => { const u = (b + t * v) % 1; dot(x, u > 0.7 ? 'rgba(176,122,240,.5)' : '#b07af0', a + Math.sin(t + s) * 5, H - u * H * 0.8, 1, u < 0.4 ? 2 : 1); });
        }
      };
    },
    cosmic(W, H, S) {   // 별똥별 밤: 짙은 밤하늘·고리 행성·쏟아지는 별똥별
      const sky = bands(W, S, ['#04061c', '#080c30', '#101648', '#1c2066', '#342c84', '#5a3a98']), r = rnd(67), N = Array.from({ length: 60 }, () => [r() * W, r() * S, r() * 6.28, r()]);
      const M = Array.from({ length: 11 }, (_, i) => [r(), 0.42 + r() * 0.3, i * 1.5 / 11 + r() * 0.1, r()]), X = W * 0.73, Y = S * 0.42, q = Math.max(6, R(S * 0.14)), P = Array.from({ length: 12 }, () => [r() * W, r() * H, r() * 6.28]);
      const met = (x, t, a, b, len, k) => M.slice(a, b).forEach(([p, v, o]) => { const u = (o + t * v) % 1.5; if (u > 1) return; const X1 = W * (0.35 + p * 0.95) - u * W * 0.75, Y1 = -8 + u * (k ? H * 0.8 : S * 1.1); for (let i = len; i >= 0; i--) { x.fillStyle = i < 2 ? '#ffffff' : i < len * 0.4 ? 'rgba(170,225,255,.9)' : i < len * 0.7 ? 'rgba(150,140,255,.6)' : 'rgba(200,110,240,.35)'; x.fillRect(R(X1 + i * 1.25), R(Y1 - i * 0.7), i < 3 ? 2 : 1, i < 3 ? 2 : 1); } });
      return {
        back(x, t) {
          x.drawImage(sky, 0, 0);
          N.forEach(([a, b, o, z]) => { const s = Math.sin(t * 2 + o); if (s < -0.6) return; dot(x, z > 0.7 ? '#ffe6a8' : z > 0.4 ? '#c8d8ff' : '#ffffff', a, b); if (z > 0.86 && s > 0.3) { x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(R(a) - 1, R(b), 3, 1); x.fillRect(R(a), R(b) - 1, 1, 3); } });
          const ring = (f) => { for (let i = 0; i < 80; i++) { const a = i / 80 * 6.283; if ((Math.sin(a) > 0) !== f) continue; const c = Math.cos(a) * q * 1.85, d = Math.sin(a) * q * 0.45; dot(x, i % 5 ? '#ffd2f0' : '#ff9ae0', X + c, Y + d - c * 0.28); } };
          ring(false); disc(x, '#7a3ac0', X, Y, q); disc(x, '#a85ae0', X - 1, Y - 1, q - 1); disc(x, '#d08af4', X - 2, Y - 2, R(q * 0.5)); ring(true);
          met(x, t, 0, 8, 17, false);
        },
        front(x, t) { met(x, t * 0.9, 8, 11, 13, true); P.forEach(([a, b, o]) => { const s = Math.sin(t * 2.4 + o); if (s > 0.2) dot(x, s > 0.7 ? '#ffffff' : '#c8a8ff', a, b); }); }
      };
    }
  };

  function layer(cls, W, H) { const d = document.createElement('div'), c = cv(W, H); d.className = 'arwx ' + cls; d.appendChild(c); return [d, c.getContext('2d'), c]; }
  function show(st, type, o) {
    if (!st) return; o = o || {}; const t = MAKE[type] ? type : 'cosmic';
    const cw = st.clientWidth || 360, ch = st.clientHeight || 200, W = Math.ceil(cw / PX), H = Math.ceil(ch / PX), S = Math.ceil(H * 0.52);
    const [bk, bx, bc] = layer('arwx--back', W, S), [fr, fx] = layer('arwx--front', W, H), sc = MAKE[t](W, H, S);
    const old = [...st.querySelectorAll('.arwx')], X = o.from === 'foe' ? '79%' : '21%';
    bc.style.height = (S / H * 100) + '%'; bk.classList.add('arwx-t--' + t); if (o.boss) bk.classList.add('arwx--summit');
    // 하늘 가리개는 무대 배경 그림과 똑같이 놓여야 해서, 무대 크기의 상자에 씌우고 그 안에 하늘을 그려요
    const sky = document.createElement('div'), gr = document.createElement('i'); sky.className = 'arwx__sky'; sky.appendChild(bc); gr.className = 'arwx__ground'; bk.textContent = ''; bk.appendChild(gr); bk.appendChild(sky);
    [bk, fr].forEach((e) => { e.style.setProperty('--wx', X); e.classList.add(o.rm ? 'arwx--fade' : 'arwx--open'); });
    const fxl = st.querySelector('.arb__fx');
    const lastBack = old.filter((e) => e.classList.contains('arwx--back')).pop(), first = st.querySelector('.arrv-sky');
    if (lastBack) lastBack.after(bk); else if (first) first.after(bk); else st.insertBefore(bk, st.firstChild);
    st.insertBefore(fr, fxl || null);
    setTimeout(() => old.forEach((e) => e.remove()), 760);
    const draw = (s, still) => { sc.back(bx, s, still); fx.clearRect(0, 0, W, H); sc.front(fx, s, still); };
    if (o.rm) { draw(3.2, true); return; }
    const t0 = performance.now(); let last = -1;
    (function step(now) {
      if (!bk.isConnected) return;
      const n = Math.floor((now - t0) / 1000 * FPS); if (n !== last) { last = n; draw(2 + Math.max(0, n) / FPS); }
      requestAnimationFrame(step);
    })(t0);
  }
  function hide(st) { if (!st) return; st.querySelectorAll('.arwx').forEach((e) => { e.classList.add('arwx--out'); setTimeout(() => e.remove(), 720); }); }
  window.AppWeather = { LIST, show, hide, preload: (boss) => { const i = new Image(); i.src = 'images/arena/wx-sky' + (boss ? '-summit' : '') + '.webp'; } };
})();
