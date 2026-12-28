// 듀얼 승리 모션: 결과 화면에서 망치 깡! 대신 나오는 연출 (압살이면 같은 모션으로 연타 → 펑! → '압살!' 도장)
// - 산 것은 내 문서의 owned 에 'wf:<id>', 지금 쓰는 것은 'wq:<id>' 표시 하나 (카드 테두리와 같은 방식이라 보안 규칙을 바꾸지 않아요)
// - 이긴 사람이 고른 모션이 진 사람 화면에도 나와요. 아무것도 안 골랐으면 망치(app.js smashAvatar·crushAvatar)
// - WinFx.play(id, { host 진 쪽 칸, win 이긴 쪽 칸, box, crush, still }) → 끝나는 시간(ms). still = 기기 '동작 줄이기'면 제자리에서 나타났다 사라지는 조용한 버전
// - 화면 맨 위 고정 층(.wf)에 사진을 복제해 그려서, 움직이는 프레임(.fr-*)의 animation 과 부딪히지 않아요. 한 프레임의 모습은 시각 t 로만 정해요
// - 새 모션: LIST 한 줄 + FX.<id> + QUIET.<id> + images/winfx/ 그림 + ic-<id>.webp (소품 도트는 tools/winfx/spr.py)
(() => {
  'use strict';
  const SIZE = { 'gl-frame': [78, 112], 'gl-blade': [54, 34], 'sn-hand0': [56, 78], 'sn-hand1': [56, 78], 'bl-base': [66, 34], 'bl-jar': [76, 66], 'bl-lid': [62, 13], 'bl-blade0': [40, 12], 'bl-blade1': [40, 12], 'bl-straw': [46, 56], 'bl-glass': [40, 46], puff0: [28, 22], puff1: [28, 22], puff2: [28, 22], star: [13, 13], sweat: [9, 13], bh: [768, 96] };
  const LIST = [
    { id: 'guillotine', name: '단두대', price: 300, desc: '댕강! 잘린 윗부분이 데굴데굴 굴러가요' },
    { id: 'snap', name: '손가락 튕기기', price: 300, desc: '여섯 보석이 켜지고, 딱! 하면 먼지로 사라져요' },
    { id: 'blender', name: '믹서기', price: 300, desc: '위이잉 갈려서 주스 한 잔이 돼요' },
    { id: 'blackhole', name: '블랙홀', price: 300, desc: '국수처럼 늘어나며 빨려 들어가요' },
    { id: 'stomp', name: '점프 찌부', price: 300, desc: '내 프로필이 날아가 밟아 납작하게 만들어요' }
  ];
  const byId = (id) => LIST.find((e) => e.id === id);
  const owns = (owned, id) => (owned || []).includes('wf:' + id);
  function of(owned) { for (const x of owned || []) { const m = /^wq:([a-z0-9]{1,16})$/.exec(String(x)); if (m && byId(m[1]) && owns(owned, m[1])) return m[1]; } return ''; }
  const src = (n) => `./images/winfx/${n}.webp`;
  const USE = { guillotine: /^(gl-|puff|sweat)/, snap: /^sn-/, blender: /^bl-/, blackhole: /^bh$/, stomp: /^(puff|star)/ }, held = {};
  function preload(id) { if (USE[id]) Object.keys(SIZE).filter((n) => USE[id].test(n) && !held[n]).forEach((n) => { held[n] = new Image(); held[n].src = src(n); }); }   // 연출이 시작될 때 그림이 늦게 뜨지 않게 미리 받아요
  const snd = (n, a) => { if (window.AppSound) window.AppSound.play(n, a); };
  const buzz = (p) => { if (window.AppSound && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) window.AppSound.buzz(p); };
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  const E = { lin: (k) => k, in: (k) => k * k, in3: (k) => k * k * k, out: (k) => 1 - (1 - k) * (1 - k), out3: (k) => 1 - Math.pow(1 - k, 3), io: (k) => (k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k)), back: (k) => 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2) };
  const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (t, a, b, e = E.lin) => e(cl((t - a) / (b - a)));          // a~b 구간을 0~1 로
  const mix = (a, b, k) => a + (b - a) * k;
  const K = (t, ks) => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return mix(ks[i - 1][1], ks[i][1], seg(t, ks[i - 1][0], ks[i][0], ks[i][2])); return ks[ks.length - 1][1]; };
  const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];

  function stage(c) {
    const av = c.host.querySelector('.avatar'), slot = av.parentNode, r = av.getBoundingClientRect();
    const X = r.left + r.width / 2, Y = r.top + r.height / 2;
    const wv = c.win.querySelector('.avatar'), wr = wv.getBoundingClientRect(), WX = wr.left + wr.width / 2 - X, WY = wr.top + wr.height / 2 - Y;
    const S = { av, slot, X, Y, wv, WX, WY, dir: Math.sign(WX) || -1, crush: c.crush, host: c.host, box: c.box, evs: [], parts: [] };
    const root = S.root = el('div', 'wf'); root.style.left = X + 'px'; root.style.top = Y + 'px'; document.body.appendChild(root);
    const layer = () => { const l = el('div', 'wf__l'); root.appendChild(l); return l; };
    S.back = layer(); S.mid = layer(); S.front = layer();
    const W = innerWidth, H = innerHeight, D = Math.min(2, devicePixelRatio || 1), cv = el('canvas', 'wf__cv'); cv.width = W * D; cv.height = H * D; cv.style.width = W + 'px'; cv.style.height = H + 'px'; document.body.appendChild(cv);
    const g = cv.getContext('2d'); g.scale(D, D);
    S.spr = (n, p) => { const i = el('img'); i.src = src(n); const s = SIZE[n]; i.style.cssText = `width:${s[0] * 2}px;height:${s[1] * 2}px;margin:${-s[1]}px 0 0 ${-s[0]}px`; i.set = (m) => { i.src = src(m); }; (p || S.front).appendChild(i); return i; };
    S.pup = (from, p) => { const w = el('div', 'wf__pp'), a = (from || av).cloneNode(true); a.style.visibility = 'visible'; w.appendChild(a); (p || S.mid).appendChild(w); w.a = a; return w; };
    // 사진 색 뽑기: 먼지·주스 색으로 써요 (못 읽으면 살구색)
    S.cols = null; try { const im = av.querySelector('img'), q = el('canvas'); q.width = q.height = 22; const x = q.getContext('2d'); x.drawImage(im, 0, 0, 22, 22); S.cols = x.getImageData(0, 0, 22, 22).data; } catch (_) {}
    S.col = (i, j) => { if (!S.cols) return '#d99a6a'; const k = (cl(j | 0, 0, 21) * 22 + cl(i | 0, 0, 21)) * 4; return `rgb(${S.cols[k]},${S.cols[k + 1]},${S.cols[k + 2]})`; };
    // 주스 색: 선명한 칸을 더 쳐줘서 탁한 회색이 안 되게
    S.juice = (() => { if (!S.cols) return [240, 150, 60]; let a = [0, 0, 0], n = 0; for (let k = 0; k < 484 * 4; k += 4) { const r = S.cols[k], g = S.cols[k + 1], b = S.cols[k + 2], w = Math.pow(Math.max(r, g, b) - Math.min(r, g, b), 1.5) + 1; a[0] += r * w; a[1] += g * w; a[2] += b * w; n += w; } a = a.map((v) => v / n); const m = 215 / Math.max(...a); return a.map((v) => Math.round(Math.min(255, v * m))); })();
    S.at = (ms, f) => S.evs.push([ms, f]); S.at0 = (ms, f) => setTimeout(f, ms);
    S.p = (o) => S.parts.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, s: 3, t: 0, life: 700, c: '#fff', drag: 0 }, o));
    S.burst = (n, o) => { for (let i = 0; i < n; i++) S.p(o(i)); };
    S.shake = (big) => { buzz(big ? [120, 40, 200] : [40]); if (c.still) return; const k = big ? 'duelrv__box--boom' : 'duelrv__box--hit'; [[c.box, k], [root, 'wf--hit']].forEach(([e, k]) => { e.classList.remove(k); void e.offsetWidth; e.classList.add(k); setTimeout(() => e.classList.remove(k), 520); }); };
    S.pop = (txt, x, y, o = {}) => { const k = el('div', o.big ? 'smash__kang' : 'crush__pop wf__pop'); k.style.left = cl(X + x, 46, W - 46) + 'px'; k.style.top = Y + y + 'px'; if (o.big && !o.nb) k.appendChild(el('i', 'smash__burst')); const b = el('b', '', txt); if (o.c) b.style.color = o.c; if (o.fs) b.style.fontSize = o.fs + 'px'; k.style.setProperty('--rot', (o.rot || 0) + 'deg'); k.appendChild(b); document.body.appendChild(k); setTimeout(() => k.remove(), o.big ? 1050 : 560); };
    S.flash = (bg, ms) => { if (c.still) return; const f = el('div', 'wf__flash'); f.style.background = bg; document.body.appendChild(f); f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }); setTimeout(() => f.remove(), ms); };
    S.puffs = (y, w) => [-1, 1].forEach((d) => { for (let i = 0; i < 2; i++) { const p = S.spr('puff0'), t0 = S.t; const x0 = d * w * (.6 + i * .3); S.tick((t) => { const k = (t - t0) / 420; if (k >= 1) { p.remove(); return true; } p.set('puff' + Math.min(2, Math.floor(k * 3))); T(p, x0 + d * 34 * E.out(k), y - 10 * k * (i + 1), { o: 1 - k * k, sx: d }); }); } });
    S.ticks = []; S.tick = (f) => S.ticks.push(f);
    S.leave = (e) => { const l = el('div', 'wf__left wf'); l.style.position = 'absolute'; l.style.zIndex = 1; const h = el('div', 'wf__l'); [].concat(e).forEach((x) => h.appendChild(x)); l.appendChild(h); slot.appendChild(l); };   // 끝난 뒤 그 자리에 남는 것
    S.run = (dur, frame) => {
      c.host.classList.add('duelrv__side--crush'); av.style.visibility = 'hidden'; S.evs.sort((a, b) => a[0] - b[0]);
      const t0 = performance.now(); let last = 0, over = false;
      const end = () => { if (over) return; over = true; if (S.done) S.done(); root.remove(); cv.remove(); c.host.classList.remove('duelrv__side--crush'); };
      const loop = () => {
        if (over) return; const t = S.t = performance.now() - t0, dt = Math.min(60, t - last) / 1000; last = t;
        frame(t); while (S.evs.length && S.evs[0][0] <= t) S.evs.shift()[1]();
        S.ticks = S.ticks.filter((f) => !f(t));
        g.clearRect(0, 0, W, H);
        S.parts = S.parts.filter((p) => { p.t += dt * 1000; if (p.t < 0) return true; if (p.t > p.life) return false; if (p.to) { const dx = p.to[0] - p.x, dy = p.to[1] - p.y, d = Math.hypot(dx, dy) || 1; p.vx += (dx / d * 900 - dy / d * 500) * dt; p.vy += (dy / d * 900 + dx / d * 500) * dt; if (d < 16) return false; } p.vy += p.g * dt; const q = Math.exp(-p.drag * dt); p.vx *= q; p.vy *= q; p.x += p.vx * dt; p.y += p.vy * dt; if (p.fl && p.y > p.fl) { p.y = p.fl; p.vy *= -.35; p.vx *= .6; } g.globalAlpha = Math.min(1, (1 - p.t / p.life) * 2.2); g.fillStyle = p.c; g.fillRect(Math.round((X + p.x) / 2) * 2, Math.round((Y + p.y) / 2) * 2, p.s, p.s); return true; });
        if (t >= dur) end(); else requestAnimationFrame(loop);
      };
      loop(); setTimeout(end, dur + 400);
      return dur;
    };
    return S;
  }
  const T = (e, x, y, o = {}) => { e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(o.r || 0).toFixed(1)}deg) scale(${(o.sx == null ? 1 : o.sx).toFixed(3)},${(o.sy == null ? 1 : o.sy).toFixed(3)})`; if (o.o != null) e.style.opacity = o.o; };

  // 압살 마무리(공통): 펑! + 조각 + 빨간 "압살!" 도장 — 지금 망치 압살과 똑같아요
  const SH = [['polygon(0 0, 40% 0, 30% 30%, 0 34%)', -150, -120, -80], ['polygon(40% 0, 70% 0, 62% 34%, 30% 30%)', -10, -170, 30], ['polygon(70% 0, 100% 0, 100% 36%, 62% 34%)', 150, -130, 90], ['polygon(0 34%, 30% 30%, 44% 58%, 0 66%)', -180, -10, -120], ['polygon(62% 34%, 100% 36%, 100% 64%, 56% 60%)', 180, 0, 110], ['polygon(30% 30%, 62% 34%, 56% 60%, 44% 58%)', 20, -60, 200], ['polygon(0 66%, 44% 58%, 40% 100%, 0 100%)', -130, 120, -70], ['polygon(44% 58%, 56% 60%, 100% 64%, 100% 100%, 40% 100%)', 130, 130, 80]];
  function boom(S, at, o = {}) {
    S.at(at, () => { snd('boom');
      const bx = o.x || 0, by = o.y || 0, w = el('div', 'smash'); w.style.margin = '-44px 0 0 -44px'; w.style.left = bx + 'px'; w.style.top = by + 'px'; S.front.appendChild(w);
      if (!o.noShard) SH.forEach(([clip, dx, dy, rot]) => { const a = S.av.cloneNode(true); a.style.visibility = 'visible'; a.classList.add('smash__piece', 'crush__piece'); a.style.clipPath = clip; a.style.setProperty('--dx', dx + 'px'); a.style.setProperty('--dy', dy + 'px'); a.style.setProperty('--rot', rot + 'deg'); w.appendChild(a); });
      const b = el('div', 'crush__boom'); b.style.left = S.X + bx + 'px'; b.style.top = S.Y + by + 'px'; b.appendChild(el('i', 'crush__fire')); b.appendChild(el('i', 'crush__ring'));
      for (let k = 0; k < 6; k++) { const s = el('i', 'crush__smoke'); s.style.setProperty('--a', (k * 60 + 15) + 'deg'); b.appendChild(s); }
      document.body.appendChild(b); setTimeout(() => b.remove(), 1100);
      const f = el('div', 'crush__redflash'); document.body.appendChild(f); setTimeout(() => f.remove(), 700); S.shake(true);
    });
    S.at(at + 140, () => { const t = el('div', 'crush__stamp'); t.style.left = cl(S.X, 110, innerWidth - 110) + 'px'; t.style.top = S.Y - 4 + 'px'; t.appendChild(el('b', '', '압살!')); document.body.appendChild(t); setTimeout(() => t.remove(), 2100); });
    return at + 1500;
  }
  const FX = {};
  const POPS = [[-38, -40, -14], [44, -30, 12], [-36, 34, 8], [42, 38, -10], [-10, -58, 6]];

  /* ───── 단두대 ───── */
  FX.guillotine = (S) => {
    const d = S.dir, fr = S.spr('gl-frame', S.back), FY = -42, UP = -92;
    const cut = (y0, y1) => { const f = (y, x) => ((y + x * .23) / 88 * 100 + 50).toFixed(1) + '%'; return `polygon(0 ${f(y0, -44)},100% ${f(y0, 44)},100% ${f(y1, 44)},0 ${f(y1, -44)})`; };
    if (!S.crush) {
      const lo = S.pup(), bl = S.spr('gl-blade', S.mid), up = S.pup(null, S.front), sw = S.spr('sweat'); lo.a.style.clipPath = cut(0, 80); up.a.style.clipPath = cut(-80, 0);
      S.at(240, () => { snd('pound', 3); S.puffs(58, 62); S.shake(); S.pop('쿵', 0, 84, { fs: 20 }); });
      const C = 1010;
      S.at(C, () => { snd('wslice', 0); S.pop('댕강!', 0, -78, { big: 1 }); S.shake(); S.flash('rgba(255,255,255,.55)', 160); S.burst(16, () => ({ x: rnd(-40, 40), y: 0, vx: rnd(-160, 160), vy: rnd(-200, -20), g: 500, c: pick(['#fff', '#ffe27a']), s: 4, life: 420 })); });
      S.at(C + 740, () => snd('pound', 0)); S.at(C + 860, () => S.pop('데굴', d * 40, 84, { rot: -8, fs: 20 })); S.at(C + 1080, () => S.pop('데굴', d * 92, 92, { rot: 8, fs: 20 }));
      return S.run(2950, (t) => {
        const fo = 1 - seg(t, 2300, 2600), jy = FY + K(t, [[0, -330], [240, 0, E.in], [290, -7, E.out], [340, 0, E.in]]);
        T(fr, 0, jy, { o: fo });
        const by = t < C - 130 ? UP + Math.sin(t / 22) * seg(t, 500, C - 200) * 1.6 - 8 * seg(t, C - 330, C - 180, E.out) : K(t, [[C - 130, UP - 8], [C, 12, E.in], [C + 60, 6], [C + 110, 12]]);
        T(bl, 0, by + jy - FY, { o: fo });
        const tr = seg(t, 340, 500) * Math.sin(t / 14) * 2.2 * (t < C ? 1 : 0);
        T(sw, 34, -30 + ((t / 5) % 30), { o: t > 420 && t < C - 60 ? 1 : 0 });
        const k = (t - C) / 1000;
        if (k < 0) { T(up, tr, 0); T(lo, tr, 0); return; }
        // 위쪽 반: 통 튀어 올라 바닥에 떨어진 뒤 이긴 쪽으로 데굴데굴
        const f1 = .74, FL = 62; let x, y, r;
        if (k < f1) { x = d * 62 * k / f1; y = -330 * k + (FL + 330 * f1) / (f1 * f1) * k * k; r = d * 380 * k / f1; } else { const q = k - f1; const z = 34 * (1 - Math.exp(-q * 3.2)); x = d * (62 + z + (q > .55 ? Math.sin((q - .55) * 9) * 5 * Math.exp(-(q - .55) * 3) : 0)); y = FL - Math.abs(Math.sin(q * 7)) * 22 * Math.exp(-q * 3.4); r = d * (380 + z * 10); }
        T(up, x, y + 0, { r, o: 1 - seg(t, 2650, 2900) }); up.style.transformOrigin = '50% 26%';
        const q = seg(t, C + 260, C + 760, E.in); T(lo, -d * 8 * q, 34 * q, { r: -d * 24 * q, o: 1 - seg(t, C + 760, C + 1250) });
      });
    }
    const N = 6, ys = [-60, -26, -11, 4, 19, 34, 80], sl = [...Array(N)].map((_, i) => { const p = S.pup(); p.a.style.clipPath = cut(ys[i], ys[i + 1]); return p; }), bl = S.spr('gl-blade', S.front), HIT = (i) => 480 + i * 230;
    S.at(200, () => { snd('pound', 3); S.puffs(58, 62); S.shake(); });
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('wslice', i); i ? S.pop('댕강!', POPS[i][0] * 1.5, POPS[i][1], { rot: POPS[i][2] }) : S.pop('댕강!', 0, -78, { big: 1 }); S.shake(); S.burst(9, () => ({ x: rnd(-44, 44), y: ys[i + 1], vx: rnd(-220, 220), vy: rnd(-200, 40), g: 500, c: pick(['#fff', '#ffe27a']), s: 4, life: 360 })); });
    const B = HIT(4) + 420, end = boom(S, B); const off = [0, 1, -1, 1, -1, 1];
    S.at(B, () => { sl.forEach((p) => p.remove()); });
    return S.run(end, (t) => {
      const jy = K(t, [[0, -330], [200, 0, E.in], [240, -6, E.out], [280, 0, E.in]]), a = seg(t, B, B + 380);
      T(fr, 0, FY + jy + a * 20, { r: a * -14, o: 1 - a });
      let by = UP; for (let i = 0; i < 5; i++) { const h = HIT(i), lowY = ys[i + 1] + 2 - 17 + 14; if (t > h - 75 && t <= h) by = mix(UP, lowY, seg(t, h - 75, h, E.in)); else if (t > h) by = mix(lowY, UP, seg(t, h + 45, h + 145, E.io)); }
      T(bl, 0, by + jy, { o: 1 - a });
      const sw = seg(t, B - 240, B, E.in);
      sl.forEach((p, i) => { let x = 0; for (let j = 0; j < 5; j++) x += (j === i - 1 || j === i ? off[i] * 9 : 0) * seg(t, HIT(j), HIT(j) + 60, E.out); let y = 0; for (let j = i; j < 5; j++) y -= 2.4 * seg(t, HIT(j), HIT(j) + 60, E.back); T(p, x * (1 + sw) + Math.sin(t / 9) * 3 * sw, (y + 5) * (1 + sw), { sx: 1 + .22 * sw, sy: 1 + .22 * sw }); p.style.filter = t > HIT(0) ? `drop-shadow(0 0 ${(seg(t, HIT(0), B) * 12).toFixed(1)}px rgba(255,50,30,.9))` : ''; });
    });
  };

  /* ───── 손가락 튕기기 ───── */
  const GEMC = ['#c05cff', '#4aa8ff', '#ff4a4a', '#ffa030', '#4fe07a', '#ffe34a'], GP = [[22, 35], [29, 34], [35, 35], [41, 38], [13, 42], [29, 46]];
  function dissolver(S) {   // 이긴 쪽에서부터 계단 모양으로 부서지며 먼지가 돼요
    const pp = S.pup(), N = 22, j = [...Array(N)].map(() => rnd(0, .2)), ed = new Array(N).fill(0), d = S.dir;
    return { pp, set(k, boost = 1) {   // k 0~1
      const pts = [];
      for (let r = 0; r < N; r++) {
        const e = Math.round(cl(k * 1.22 - j[r]) * N), y0 = r / N * 100, y1 = (r + 1) / N * 100, x = d < 0 ? e / N * 100 : 100 - e / N * 100;
        pts.push(`${x}% ${y0}%`, `${x}% ${y1}%`);
        for (let c = ed[r]; c < e; c++) { const ci = d < 0 ? c : N - 1 - c; if (Math.random() < .85) S.p({ x: ci * 4 - 44, y: r * 4 - 44, vx: -d * rnd(4, 46) * boost + rnd(-14, 14), vy: rnd(-95, -12) * boost, g: -26, drag: .5, s: Math.random() < .5 ? 4 : 3, c: Math.random() < .72 ? S.col(ci, r) : pick(['#8a6a52', '#5c463a', '#c9a98a']), life: rnd(700, 1400), t: -rnd(0, 60) }); }
        ed[r] = e;
      }
      const far = d < 0 ? 100 : 0; pp.a.style.clipPath = `polygon(${pts.join(',')},${far}% 100%,${far}% 0%)`; if (k >= 1) pp.style.display = 'none';
    } };
  }
  FX.snap = (S) => {
    const D = dissolver(S), d = S.dir, hx = d * 96, hy = 18, hand = S.spr('sn-hand0'), fx = d < 0 ? 1 : -1;
    const glow = GP.map(([x, y], i) => { const g = el('div', 'wf__glow'); g.style.background = `radial-gradient(circle,#fff 0 9%,${GEMC[i]} 26%,transparent 66%)`; S.front.appendChild(g); return g; });
    const place = (x, y, r, s, o, lit) => { T(hand, x, y, { sx: fx * s, sy: s, r, o }); glow.forEach((g, i) => { const a = r * Math.PI / 180, gx = (GP[i][0] - 28) * 2 * fx * s, gy = (GP[i][1] - 39) * 2 * s; const l = lit(i); T(g, x + gx * Math.cos(a) - gy * Math.sin(a), y + gx * Math.sin(a) + gy * Math.cos(a), { sx: .4 + l * (i === 5 ? 1.1 : .7), sy: .4 + l * (i === 5 ? 1.1 : .7), o: l * o }); }); };
    const ring = (c, big) => { const r = el('div'); r.style.cssText = `width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;border:4px solid ${c}`; S.front.appendChild(r); const t0 = S.t; S.tick((t) => { const k = (t - t0) / 380; if (k >= 1) { r.remove(); return true; } T(r, hx + fx * -20, hy - 26, { sx: .4 + k * (big ? 7 : 3.4), sy: .4 + k * (big ? 7 : 3.4), o: 1 - k }); }); };
    if (!S.crush) {
      const C = 1150;
      for (let i = 0; i < 6; i++) S.at(400 + i * 85, () => snd('wgem', i));
      S.at(C, () => { snd('wsnap', 1); S.at0(150, () => snd('wdust')); hand.set('sn-hand1'); S.pop('딱!', d * 96, -84, { big: 1 }); S.flash('rgba(255,255,255,.8)', 330); ring('#fff6c0', 1); S.shake(); });
      S.at(C + 900, () => S.pop('사르르…', 0, -70, { c: '#e8d2bc', fs: 20 }));
      return S.run(3050, (t) => {
        const y = hy + K(t, [[0, 190], [320, -6, E.out], [400, 0]]) + 200 * seg(t, 2350, 2650, E.in);
        const wind = seg(t, 880, 1100, E.io) * (t < C ? 1 : 0), kick = t > C ? 1 - seg(t, C, C + 260, E.out) : 0;
        place(hx, y + wind * 5 - kick * 12, -fx * wind * 9 + fx * kick * 14, 1 + kick * .1, seg(t, 0, 160) * (1 - seg(t, 2450, 2650)), (i) => { const s = 400 + i * 85, a = seg(t, s, s + 90); return a * (t > C + 200 ? .55 * (1 - seg(t, C + 300, C + 900)) : .62 + .3 * (1 - seg(t, s + 90, s + 300))); });
        T(D.pp, t > 600 && t < C ? Math.sin(t / 15) * 1.2 : 0, 0); D.pp.style.filter = `saturate(${(1 - .55 * seg(t, C, C + 400)).toFixed(2)})`;
        D.set(seg(t, C + 120, C + 1150));
      });
    }
    const HIT = (i) => 560 + i * 270, B = HIT(4) + 560;
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('wsnap', i / 5); hand.set('sn-hand1'); i ? S.pop('딱!', d * 96 + (i % 2 ? -36 : 34), -74 - (i % 3) * 14, { rot: POPS[i][2], c: GEMC[i] }) : S.pop('딱!', d * 96, -88, { big: 1 }); S.flash(GEMC[i] + '2e', 200); ring(GEMC[i]); S.shake(); });
    for (let i = 0; i < 5; i++) S.at(HIT(i) + 130, () => hand.set('sn-hand0'));
    S.at(B, () => { snd('wsnap', 1); hand.set('sn-hand1'); D.pp.style.display = 'none'; S.flash('rgba(255,240,170,.9)', 300);
      // 화면 전체가 먼지로 흩어져요
      const W = innerWidth, H = innerHeight; S.burst(520, () => { const x = rnd(0, W), y = rnd(40, H * .82); return { x: x - S.X, y: y - S.Y, vx: -d * rnd(10, 110), vy: rnd(-120, -20), g: -30, drag: .3, s: pick([3, 4, 4, 6]), c: Math.random() < .5 ? S.col(rnd(0, 22), rnd(0, 22)) : pick(['#f0b95a', '#c98f4a', '#8a6a52', '#e8d2bc', ...GEMC]), life: rnd(700, 1700), t: -Math.abs(x - S.X - hx) * 1.1 }; }); });
    const end = boom(S, B, { noShard: 1 });
    return S.run(end + 200, (t) => {
      let kick = 0; for (let i = 0; i < 5; i++) if (t > HIT(i)) kick = 1 - seg(t, HIT(i), HIT(i) + 150, E.out); if (t > B) kick = 1.4 * (1 - seg(t, B, B + 260, E.out)); const wind = seg(t, B - 330, B - 60, E.io) * (t < B ? 1 : 0);
      const y = hy + K(t, [[0, 190], [300, -6, E.out], [380, 0]]) + 220 * seg(t, B + 650, B + 950, E.in);
      place(hx + Math.sin(t / 10) * 2 * wind, y + wind * 8 - kick * 10, -fx * wind * 14 + fx * kick * 12, 1 + kick * .08 + wind * .12, seg(t, 0, 140) * (1 - seg(t, B + 750, B + 950)), (i) => (i < 5 ? seg(t, HIT(i) - 150, HIT(i) - 40) * .75 : seg(t, B - 330, B - 80) * 1.1) * (1 - seg(t, B + 200, B + 600)));
      let k = 0; for (let i = 0; i < 5; i++) k += .17 * seg(t, HIT(i) + 30, HIT(i) + 190, E.out);
      if (t < B) { T(D.pp, Math.sin(t / 13) * 1.6 * seg(t, HIT(0), B), 0); D.set(k, 1.7); }
    });
  };

  /* ───── 믹서기 ───── */
  const rgb = (c, m = 1, a = 1) => `rgba(${c.map((v) => Math.round(cl(v * m, 0, 255))).join(',')},${a})`;
  function liquid(p, w0, w1, h, col) {   // 아래로 갈수록 좁아지는 통 안의 주스 (w0 위 너비, w1 아래 너비)
    const l = el('div'); l.style.cssText = `width:${w0}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w0 / 2}px;background:linear-gradient(90deg,${rgb(col, 1.18)} 0 16%,${rgb(col)} 16% 74%,${rgb(col, .8)} 74%)`; p.appendChild(l);
    l.lv = (k, t, wave) => { const n = 12, pts = []; for (let i = 0; i <= n; i++) { const u = i / n, y = cl(1 - k + Math.sin(u * 9 + t / 55) * wave * .03 + Math.abs(u - .5) * wave * -.16 + wave * .04); const yy = Math.round(y * h / 2) * 2, half = mix(w0, w1, yy / h) / 2; pts.push(`${(w0 / 2 + (u * 2 - 1) * half).toFixed(1)}px ${yy}px`); if (i < n) pts.push(`${(w0 / 2 + ((i + 1) / n * 2 - 1) * half).toFixed(1)}px ${yy}px`); } l.style.clipPath = `polygon(${pts.join(',')},${(w0 + w1) / 2}px ${h}px,${(w0 - w1) / 2}px ${h}px)`; l.style.opacity = k > .01 ? .93 : 0; }; return l;
  }
  function juiceCup(S) { const cup = el('div', 'wf__l'); S.front.appendChild(cup); const straw = S.spr('bl-straw', cup), mini = S.pup(null, cup), jl = liquid(cup, 70, 50, 78, S.juice), gl = S.spr('bl-glass', cup); T(straw, 6, -20); T(gl, 0, 4); T(jl, 0, 5); T(mini, -7, -33, { sx: .4, sy: .4, r: -14 }); return { cup, mini, jl }; }
  FX.blender = (S) => {
    const M = el('div', 'wf__l'); S.mid.appendChild(M); const col = S.juice, d = S.dir;
    const base = S.spr('bl-base', M), jarBox = el('div', 'wf__l'); M.appendChild(jarBox);
    const blade = S.spr('bl-blade0', jarBox), pp = S.pup(null, jarBox), liq = liquid(jarBox, 102, 86, 114, col), jar = S.spr('bl-jar', jarBox), lid = S.spr('bl-lid', M);
    const JY = -34; T(liq, 0, -1); T(blade, 0, 46); T(jar, 11, 0); liq.lv(0, 0, 0);
    const SC = .66; const chunk = (t, n, k) => { for (let i = 0; i < n; i++) { const lv = cl(k + .15, .2, .9); S.p({ x: rnd(-36, 36), y: JY + 52 - rnd(0, 105 * lv), vx: rnd(-260, 260), vy: rnd(-130, 60), g: 300, s: pick([4, 4, 6]), c: Math.random() < .7 ? S.col(rnd(0, 22), rnd(0, 22)) : rgb(col, rnd(.8, 1.3)), life: 130 }); } };
    // 넣기: 사진이 통 튀어 올라 작아지며 쏙
    const drop = (t, a) => { const k = seg(t, a, a + 420); return [K(t, [[a, 0], [a + 200, -128, E.out], [a + 420, 12, E.in]]), mix(1, SC, seg(t, a, a + 200)), 360 * E.io(k) * -d]; };
    if (!S.crush) {
      const lidAt = 760, ON = 900, OFF = 1950;
      S.at(620, () => { snd('wplop'); S.pop('쏙', 52, -60, { fs: 20 }); }); S.at(lidAt, () => { snd('tok', 0); S.pop('탁', 0, -122, { fs: 20 }); });
      S.at(ON, () => { snd('wwhir', { d: 1.05, l: 1 }); S.pop('위이이잉!', 0, -118, { big: 1, nb: 1 }); });
      S.at(ON + 520, () => S.pop('위잉', -60, -30, { rot: -10 })); S.at(ON + 720, () => S.pop('위잉', 62, 0, { rot: 10 }));
      // 주스 한 잔 (끝나고도 그 자리에 남아요)
      const { cup, mini, jl } = juiceCup(S);
      S.at(OFF + 620, () => { snd('wplop'); S.pop('주스 완성!', 0, -76, { fs: 22, c: '#fff36b' }); S.burst(10, (i) => ({ x: 0, y: -40, vx: Math.cos(i) * 130, vy: -rnd(80, 180), g: 420, s: 4, c: rgb(col, 1.2), life: 520 })); });
      S.done = () => S.leave(cup);
      return S.run(3500, (t) => {
        const on = t > ON && t < OFF, k = seg(t, ON, OFF - 150), am = on ? 2.6 : 0, sx = on ? rnd(-am, am) : 0, sy = on ? rnd(-am, am) : 0, out = seg(t, OFF + 80, OFF + 380, E.in);
        T(M, sx, K(t, [[0, 260], [330, -6, E.out], [400, 0]]) + sy + out * 280, { o: seg(t, 0, 120) * (1 - seg(t, OFF + 200, OFF + 380)) });
        T(base, 0, JY + 94); T(jarBox, 0, JY); T(lid, 0, JY - 66 + K(t, [[lidAt - 220, -150], [lidAt, 0, E.in], [lidAt + 60, -5], [lidAt + 120, 0]]) - (on ? Math.abs(Math.sin(t / 30)) * 5 : 0), { o: seg(t, lidAt - 220, lidAt - 120), r: on ? Math.sin(t / 25) * 4 : 0 });
        blade.set('bl-blade' + (on ? Math.floor(t / 34) % 2 : 0));
        const [y, s, r] = drop(t, 210); if (t < ON) T(pp, 0, (t < 210 ? 0 : y) - (t < 210 ? JY + K(t, [[0, 260], [330, 0, E.out]]) : JY * (1 - seg(t, 210, 410))) + 6 * seg(t, 500, 630), { sx: s, sy: s, r });
        else { const q = cl(k * 1.5); T(pp, Math.sin(t / 26) * 14 * (1 - q * .4), 14 + Math.sin(t / 19) * 8 + q * 14, { sx: SC * (1 - q * .55) * (.55 + .45 * Math.abs(Math.cos(t / 28))), sy: SC * (1 - q * .5), r: t * 1.9, o: 1 - seg(k, .55, .72) }); }
        pp.style.zIndex = 0; liq.lv(k * .74, t, on ? 1 : .15); if (on && k < .85) chunk(t, 3, k * .74);
        const c = OFF + 250, cy = K(t, [[c, 190], [c + 300, -8, E.out], [c + 370, 0]]); T(cup, 0, cy, { o: seg(t, c, c + 100) }); const fl = .82; jl.lv(fl, t, .3 * (1 - seg(t, c + 300, c + 900)));
        T(mini, -7, -33 + Math.sin(t / 170) * 2.5, { sx: .4, sy: .4, r: -14 + Math.sin(t / 230) * 5 });
      });
    }
    const HIT = (i) => 780 + i * 290, B = HIT(4) + 620;
    S.at(560, () => { snd('tok', 0); S.pop('탁', 0, -122, { fs: 20 }); });
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('wwhir', { d: i < 4 ? .3 : .62, l: i }); i ? S.pop(i === 4 ? '최고 속도!' : i + 1 + '단!', i === 4 ? 0 : POPS[i][0] * 1.6, i === 4 ? -122 : POPS[i][1], { rot: i === 4 ? -6 : POPS[i][2], c: ['', '#fff36b', '#ffc04a', '#ff8a3a', '#ff5a3a'][i], fs: 22 + i * 2 }) : S.pop('위잉!', 0, -118, { big: 1 }); S.shake(); });
    const end = boom(S, B, { y: -24, noShard: 1 });
    S.at(B, () => { jarBox.remove(); S.burst(200, () => { const a = rnd(0, Math.PI * 2), v = rnd(80, 560); return { x: rnd(-20, 20), y: -20 + rnd(-30, 30), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 170, g: 760, s: pick([4, 6, 8, 10]), c: Math.random() < .75 ? rgb(col, rnd(.75, 1.25)) : S.col(rnd(0, 22), rnd(0, 22)), life: rnd(700, 1400) }; }); S.burst(30, () => ({ x: rnd(-40, 40), y: rnd(-80, 20), vx: rnd(-380, 380), vy: rnd(-420, 0), g: 700, s: 5, c: pick(['#e8f8ff', '#bfe4f5']), life: 800 })); });
    return S.run(end + 100, (t) => {
      let lv = 0; for (let i = 0; i < 5; i++) lv += seg(t, HIT(i), HIT(i) + 60); const on = lv > 0 && t < B, k = seg(t, HIT(0), HIT(3)), am = on ? lv * 1.5 : 0, sw = seg(t, B - 260, B, E.in);
      T(M, on ? rnd(-am, am) : 0, K(t, [[0, 260], [260, -6, E.out], [310, 0]]) + (on ? rnd(-am, am) : 0), { o: seg(t, 0, 100), sx: 1, r: on ? Math.sin(t / 22) * lv * .9 : 0 });
      T(base, 0, JY + 94, { o: 1 - seg(t, B + 500, B + 900), r: seg(t, B, B + 120) * 6 }); T(jarBox, 0, JY, { sx: 1 + lv * .02 + sw * .16, sy: 1 + lv * .012 + sw * .06 });
      const q = (t - B) / 1000; if (q < 0) T(lid, 0, JY - 66 + K(t, [[380, -150], [560, 0, E.in], [600, -5], [650, 0]]) - (on ? Math.abs(Math.sin(t / 24)) * lv * 3.4 : 0), { o: seg(t, 380, 460), r: on ? Math.sin(t / 20) * lv * 2.6 : 0 }); else T(lid, d * 120 * q, JY - 66 - 900 * q + 900 * q * q, { r: q * 1100, o: 1 - seg(q, .9, 1.2) });
      if (on && lv > 1.5) S.burst(lv > 3 ? 3 : 1, () => ({ x: rnd(-48, 48), y: JY - 62, vx: rnd(-200, 200), vy: rnd(-280, -90), g: 800, s: pick([4, 6]), c: rgb(col, rnd(.8, 1.25)), life: 520 }));
      blade.set('bl-blade' + (on ? Math.floor(t / 30) % 2 : 0));
      const [y, s, r] = drop(t, 60); if (t < HIT(0)) T(pp, 0, (t < 60 ? 0 : y) - (t < 60 ? JY + K(t, [[0, 260], [260, 0, E.out]]) : JY * (1 - seg(t, 60, 260))) + 6 * seg(t, 360, 480), { sx: s, sy: s, r }); else { const w = cl(k * 1.2); T(pp, Math.sin(t / 24) * 14, 14 + Math.sin(t / 17) * 8 + w * 12, { sx: SC * (1 - w * .5) * (.55 + .45 * Math.abs(Math.cos(t / 25))), sy: SC * (1 - w * .5), r: t * 2.3, o: 1 - seg(k, .65, .9) }); }
      liq.lv(k * .8 + sw * .16, t, on ? 1 + lv * .2 : 0); if (on && k < .95) chunk(t, 3, k * .8); jarBox.style.filter = lv > 2 ? `drop-shadow(0 0 ${(lv - 2) * 6}px rgba(255,50,30,.85))` : '';
    });
  };

  /* ───── 블랙홀 ───── */
  FX.blackhole = (S) => {
    const d = S.dir, HX = d * 66, HY = -62, ho = el('div', 'wf__bh'); S.back.appendChild(ho); const N = 22;
    const rows = [...Array(N)].map((_, i) => { const p = S.pup(); p.a.style.clipPath = `inset(${(i / N * 100).toFixed(2)}% 0 ${(100 - (i + 1) / N * 100 - .6).toFixed(2)}% 0)`; p.style.transformOrigin = `50% ${((i + .5) / N * 100).toFixed(2)}%`; return p; });
    const core = el('div'); core.style.cssText = 'width:50px;height:50px;margin:-25px 0 0 -25px;border-radius:50%;background:#04000a'; S.front.appendChild(core);
    const hole = (t, s) => { ho.style.backgroundPositionX = -(7 - Math.floor(t / 45) % 8) * 192 + 'px'; T(ho, HX, HY, { sx: s, sy: s }); T(core, HX, HY, { sx: s, sy: s }); };
    const suck = (n) => S.burst(n, () => { const a = rnd(0, 6.28), r = rnd(110, 170); return { x: HX + Math.cos(a) * r, y: HY + Math.sin(a) * r, vx: -Math.sin(a) * 90, vy: Math.cos(a) * 90, to: [HX, HY], drag: 1.2, s: pick([3, 4]), c: pick(['#fff', '#ff9ad8', '#c64cff', '#ffc07a', '#8a7a6a']), life: 900 }; });
    const pull = (t, a, len) => {   // 위쪽 줄부터 휘며 빨려 들어가요 (국수처럼 늘어나요)
      const pos = (i) => { const u = (i + .5) / N, k = seg(t, a + u * len * .5, a + u * len * .5 + len * .5, E.in3), y0 = u * 88 - 44, bx = d * -26 * Math.sin(k * Math.PI); return [mix(0, HX, k) + bx * (1 - k), mix(y0, HY, k), k]; };
      rows.forEach((p, i) => { const [x, y, k] = pos(i), n = pos(i < N - 1 ? i + 1 : i - 1), dx = (n[0] - x) * (i < N - 1 ? 1 : -1), dy = (n[1] - y) * (i < N - 1 ? 1 : -1), L = Math.hypot(dx, dy), w = Math.max(.05, 1 - Math.pow(k, .55) * .93), lean = seg(t, a - 380, a, E.io); T(p, x + d * lean * (1 - (i + .5) / N) * 12 * (1 - k) + (t < a + len ? Math.sin(t / 13 + i / 3) * lean * 1.1 * (1 - k) : 0), y - (i + .5) / N * 88 + 44, { sx: w, sy: Math.max(1, L / 4 * 1.25), r: Math.atan2(-dx, dy) * 57.3 * Math.min(1, k * 4), o: k >= .995 ? 0 : 1 }); });
    };
    if (!S.crush) {
      const A = 850, L = 1050, Z = A + L + 60;
      S.at(60, () => { snd('whum'); S.pop('우우웅', HX, HY - 62, { fs: 20, c: '#e2b8ff' }); }); S.at(A + 200, () => { snd('wsuck', 1); S.pop('슈우우욱!', HX, HY - 66, { big: 1, nb: 1, c: '#e6b0ff' }); });
      S.at(Z + 260, () => { snd('wplop', 1); S.pop('뽁!', HX, HY, { fs: 30, c: '#fff36b' }); S.flash('rgba(210,150,255,.35)', 220); S.burst(18, (i) => ({ x: HX, y: HY, vx: Math.cos(i / 18 * 6.28) * 190, vy: Math.sin(i / 18 * 6.28) * 190, drag: 3, s: 4, c: pick(['#fff', '#ff9ad8', '#c64cff', '#ffc07a']), life: 520 })); });
      return S.run(2850, (t) => { hole(t, K(t, [[0, 0], [420, .82, E.back], [A, .76], [A + L * .8, .86], [Z, 1], [Z + 260, 0, E.in]])); if (t > 200 && t < Z) suck(t < A ? 1 : 2); pull(t, A, L); });
    }
    // 압살: 글자들까지 하나씩 다 빨려 들어가요
    const host = S.host, its = [host.querySelector('.duelrv__tag'), host.querySelector('.pname'), host.querySelector('.duelrv__sc'), S.box.querySelector('.duelrv__vs')].map((e) => { const r = e.getBoundingClientRect(); return { e, x: r.left + r.width / 2 - S.X, y: r.top + r.height / 2 - S.Y }; });
    S.front.appendChild(core); S.done = () => its.forEach((o) => { o.e.style.transform = o.e.style.opacity = ''; });
    const HIT = (i) => 480 + i * 270, A = HIT(4), B = A + 1230;
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('wsuck', i < 4 ? 0 : 1); i < 4 ? S.pop('슉!', HX + POPS[i][0] * 1.5, HY + POPS[i][1] * 1.3, { rot: POPS[i][2], c: '#eac0ff' }) : S.pop('슈우우욱!', HX, HY - 84, { big: 1, nb: 1, c: '#e6b0ff' }); S.shake(); });
    const end = boom(S, B, { x: HX, y: HY });
    S.at(B, () => { rows.forEach((p) => p.remove()); its.forEach((o) => { o.e.style.transform = o.e.style.opacity = ''; o.e.animate([{ transform: `translate(${HX - o.x}px,${HY - o.y}px) scale(.1) rotate(300deg)`, opacity: 0 }, { transform: 'translate(0,-14px) scale(1.15)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'ease-out' }); }); S.burst(90, (i) => { const a = rnd(0, 6.28), v = rnd(120, 520); return { x: HX, y: HY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.4, s: pick([4, 6]), c: pick(['#fff', '#ff9ad8', '#c64cff', '#7a2bd0', '#ffc07a']), life: rnd(600, 1200) }; }); });
    return S.run(end, (t) => {
      let s = K(t, [[0, 0], [380, .72, E.back]]); for (let i = 0; i < 5; i++) s += .1 * seg(t, HIT(i) + 180, HIT(i) + 280, E.back); if (t > A + 800) s = K(t, [[A + 800, 1.22], [A + 930, 1.34, E.out], [A + 1100, .1, E.in], [B, .06]]); if (t > B) s = 0;
      hole(t, s); if (t > 150 && t < A + 850) suck(3); if (t < B) pull(t, A, 780);
      its.forEach((o, i) => { const k = seg(t, HIT(i), HIT(i) + 260, E.in), w = Math.sin(k * Math.PI) * 26 * -d; if (t < B) T(o.e, mix(0, HX - o.x, k) + w + (k ? 0 : Math.sin(t / 12 + i) * seg(t, 300, 480)), mix(0, HY - o.y, k), { r: k * 260 * d, sx: 1 - k * .92, sy: 1 - k * .92, o: k >= 1 ? 0 : 1 }); });
    });
  };

  /* ───── 점프 찌부 ───── */
  FX.stomp = (S) => {
    const d = S.dir, lo = S.pup(), me = S.pup(S.wv, S.front), sh = el('div'); lo.style.transformOrigin = '50% 100%'; me.style.transformOrigin = '50% 100%'; me.a.style.boxShadow = '0 0 0 3px var(--lantern), 0 0 18px rgba(240,185,90,.8)';
    sh.style.cssText = 'width:96px;height:16px;margin:-8px 0 0 -48px;border-radius:50%;background:rgba(0,0,0,.55)'; S.back.appendChild(sh); S.wv.style.visibility = 'hidden'; const X0 = S.WX, Y0 = S.WY + 6, back = () => { S.wv.style.visibility = ''; me.style.display = 'none'; };
    const stars = (n) => S.burst(n, (i) => { const a = -Math.PI * (.08 + .84 * i / (n - 1)); return { x: Math.cos(a) * 40, y: 30, vx: Math.cos(a) * 240, vy: Math.sin(a) * 230, g: 620, s: pick([4, 6]), c: pick(['#ffe27a', '#fff', '#ffb84a']), life: 620 }; });
    const arc = (k, x0, y0, x1, y1, h) => [mix(x0, x1, k), mix(y0, y1, k) - 4 * h * k * (1 - k)];
    if (!S.crush) {
      const J = 330, C = 820, G = 1650, HM = 2150, F = .16, top = -88 * F;
      S.at(J, () => { snd('whop'); S.pop('폴짝', X0, Y0 - 66, { fs: 20 }); }); S.at(G, () => snd('whop')); S.at(C, () => { snd('wsquash'); S.pop('찌부!', 0, -84, { big: 1 }); S.shake(); S.puffs(38, 50); stars(12); }); S.at(HM, () => { back(); });
      const st = [0, 1, 2].map(() => S.spr('star')); S.done = () => { back(); T(lo, 0, 0, { sx: 1.34, sy: F }); S.leave(lo); };
      return S.run(2750, (t) => {
        let x = X0, y = Y0, sx = 1.14, sy = 1.14, r = 0;
        if (t < J) { const c = K(t, [[0, 0], [200, 1, E.out], [J, -.5, E.in]]); sy = 1.14 - .3 * c; sx = 1.14 + .16 * c; }
        else if (t < C) { const k = seg(t, J, C); [x, y] = arc(k, X0, Y0, 0, top, 96); r = -d * 360 * E.io(k); const v = Math.abs(k - .5) * 2; sy = 1.1 + .16 * v; sx = 1.1 - .1 * v; }
        else if (t < G) { x = 0; const q = t - C; const b = Math.exp(-q / 130) * Math.cos(q / 42); sy = 1.08 - .36 * b; sx = 1.08 + .26 * b; y = top - Math.abs(Math.sin(cl((t - 1180) / 380) * Math.PI * 2)) * 15; }
        else { const k = seg(t, G, HM); [x, y] = arc(k, 0, top, X0, Y0, 80); r = d * 360 * E.io(k); sx = sy = 1.12; }
        const v = [x, y]; me.style.transformOrigin = r ? '50% 50%' : '50% 100%'; T(me, v[0], v[1], { r, sx, sy });
        const ly = t < C ? 1 - .05 * seg(t, J, C) : F + .1 * Math.exp(-(t - C) / 120) * Math.abs(Math.cos((t - C) / 40)); let wob = t > G ? Math.sin((t - G) / 45) * 5 * Math.exp(-(t - G) / 260) : 0;
        T(lo, t > J && t < C ? Math.sin(t / 14) * 2 : 0, 0, { sx: t < C ? 1 : 1.34, sy: Math.max(.08, ly), r: wob });
        T(sh, 0, 46, { sx: K(t, [[J, .5], [C, 1.2, E.in]]), sy: 1, o: t > J ? .9 * (1 - seg(t, 2300, 2700)) : 0 });
        st.forEach((s, i) => { const a = t / 190 + i * 2.09; T(s, Math.cos(a) * 46, 14 + Math.sin(a) * 9, { o: t > G + 60 ? 1 - seg(t, 2500, 2720) : 0, sx: .8, sy: .8 }); });
      });
    }
    const FY = [.66, .46, .32, .22, .14], J = 180, HIT = (i) => 520 + i * 250, U = HIT(4) + 70, B = U + 760;
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd(i ? 'pound' : 'wsquash', i); i ? S.pop('쿵!', POPS[i][0] * 1.7, POPS[i][1] * .9 + 6, { rot: POPS[i][2] }) : S.pop('찌부!', 0, -122, { big: 1 }); S.shake(); S.puffs(38, 50); stars(6); });
    S.at(J, () => snd('whop')); S.at(U, () => snd('whop'));
    const end = boom(S, B); S.at(B, () => { lo.remove(); S.puffs(44, 80); S.puffs(44, 50); });
    const R0 = B + 520, R1 = B + 1000; S.at(R1, back); S.done = back;
    return S.run(end, (t) => {
      let x = X0, y = Y0, sx = 1.14, sy = 1.14, r = 0, n = -1; for (let i = 0; i < 5; i++) if (t >= HIT(i)) n = i; const f = n < 0 ? 1 : mix(n ? FY[n - 1] : 1, FY[n], seg(t, HIT(n), HIT(n) + 40)), tp = (g) => -88 * g;
      if (t < J) { const c = Math.sin(seg(t, 0, J) * Math.PI); sy -= .3 * c; sx += .16 * c; }
      else if (t < HIT(0)) { const k = seg(t, J, HIT(0)); [x, y] = arc(k, X0, Y0, 0, -80, 80); r = -d * 360 * E.io(k); }
      else if (t < U) { x = 0; const h = HIT(n), k = n < 4 ? seg(t, h + 40, h + 250) : 0; y = tp(f) - (n < 4 ? 4 * (46 + n * 8) * k * (1 - k) : 0); const b = 1 - seg(t, h, h + 90, E.out); sy = 1.1 - .34 * b; sx = 1.1 + .24 * b; }
      else if (t < B) { x = d * 18 * seg(t, U, U + 330); if (t < U + 330) { y = tp(f) - 520 * seg(t, U, U + 330, E.in); sy = 1.3; sx = 1; } else { const k = seg(t, B - 190, B, E.in); y = mix(-620, 30, k); sx = 2; sy = 2.3; } }
      else if (t < R0) { x = d * 18 * (1 - seg(t, B + 120, B + 420)); const q = t - B, b = Math.exp(-q / 100) * Math.cos(q / 36), s = mix(2, 1.15, seg(t, B + 120, B + 420, E.io)); y = 30 * (1 - seg(t, B + 120, B + 420)); sx = s * (1 + .2 * b); sy = s * (1 - .3 * b); }
      else { const k = seg(t, R0, R1); [x, y] = arc(k, 0, 0, X0, Y0, 90); r = d * 360 * E.io(k); }
      me.style.transformOrigin = r ? '50% 50%' : '50% 100%'; T(me, x, y, { r, sx, sy });
      if (t < B) { T(lo, Math.sin(t / 12) * (t < HIT(0) ? 1.6 : 0), 0, { sx: 1 + (1 - f) * .5, sy: f }); lo.style.filter = n >= 0 ? `drop-shadow(0 0 ${(n + 1) * 3}px rgba(255,50,30,.95))` : ''; }
      T(sh, 0, 46, { sx: t < U ? 1.1 : K(t, [[U, .5], [B, 2, E.in]]), sy: t < U ? 1 : K(t, [[U, .7], [B, 1.6, E.in]]), o: t > J ? 1 - seg(t, B + 300, B + 600) : 0 });
    });
  };
  /* ───── 동작 줄이기: 날아가거나 흔들리지 않고 소품이 스르륵 나타났다가 사진과 함께 사라져요 ───── */
  const QUIET = {
    guillotine: { text: '댕강!', snd: 'wslice', put: (S) => { const a = S.spr('gl-frame', S.back), b = S.spr('gl-blade', S.back); T(a, 0, -42); T(b, 0, -92); return [a, b]; } },
    snap: { text: '딱!', snd: 'wsnap', put: (S) => { const h = S.spr('sn-hand0'); T(h, S.dir * 96, 18, { sx: S.dir < 0 ? 1 : -1 }); S.at(620, () => h.set('sn-hand1')); return [h]; } },
    blender: { text: '위잉!', snd: 'wwhir', arg: { d: .6, l: 0 }, put: (S) => { const a = S.spr('bl-base', S.back), b = S.spr('bl-jar'), c = S.spr('bl-lid'); T(a, 0, 60); T(b, 11, -34); T(c, 0, -100); return [a, b, c]; }, left: (S) => { const c = juiceCup(S); c.jl.lv(.82, 0, 0); return c.cup; } },
    blackhole: { text: '슈우욱!', snd: 'wsuck', arg: 1, put: (S) => { const h = el('div', 'wf__bh'); S.back.appendChild(h); T(h, S.dir * 66, -62, { sx: .76, sy: .76 }); return [h]; } },
    stomp: { text: '찌부!', snd: 'wsquash', put: (S) => [-46, 0, 46].map((x) => { const s = S.spr('star'); T(s, x, x ? 14 : 2); return s; }), left: (S) => { const p = S.pup(); p.style.transformOrigin = '50% 100%'; T(p, 0, 0, { sx: 1.34, sy: .16 }); return p; } }
  };
  function quiet(S, id) {
    const q = QUIET[id], pp = S.pup(), props = q.put(S), L = !S.crush && q.left ? q.left(S) : null, HITS = S.crush ? 3 : 1, B = 620 + HITS * 420;
    if (L) L.style.opacity = 0;
    for (let i = 0; i < HITS; i++) S.at(620 + i * 420, () => { snd(q.snd, q.arg == null ? i : q.arg); buzz([40]); S.pop(q.text, 0, -78); });
    let end = 1900; if (S.crush) { end = boom(S, B); S.at(B, () => pp.remove()); } else if (L) S.done = () => { L.style.opacity = 1; S.leave(L); };
    return S.run(end, (t) => {
      const o = seg(t, 0, 350) * (1 - (S.crush ? seg(t, B, B + 300) : seg(t, 1300, 1700))); props.forEach((p) => { p.style.opacity = o; });
      if (!S.crush) { pp.style.opacity = 1 - seg(t, 720, 1150); if (L) L.style.opacity = seg(t, id === 'blender' ? 1350 : 720, id === 'blender' ? 1750 : 1150); }
    });
  }

  // 끝난 뒤 한마디 칸이 열리면 자리가 밀려서, 화면 정리(run 의 end)보다 조금 늦은 시각을 돌려줘요
  function play(id, c) { if (!FX[id] || !c.host.querySelector('.avatar') || !c.win.querySelector('.avatar')) return 0; preload(id); const S = stage(c); return (c.still ? quiet(S, id) : FX[id](S)) + 250; }
  window.WinFx = { LIST, byId, owns, of, preload, play, icon: (id) => src('ic-' + (id || 'hammer')) };
})();
