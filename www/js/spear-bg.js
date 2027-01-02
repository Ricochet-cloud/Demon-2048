// 창 던지기 배경 (1/2): 그림 파일 없이 작은 도트로 직접 그려서, 겹마다 다른 속도로 움직여요. 곳: dusk 노을 들판 · snow 달밤 눈밭
(() => {
  'use strict';
  const PLACES = {
    dusk: { name: '노을 들판', sky: ['#3b1d4f', '#6b2a5e', '#a83c62', '#e0605a', '#ff8f57', '#ffc271', '#ffe3a0'], orb: '#fff0b8', halo: '#ffd27a', far: '#a8476a', mid: '#7a2f58', near: '#4f1f43', soil: '#3a1730', soil2: '#4a1f38', grass: ['#e58a4a', '#c05a45', '#8f3a48'], fg: '#260c20', bit: '#ffcf80', stars: 14 },
    snow: { name: '달밤 눈밭', sky: ['#0f1638', '#182350', '#24376e', '#35518c', '#5577ab', '#86a8cc', '#c2d9e8'], orb: '#f6fbff', halo: '#b9d4f2', far: '#4a6a9c', mid: '#31497c', near: '#22335f', soil: '#8fb0d2', soil2: '#7a9cc4', grass: ['#ffffff', '#dcebf7', '#b9d3ea'], fg: '#0f1a3a', bit: '#ffffff', stars: 70 }
  };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const TW = 480;
  function makePlace(key) {
    const P = PLACES[key], r = rnd(key.length * 977 + 5), TAU = Math.PI * 2;
    // 하늘: 띠 사이를 점무늬로 이어요
    const [sky, s] = mk(240, 300), n = P.sky.length - 1, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < 300; y++) for (let x = 0; x < 240; x++) {
      const t = Math.pow(y / 300, 1.25) * n, i = Math.min(n - 1, t | 0);
      s.fillStyle = P.sky[(t - i) * 16 > B[(y & 3) * 4 + (x & 3)] + .5 ? i + 1 : i]; s.fillRect(x, y, 1, 1);
    }
    s.fillStyle = '#fff'; for (let i = 0; i < P.stars; i++) { s.globalAlpha = .4 + r() * .6; s.fillRect(r() * 240 | 0, r() * 130 | 0, 1, 1); } s.globalAlpha = 1;
    // 해/달
    const [orb, o] = mk(80, 80);
    for (let y = 0; y < 80; y++) for (let x = 0; x < 80; x++) {
      const d = Math.hypot(x - 39.5, y - 39.5);
      if (d < 23) { o.fillStyle = P.orb; if (key === 'dusk' && y > 42 && (y - 42) % 7 < (y - 36) / 7) continue; if (key === 'snow' && (Math.hypot(x - 33, y - 34) < 5 || Math.hypot(x - 46, y - 45) < 4 || Math.hypot(x - 45, y - 29) < 2.5)) o.fillStyle = P.halo; o.fillRect(x, y, 1, 1); }
      else if (d < 38 && (1 - (d - 23) / 15) * 8 > B[(y & 3) * 4 + (x & 3)]) { o.fillStyle = P.halo; o.globalAlpha = .45; o.fillRect(x, y, 1, 1); o.globalAlpha = 1; }
    }
    const ridge = (h, col, lit, f, extra) => { const [c, g] = mk(TW, h + 130), top = []; for (let x = 0; x < TW; x++) { const y = Math.round(h * (1 - f(x / TW * TAU))); top[x] = y; g.fillStyle = col; g.fillRect(x, y, 1, h + 130 - y); g.fillStyle = lit; g.fillRect(x, y, 1, 2); } extra && extra(g, top); c.h0 = h; return c; };
    const tri = (x, p) => Math.abs(((x * p / TAU) % 1) * 2 - 1);
    const far = ridge(80, P.far, P.halo, (a) => .25 + .45 * tri(a, 5) * (.6 + .4 * Math.sin(a * 2)) + .12 * tri(a + .4, 13) + .06 * tri(a, 31));
    if (key === 'snow') { const g = far.getContext('2d'), d = g.getImageData(0, 0, TW, 80); for (let x = 0; x < TW; x++) { let y = 0; while (y < 80 && !d.data[(y * TW + x) * 4 + 3]) y++; if (y < 44) { g.fillStyle = '#e8f3fb'; g.fillRect(x, y, 1, 5 + ((x * 7) % 5) + (44 - y) / 5); } } }
    const tree = (g, x, y, col, h) => { g.fillStyle = col; if (key === 'snow') { for (let i = 0; i < h; i++) { const w = ((i % 6) + i * .45) | 0; g.fillRect(x - w / 2 | 0, y - h + i, w + 1, 1); } g.fillStyle = '#dcebf7'; for (let i = 3; i < h; i += 6) g.fillRect(x - i * .2 | 0, y - h + i, i * .3 | 0, 1); } else { for (let i = 0; i < h + 3; i++) g.fillRect(x + Math.sin(i / h * 2.4) * h * .12 | 0, y + 2 - i, i < 4 ? 3 : 2, 1); for (const [ox, oy, w] of [[0, -3, 1.05], [-.38, 1, .5], [.42, 2, .46]]) for (let i = 0; i < 5; i++) { const q = h * w * Math.sqrt(1 - ((i - 4) / 5) ** 2) | 0; g.fillRect(x + ox * h - q / 2 | 0, y - h + oy + i - 2, q, 1); } } };
    const mid = ridge(84, P.mid, P.far, (a) => .29 + .14 * Math.sin(a * 2 + 1) + .07 * Math.sin(a * 5), (g, t) => { for (let i = 0; i < 16; i++) { const x = r() * 470 + 5 | 0; tree(g, x, t[x] + 2, P.mid, 10 + r() * 9 | 0); } });
    const near = ridge(90, P.near, P.mid, (a) => .17 + .1 * Math.sin(a * 3) + .04 * Math.sin(a * 7 + 2), (g, t) => { for (let i = 0; i < 8; i++) { const x = r() * 440 + 20 | 0; tree(g, x, t[x] + 2, P.near, 20 + r() * 14 | 0); } });
    // 땅과 풀
    const [gr, g] = mk(TW, 70); const H0 = 14;
    g.fillStyle = P.soil; g.fillRect(0, H0, TW, 56);
    for (let i = 0; i < 260; i++) { g.fillStyle = P.soil2; const w = 2 + r() * 7 | 0; g.fillRect(r() * TW | 0, H0 + 5 + r() * 50 | 0, w, 1); }
    g.fillStyle = P.grass[1]; g.fillRect(0, H0, TW, 3); g.fillStyle = P.grass[0]; g.fillRect(0, H0, TW, 1); g.fillStyle = P.grass[2]; for (let x = 0; x < TW; x++) g.fillRect(x, H0 + 3, 1, 1 + (r() * 3 | 0));
    if (key === 'dusk') for (let i = 0; i < 170; i++) { const x = r() * TW | 0, h = 2 + r() * 7 | 0; g.fillStyle = P.grass[r() * 3 | 0]; g.fillRect(x, H0 - h, 1, h); if (h > 6) { g.fillStyle = P.halo; g.fillRect(x, H0 - h - 1, 1, 3); } }
    const [fg, f] = mk(TW, 120); f.fillStyle = P.fg;
    for (let x = 0; x < TW; x++) { const y = 40 + 6 * Math.sin(x / TW * TAU * 3) | 0; f.fillRect(x, y, 1, 90); }
    for (let i = 0; i < 230; i++) { const x = r() * TW | 0, h = 6 + r() * 24 | 0, b = r() * 6 - 3; for (let k = 0; k < h; k++) f.fillRect(x + b * (k / h) * (k / h) | 0, 48 - k, k < h * .5 ? 2 : 1, 1); }
    return { P, sky, orb, far, mid, near, gr, fg, H0 };
  }
  function drawPlace(c, pl, W, H, cam, gy, baseY, t) {
    c.imageSmoothingEnabled = false;
    c.drawImage(pl.sky, 0, 0, W, baseY + 10);
    const px = 3 * Math.max(1, H / 900);
    const os = 80 * px * .95; c.drawImage(pl.orb, W * .5 - os / 2 - cam.x * .03, baseY * .5 - os * .18 + (gy - baseY) * .05, os, os);
    const strip = (im, p, h0, y, k) => { const z = px * k * (p === 1 ? cam.z : 1 + (cam.z - 1) * p * .6), w = TW * z; let x = -((cam.x * p * cam.z) % w) + W / 2 - w; while (x > 0) x -= w; for (; x < W; x += w) c.drawImage(im, Math.round(x), Math.round(y - h0 * z), Math.ceil(w) + 1, im.height * z); };
    const off = gy - baseY;
    strip(pl.far, .1, 78, baseY + off * .12 - 20, 1); strip(pl.mid, .25, 82, baseY + off * .25 - 6, 1); strip(pl.near, .5, 86, baseY + off * .5 + 4, 1);
    c.fillStyle = pl.P.soil; c.fillRect(0, gy + 30, W, H);
    strip(pl.gr, 1, pl.H0, gy, .75);
  }
  function drawFront(c, pl, W, H, cam, gy, baseY) {
    const z = 3 * (1 + (cam.z - 1) * .5), w = TW * z, y = Math.max(baseY + 88, H - 170) + (gy - baseY) * 1.2; let x = -((cam.x * 1.5 * cam.z) % w) - w; for (; x < W; x += w) if (x + w > 0) c.drawImage(pl.fg, Math.round(x), y - 20 * z, Math.ceil(w) + 1, 120 * z);
    c.fillStyle = pl.P.fg; c.fillRect(0, y + 90 * z, W, H);
  }
  window.AppSpearBg = { PLACES, makePlace, drawPlace, drawFront, mk };
})();
