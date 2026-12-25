// 대장 레이드 연출 (12/25, js/boss.js 가 불러요) — 등장 장면 · 타입별 큰 기술 · 땅 균열. 보이는 것만 있고 피해·막기 계산은 boss.js
// - 큰 기술은 작은 캔버스(3분의 1 크기)에 그려서 도트처럼 키워요: charge(8초 동안 힘 모으기) → impact(떨어짐, 막았으면 방패)
// - 새 타입을 더하면 SK 에 이름, DRAW 에 [모으기, 떨어지기] 를 같이 넣을 것
(() => {
  'use strict';
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const sfx = (n, a) => { try { if (window.AppSound) window.AppSound.play(n, a); } catch (e) { /* 소리는 없어도 돼요 */ } };
  const SK = { fire: '운석 낙하', water: '대해일', grass: '가시나무 숲', elec: '천벌의 번개', light: '심판의 빛', dark: '검은 달' };
  const HIT = 900, LAND = 380;   // 떨어지는 연출 길이, 땅에 닿는 때 (이때 피해가 들어가요)
  const PX = 3;
  const TAU = Math.PI * 2, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), rnd = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

  // ───────── 그리기 도구 (g = 캔버스, W·H = 작은 크기) ─────────
  const disc = (g, x, y, r, c) => { if (r <= 0) return; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  function rock(g, x, y, r, t) {   // 불타는 운석 (꼬리는 오른쪽 위로)
    for (let i = 9; i > 0; i--) { const w = Math.sin(t * 14 + i * 1.7) * r * 0.16; disc(g, x + i * r * 0.27 + w, y - i * r * 0.34, r * (1.12 - i * 0.1), ['#ffe27a', '#ffb03a', '#ff7a1e', '#e03a10', '#8a1a10'][Math.min(4, i >> 1)]); }
    disc(g, x, y, r * 1.14, '#ff8a2a'); disc(g, x, y, r, '#4a1c1a'); disc(g, x - r * 0.15, y - r * 0.18, r * 0.72, '#74302a');
    for (let i = 0; i < 4; i++) disc(g, x + (rnd(i) - 0.5) * r * 1.2, y + (rnd(i + 9) - 0.5) * r * 1.2, r * 0.17, i % 2 ? '#ffb03a' : '#2a0e10');
  }
  function bolt(g, x0, y0, x1, y1, s, w) {
    const P = [[x0, y0]], n = 7; for (let i = 1; i < n; i++) P.push([x0 + (x1 - x0) * i / n + (rnd(s + i) - 0.5) * 17, y0 + (y1 - y0) * i / n]); P.push([x1, y1]);
    [['#ff9a2a', w + 4], ['#ffe04a', w + 2], ['#fffde0', w]].forEach(([c, k]) => { g.strokeStyle = c; g.lineWidth = k; g.lineJoin = 'miter'; g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); });
  }
  function burst(g, x, y, k, r, C) {   // 터짐: 둥근 불덩이가 커지다 속부터 비어요
    if (k <= 0 || k >= 1) return; const R = r * (0.35 + k * 0.75);
    g.save(); g.globalAlpha = 1 - k * k;
    C.forEach((c, i) => { const q = R * (1 - i * 0.24); g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(0, q), 0, TAU); if (k > 0.45) g.arc(x, y, Math.max(0, q * (k - 0.45) * 1.7), 0, TAU, true); g.fill(); });
    for (let i = 0; i < 16; i++) { const a = -rnd(i) * Math.PI, d = r * (0.5 + rnd(i + 5)) * k * 1.7; g.fillStyle = C[i % C.length]; g.fillRect(Math.round(x + Math.cos(a) * d * 1.5), Math.round(y + Math.sin(a) * d + k * k * r * 0.7), 2, 2); }
    g.restore();
  }
  function wave(g, W, H, top, t, amp, a) {   // 물 벽: 위쪽이 넘실대요
    g.save(); g.globalAlpha = a;
    [['#d8fbff', 0], ['#6fd6ff', 3], ['#2f93e8', 8], ['#1b56b8', 20], ['#12327e', 40]].forEach(([c, d]) => {
      g.fillStyle = c; g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 2) g.lineTo(x, top + d + Math.sin(x * 0.07 + t * 3.2) * amp + Math.sin(x * 0.17 - t * 4.6) * amp * 0.45);
      g.lineTo(W, H); g.fill();
    }); g.restore();
  }
  function thorn(g, x, y, h, lean, w) {   // 가시 한 줄기 (아래에서 위로)
    if (h < 2) return;
    [['#0e2a14', 2], ['#2f7a34', 0], ['#7fd05a', -w * 0.28]].forEach(([c, o]) => { const q = Math.max(1, w / 2 + o); g.fillStyle = c; g.beginPath(); g.moveTo(x - q, y); g.quadraticCurveTo(x - q * 0.4 + lean * 0.2, y - h * 0.6, x + lean, y - h - (o > 0 ? 2 : 0)); g.quadraticCurveTo(x + q * 0.7 + lean * 0.2, y - h * 0.5, x + q, y); g.fill(); });
    for (let i = 1; i < 4; i++) { const py = y - h * i * 0.22, s = i % 2 ? 1 : -1; g.fillStyle = '#d86aa0'; g.fillRect(Math.round(x + s * w * 0.42 + lean * i * 0.05), Math.round(py), 3, 2); }
  }
  function spear(g, x, y, h, w) { [['#ffb43a', w + 3], ['#ffe98a', w], ['#ffffff', Math.max(1, w - 3)]].forEach(([c, q]) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + (q > w ? 2 : 0)); g.lineTo(x - q, y - h * 0.3); g.lineTo(x - q * 0.35, y - h); g.lineTo(x + q * 0.35, y - h); g.lineTo(x + q, y - h * 0.3); g.fill(); }); }
  function moon(g, x, y, r, t) {
    if (r <= 0) return;
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + t * 0.9; disc(g, x + Math.cos(a) * r * (1.1 + 0.08 * Math.sin(t * 5 + i)), y + Math.sin(a) * r * 1.1, r * 0.2, i % 2 ? '#8a2ae0' : '#c86aff'); }
    disc(g, x, y, r * 1.08, '#d8a0ff'); disc(g, x, y, r, '#0c0216'); disc(g, x + r * 0.12, y + r * 0.1, r * 0.8, '#1c0730');
  }
  // [모으기(p 0→1, t 초), 떨어지기(k 0→1, L = 땅에 닿는 때)]. gy = 우리 편이 선 자리
  const L = LAND / HIT, fall = (k) => cl(k / L), aft = (k) => cl((k - L) / (1 - L));
  const DRAW = {
    fire: [(g, W, H, p, t) => { const r = 5 + p * 13; rock(g, W * 0.19, H * (0.3 + p * 0.06) + Math.sin(t * 5), r, t); if (p > 0.4) rock(g, W * 0.87, H * 0.42, (p - 0.4) * 12, t + 1); },
      (g, W, H, k, t, gy) => { const f = fall(k), a = aft(k); if (f < 1) { rock(g, W * (0.85 - f * 0.35), -10 + f * (gy + 6), 15, t); rock(g, W * (0.55 - f * 0.33), -26 + f * (gy + 22), 8, t); rock(g, W * (1.1 - f * 0.32), -26 + f * (gy + 22), 8, t); } burst(g, W * 0.5, gy, a, H * 0.62, ['#c02a10', '#ff7a1e', '#ffd04a', '#fff6c8']); burst(g, W * 0.22, gy, a * 1.1, H * 0.3, ['#c02a10', '#ff7a1e', '#ffd04a']); burst(g, W * 0.78, gy, a * 1.1, H * 0.3, ['#c02a10', '#ff7a1e', '#ffd04a']); }],
    water: [(g, W, H, p, t) => wave(g, W, H * 1.0, H * (0.74 - p * 0.44), t, 2.5 + p * 2.5, 0.72),
      (g, W, H, k, t) => { const f = fall(k), a = aft(k); wave(g, W, H, k < L ? H * (0.3 - f * 0.22) : H * (0.08 + a * 1.0), t * 1.6, 5, 0.9 - a * 0.25); for (let i = 0; i < 22; i++) { const x = rnd(i) * W, y = H * (0.75 - Math.sin(cl(k * 1.3) * Math.PI) * (0.4 + rnd(i + 3) * 0.6)); g.fillStyle = i % 2 ? '#d8fbff' : '#8fe2ff'; g.fillRect(Math.round(x), Math.round(y), 2, 3); } }],
    grass: [(g, W, H, p, t) => { for (let i = 0; i < 5; i++) { const s = cl(p * 1.5 - i * 0.12), w = Math.sin(t * 2 + i) * 2; thorn(g, W * (0.03 + i * 0.055), H * 0.96, H * (0.72 - i * 0.12) * s, 7 + i * 3 + w, 7); thorn(g, W * (0.97 - i * 0.055), H * 0.96, H * (0.66 - i * 0.11) * s, -7 - i * 3 + w, 7); } },
      (g, W, H, k, t, gy) => { const up = k < L ? Math.pow(fall(k), 3) : 1 - Math.pow(aft(k), 3); for (let i = 0; i < 13; i++) { const q = cl(up * 1.25 - rnd(i) * 0.25); thorn(g, W * (0.06 + i * 0.073), H + 2, H * (0.42 + rnd(i + 4) * 0.42) * q, (rnd(i + 8) - 0.5) * 24, 10); } for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#9be06a' : '#e87ab0'; g.fillRect(Math.round(rnd(i + 2) * W + Math.sin(t * 4 + i) * 4), Math.round(H * (1 - up * rnd(i + 6))), 2, 2); } }],
    elec: [(g, W, H, p, t) => { const f = Math.floor(t * 9); g.save(); g.globalAlpha = 0.5 + p * 0.4; for (let i = 0; i < 12; i++) disc(g, W * (i / 11), -2 + rnd(i) * 5, 7 + p * 7 + rnd(i + 2) * 4, i % 2 ? '#2c2340' : '#1b1430'); g.restore(); if (rnd(f) < 0.35 + p * 0.45) bolt(g, W * rnd(f + 1), 4, W * (rnd(f + 1) + (rnd(f + 2) - 0.5) * 0.2), H * (0.3 + p * 0.3), f, 1); disc(g, W * 0.17, H * 0.45, 3 + p * 8 + (f % 2), '#ffb43a'); disc(g, W * 0.17, H * 0.45, 2 + p * 6, '#fff3a0'); },
      (g, W, H, k, t, gy) => { const f = Math.floor(t * 16), a = aft(k); if (k < 0.8) for (let i = 0; i < 6; i++) if (k > i * 0.06 && rnd(f + i) > 0.25) bolt(g, W * (0.1 + i * 0.16), -4, W * (0.5 + (i - 2.5) * 0.11), gy, f * 3 + i * 11, k > L ? 2 : 1); if (k > L && k < L + 0.1) { g.fillStyle = '#fffbd0'; g.fillRect(0, 0, W, H); } burst(g, W * 0.5, gy, a, H * 0.5, ['#ff9a2a', '#ffe04a', '#fffde0']); }],
    light: [(g, W, H, p, t) => { g.save(); g.globalAlpha = 0.22 + p * 0.3; for (let i = 0; i < 7; i++) { const x = W * (0.5 + (i - 3) * 0.17) + Math.sin(t + i) * 3; g.fillStyle = i % 2 ? '#fff3b0' : '#ffd86a'; g.beginPath(); g.moveTo(x - 2, 0); g.lineTo(x + 2, 0); g.lineTo(x + 9, H * p); g.lineTo(x - 9, H * p); g.fill(); } g.restore(); for (let i = 0; i < 3; i++) { const s = cl(p * 1.6 - i * 0.3), x = W * [0.16, 0.86, 0.3][i], y = H * (0.5 + [0, 0.05, -0.12][i]) + Math.sin(t * 3 + i) * 2; if (s > 0) spear(g, x, y, H * 0.3 * s, 4); } },
      (g, W, H, k, t, gy) => { const f = fall(k), a = aft(k); if (f < 1) for (let i = 0; i < 7; i++) spear(g, W * (0.14 + i * 0.12), cl(f * 1.25 - rnd(i) * 0.25) * (gy + 14) - 14, H * 0.34, 4); const w = k < L ? f * 4 : W * 0.36 * Math.sin(Math.PI * cl(0.3 + a * 0.7)); [['#ffc04a', 1.25], ['#ffe98a', 1], ['#ffffff', 0.62]].forEach(([c, q]) => { g.save(); g.globalAlpha = 0.85; g.fillStyle = c; g.fillRect(W * 0.5 - w * q, 0, w * q * 2, gy + 4); g.beginPath(); g.ellipse(W * 0.5, gy + 4, w * q, 6 * q, 0, 0, TAU); g.fill(); g.restore(); }); }],
    dark: [(g, W, H, p, t) => { moon(g, W * 0.18, H * 0.42, 4 + p * 13, t); for (let i = 0; i < 14; i++) { const q = (t * 0.7 + rnd(i)) % 1, a = rnd(i + 3) * TAU; g.fillStyle = i % 2 ? '#c86aff' : '#7a2ad0'; g.fillRect(Math.round(W * 0.18 + Math.cos(a) * (1 - q) * 46), Math.round(H * 0.42 + Math.sin(a) * (1 - q) * 34), 2, 2); } },
      (g, W, H, k, t, gy) => { const f = fall(k), a = aft(k); if (f < 1) { moon(g, W * (0.18 + f * 0.32), H * 0.42 + (gy - H * 0.42) * f * f, 17 + f * 8, t); return; } const r = a < 0.55 ? 25 + a * W * 0.8 : (1 - a) * W * 1.1; g.save(); g.globalAlpha = 0.92; moon(g, W * 0.5, gy, r, t * 3); g.restore(); }]
  };
  // 다 같이 펼친 방패: 우리 편을 덮는 반구
  function dome(g, W, H, k, gy) {
    const o = cl(k * 7) * cl((1 - k) * 4), R = W * 0.37 * (0.85 + 0.15 * cl(k * 7)), rh = H * 0.42, hit = k > L && k < L + 0.22;
    g.save(); g.globalAlpha = o; g.beginPath(); g.ellipse(W / 2, H * 0.98, R, rh, 0, Math.PI, TAU); g.closePath(); g.save(); g.clip();
    g.fillStyle = hit ? 'rgba(220,250,255,.5)' : 'rgba(90,200,255,.24)'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(200,245,255,.5)'; g.lineWidth = 1;
    for (let y = 0, j = 0; y < H + 9; y += 9, j++) for (let x = (j % 2) * 6; x < W + 12; x += 12) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + Math.PI / 6; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * 6, y + Math.sin(a) * 6); } g.closePath(); g.stroke(); }
    g.restore(); g.lineWidth = 3; g.strokeStyle = '#6fd6ff'; g.stroke(); g.lineWidth = 1; g.strokeStyle = '#ffffff'; g.stroke(); g.restore();
  }

  // 무대 하나에 붙어요. type = 대장 타입, rm = 동작 줄이기
  function attach(st, type, rm) {
    const D = DRAW[type] || DRAW.fire, c = el('canvas', 'bsfx'), g = c.getContext('2d'); st.appendChild(c);
    let W = 0, H = 0, mode = '', from = 0, to = 0, blocked = false, last = 0, raf = 0;
    const size = () => { const w = Math.max(40, Math.round(st.clientWidth / PX)), h = Math.max(30, Math.round(st.clientHeight / PX)); if (w !== W || h !== H) { W = c.width = w; H = c.height = h; } };
    const clear = () => { mode = ''; c.classList.remove('front'); if (W) g.clearRect(0, 0, W, H); };
    function frame(at) {
      raf = 0; if (!mode || !st.isConnected) return;
      const now = Date.now(); if (now >= to) { clear(); return; }
      if (at - last >= (rm ? 400 : 42)) {
        last = at; size(); g.clearRect(0, 0, W, H);
        const p = cl((now - from) / (to - from)), t = rm ? 1 : now / 1000 % 1000, gy = H * 0.86;
        if (mode === 'charge') D[0](g, W, H, p, t);
        else {
          const k = rm ? 0.62 : p; g.save(); g.globalAlpha = 1;
          if (blocked) { g.beginPath(); g.rect(0, 0, W, H); g.moveTo(W * 0.13, H * 0.98); g.ellipse(W / 2, H * 0.98, W * 0.37, H * 0.42, 0, Math.PI, TAU); g.closePath(); g.clip('evenodd'); }   // 방패 안쪽엔 안 들어와요
          D[1](g, W, H, k, t, blocked ? H * 0.6 : gy); g.restore();
          if (blocked) dome(g, W, H, rm ? 0.5 : k, gy);
        }
      }
      raf = requestAnimationFrame(frame);
    }
    const run = (m, a, b) => { mode = m; from = a; to = b; last = 0; c.classList.toggle('front', m === 'hit'); if (!raf) raf = requestAnimationFrame(frame); };
    return { charge: (a, b) => run('charge', a, b), impact(ok) { blocked = !!ok; const n = Date.now(); run('hit', n, n + HIT); sfx('boom'); }, clear };
  }

  // 땅 균열: 구간이 넘어갈수록 더 갈라져요 (보이는 단계는 css 가 data-boss 로)
  function cracks() {
    const w = el('div', 'bscrk');
    w.innerHTML = '<svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">'
      + [['M196 34l-14 9 6 8-24 9 4 9-27 12M182 43l-20-3-11 6M206 36l17 8-3 8 26 8 1 9 22 9M223 44l22-5', 1],
        ['M164 60l-30-3-15 8-31-2-18 8M141 81l-14 8 3 9M247 60l31-4 16 7 28-4 21 9M269 78l12 9-5 12', 2],
        ['M119 65l-17-10-24 2-22-8-34 4M88 63l-10 16-25 5-7 14M294 63l15-10 27 3 20-8 35 5M322 59l12 17 25 6 6 16M200 58l-7 13 11 9-6 18', 3]]
        .map(([d, n]) => `<g class="c${n}"><path d="${d}"/><path d="${d}"/></g>`).join('') + '</svg>';
    return w;
  }

  // 등장 장면: 어두워지고 경고 띠 → 쿵 내려옴 → 이름. land = 내려온 순간, 누르면 onSkip
  const INTRO = 3400;
  function intro(box, o) {
    const w = el('div', 'bsin' + (o.rm ? ' bsin--rm' : '')); w.setAttribute('role', 'button'); w.setAttribute('aria-label', '등장 장면 건너뛰기');
    ['a', 'b'].forEach((k) => { const t = el('div', 'bsin__tape bsin__tape--' + k); t.appendChild(el('span', '', '⚠ 경고 · WARNING · '.repeat(9))); w.appendChild(t); });
    w.appendChild(el('b', 'bsin__warn', '대장 출현'));
    const n = el('div', 'bsin__name'); n.appendChild(el('small', '', `${o.grade} · ${o.type} 타입`)); n.appendChild(el('b', '', o.name)); n.appendChild(el('i', '', '다 같이 힘을 합쳐 재워요')); w.appendChild(n);
    w.appendChild(el('em', 'bsin__skip', '눌러서 넘기기')); box.appendChild(w);
    const T = []; let done = false;
    const at = (ms, f) => T.push(setTimeout(f, ms));
    const land = () => { if (w.dataset.p === 'name') return; w.dataset.p = 'name'; o.land(); };
    const end = () => { if (done) return; done = true; T.forEach(clearTimeout); land(); w.remove(); o.end(); };
    w.dataset.p = 'warn'; sfx('siren'); at(o.rm ? 700 : 1250, land); at(o.rm ? 1500 : INTRO, end);
    w.addEventListener('click', () => { if (done) return; end(); o.skip(); });
    return end;
  }
  window.AppBossFx = { SK, HIT, LAND, INTRO, attach, cracks, intro };
})();
