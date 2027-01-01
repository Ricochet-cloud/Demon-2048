// 듀얼 승리 모션: 결과 화면에서 망치 깡! 대신 나오는 연출 (압살이면 같은 모션으로 연타 → 펑! → '압살!' 도장)
// - 산 것은 내 문서의 owned 에 'wf:<id>', 지금 쓰는 것은 'wq:<id>' 표시 하나 (카드 테두리와 같은 방식이라 보안 규칙을 바꾸지 않아요)
// - 이긴 사람이 고른 모션이 진 사람 화면에도 나와요. 아무것도 안 골랐으면 망치(app.js smashAvatar·crushAvatar)
// - WinFx.play(id, { host 진 쪽 칸, win 이긴 쪽 칸, box, crush, still }) → 끝나는 시간(ms). still = 기기 '동작 줄이기'면 제자리에서 나타났다 사라지는 조용한 버전
// - 화면 맨 위 고정 층(.wf)에 사진을 복제해 그려서, 움직이는 프레임(.fr-*)의 animation 과 부딪히지 않아요. 한 프레임의 모습은 시각 t 로만 정해요
// - 새 모션: LIST 한 줄 + FX.<id> + QUIET.<id> + images/winfx/ 그림 + ic-<id>.webp (소품 도트는 tools/winfx/spr.py)
(() => {
  'use strict';
  const SIZE = { 'gl-frame': [78, 112], 'gl-blade': [54, 34], 'sn-hand0': [56, 78], 'sn-hand1': [56, 78], 'bl-base': [66, 34], 'bl-jar': [76, 66], 'bl-lid': [62, 13], 'bl-blade0': [40, 12], 'bl-blade1': [40, 12], 'bl-straw': [46, 56], 'bl-glass': [40, 46], puff0: [28, 22], puff1: [28, 22], puff2: [28, 22], star: [13, 13], fire: [448, 64], log: [60, 22], ash: [52, 22], ice: [54, 56], icicle: [18, 46], icebit: [12, 12], cloud: [64, 34], skel: [44, 44], crack: [26, 72], ball: [46, 46], goal: [92, 50], paw: [56, 110], pawpad: [44, 40], rocket: [66, 108], 'wc-back': [74, 78], 'wc-front': [74, 78], ufo: [84, 44], moon: [64, 64], boot: [58, 58], 'pit-back': [88, 38], 'pit-front': [88, 38], hhand: [34, 72], zom0: [46, 58], zom1: [46, 58], zface: [44, 44], zarm: [40, 26], merc0: [50, 62], merc1: [50, 62], katana: [20, 76], gun: [34, 24], heart: [18, 16], chgrid: [44, 44], foil: [56, 26], fist: [64, 40], eraser: [54, 34], wad: [40, 38], sweat: [9, 13], bh: [768, 96], 'cl-back': [72, 12], 'cl-claw0': [64, 66], 'cl-claw1': [64, 66], 'cl-front': [72, 44], 'cp': [50, 36], 'cp-l': [50, 36], 'cp-on': [50, 36], 'cp-r': [50, 36], 'gn-baz': [90, 34], 'gn-gat0': [84, 40], 'gn-gat1': [84, 40], 'gn-hole': [12, 12], 'gn-mg': [78, 36], 'gn-shell': [36, 18], 'gn-shot': [74, 24], 'gn-water': [48, 30], 'if-biwa': [34, 72], 'if-door': [40, 34], 'if-hole': [78, 34], 'if-pick': [26, 20], 'if-sill': [82, 6], 'mm-hand': [46, 60], 'mm-mom0': [62, 78], 'mm-mom1': [62, 78], 'mm-print': [34, 44], 'mm-tear': [8, 12] };
  const LIST = [
    { id: 'guillotine', name: '단두대', price: 300, desc: '댕강! 잘린 윗부분이 데굴데굴 굴러가요' },
    { id: 'snap', name: '손가락 튕기기', price: 300, desc: '여섯 보석이 켜지고, 딱! 하면 먼지로 사라져요' },
    { id: 'blender', name: '믹서기', price: 300, desc: '위이잉 갈려서 주스 한 잔이 돼요' },
    { id: 'blackhole', name: '블랙홀', price: 300, desc: '국수처럼 늘어나며 빨려 들어가요' },
    { id: 'stomp', name: '점프 찌부', price: 300, desc: '내 프로필이 날아가 밟아 납작하게 만들어요' },
    { id: 'burn', name: '화형', price: 300, desc: '장작불에 활활 타서 재로 우수수 떨어져요' },
    { id: 'freeze', name: '얼음 깨기', price: 300, desc: '꽁꽁 얼린 뒤 고드름으로 와장창 깨요' },
    { id: 'shock', name: '감전', price: 300, desc: '번개에 찌릿찌릿, 해골이 비치고 까맣게 타요' },
    { id: 'bump', name: '어깨빵', price: 300, desc: '내 프로필이 달려가 툭! 화면 밖으로 날려요' },
    { id: 'soccer', name: '축구공 슛', price: 300, desc: '상대를 축구공으로 만들어 골대에 뻥 차 넣어요' },
    { id: 'paw', name: '냥펀치', price: 300, desc: '고양이 앞발이 톡, 톡, 톡… 그러다 휙 밀어 떨어뜨려요' },
    { id: 'meteor', name: '타일 운석', price: 300, desc: '불붙은 2048 타일이 하늘에서 떨어져 깔아뭉개요' },
    { id: 'rocket', name: '로켓 발사', price: 300, desc: '3, 2, 1! 로켓에 태워 우주로 보내 버려요' },
    { id: 'flush', name: '변기 물 내리기', price: 300, desc: '퐁당 빠뜨리고 쏴아아, 빙글빙글 내려가요' },
    { id: 'ufo', name: 'UFO 납치', price: 300, desc: '둥실둥실 빛에 끌려 외계인에게 잡혀가요' },
    { id: 'haki', name: '패왕색', price: 300, desc: '검붉은 번개와 함께 기운만으로 기절시켜요' },
    { id: 'kick', name: '라이더킥', price: 300, desc: '하늘에서 날아차고 착지, 등 뒤에서 퍼엉!' },
    { id: 'shrink', name: '작아졌다 커지기', price: 300, desc: '뿅 작아져 쏙 들어간 뒤 안에서 커져 터뜨려요' },
    { id: 'hell', name: '지옥행', price: 300, desc: '땅이 갈라지고 붉은 손이 끌고 내려가요' },
    { id: 'zombie', name: '좀비', price: 300, desc: '좀비에게 앙! 물려서 상대도 좀비가 돼요' },
    { id: 'merc', name: '빨간 복면', price: 300, desc: '안녕~? 까부는 복면 용병이 쌍칼로 샥, 촤악!' },
    { id: 'choco', name: '초콜릿', price: 300, desc: '초콜릿을 부어 굳힌 뒤 내가 와작와작 먹어요' },
    { id: 'punch', name: '원펀치', price: 300, desc: '무표정하게 톡, 한 방에 화면 밖으로 날려요' },
    { id: 'cutspace', name: '공간 절단', price: 300, desc: '공간째 서걱, 어긋난 조각이 무너져 내려요' },
    { id: 'eraser', name: '지우개', price: 300, desc: '벅벅 지워서 흐릿한 자국만 남겨요' },
    { id: 'infinity', name: '무한성', price: 300, desc: '비파가 띵! 발밑 문이 열리고 끝없는 성으로 떨어져요' },
    { id: 'capsule', name: '몬스터 캡슐', price: 300, desc: '캡슐에 쏙! 흔들, 흔들, 흔들… 딸깍! 잡았어요' },
    { id: 'claw', name: '인형뽑기', price: 300, desc: '집게로 덥석 집어 배출구에 쏙 떨어뜨려요' },
    { id: 'guns', name: '총알 세례', price: 300, desc: '물총부터 바주카까지, 온갖 총을 몽땅 쏟아부어요' },
    { id: 'mom', name: '등짝 스매싱', price: 300, desc: '탁탁탁… 엄마가 와요. 고무장갑으로 쫘악!' }
  ];
  const byId = (id) => LIST.find((e) => e.id === id);
  const owns = (owned, id) => (owned || []).includes('wf:' + id);
  function of(owned) { for (const x of owned || []) { const m = /^wq:([a-z0-9]{1,16})$/.exec(String(x)); if (m && byId(m[1]) && owns(owned, m[1])) return m[1]; } return ''; }
  const src = (n) => `./images/winfx/${n}.webp`;
  const USE = { guillotine: /^(gl-|puff|sweat)/, snap: /^sn-/, blender: /^bl-/, blackhole: /^bh$/, stomp: /^(puff|star)/, burn: /^(fire|log|ash)$/, freeze: /^ic(e|icle|ebit)$/, shock: /^(cloud|skel|puff)/, bump: /^(crack|puff|star)/, soccer: /^(ball|goal|puff)/, paw: /^(paw|puff)/, meteor: /^puff/, rocket: /^(rocket|moon|fire|star|puff)/, flush: /^wc-/, ufo: /^(ufo|star|puff)/, haki: /^puff/, kick: /^(boot|ash)$/, shrink: /^puff/, hell: /^(pit-|hhand|fire|puff)/, zombie: /^(zom|zface|zarm)/, merc: /^(merc|katana|gun|heart)/, choco: /^(chgrid|foil)/, punch: /^fist/, eraser: /^(eraser|wad)/, infinity: /^(if-|sweat|puff)/, capsule: /^(cp|puff)/, claw: /^(cl-|puff)/, guns: /^(gn-|gun|puff)/, mom: /^(mm-|sweat)/ }, held = {};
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
    const S = { av, slot, X, Y, wv, WX, WY, dir: Math.sign(WX) || -1, crush: c.crush, still: c.still, host: c.host, box: c.box, evs: [], parts: [] };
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
        if (S.draw) { g.globalAlpha = 1; S.draw(g, t); }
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
  /* ───── 화형 ───── */
  const NC = 22;
  function flames(S, p) { const f = el('div', 'wf__fire'); (p || S.front).appendChild(f); f.at = (t, x, y, sx, sy, o, off = 0) => { f.style.backgroundPositionX = -(Math.floor(t / 70 + off) % 8) * 112 + 'px'; T(f, x, y, { sx, sy, o }); }; return f; }
  FX.burn = (S) => {   // 아래에서부터 타올라 재가 돼요: 그을린 사진 위에 원래 사진, 둘 다 아래쪽이 계단 모양으로 사라져요
    const lg = S.spr('log', S.back), bk = flames(S, S.back), ch = S.pup(), pp = S.pup(), f1 = flames(S), f2 = flames(S), ash = S.spr('ash', S.back); ch.a.style.filter = 'grayscale(1) brightness(.28)';
    const jit = [...Array(NC)].map(() => rnd(0, .16)), ed = new Array(NC).fill(0);
    const cut = (e, k, j) => { const pts = ['0% 0%', '100% 0%']; for (let c = NC - 1; c >= 0; c--) { const y = 100 - Math.round(cl(k * 1.18 - jit[c] * j) * NC) / NC * 100; pts.push(`${(c + 1) / NC * 100}% ${y}%`, `${c / NC * 100}% ${y}%`); } e.a.style.clipPath = `polygon(${pts.join(',')})`; };
    const eat = (k, blow) => { for (let c = 0; c < NC; c++) { const e = Math.round(cl(k * 1.18 - jit[c]) * NC); for (let q = ed[c]; q < e; q++) { const x = c * 4 - 42, y = 42 - q * 4; if (Math.random() < .5) S.p({ x, y, vx: rnd(-16, 16) + blow, vy: rnd(-10, 20), g: 210, fl: rnd(48, 56), s: pick([3, 4]), c: pick(['#6d686c', '#48434a', '#a9a3a5', '#2a262c']), life: rnd(900, 1500) }); if (Math.random() < .35) S.p({ x, y, vx: rnd(-30, 30), vy: rnd(-150, -50), g: -20, s: 3, c: pick(['#ffb52e', '#ff7a1e', '#ffe66a']), life: rnd(400, 800) }); } ed[c] = e; } };
    const spark = (n) => S.burst(n, () => ({ x: rnd(-46, 46), y: rnd(0, 46), vx: rnd(-40, 40), vy: rnd(-190, -70), g: -20, s: pick([2, 3, 4]), c: pick(['#ffb52e', '#ff7a1e', '#ffe66a']), life: rnd(400, 800) }));
    if (!S.crush) {
      const A = 420, L = 1450, Z = A + 500 + L;
      S.at(200, () => { snd('pound', 0); S.puffs(56, 50); }); S.at(A, () => { snd('wburn', 1.8); S.pop('화르륵!', 0, -84, { big: 1, nb: 1, c: '#ffb52e' }); }); S.at(Z - 250, () => { snd('wdust'); S.pop('우수수…', 0, -30, { fs: 20, c: '#cfc8ca' }); });
      S.done = () => { T(ash, 0, 44); ash.style.opacity = 1; S.leave(ash); };
      return S.run(3050, (t) => {
        const k = seg(t, A + 420, A + 420 + L), up = seg(t, A, A + 320, E.back), dn = 1 - seg(t, Z - 250, Z + 150), top = 44 - 88 * k;
        T(lg, 0, K(t, [[0, 200], [200, 56, E.out]]), { o: 1 - seg(t, Z + 150, Z + 400) });
        const h = up * dn; bk.at(t, 0, 50, 1.05, h * 1.15, h > .02 ? 1 : 0, 3); f1.at(t, -20, 54, .62, h * (.55 + .12 * Math.sin(t / 90)), h > .02 ? .95 : 0, 0); f2.at(t, 22, 54, .6, h * (.5 + .12 * Math.cos(t / 80)), h > .02 ? .95 : 0, 5);
        const w = t > A && k < 1 ? Math.sin(t / 17) * 1.4 : 0; T(pp, w, 0); T(ch, w, 0); cut(pp, cl(k + .16 * seg(t, A + 200, A + 420)), .5); cut(ch, k, 1); eat(k, 0); if (k >= 1) ch.style.display = pp.style.display = 'none';
        T(ash, 0, 44 + 14 * (1 - seg(k, .3, 1)), { sx: seg(k, .2, .9), sy: seg(k, .25, 1), o: seg(k, .2, .35) }); if (h > .3 && Math.random() < .7) spark(1);
      });
    }
    const HIT = (i) => 420 + i * 270, B = HIT(4) + 520; lg.style.opacity = 0;
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('wburn', .35 + i * .05); i ? S.pop('활활!', POPS[i][0] * 1.5, POPS[i][1] - 6, { rot: POPS[i][2], c: ['', '#ffe66a', '#ffb52e', '#ff7a1e', '#ff4a2a'][i], fs: 22 + i * 2 }) : S.pop('화르륵!', 0, -92, { big: 1, c: '#ffb52e' }); S.shake(); spark(10 + i * 4); });
    const end = boom(S, B, { noShard: 1 });
    S.at(B, () => { [pp, ch, bk, f1, f2, lg].forEach((e) => e.remove()); S.burst(150, () => { const a = rnd(0, 6.28), v = rnd(60, 420); return { x: rnd(-40, 40), y: rnd(-40, 40), vx: Math.cos(a) * v + S.dir * 60, vy: Math.sin(a) * v - 80, g: 130, drag: .9, s: pick([3, 4, 5, 6]), c: Math.random() < .75 ? pick(['#6d686c', '#48434a', '#a9a3a5', '#2a262c']) : pick(['#ffb52e', '#ff7a1e']), life: rnd(900, 1700) }; }); });
    ash.style.opacity = 0;
    return S.run(end + 100, (t) => {
      if (t >= B) return; let lv = 0, kick = 0; for (let i = 0; i < 5; i++) { lv += seg(t, HIT(i), HIT(i) + 90, E.back); if (t > HIT(i)) kick = 1 - seg(t, HIT(i), HIT(i) + 220, E.out); }
      T(lg, 0, K(t, [[0, 200], [220, 56, E.out]]), { o: 1 }); const h = lv * .3 + kick * .35 + seg(t, B - 200, B, E.in) * .5, wd = .9 + lv * .1;
      bk.at(t, 0, 54, wd * 1.1, h * 1.25, lv ? 1 : 0, 3); f1.at(t, -26, 58, wd * .62, h * .7, lv ? .95 : 0, 0); f2.at(t, 27, 58, wd * .6, h * .66, lv ? .95 : 0, 5);
      const k = seg(t, HIT(1), B) * .62, w = lv ? Math.sin(t / 13) * (1 + lv * .5) : 0; T(pp, w, 0); T(ch, w, 0); cut(pp, cl(k * 1.35), .6); cut(ch, k, 1); eat(k, 0); if (lv > 1) spark(1);
    });
  };

  /* ───── 얼음 깨기 ───── */
  FX.freeze = (S) => {
    const pp = S.pup(), blue = S.pup(), ice = S.spr('ice', S.mid), ck = el('div', 'wf__ck'), d = S.dir; blue.a.style.filter = 'saturate(.35) brightness(1.15) hue-rotate(150deg) sepia(.1)';
    ck.innerHTML = '<svg viewBox="0 0 88 88" shape-rendering="crispEdges"><path d="M44 0 L38 22 L50 36 L36 54 L46 70 L40 88" fill="none" stroke="#fff" stroke-width="3"/><path d="M50 36 L74 30 L88 40 M36 54 L14 60 L0 50 M38 22 L16 14" fill="none" stroke="#fff" stroke-width="2"/><path d="M74 30 L80 8 M14 60 L10 82 M46 70 L70 78 L84 70 M16 14 L4 28" fill="none" stroke="#e2f7ff" stroke-width="2"/></svg>'; const cks = ck.querySelectorAll('path'); S.mid.appendChild(ck); T(ck, 0, 0);
    const mist = (n) => S.burst(n, () => { const x = pick([-1, 1]) * rnd(50, 90), y = rnd(-40, 56); return { x, y, vx: -x * rnd(.6, 1.4), vy: rnd(-24, 10), s: pick([2, 3, 4]), c: pick(['#fff', '#cdf1ff', '#8fd8ff']), life: rnd(400, 800) }; });
    const bits = (n, x, y, v) => S.burst(n, () => { const a = rnd(0, 6.28), q = rnd(.3, 1) * v; return { x: x + rnd(-14, 14), y: y + rnd(-10, 10), vx: Math.cos(a) * q, vy: Math.sin(a) * q - v * .4, g: 620, s: pick([3, 4, 6]), c: pick(['#fff', '#cdf1ff', '#8fd8ff', '#4fa9e8']), life: rnd(450, 900), fl: 60 }; });
    const frz = (t, a, b) => { const k = seg(t, a, b), y = Math.round((1 - k) * 22) / 22 * 100; blue.a.style.clipPath = `inset(${y}% 0 0 0)`; ice.style.clipPath = `inset(${y}% 0 0 0)`; return k; };
    const cr = (n) => cks.forEach((c, i) => { c.style.opacity = i < n ? 1 : 0; });
    if (!S.crush) {
      const C = 1500, ic = S.spr('icicle'), ps = []; cr(0);
      S.at(250, () => { snd('wice', 0); S.pop('꽁꽁', 0, -74, { fs: 24, c: '#cdf1ff' }); }); S.at(930, () => { snd('wgem', 5); S.burst(10, (i) => ({ x: rnd(-46, 46), y: rnd(-46, 46), s: 4, c: '#fff', life: 340, t: -i * 30 })); });
      S.at(C, () => { snd('wshat', 1); S.shake(); S.pop('와장창!', 0, -88, { big: 1, c: '#dff6ff' }); bits(46, 0, -10, 330); [pp, blue, ice, ck].forEach((e) => { e.style.display = 'none'; });
        SH.forEach(([clip, dx, dy, rot], i) => { const h = el('div', 'wf__l'), b = S.pup(null, h), g = S.spr('ice', h); b.a.style.filter = blue.a.style.filter; b.a.style.clipPath = g.style.clipPath = clip; S.front.appendChild(h); ps.push([h, dx * 1.25, dy * 1.9 - 130, rot * 2, rnd(.8, 1.1)]); }); });
      return S.run(2750, (t) => {
        const k = frz(t, 300, 900); if (t > 120 && t < 900) mist(2); const sh = t > 200 && t < 900 ? Math.sin(t / 12) * 1.6 : 0; T(pp, sh, 0); T(blue, sh, 0); T(ice, sh, 0, { o: .4 + k * .6 });
        T(ic, 0, K(t, [[1000, -330], [1180, -168, E.out], [C - 130, -178], [C, -74, E.in]]) + (t < C ? 0 : 0), { o: t > 1000 && t < C ? 1 : 0, sx: 1.2, sy: 1.2 });
        const q = (t - C) / 1000; ps.forEach(([h, vx, vy, rt, m]) => { const y0 = vy * q + 640 * q * q * m; T(h, vx * q, y0, { r: rt * q, o: 1 - seg(q, .6, 1.05) }); });
      });
    }
    const HIT = (i) => 640 + i * 240, B = HIT(4) + 420, ics = [0, 1, 2, 3, 4].map((i) => ({ e: S.spr('icicle'), x: [4, -26, 28, -12, 16][i], r: [0, 12, -12, 6, -6][i] })); cr(0);
    S.at(120, () => { snd('wice', 1); S.pop('꽁꽁', 0, -74, { fs: 24, c: '#cdf1ff' }); });
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('wshat', 0); i ? S.pop('쩍!', POPS[i][0] * 1.5, POPS[i][1], { rot: POPS[i][2], c: '#dff6ff' }) : S.pop('콱!', 0, -96, { big: 1, c: '#dff6ff' }); S.shake(); cr(i < 1 ? 1 : i < 3 ? 2 : 3); bits(12, ics[i].x, -44, 230); });
    const end = boom(S, B); S.at(B, () => { snd('wshat', 1); [pp, blue, ice, ck].forEach((e) => e.remove()); ics.forEach((o) => o.e.remove()); bits(110, 0, 0, 520); });
    return S.run(end, (t) => {
      if (t >= B) return; const k = frz(t, 150, 520); if (t < 520) mist(3); let kick = 0; for (let i = 0; i < 5; i++) if (t > HIT(i)) kick = 1 - seg(t, HIT(i), HIT(i) + 130, E.out);
      const sw = seg(t, B - 240, B, E.in), x = Math.sin(t / 9) * 3 * sw, sc = 1 + .14 * sw; [pp, blue, ck].forEach((e) => T(e, x, kick * 5, { sx: sc * (1 + kick * .05), sy: sc * (1 - kick * .08) })); T(ice, x, kick * 5, { sx: sc * (1 + kick * .05), sy: sc * (1 - kick * .08), o: .4 + k * .6 });
      ics.forEach((o, i) => { const h = HIT(i), a = seg(t, h - 190, h, E.in); T(o.e, o.x + (1 - a) * o.r * -4, -340 + a * 268 + kick * 5, { r: o.r, o: t > h - 190 ? 1 : 0 }); });
    });
  };

  /* ───── 감전 ───── */
  function bolt(g, x0, y0, x1, y1, seed, w, cs = ['rgba(90,150,255,.35)', '#ffe34a', '#fff']) {   // 들쭉날쭉한 번개 한 줄 (seed 가 같으면 같은 모양)
    const n = 7, p = [[x0, y0]]; for (let i = 1; i < n; i++) { const q = Math.sin(seed * 91.7 + i * 37.3) * 43758.5, f = (q - Math.floor(q) - .5) * 2; p.push([Math.round((mix(x0, x1, i / n) + f * 15) / 2) * 2, Math.round((mix(y0, y1, i / n) + f * 4) / 2) * 2]); } p.push([x1, y1]);
    [[w + 8, cs[0]], [w + 3, cs[1]], [w, cs[2]]].forEach(([lw, c]) => { g.lineWidth = lw; g.strokeStyle = c; g.lineJoin = 'miter'; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); });
  }
  FX.shock = (S) => {
    const pp = S.pup(), sk = S.spr('skel', S.mid), cd = S.spr('cloud'), X = S.X, Y = S.Y, d = S.dir; sk.style.opacity = 0; pp.style.opacity = 1;
    const spk = (n) => S.burst(n, () => { const a = rnd(0, 6.28); return { x: Math.cos(a) * 44, y: Math.sin(a) * 44, vx: Math.cos(a) * rnd(80, 240), vy: Math.sin(a) * rnd(80, 240), drag: 3, s: pick([3, 4]), c: pick(['#ffe34a', '#fff', '#9ad0ff']), life: rnd(200, 420) }; });
    const smoke = () => S.p({ x: rnd(-26, 26), y: -40, vx: rnd(-8, 8), vy: rnd(-50, -28), s: pick([4, 6]), c: pick(['#6d686c', '#48434a', '#8a8488']), life: rnd(700, 1100) });
    const burnt = (k) => { pp.a.style.filter = `grayscale(${k.toFixed(2)}) brightness(${(1 - k * .74).toFixed(2)})`; };
    const zap = (g, t, x, w) => { const s = Math.floor(t / 70); bolt(g, X + x, Y - 88, X + x * .4, Y - 40, s, w); if (s % 2) bolt(g, X - 40, Y - 20, X + 40, Y + 24, s + 9, 2); else bolt(g, X + 40, Y - 26, X - 38, Y + 30, s + 5, 2); };
    if (!S.crush) {
      const A = 720, Z = 1720; S.at(60, () => snd('whum')); S.at(A, () => { snd('wzap', 1); S.shake(); S.pop('찌릿찌릿!', 0, 72, { big: 1, nb: 1, c: '#ffe34a' }); }); S.at(Z, () => { snd('wplop'); S.pop('푸쉬…', 0, -70, { fs: 22, c: '#cfc8ca' }); });
      const eyes = el('div', 'wf__eyes'); S.front.appendChild(eyes); eyes.style.opacity = 0;
      S.draw = (g, t) => { if (t > A && t < Z) zap(g, t, 6 * Math.sin(t / 60), 3); };
      S.done = () => { sk.remove(); T(pp, 0, 0); T(eyes, 0, -6); eyes.style.opacity = 1; S.leave([pp, eyes]); };
      return S.run(2850, (t) => {
        const on = t > A && t < Z; T(cd, Math.sin(t / 260) * 3 + (on ? rnd(-2, 2) : 0), K(t, [[0, -210], [380, -104, E.out]]), { o: seg(t, 0, 220) * (1 - seg(t, 1950, 2250)), sx: 1 + seg(t, 420, A) * .08 });
        const b = on && Math.floor((t - A) / 120) % 2 === 0; sk.style.opacity = b ? 1 : 0; const x = on ? rnd(-3, 3) : 0, y = on ? rnd(-3, 3) : 0; T(sk, x, y); T(pp, x + (t > 420 && t < A ? Math.sin(t / 13) * 1.4 : 0), y, { sx: on ? 1.04 : 1, sy: on ? 1.04 : 1 });
        burnt(seg(t, A + 200, Z)); if (on) spk(2); if (t > Z && t < Z + 700 && Math.random() < .5) smoke();
        T(eyes, 0, -6, { sy: t > Z + 480 && t < Z + 560 ? .15 : 1, o: t > Z + 220 ? 1 : 0 });
      });
    }
    const HIT = (i) => 520 + i * 260, B = HIT(4) + 460, bx = [0, -34, 30, -16, 22];
    S.at(40, () => snd('whum')); for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('wzap', 0); i ? S.pop('번쩍!', POPS[i][0] * 1.6, POPS[i][1], { rot: POPS[i][2], c: '#ffe34a' }) : S.pop('콰쾅!', 0, 76, { big: 1, c: '#ffe34a' }); S.shake(); spk(16); });
    S.draw = (g, t) => { for (let i = 0; i < 5; i++) if (t > HIT(i) && t < HIT(i) + 150) { const s = i * 3 + Math.floor((t - HIT(i)) / 75); bolt(g, X + bx[i] * 2.2, Y - 400, X + bx[i], Y - 36, s, 5 + i); } if (t > HIT(1) && t < B) zap(g, t, 0, 2); };
    const end = boom(S, B); S.at(B, () => { pp.remove(); sk.remove(); spk(60); });
    return S.run(end, (t) => {
      let lv = 0, hit = 0; for (let i = 0; i < 5; i++) { lv += t > HIT(i) ? 1 : 0; if (t > HIT(i) && t < HIT(i) + 130) hit = 1; } T(cd, lv ? rnd(-lv, lv) * .6 : 0, K(t, [[0, -210], [300, -104, E.out]]), { sx: 1 + lv * .07, sy: 1 + lv * .05, o: seg(t, 0, 200) * (1 - seg(t, B, B + 250)) });
      if (t >= B) return; const sw = seg(t, B - 220, B, E.in), a = lv ? 1 + lv * .5 : 0, x = rnd(-a, a), y = rnd(-a, a), sc = 1 + lv * .025 + sw * .15; sk.style.opacity = hit ? 1 : 0; T(sk, x, y, { sx: sc, sy: sc }); T(pp, x, y, { sx: sc, sy: sc }); burnt(cl(lv / 5)); if (lv) spk(1);
    });
  };

  /* ───── 어깨빵 ───── */
  FX.bump = (S) => {
    const d = S.dir, lo = S.pup(), me = S.pup(S.wv, S.front), X0 = S.WX, Y0 = S.WY + 6; S.wv.style.visibility = 'hidden'; me.a.style.boxShadow = '0 0 0 3px var(--lantern), 0 0 18px rgba(240,185,90,.8)';
    const back = () => { S.wv.style.visibility = ''; me.style.display = 'none'; }, EDGE = d < 0 ? innerWidth - S.X : S.X;   // EDGE: 바깥쪽 화면 끝까지의 거리
    const line = (x, y) => S.p({ x: x + d * rnd(40, 70), y: y + rnd(-36, 36), vx: d * rnd(40, 120), s: 3, c: pick(['#fff3c8', '#fff', '#f0b95a']), life: 220 });
    const hitFx = (x, n) => S.burst(n, () => ({ x, y: rnd(-30, 30), vx: -d * rnd(-60, 260), vy: rnd(-240, 60), g: 520, s: pick([4, 5]), c: pick(['#ffe27a', '#fff', '#ffb84a']), life: 460 }));
    if (!S.crush) {
      const C = 640, st = S.spr('star'), G = 1600, HM = 2050; st.style.opacity = 0;
      S.at(330, () => snd('whop')); S.at(C, () => { snd('wsquash'); S.shake(); S.pop('툭!', d * 40, -84, { big: 1 }); hitFx(d * 40, 18); }); S.at(C + 330, () => S.pop('으아아~', -d * 14, -88, { fs: 22, rot: 10 })); S.at(C + 620, () => { snd('wgem', 5); });
      [1200, 1360].forEach((q) => S.at(q, () => { snd('click'); S.pop('탁', d * 44, 4 + (q - 1200) / 8, { fs: 18 }); S.burst(5, () => ({ x: d * 30, y: rnd(-6, 20), vx: rnd(-50, 50), vy: rnd(-60, 0), g: 160, s: 3, c: '#c9b8a0', life: 420 })); })); S.at(HM, back); S.done = back;
      return S.run(2300, (t) => {
        let x = X0, y = Y0, r = 0, sx = 1.14, sy = 1.14;
        if (t < 330) { const k = seg(t, 0, 330, E.out); x = X0 + d * 22 * k; r = d * 9 * k; sx -= .1 * k; } else if (t < C) { const k = seg(t, 330, C, E.in); x = mix(X0 + d * 22, d * 84, k); y = mix(Y0, 0, k); r = -d * 15 * seg(t, 330, 430); sx = 1.2; line(x, y); }
        else if (t < G) { const q = t - C; x = d * 84 * Math.exp(-q / 170) + d * 10 * (1 - Math.exp(-q / 170)); y = 0; r = -d * 15 * Math.exp(-q / 140); sx = sy = 1.1; if (t > 1200 && t < 1500) r = Math.sin((t - 1200) / 160 * Math.PI) * 5; }
        else { const k = seg(t, G, HM, E.io); x = mix(d * 10, X0, k); y = mix(0, Y0, k) - Math.abs(Math.sin(k * Math.PI * 3)) * 12; sx = sy = 1.12; }
        T(me, x, y, { r, sx, sy });
        const q = (t - C) / 1000; if (q < 0) T(lo, t > 330 ? Math.sin(t / 14) * 1.5 : 0, 0); else T(lo, -d * (60 * Math.min(1, q * 3) + 130 * q), -330 * q + 90 * q * q, { r: -d * 900 * q, sx: Math.max(.08, 1 - q * 1.25), sy: Math.max(.08, 1 - q * 1.25), o: q > .74 ? 0 : 1 });   // 빙글빙글 날아가 작은 별이 돼요
        const w = seg(t, C + 700, C + 830, E.back) * (1 - seg(t, C + 900, C + 1100)); T(st, -d * Math.min(158, EDGE - 18), -160, { sx: w * 1.5, sy: w * 1.5, r: t / 4, o: w > 0 ? 1 : 0 });
      });
    }
    // 압살: 화면 끝 벽에 몰아넣고 쾅쾅
    const HIT = (i) => 560 + i * 260, U = HIT(4) + 90, B = U + 620, SQ = [.84, .68, .54, .42, .32], wx = -d * EDGE, ck = S.spr('crack'); T(ck, 0, 0, { o: 0 });
    S.at(230, () => snd('whop')); for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd(i ? 'pound' : 'wsquash', i); i ? S.pop('쾅!', POPS[i][0] * 1.4, POPS[i][1] - 8, { rot: POPS[i][2] }) : S.pop('툭!', 0, -96, { big: 1 }); S.shake(); hitFx(wx + d * 20, 10); S.burst(5 + i * 2, () => ({ x: wx + d * 6, y: rnd(-60, 60), vx: d * rnd(30, 170), vy: rnd(-120, 40), g: 560, s: pick([4, 6]), c: pick(['#8a6a52', '#5c463a', '#c9a98a']), life: 620 })); });
    const bx = wx + d * 40, end = boom(S, B, { x: bx }); S.at(U + 380, () => snd('whop')); S.at(B, () => lo.remove()); const R1 = B + 950; S.at(R1, back); S.done = back;
    return S.run(end, (t) => {
      let n = -1; for (let i = 0; i < 5; i++) if (t >= HIT(i)) n = i; const f = n < 0 ? 1 : mix(n ? SQ[n - 1] : 1, SQ[n], seg(t, HIT(n), HIT(n) + 50)), lx = n < 0 ? 0 : mix(n ? wx + d * 44 * SQ[n - 1] : 0, wx + d * 44 * f, seg(t, HIT(n), HIT(n) + 60)), tch = lx + d * (44 * f + 48);
      let x = X0, r = 0, sx = 1.14; if (t < 230) { x = X0 + d * 22 * seg(t, 0, 230, E.out); r = d * 9; } else if (n < 0) { x = mix(X0 + d * 22, d * 92, seg(t, 230, HIT(0), E.in)); r = -d * 14; line(x, 0); }
      else if (t < U) { const h = HIT(n), k = n < 4 ? seg(t, h + 50, h + 260) : 0; x = tch + d * 62 * Math.sin(k * Math.PI); r = -d * 14 * (1 - Math.sin(k * Math.PI) * 1.4); sx = 1.1 - .14 * (1 - seg(t, h, h + 90)); }
      else if (t < B) { const k = seg(t, U, U + 300, E.out), q = seg(t, B - 200, B, E.in); x = mix(mix(tch, X0 + d * 30, k), wx + d * 70, q); r = q ? -d * 20 : d * 12 * k + Math.sin(t / 15) * 2 * k; sx = q ? 1.35 : 1.14; if (q) { line(x, 0); line(x, 0); } }
      else { const k = seg(t, B + 420, R1, E.io); x = mix(wx + d * 92, X0, k); }
      T(me, x, mix(Y0, 0, cl((X0 - x) / X0 * 2)), { r, sx, sy: 1.14 });
      if (t < B) { T(lo, lx + (n >= 0 ? Math.sin(t / 10) * 1.2 : 0), 0, { sx: f, sy: 1 + (1 - f) * .22 }); lo.style.filter = n >= 0 ? `drop-shadow(0 0 ${(n + 1) * 3}px rgba(255,50,30,.95))` : ''; }
      T(ck, wx + d * (6 + n * 4), 0, { sx: (d < 0 ? 1 : -1) * (.7 + n * .14), sy: .7 + n * .16, o: n < 0 ? 0 : 1 - seg(t, B + 700, B + 1100) });
    });
  };

  /* ───── 축구공 슛 ───── */
  FX.soccer = (S) => {
    const d = S.dir, goal = S.spr('goal', S.back), net = S.spr('goal', S.back), bh = el('div', 'wf__l'); S.mid.appendChild(bh); const lo = S.pup(null, bh), skin = S.spr('ball', bh), me = S.pup(S.wv, S.front), X0 = S.WX, Y0 = S.WY + 6, GX = d * 74, GY = -128;
    S.wv.style.visibility = 'hidden'; me.a.style.boxShadow = '0 0 0 3px var(--lantern), 0 0 18px rgba(240,185,90,.8)'; const back = () => { S.wv.style.visibility = ''; me.style.display = 'none'; }; net.style.display = 'none';
    const ball = (k, x, y, rt, s = 1) => { lo.a.style.clipPath = k >= 1 ? 'circle(31%)' : `inset(${(k * 14).toFixed(1)}% round ${(k * 50).toFixed(1)}%)`; T(skin, 0, 0, { sx: k, sy: k, o: k > .05 ? 1 : 0 }); T(bh, x, y, { r: rt, sx: s, sy: s }); };
    const grass = (x) => S.burst(9, () => ({ x: x + rnd(-10, 10), y: 40, vx: rnd(-130, 130), vy: rnd(-190, -40), g: 560, s: 4, c: pick(['#5fbf4a', '#8adf6a', '#3a8a34']), life: 460 }));
    const conf = (n) => S.burst(n, () => ({ x: GX + rnd(-80, 80), y: GY - 40, vx: rnd(-110, 110), vy: rnd(-180, -20), g: 260, drag: .8, s: pick([4, 5]), c: pick(['#ff5a5a', '#ffe34a', '#5fbf4a', '#4aa8ff', '#ff9ad8', '#fff']), life: rnd(800, 1300) }));
    if (!S.crush) {
      const M = 330, J = 640, C = 960, N = C + 330, HM = 1650, F = N + 620;
      S.at(M, () => { snd('wplop', 1); S.pop('뿅', 0, -62, { fs: 24, c: '#fff36b' }); S.puffs(30, 34); }); S.at(260, () => snd('pound', 0)); S.at(C, () => { snd('wkick'); S.shake(); S.pop('슛!', d * 48, -52, { fs: 38, c: '#fff36b' }); grass(d * 40); }); S.at(N, () => { snd('wgoal'); S.pop('골~인!', GX, GY + 66, { big: 1, nb: 1 }); conf(46); }); S.at(HM, back); S.at(F + 330, () => snd('pound', 0));
      S.done = () => { back(); ball(1, 0, 6, -d * 14); S.leave(bh); };
      return S.run(2950, (t) => {
        const bu = seg(t, N, N + 90, E.out) * (1 - seg(t, N + 90, N + 420)); T(goal, GX, K(t, [[0, GY - 260], [260, GY, E.in], [310, GY - 6], [360, GY]]), { o: 1 - seg(t, 2450, 2750), sx: 1 + bu * .05, sy: 1 + bu * .07 });
        const k = seg(t, M, M + 160, E.back), b = t > M && t < C ? -Math.abs(Math.sin((t - M) / 200 * Math.PI / 1.05)) * 16 * (1 - seg(t, M, C)) : 0;
        if (t < C) ball(k, 0, b + 4 * k, t > M ? (t - M) * -d * .1 : 0); else if (t < N) { const q = seg(t, C, N), x = mix(0, GX, q) - d * 60 * Math.sin(q * Math.PI), y = mix(4, GY + 6, E.out(q)); ball(1, x, y, -d * -1080 * q, 1 - .38 * q); }
        else if (t < F) { const q = seg(t, N, N + 300, E.io); ball(1, GX, GY + 6 + 18 * q + Math.sin((t - N) / 60) * 3 * (1 - q), d * (1080 + 120 * q), .62); } else { const q = seg(t, F, F + 330, E.in), z = t - F - 330; ball(1, mix(GX, 0, seg(t, F, F + 330)), z < 0 ? mix(GY + 24, 6, q) : 6 - Math.abs(Math.sin(z / 95)) * 22 * Math.exp(-z / 150), d * (1200 - 1214 * E.out(cl((t - F) / 700))), mix(.62, 1, q)); }
        let x = X0, y = Y0, r = 0; if (t < J) { const w = seg(t, 380, J, E.out); x = X0 + d * 18 * w; r = d * 8 * w; } else if (t < C) { const q = seg(t, J, C, E.in); x = mix(X0 + d * 18, d * 78, q); y = mix(Y0, 0, q) - Math.abs(Math.sin(q * Math.PI * 2)) * 10; r = -d * mix(-8, 26, q); } else { const q = seg(t, C + 120, HM - 150, E.io); x = mix(d * 78, X0, q); y = mix(0, Y0, q) - (t > N ? Math.abs(Math.sin((t - N) / 180 * Math.PI)) * 14 * (1 - seg(t, HM - 150, HM)) : 0); r = -d * 26 * (1 - seg(t, C, C + 260, E.out)); }
        T(me, x, y, { r, sx: 1.14, sy: 1.14 });
      });
    }
    // 압살: 차면 벽에 맞고 돌아오고, 또 차고 → 마지막은 불꽃 슛
    const M = 200, HIT = (i) => 640 + i * 270, L = HIT(4), U = L + 270, Q = U + 460, B = Q + 230, EX = (d < 0 ? innerWidth - S.X : S.X) - 34, W4 = [[-d * EX, -40], [-d * EX * .5, 66], [-d * EX, 30], [-d * EX * .7, -96]], FT = [d * 8, 8], fl = flames(S, bh); T(fl, 0, 0, { o: 0 });
    S.at(M, () => { snd('wplop', 1); S.puffs(30, 34); }); for (let i = 0; i < 4; i++) { S.at(HIT(i), () => { snd('wkick'); i ? S.pop('뻥!', POPS[i][0] * 1.5, POPS[i][1] * .8, { rot: POPS[i][2] }) : S.pop('슛!', d * 40, -80, { big: 1 }); S.shake(); grass(d * 34); }); S.at(HIT(i) + 135, () => { snd('pound', i); S.burst(8, () => ({ x: W4[i][0], y: W4[i][1], vx: d * rnd(20, 220), vy: rnd(-140, 100), g: 420, s: 4, c: pick(['#fff', '#ffe27a']), life: 360 })); }); }
    S.at(L, () => { snd('wburn', .7); S.pop('불꽃 슛!', d * 20, -92, { big: 1, nb: 1, c: '#ff8a2a' }); }); S.at(Q, () => { snd('wkick'); S.shake(); grass(d * 34); });
    const end = boom(S, B, { x: GX, y: GY + 20 }); S.at(B, () => { bh.remove(); conf(60); }); const R1 = Q + 700; S.at(R1, back); S.done = back;
    return S.run(end, (t) => {
      const a = seg(t, B, B + 420); T(goal, GX, K(t, [[0, GY - 260], [190, GY, E.in], [230, GY - 6], [270, GY]]) - a * 60, { r: a * d * 24, sx: 1 + a * .2, sy: 1 + a * .2, o: 1 - a });
      if (t < B) { let i = -1; for (let j = 0; j < 4; j++) if (t >= HIT(j)) i = j; const red = cl((i + 1) / 4); skin.style.filter = red ? `drop-shadow(0 0 ${(red * 9).toFixed(0)}px rgba(255,60,30,.95))` : '';
        if (i < 0) ball(seg(t, M, M + 140, E.back), FT[0] * seg(t, M, M + 140), 8 - (t > M ? Math.abs(Math.sin((t - M) / 150)) * 12 * (1 - seg(t, M, HIT(0))) : 0), 0); else if (t < L) { const h = HIT(i), q = t - h < 135 ? seg(t, h, h + 135) : 1 - seg(t, h + 135, h + 270); ball(1, mix(FT[0], W4[i][0], q), mix(FT[1], W4[i][1], q), -d * t * 2.2, .92); }
        else if (t < Q) { const p = seg(t, L, U); ball(1, FT[0] + Math.sin(t / 11) * 2 * p, FT[1], 0, .92 + p * .1); } else { const q = seg(t, Q, B, E.out), x = mix(FT[0], GX, q); ball(1, x - d * 40 * Math.sin(q * Math.PI), mix(FT[1], GY + 20, q), 0, 1 - .3 * q); if (t > Q) S.burst(4, () => ({ x: x + rnd(-24, 24), y: mix(FT[1], GY + 20, q) + 20 + rnd(-10, 20), vy: rnd(20, 90), vx: rnd(-30, 30), s: pick([4, 6]), c: pick(['#ffb52e', '#ff7a1e', '#ffe66a']), life: 360 })); }
        const on = seg(t, L, L + 160, E.back); fl.at(t, 0, 46, .98, on * 1.05, on > .02 ? .8 : 0); }
      let x = X0, r = 0, y = Y0; const KX = d * 92; if (t < HIT(0)) { const q = seg(t, 330, HIT(0), E.in); x = mix(X0, KX, q); r = -d * 20 * q; } else if (t < L) { let i = 0; for (let j = 0; j < 4; j++) if (t >= HIT(j)) i = j; const q = seg(t, HIT(i), HIT(i) + 270), w = Math.sin(q * Math.PI); x = KX + d * 16 * w; r = -d * (20 - 34 * w); y = 0; }
      else if (t < Q) { const w = seg(t, L, U, E.out), q = seg(t, Q - 170, Q, E.in); x = mix(mix(KX, X0 + d * 20, w), KX, q); r = -d * (20 - 32 * w) - d * 34 * q; y = Math.sin(t / 14) * 2 * w; } else { const q = seg(t, Q + 150, R1, E.io); x = mix(KX, X0, q); r = -d * 24 * (1 - seg(t, Q, Q + 200)); y = -Math.abs(Math.sin(q * Math.PI * 2)) * 14; }
      T(me, x, y, { r, sx: 1.14, sy: 1.14 });
    });
  };

  /* ───── 냥펀치 ───── */
  FX.paw = (S) => {
    const d = S.dir, lo = S.pup(), pad = S.spr('pawpad', S.back), paw = S.spr('paw'); T(pad, 0, 0, { o: 0 });
    const P = (x, y, r = 0, s = .82) => T(paw, x, y - 90 * s, { r, sx: s, sy: s });   // (x, y) = 발끝 자리
    const fur = (x, y, n) => S.burst(n, () => ({ x, y, vx: rnd(-170, 170), vy: rnd(-170, 40), g: 260, drag: 1.5, s: pick([3, 4]), c: pick(['#fff', '#ffd9a0', '#f5b060']), life: 520 }));
    if (!S.crush) {   // 책상 위 컵 밀듯이 톡, 톡, 톡… 그러다 휙
      const TP = [560, 860, 1160], G = 1560, sh = [0, 9, 20, 32], EDGE = d < 0 ? innerWidth - S.X : S.X, OUT = Math.min(EDGE - 40, 74);
      TP.forEach((q, i) => S.at(q, () => { snd('wpaw', i); S.pop('톡', d * 48, -44 - i * 6, { fs: 20, rot: d * 8 }); })); S.at(G - 60, () => snd('wmeow')); S.at(G + 60, () => { snd('wpaw', 5); S.shake(); S.pop('냥!', d * 30, -96, { big: 1, c: '#ffb0c0' }); fur(d * 30, 0, 14); }); S.at(G + 300, () => snd('wfall')); S.at(G + 1000, () => { snd('wshat'); S.pop('쨍그랑', -d * 40, 118, { fs: 20 }); });
      S.done = () => { T(pad, 0, 4); pad.style.opacity = .95; S.leave(pad); };
      return S.run(3150, (t) => {
        let n = 0; TP.forEach((q) => { n += seg(t, q, q + 90, E.out); }); const i = Math.min(2, Math.floor(n)), x0 = -d * mix(sh[i], sh[i + 1], n - i);
        let px = d * 78, py = 34 + K(t, [[0, -330], [330, 6, E.out], [430, 0]]), r = 0;
        TP.forEach((q, j) => { const k = Math.sin(seg(t, q - 90, q + 170) * Math.PI); if (k > 0) { px = mix(d * 78, d * 62 - d * sh[j + 1], k); r = d * 7 * k; } });
        if (t > 1290 && t < G) { const k = seg(t, 1290, G - 90, E.out); px = d * (78 + 26 * k); py -= 26 * k; r = -d * 16 * k; } else if (t >= G) { const k = seg(t, G, G + 110, E.in), b = seg(t, G + 260, G + 620, E.io); px = mix(mix(d * 104, -d * 26, k), d * 44, b); py = mix(mix(8, 34, k), 26, b) - 400 * seg(t, 2500, 2850, E.in); r = mix(-d * 16, d * 26, k) * (1 - b) + (b === 1 ? Math.sin(t / 110) * 3 : 0); }
        P(px, py, r);
        const q = (t - G - 70) / 1000; if (q < 0) { let w = 0; TP.forEach((z) => { if (t > z) w = -d * 13 * Math.exp(-(t - z) / 130) * Math.cos((t - z) / 38); }); T(lo, x0, 0, { r: w }); }
        else { const e = seg(q, 0, .3, E.out); T(lo, -d * mix(32, OUT, e), q < .3 ? 0 : 1500 * (q - .3) * (q - .3), { r: -d * (24 * Math.sin(Math.min(q, .3) * 30) * (q < .3 ? 1 : 0) + (q > .3 ? 420 * (q - .3) : 0)), o: q > 1.05 ? 0 : 1 }); }
        T(pad, 0, 4, { o: seg(t, 2500, 2700) * .95 });
      });
    }
    // 압살: 왼발 오른발 냥냥펀치 → 커다란 앞발로 꾹
    const pw2 = S.spr('paw'), HIT = (i) => 500 + i * 210, U = HIT(5) + 60, B = U + 760, mk = [[-20, -18, -16], [22, -12, 14], [-8, 20, -6], [20, 22, 20], [-24, 12, -24], [4, -6, 4]].map(([x, y, r]) => { const m = S.spr('pawpad', lo); m.style.position = 'absolute'; m.style.left = m.style.top = '44px'; m.style.zIndex = 3; T(m, x, y, { r, sx: .5, sy: .5, o: 0 }); return [m, x, y, r]; });
    for (let i = 0; i < 6; i++) S.at(HIT(i), () => { snd('pound', i); if (i % 2 === 0) snd('wmeow', 1); i ? S.pop('냥!', POPS[i % 5][0] * 1.7, POPS[i % 5][1] - 6, { rot: POPS[i % 5][2], c: '#ffb0c0' }) : S.pop('냥냥펀치!', 0, -92, { big: 1, nb: 1, c: '#ffb0c0' }); S.shake(); fur((i % 2 ? -d : d) * 30, -8, 10); mk[i][0].style.opacity = 1; });
    S.at(U + 100, () => snd('wmeow')); const end = boom(S, B); S.at(B, () => { lo.remove(); S.puffs(44, 80); fur(0, 0, 40); });
    return S.run(end, (t) => {
      let n = -1; for (let i = 0; i < 6; i++) if (t >= HIT(i)) n = i; const y0 = K(t, [[0, -330], [320, 0, E.out]]);
      [paw, pw2].forEach((e, j) => { const s = j ? -d : d; let k = 0; for (let i = j; i < 6; i += 2) k = Math.max(k, t < HIT(i) ? seg(t, HIT(i) - 90, HIT(i), E.in) : 1 - seg(t, HIT(i) + 40, HIT(i) + 230, E.out)); const up = seg(t, U, U + 260, E.in), z = .74; e.style.display = j && t > U + 300 ? 'none' : ''; if (j === 0 && t > U + 300) return; T(e, s * mix(92, 34, k), y0 - 380 * up + mix(-24, 18, k) - 90 * z, { r: s * mix(-16, 20, k), sx: z, sy: z }); });
      if (t > U + 300) { const q = seg(t, B - 210, B, E.in), o = seg(t, B + 420, B + 760, E.in); P(0, mix(-420, 62, q) - 640 * o, 0, 2.1); }
      if (t < B) { const h = n < 0 ? 0 : Math.exp(-(t - HIT(n)) / 90), s = n % 2 ? -d : d, w = t > U ? Math.sin(t / 12) * 2 : 0; T(lo, -s * 17 * h + w, 6 * h, { r: -s * 15 * h, sx: 1 + .12 * h, sy: 1 - .16 * h }); lo.style.filter = n >= 0 ? `drop-shadow(0 0 ${(n + 1) * 2.6}px rgba(255,50,30,.95))` : ''; }
    });
  };

  /* ───── 타일 운석 ───── */
  const TC = { 128: ['#edcf72', '#fff'], 256: ['#edcc61', '#fff'], 512: ['#f2a65a', '#fff'], 1024: ['#f27a4a', '#fff'], 2048: ['#edc22e', '#fff'] };
  FX.meteor = (S) => {
    const d = S.dir, lo = S.pup(null, S.back), sh = el('div'); lo.style.transformOrigin = '50% 100%'; sh.style.cssText = 'width:110px;height:18px;margin:-9px 0 0 -55px;border-radius:50%;background:rgba(0,0,0,.6)'; S.back.insertBefore(sh, lo);
    const tile = (n, w) => { const b = el('div', 'wf__l'), e = el('div', 'wf__tile', String(n)); e.style.cssText = `width:${w}px;height:${w}px;margin:${-w / 2}px 0 0 ${-w / 2}px;line-height:${w - 6}px;font-size:${Math.round(w * (n > 999 ? .31 : .38))}px;background:${TC[n][0]};color:${TC[n][1]}`; b.appendChild(e); S.mid.appendChild(b); return b; };
    const trail = (x, y, w, n) => S.burst(n, () => ({ x: x + rnd(-w, w) * .45, y: y + rnd(-w, w) * .4, vx: d * rnd(10, 90), vy: rnd(-190, -50), s: pick([4, 6, 8]), c: pick(['#ffb52e', '#ff7a1e', '#ffe66a', '#e8433c', '#8a8488']), life: rnd(260, 620) }));
    const rock = (x, n, v = 1) => S.burst(n, () => ({ x: x + rnd(-40, 40), y: 38, vx: rnd(-240, 240) * v, vy: rnd(-330, -60) * v, g: 760, s: pick([4, 6]), c: pick(['#8a6a52', '#5c463a', '#c9a98a', '#ffb52e']), life: rnd(500, 800) }));
    const fly = (k, tx, ty, r) => [tx + d * r * (1 - k), ty - 430 * (1 - k)];
    if (!S.crush) {
      const A = 420, C = 1080, big = tile(2048, 92), F = .18, TY = 44 - 88 * F - 44; S.at(A - 180, () => { snd('wfall'); S.pop('어…?', -d * 34, -70, { fs: 20 }); });
      S.at(C, () => { snd('boom'); S.shake(true); S.flash('rgba(255,190,90,.75)', 260); S.pop('쿠웅!', 0, -112, { big: 1, c: '#ffe34a' }); rock(0, 34); S.puffs(40, 64); S.puffs(40, 36); }); S.at(C + 1080, () => { snd('wgem', 5); S.pop('2048!', 0, -96, { fs: 22, c: '#fff36b' }); });
      S.done = () => { T(big, 0, TY, { r: -d * 7 }); T(lo, 0, 0, { sx: 1.3, sy: F }); S.leave([lo, big]); };
      return S.run(2900, (t) => {
        const k = seg(t, A, C, E.in), [x, y] = fly(k, 0, TY, 150); if (t > A && t < C) trail(x, y, 92, 7);
        if (t < C) T(big, x, y, { r: d * 30 * (1 - k), o: t > A ? 1 : 0 }); else { const q = t - C; T(big, 0, TY - Math.abs(Math.sin(q / 105)) * 26 * Math.exp(-q / 170), { r: -d * 7 * E.out(cl(q / 260)) + Math.sin(q / 40) * 4 * Math.exp(-q / 220) }); if (q < 900 && Math.random() < .35) S.p({ x: rnd(-44, 44), y: rnd(-60, 20), vy: rnd(-60, -30), vx: rnd(-8, 8), s: pick([4, 6]), c: pick(['#6d686c', '#8a8488', '#48434a']), life: rnd(600, 1000) }); }
        T(lo, t < C ? Math.sin(t / 13) * 2.2 * seg(t, A - 200, A) : 0, 0, { sx: t < C ? 1 : 1.3, sy: t < C ? 1 : F }); T(sh, 0, 46, { sx: K(t, [[A - 200, .3], [C, 1.25, E.in]]), o: seg(t, A - 200, A) * .9 * (1 - seg(t, 2500, 2850)) });
      });
    }
    // 압살: 128 → 2048 타일이 차례로 쏟아지고, 마지막은 화면만 한 2048
    const NS = [128, 256, 512, 1024], HIT = (i) => 620 + i * 260, B = HIT(3) + 1000, TX = [-20, 18, -8, 6], SQ = [.82, .66, .5, .38], ts = NS.map((n, i) => tile(n, 50 + i * 7)), big = tile(2048, 210);
    S.at(100, () => snd('wfall')); S.at(B - 720, () => { snd('wfall'); S.pop('2048…!', 0, -120, { fs: 26, c: '#fff36b' }); }); NS.forEach((n, i) => S.at(HIT(i), () => { snd('pound', i); S.pop(n + '!', POPS[i][0] * 1.6, POPS[i][1] - 6, { rot: POPS[i][2], c: TC[n][0], fs: 24 + i * 2 }); S.shake(); rock(TX[i], 12 + i * 3); S.puffs(38, 50); }));
    const end = boom(S, B, { noShard: 1 }); S.at(B, () => { lo.remove(); rock(0, 90, 1.7); S.puffs(44, 100); S.puffs(44, 60); });
    return S.run(end, (t) => {
      let n = -1; for (let i = 0; i < 4; i++) if (t >= HIT(i)) n = i; const f = n < 0 ? 1 : mix(n ? SQ[n - 1] : 1, SQ[n], seg(t, HIT(n), HIT(n) + 50));
      ts.forEach((e, i) => { const h = HIT(i), k = seg(t, h - 330, h, E.in), top = 44 - 88 * SQ[i] - (25 + i * 3.5), s = i % 2 ? 1 : -1; if (t < h) { const [x, y] = fly(k, TX[i], top, 130 * (i % 2 ? .3 : 1)); T(e, x, y, { r: t / 3 * s, o: t > h - 330 ? 1 : 0 }); if (t > h - 330) trail(x, y, 50 + i * 7, 3); } else { const q = (t - h) / 1000; T(e, TX[i] + s * 230 * q, top - 420 * q + 900 * q * q, { r: h / 3 * s + s * 700 * q, o: q > .9 ? 0 : 1 }); } });
      const k = seg(t, B - 460, B, E.in); if (t < B) { const x = d * 70 * (1 - k), y = mix(-560, -40, k); T(big, x, y, { r: d * 14 * (1 - k), o: t > B - 460 ? 1 : 0 }); if (t > B - 460) trail(x, y, 210, 12); } else { const q = (t - B) / 1000; T(big, 0, -40 - 6 * Math.sin(q * 40) * Math.exp(-q * 9), { sx: 1 + q * .5, sy: 1 + q * .5, o: 1 - seg(q, .06, .34) }); }
      if (t < B) { T(lo, Math.sin(t / 11) * (1 + n), 0, { sx: 1 + (1 - f) * .4, sy: f }); lo.style.filter = n >= 0 ? `drop-shadow(0 0 ${(n + 1) * 3.5}px rgba(255,50,30,.95))` : ''; }
      T(sh, 0, 46, { sx: 1 + 1.6 * seg(t, B - 700, B), sy: 1 + seg(t, B - 700, B), o: seg(t, 200, 500) * (t < B ? 1 : 0) });
    });
  };

  /* ───── 로켓 발사 ───── */
  FX.rocket = (S) => {
    const d = S.dir, R = el('div', 'wf__l'); S.mid.appendChild(R); const fw = el('div', 'wf__l', ''), pp = S.pup(null, R), rk = S.spr('rocket', R); R.insertBefore(fw, pp); const f1 = flames(S, fw), f2 = flames(S, fw); T(rk, 0, 7); pp.a.style.clipPath = 'none';
    const put = (x, y, r, s, t, p) => { T(R, x, y, { r, sx: s, sy: s }); T(fw, 0, 98, { r: 180 }); const o = p > .02 ? 1 : 0; f1.at(t, 0, 0, .5, p * (1 + .1 * Math.sin(t / 30)), o); f2.at(t, 0, 0, .28, p * .62, o, 4); };
    const inside = (k) => { const s = mix(1, .66, k); T(pp, 0, 0, { sx: s, sy: s }); pp.a.style.clipPath = k > .5 ? 'circle(46%)' : ''; };
    const smoke = (x, y, n, v = 1) => S.burst(n, () => ({ x: x + rnd(-16, 16), y: y + rnd(-6, 6), vx: rnd(-190, 190) * v, vy: rnd(-26, 14), drag: 1.8, s: pick([6, 8, 10]), c: pick(['#fff', '#e4dcd8', '#c9bfbb', '#a59c9a']), life: rnd(500, 1000) }));
    const jet = (x, y, r) => { const a = r * Math.PI / 180; S.burst(4, () => ({ x: x - Math.sin(a) * 92 + rnd(-10, 10), y: y + Math.cos(a) * 92 + rnd(-10, 10), vx: -Math.sin(a) * 120 + rnd(-30, 30), vy: Math.cos(a) * 120 + rnd(-30, 30), drag: 2, s: pick([5, 6, 8]), c: pick(['#ffb52e', '#ff7a1e', '#e4dcd8', '#a59c9a']), life: rnd(300, 620) })); };
    if (!S.crush) {
      const D = 330, L = 1500; S.at(D, () => { snd('wplop'); S.pop('쏙', d * 46, -74, { fs: 20 }); S.puffs(98, 40); }); ['3', '2', '1'].forEach((n, i) => S.at(600 + i * 280, () => { snd('wbeep'); S.pop(n, d * 58, -30, { fs: 34, c: '#fff36b' }); }));
      S.at(L - 60, () => { snd('wlaunch', 1.5); S.shake(); S.pop('발사!', 0, -112, { big: 1, c: '#ff8a2a' }); }); const st = S.spr('star'); st.style.opacity = 0; S.at(L + 1180, () => snd('wgem', 5));
      return S.run(3150, (t) => {
        inside(seg(t, 180, D)); T(rk, 0, 7 + K(t, [[0, -430], [D, 0, E.in], [D + 60, -8], [D + 130, 0]])); const v = (t - L) / 1000, p = seg(t, L - 260, L, E.back) * (1 + seg(t, L, L + 400) * .5), sk = t > L - 260 && v < .6 ? 2 : 0;
        put(sk ? rnd(-sk, sk) : 0, v > 0 ? -420 * v * v * (1 + v) : 0, v > 0 ? Math.sin(v * 5) * 5 : 0, 1, t, p); if (t > L - 260 && v < .42) smoke(0, 100, 4);
        const w = seg(t, L + 1150, L + 1270, E.back) * (1 - seg(t, L + 1380, L + 1580)), sy = -Math.min(210, S.Y - 40); T(st, d * 30, sy, { sx: w * 1.6, sy: w * 1.6, r: t / 4, o: w > 0 ? 1 : 0 });
      });
    }
    // 압살: 고장 난 로켓이 화면 사방에 부딪히다가 달에 쾅
    const D = 220, L = 640, HIT = (i) => 940 + i * 270, xl = -S.X + 42, xr = innerWidth - S.X - 42, yt = -Math.min(230, S.Y - 40), W5 = [[xr, -90], [xl, 20], [xr * .4 + xl * .6, 140], [xr, 40], [xl, -110]], Q = HIT(4) + 260, B = Q + 330, MX = 0, MY = Math.max(yt + 50, -150), moon = S.spr('moon', S.back); T(moon, MX, MY, { o: 0 });
    S.at(D, () => { snd('wplop'); S.puffs(98, 40); }); S.at(L - 60, () => { snd('wlaunch', .8); S.pop('발사!', 0, -112, { big: 1, c: '#ff8a2a' }); S.shake(); }); for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('pound', i); S.shake(); const [x, y] = W5[i]; S.pop('쾅!', cl(x, xl + 20, xr - 20), y - 40, { rot: POPS[i][2], c: '#ffb52e' }); S.burst(16, () => ({ x, y, vx: rnd(-240, 240), vy: rnd(-240, 160), g: 460, s: pick([4, 6]), c: pick(['#ffe27a', '#fff', '#e8433c', '#aebfd6']), life: 480 })); }); S.at(Q - 40, () => { snd('wlaunch', .5); });
    const end = boom(S, B, { x: MX, y: MY }); S.at(B, () => { R.remove(); S.burst(90, () => { const a = rnd(0, 6.28), v = rnd(60, 460); return { x: MX + Math.cos(a) * 40, y: MY + Math.sin(a) * 40, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, g: 520, s: pick([6, 8, 10]), c: pick(['#f2eedc', '#cfc9b4', '#b8b29c', '#d8d4c4']), life: rnd(600, 1200) }; }); });
    return S.run(end, (t) => {
      const mo = seg(t, HIT(3), HIT(4) + 100), a = seg(t, B, B + 160); T(moon, MX, MY + 40 * (1 - E.out(mo)), { o: mo * (1 - a), sx: 1.15 + a * .4, sy: 1.15 + a * .4, r: Math.sin(t / 300) * 6 }); if (t >= B) return;
      inside(seg(t, 90, D)); T(rk, 0, 7 + K(t, [[0, -430], [D, 0, E.in], [D + 50, -7], [D + 110, 0]]));
      const pt = [[0, 0], ...W5], ti = [L, ...[0, 1, 2, 3, 4].map(HIT)]; let x = 0, y = 0, r = 0, s = 1; const p = seg(t, L - 220, L, E.back);
      if (t < L) { x = p ? rnd(-2, 2) : 0; if (p) smoke(0, 100, 3); } else if (t < HIT(4)) { let i = 0; for (let j = 0; j < 5; j++) if (t >= ti[j]) i = j; const k = seg(t, ti[i], ti[i + 1], i ? E.lin : E.in), a = pt[i], b = pt[i + 1]; x = mix(a[0], b[0], k); y = mix(a[1], b[1], k); r = Math.atan2(b[0] - a[0], a[1] - b[1]) * 180 / Math.PI; s = mix(1, .62, seg(t, L, HIT(0))); }
      else { const a = W5[4], c = [MX, MY + 150], k = seg(t, HIT(4), Q, E.out), q = seg(t, Q, B, E.in); x = mix(a[0], c[0], k); y = mix(mix(a[1], c[1], k), MY + 34, q); r = mix(-90, 0, k) + 360 * k; s = .62; }
      put(x, y, r, s, t, p); if (t > L) jet(x, y, r);
    });
  };

  /* ───── 변기 물 내리기 ───── */
  FX.flush = (S) => {
    const d = S.dir, M = el('div', 'wf__l'); S.mid.appendChild(M); const bk = S.spr('wc-back', M), bowl = el('div', 'wf__bowl'), fr = S.spr('wc-front', M), CY = 18, OY = 26, X = S.X, Y = S.Y; M.insertBefore(bowl, fr); const pp = S.pup(null, bowl); T(bowl, 0, CY);
    const drops = (n, v = 1) => S.burst(n, () => ({ x: rnd(-40, 40), y: OY + CY - 4, vx: rnd(-110, 110) * v, vy: rnd(-240, -70) * v, g: 620, s: pick([4, 5]), c: pick(['#6fc8f0', '#a8e4fb', '#fff', '#4aa8d8']), life: rnd(420, 800) }));
    let sw = 0, sm = 1, sy = 0; S.draw = (g, t) => { if (sw < .02) return; for (let i = 0; i < 9; i++) { const f = i / 9, a0 = -d * t / (90 - 34 * sw) + i * 2.2; g.lineWidth = 3; g.globalAlpha = sw * (.45 + .5 * f); g.strokeStyle = i % 2 ? '#fff' : '#3f9fd0'; g.beginPath(); g.ellipse(X, Y + OY * sm + CY * sm + sy, 48 * (1 - f * .8) * sm, 14 * (1 - f * .8) * sm, 0, a0, a0 + 1.5); g.stroke(); } };
    const hop = (t, a, b) => { const k = seg(t, a, b); return [-150 * 4 * k * (1 - k) * .55, mix(1, .6, k), -d * 360 * E.io(k)]; };
    const rise = (t, a) => 230 * (1 - seg(t, 0, a, E.out)) - 7 * Math.sin(seg(t, a, a + 130) * Math.PI);
    if (!S.crush) {
      const J = 400, C = 800, F = 1120, Z = 2250; S.at(J, () => snd('whop')); S.at(C, () => { snd('wplop'); S.pop('퐁당', d * 58, -40, { fs: 22 }); drops(16); }); S.at(F, () => { snd('wflush', 1.5); S.shake(); S.pop('쏴아아!', 0, -104, { big: 1, nb: 1, c: '#a8e4fb' }); }); S.at(F + 480, () => S.pop('빙글', -d * 62, -4, { fs: 20, rot: -8 })); S.at(F + 760, () => S.pop('빙글', d * 62, 6, { fs: 20, rot: 8 })); S.at(Z, () => { snd('wplop', 1); S.pop('꼬르륵', 0, -40, { fs: 22 }); drops(8, .6); });
      S.done = () => { bowl.style.display = 'none'; T(M, 0, -6, { sx: .66, sy: .66 }); S.leave(M); };
      return S.run(3050, (t) => {
        const y = rise(t, 330), sh = t > F && t < Z ? rnd(-1.4, 1.4) : 0, en = seg(t, Z + 250, Z + 600, E.io); sm = 1 - .34 * en; T(M, sh, OY * (1 - en) - 6 * en + y, { sx: sm, sy: sm }); const u = OY + y;
        if (t < J) { const c = Math.sin(seg(t, 200, J) * Math.PI); T(pp, 0, -CY - u, { sy: 1 - .16 * c, sx: 1 + .1 * c }); } else if (t < C) { const [h, s, r] = hop(t, J, C); T(pp, 0, mix(-CY - OY, 2, seg(t, J, C)) + h, { sx: s, sy: s, r }); }
        else if (t < F) { T(pp, 0, 2 + 12 * Math.exp(-(t - C) / 200) * Math.sin((t - C) / 60), { sx: .6, sy: .6, r: Math.sin(t / 120) * 6 }); } else { const k = seg(t, F, Z), a = -d * (k * k * 17 + k * 6), rr = 32 * Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (1 - k * k); T(pp, Math.cos(a - Math.PI / 2) * rr, Math.sin(a - Math.PI / 2) * rr * .3 + 4 + 34 * E.in3(k), { sx: mix(.6, .16, k * k), sy: mix(.6, .16, k * k), r: a * 57, o: k >= 1 ? 0 : 1 }); if (k < .9 && Math.random() < .4) drops(1, .6); }
        sw = seg(t, F, F + 250) * (1 - seg(t, Z, Z + 350));
      });
    }
    // 압살: 막혔다! 내려도 내려도 안 내려가고 → 물이 차올라 변기째 폭발
    const J = 240, C = 560, HIT = (i) => 780 + i * 260, B = HIT(4) + 640; S.at(J, () => snd('whop')); S.at(C, () => { snd('wplop'); drops(14); });
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('wflush', .3); snd('pound', i); i ? S.pop(i === 4 ? '막혔다!!' : '쏴아!', i === 4 ? 0 : POPS[i][0] * 1.7, i === 4 ? -116 : POPS[i][1], { rot: i === 4 ? -5 : POPS[i][2], c: i === 4 ? '#ff7a5a' : '#a8e4fb', fs: 24 + i * 2 }) : S.pop('쏴아아!', 0, -108, { big: 1, nb: 1, c: '#a8e4fb' }); S.shake(); drops(10 + i * 7, 1 + i * .18); });
    S.at(HIT(4) + 150, () => snd('whum')); const end = boom(S, B); S.at(B, () => { M.remove(); snd('wflush', .8); S.burst(170, () => ({ x: rnd(-26, 26), y: rnd(-10, 40), vx: rnd(-230, 230), vy: rnd(-760, -160), g: 900, s: pick([5, 6, 8, 10]), c: pick(['#6fc8f0', '#a8e4fb', '#fff', '#4aa8d8']), life: rnd(900, 1500) })); S.burst(44, () => ({ x: rnd(-50, 50), y: rnd(-50, 50), vx: rnd(-420, 420), vy: rnd(-460, 60), g: 800, s: pick([8, 10, 12]), c: pick(['#fff', '#eaf1f7', '#c4d2e0', '#93a5ba']), life: rnd(700, 1200) })); });
    return S.run(end, (t) => {
      if (t >= B) { sw = 0; return; } let n = -1; for (let i = 0; i < 5; i++) if (t >= HIT(i)) n = i; const y = rise(t, 210), e = seg(t, B - 330, B, E.in), am = (n + 1) * .7 + e * 4, ax = rnd(-am, am), u = OY + y; sm = 1 + (n + 1) * .025 + e * .28; T(M, ax, u * sm + rnd(-am, am) * .5, { sx: sm * (1 + Math.sin(t / 26) * .02 * (n + 1)), sy: sm });
      if (t < J) T(pp, 0, -CY - u); else if (t < C) { const [h, s, r] = hop(t, J, C); T(pp, 0, mix(-CY - OY, 2, seg(t, J, C)) + h, { sx: s, sy: s, r }); } else { const h = n < 0 ? 1 : seg(t, HIT(n), HIT(n) + 250), dn = Math.sin(h * Math.PI) * 26; T(pp, 0, 2 + dn - (n + 1) * 2 - e * 8, { sx: .6 + e * .1, sy: .6 + e * .1, r: -d * (n < 0 ? 0 : (n + E.io(h)) * 360) }); pp.style.filter = n >= 0 ? `drop-shadow(0 0 ${(n + 1) * 2.5}px rgba(255,50,30,.95))` : ''; }
      sw = n < 0 ? 0 : .7 + .06 * n; if (n > 1 && Math.random() < .3 + n * .15) drops(2, .8);
    });
  };

  /* ───── UFO 납치 ───── */
  FX.ufo = (S) => {
    const d = S.dir, beam = el('div', 'wf__beam'), pp = S.pup(), uf = S.spr('ufo'), UY = -128; S.back.appendChild(beam); beam.style.opacity = 0;
    const lit = (x, y, k, t, h = 178) => { T(beam, x, y + 24, { sx: k, sy: h / 178, o: k > .02 ? .62 + .18 * Math.sin(t / 45) : 0 }); if (k > .5 && Math.random() < .5) S.p({ x: x + rnd(-44, 44), y: y + h, vy: rnd(-190, -90), s: pick([3, 4]), c: pick(['#d8ff8a', '#fff', '#8ff0a0']), life: 620 }); };
    const wob = (t) => Math.sin(t / 150) * 4;
    if (!S.crush) {
      const A = 620, L = 900, Z = 1880, G = 2130; S.at(60, () => snd('wufo', 1.1)); S.at(A, () => { snd('wgem', 3); S.pop('지잉', d * 62, -60, { fs: 20, c: '#d8ff8a' }); }); S.at(L, () => { snd('wufo', 1); S.pop('둥실~', -d * 60, 20, { fs: 24, c: '#d8ff8a' }); }); S.at(L + 420, () => S.pop('어어어?!', d * 66, 14, { fs: 20 })); S.at(Z, () => { snd('wplop', 1); S.pop('납치 완료!', d * 46, -40, { big: 1, nb: 1, c: '#d8ff8a' }); }); S.at(G + 130, () => { snd('wsuck'); S.burst(16, (i) => ({ x: d * 20 + -d * i * 9, y: UY - i * 3, s: 4, c: pick(['#fff', '#8ff0f4', '#d8ff8a']), life: 300 + i * 18 })); });
      const st = S.spr('star'); st.style.opacity = 0; S.at(G + 420, () => snd('wgem', 5));
      return S.run(3000, (t) => {
        const q = seg(t, G, G + 280, E.in3), w = seg(t, G, G + 150, E.out), bx = d * 24 * w * (1 - q), x = K(t, [[0, d * 260], [560, 0, E.out3]]) + wob(t) * (1 - w) + bx - d * 330 * q, y = UY + K(t, [[0, -120], [560, 0, E.out]]) + Math.sin(t / 210) * 5 - 170 * q, g = t > Z ? Math.exp(-(t - Z) / 110) * Math.cos((t - Z) / 34) * .16 : 0;
        T(uf, x, y, { r: K(t, [[0, d * 16], [600, 0, E.out]]) + d * 14 * w * (1 - q) - d * 24 * q, sx: (1 + g) * (1 - .6 * q), sy: (1 - g) * (1 - .6 * q) });
        lit(x, y, seg(t, A, A + 160, E.back) * (1 - seg(t, Z, Z + 140)), t); const k = seg(t, L, Z, E.io), s = mix(1, .2, E.in(k)), fl = seg(t, L, L + 200);
        T(pp, x * E.in(k) + Math.sin(t / 130) * 9 * fl * (1 - k), mix(0, UY + 22, k), { sx: s, sy: s, r: Math.sin(t / 170) * 16 * fl + d * 200 * E.in(k), o: t > Z ? 0 : 1 }); if (t > A && t < Z) pp.style.filter = 'brightness(1.12) sepia(.25) hue-rotate(38deg)';
        const v = seg(t, G + 400, G + 500, E.back) * (1 - seg(t, G + 590, G + 760)); T(st, -d * Math.min(150, (d < 0 ? innerWidth - S.X : S.X) - 20), Math.max(-250, 24 - S.Y), { sx: v * 1.5, sy: v * 1.5, r: t / 4, o: v > 0 ? 1 : 0 });
      });
    }
    // 압살: 들었다 놨다 들었다 놨다 → 레이저 충전 → 발사
    const HIT = (i) => 860 + i * 290, U = HIT(4) + 60, B = U + 800, X = S.X, Y = S.Y; let bx = 0, by = UY;
    S.at(40, () => snd('wufo', .8)); S.at(520, () => S.pop('둥실~', -d * 60, 20, { fs: 24, c: '#d8ff8a' })); for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd(i ? 'pound' : 'wsquash', i); i ? S.pop('쿵!', POPS[i][0] * 1.7, POPS[i][1] * .8 + 14, { rot: POPS[i][2] }) : S.pop('쿵!', 0, 84, { big: 1 }); S.shake(); S.puffs(42, 48); });
    S.at(U + 60, () => { snd('wufo', .7); S.pop('충전 중…', d * 84, -84, { fs: 22, c: '#8ff0f4' }); }); S.at(B - 70, () => { snd('wzap', 0); S.flash('rgba(180,255,220,.8)', 240); });
    S.draw = (g, t) => { const c = seg(t, U, B - 90), f = t > B - 70 && t < B + 260 ? 1 - seg(t, B + 60, B + 260) : 0; const x = X + bx, y = Y + by + 40; if (t > U && t < B - 60) { const r = 4 + c * 17 + Math.sin(t / 22) * 2; [['rgba(140,255,200,.35)', r * 1.7], ['#8ff0c8', r], ['#fff', r * .55]].forEach(([k, q]) => { g.fillStyle = k; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }); S.burst(1, () => { const a = rnd(0, 6.28); return { x: bx + Math.cos(a) * 60, y: by + 40 + Math.sin(a) * 60, vx: -Math.cos(a) * 190, vy: -Math.sin(a) * 190, s: 4, c: '#8ff0c8', life: 280 }; }); } if (f) [['rgba(120,255,190,.4)', 74], ['#8ff0c8', 46], ['#fff', 24]].forEach(([k, w]) => { g.fillStyle = k; g.fillRect(x - w * f / 2, y - 6, w * f, 10 - by); }); };
    const end = boom(S, B); S.at(B, () => pp.remove());
    return S.run(end, (t) => {
      const o = seg(t, B + 420, B + 760, E.in3), c = seg(t, U, B - 90), am = c * 3 * (t < B ? 1 : 0); bx = K(t, [[0, d * 260], [400, 0, E.out3]]) + wob(t) * (t < U ? 1 : .3) + rnd(-am, am); by = UY + K(t, [[0, -120], [400, 0, E.out]]) - 14 * Math.exp(-Math.max(0, t - B) / 120) * (t > B ? 1 : 0);
      T(uf, bx - d * 340 * o, by - 180 * o, { r: K(t, [[0, d * 16], [420, 0, E.out]]) - d * 20 * o, sx: 1 - .5 * o, sy: 1 - .5 * o }); lit(bx, by, seg(t, 420, 540, E.back) * (1 - seg(t, U, U + 120)), t); if (t >= B) return;
      let n = -1; for (let i = 0; i < 5; i++) if (t >= HIT(i)) n = i; let y = 0, r = 0, b = 0; if (t < U) { const h1 = HIT(n + 1), h0 = n < 0 ? 520 : HIT(n) + 50, up = -52 - n * 5; if (n < 4) { const m = h1 - 85; y = t < m ? up * seg(t, h0, m - 30, E.out) : up * (1 - seg(t, m, h1, E.in)); r = Math.sin(t / 60) * 9 * Math.abs(y / 60); } }
      if (n >= 0) b = Math.exp(-(t - HIT(n)) / 60); T(pp, t > U ? Math.sin(t / 11) * 2.4 : 0, y + 12 * b, { r: r + (n >= 0 ? (n % 2 ? 7 : -7) * (n + 1) * .35 : 0), sx: 1 + .26 * b, sy: 1 - .3 * b }); pp.style.filter = n >= 0 ? `drop-shadow(0 0 ${(n + 1) * 3}px rgba(255,50,30,.95))` : '';
    });
  };

  /* ───── 4묶음 공통 ───── */
  function hero(S, p) {   // 움직이는 내 프로필 (끝나면 제자리 사진으로 돌려놔요)
    const me = S.pup(S.wv, p || S.front); S.wv.style.visibility = 'hidden'; me.a.style.boxShadow = '0 0 0 3px var(--lantern), 0 0 18px rgba(240,185,90,.8)';
    me.back = () => { S.wv.style.visibility = ''; me.style.display = 'none'; }; return me;
  }
  function ring(S, x, y, c, z, ms = 420, w = 5) { const r = el('div'); r.style.cssText = `width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;border:${w}px solid ${c}`; S.front.appendChild(r); const t0 = S.t; S.tick((t) => { const k = (t - t0) / ms; if (k >= 1) { r.remove(); return true; } const s = .4 + E.out(k) * z; T(r, x, y, { sx: s, sy: s, o: 1 - k }); }); }
  const arcTo = (k, x0, y0, x1, y1, h) => [mix(x0, x1, k), mix(y0, y1, k) - 4 * h * k * (1 - k)];
  const nth = (t, n, at) => { let i = -1; for (let j = 0; j < n; j++) if (t >= at(j)) i = j; return i; };
  const redGlow = (e, v) => { e.style.filter = v > 0 ? `drop-shadow(0 0 ${(v * 14).toFixed(1)}px rgba(255,50,30,.95))` : ''; };
  function shards(S, x, y, v = 1) {   // 사진 조각이 사방으로 튀어요
    SH.forEach(([clip, dx, dy, rot]) => { const p = S.pup(); p.a.style.clipPath = clip; const t0 = S.t; S.tick((t) => { const q = (t - t0) / 1000; if (q > .8) { p.remove(); return true; } T(p, x + dx * 1.5 * q * v, y + dy * 1.7 * q * v + 420 * q * q, { r: rot * 2.2 * q, o: 1 - seg(q, .5, .8) }); }); });
  }

  /* ───── 패왕색 ───── */
  const HK = ['rgba(255,30,80,.4)', '#ff2f5a', '#12060c'];
  FX.haki = (S) => {
    const d = S.dir, X = S.X, Y = S.Y, dark = el('div'), lo = S.pup(), me = hero(S), X0 = S.WX, Y0 = S.WY + 6, eyes = el('div', 'wf__eyes'); dark.style.cssText = `left:${-X}px;top:${-Y}px;width:${innerWidth}px;height:${innerHeight}px;opacity:0;background:radial-gradient(circle at ${X + X0}px ${Y + Y0}px,rgba(110,0,30,.35),rgba(8,0,6,.86) 62%)`; S.back.appendChild(dark);
    eyes.style.cssText = 'position:absolute;left:44px;top:44px;opacity:0'; lo.appendChild(eyes);
    const aura = (n) => S.burst(n, () => ({ x: X0 + rnd(-58, 58), y: Y0 + rnd(20, 60), vx: rnd(-14, 14), vy: rnd(-230, -90), s: pick([4, 5, 6]), c: pick(['#12060c', '#5a0a24', '#ff2f5a', '#b01c48']), life: rnd(320, 640) }));
    const spark = (g, t, n, r) => { const s = Math.floor(t / 65); for (let i = 0; i < n; i++) { const a = (i / n + ((s * 37) % 11) / 11) * 6.28, x = X + X0 + Math.cos(a) * 50, y = Y + Y0 + Math.sin(a) * 50; bolt(g, x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, s * 3 + i, 3, HK); } };
    const foam = () => S.p({ x: rnd(-14, 14), y: 24, vx: rnd(-20, 20), vy: rnd(-10, 40), g: 90, s: pick([4, 5, 6]), c: pick(['#fff', '#dff2ff', '#bfe0f2']), life: 560 });
    if (!S.crush) {
      const C = 1080, F = 1980; S.at(120, () => { snd('wrumble', .95); S.pop('쿠구구구…', X0, Y0 - 78, { fs: 22, c: '#ff6a8a' }); });
      S.at(C, () => { snd('whaki'); S.shake(true); S.flash('rgba(150,0,40,.7)', 260); S.pop('패왕색!', X0 * .5, -96, { big: 1, c: '#ff3a62' }); ring(S, X0, Y0, '#ff2f5a', 16, 560, 6); }); S.at(C + 110, () => ring(S, X0, Y0, '#12060c', 14, 560, 7)); S.at(C + 480, () => S.pop('부글부글', -d * 20, -62, { fs: 18, c: '#dff2ff' }));
      S.at(F, () => { snd('pound', 2); S.shake(); S.puffs(46, 54); S.pop('털썩', 0, 78, { fs: 22 }); });
      S.draw = (g, t) => { if (t > 420 && t < C + 620) { spark(g, t, t < C ? 3 : 6, t < C ? 26 : 62); if (t > C && t < C + 420) { const s = Math.floor(t / 65); bolt(g, X + X0 - d * 44, Y + Y0 - 10, X + d * 40, Y - 20, s, 4, HK); bolt(g, X + X0 - d * 44, Y + Y0 + 14, X + d * 40, Y + 22, s + 7, 3, HK); } } };
      S.done = () => { me.back(); lo.style.transformOrigin = '50% 50%'; T(lo, -d * 8, 0, { r: -d * 90 }); eyes.style.opacity = 1; S.leave(lo); };
      return S.run(2850, (t) => {
        dark.style.opacity = seg(t, 80, 600) * .9 * (1 - seg(t, C + 700, C + 1200)); const up = seg(t, 120, C - 60, E.io) * (1 - seg(t, C + 700, C + 1100, E.io)), j = t < C ? up * 1.8 : 0, hit = t > C ? Math.exp(-(t - C) / 90) : 0; if (t > 200 && t < C + 700) aura(t < C ? 3 : 4);
        T(me, X0 + rnd(-j, j), Y0 - 8 * up, { sx: 1.14 + .16 * up + .16 * hit, sy: 1.14 + .16 * up + .16 * hit }); me.style.filter = up > .05 ? `drop-shadow(0 0 ${(up * 12).toFixed(0)}px #ff2f5a)` : '';
        const f = seg(t, F - 320, F, E.in3), q = t - F, w = t > C && t < F - 320 ? Math.sin(t / 80) * 5 * seg(t, C, C + 300) : 0, sh = t < C ? 2.4 * seg(t, 500, C) : 3 * hit; lo.style.transformOrigin = '50% 50%';
        T(lo, rnd(-sh, sh) - d * (16 * seg(t, C, C + 120, E.out) - 8 * f), -Math.sin(f * Math.PI) * 16 - (q > 0 ? Math.abs(Math.sin(q / 60)) * 9 * Math.exp(-q / 100) : 0), { r: -d * (12 * seg(t, C, C + 110, E.out) * (1 - f) + 90 * f) + w });
        eyes.style.opacity = t > C + 60 ? 1 : 0; lo.a.style.filter = t > C ? `grayscale(${(.7 * seg(t, C, C + 400)).toFixed(2)}) brightness(${(1 - .25 * seg(t, C, C + 400)).toFixed(2)})` : ''; if (t > C + 380 && t < F && Math.random() < .5) foam();
      });
    }
    const HIT = (i) => 700 + i * 290, B = HIT(4) + 680; S.at(60, () => { snd('wrumble', .7); S.pop('쿠구구구…', X0, Y0 - 78, { fs: 22, c: '#ff6a8a' }); });
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('whaki', i + 1); S.shake(); S.flash(`rgba(150,0,40,${.3 + i * .08})`, 200); i ? S.pop('쩌릿!', POPS[i][0] * 1.6, POPS[i][1], { rot: POPS[i][2], c: '#ff6a8a' }) : S.pop('패왕색!', X0 * .5, -96, { big: 1, c: '#ff3a62' }); ring(S, X0, Y0, i % 2 ? '#12060c' : '#ff2f5a', 13 + i * 2, 440, 6); });
    S.at(B - 420, () => snd('wrumble', .4)); S.draw = (g, t) => { if (t > 200 && t < B + 200) { const n = nth(t, 5, HIT); spark(g, t, 3 + n, 30 + n * 14 + 40 * seg(t, B - 400, B)); if (n >= 0 && t < HIT(n) + 170) for (let i = 0; i < 2 + (n >> 1); i++) bolt(g, X + X0 - d * 44, Y + Y0 - 14 + i * 14, X + d * 42, Y - 26 + i * 24, Math.floor(t / 60) + i * 5, 3 + n * .6, HK); } };
    const end = boom(S, B); S.at(B, () => { lo.remove(); ring(S, 0, 0, '#ff2f5a', 22, 600, 7); }); S.at(B + 1000, me.back); S.done = me.back;
    return S.run(end, (t) => {
      const n = nth(t, 5, HIT), h = n < 0 ? 0 : Math.exp(-(t - HIT(n)) / 90), up = seg(t, 60, HIT(0), E.io) * (1 - seg(t, B + 500, B + 950, E.io)), pw = up * (1 + (n + 1) * .12), sw = seg(t, B - 400, B, E.in); dark.style.opacity = up * .95; if (t < B + 300) aura(3 + n);
      T(me, X0 + rnd(-1, 1) * pw, Y0 - 8 * up, { sx: 1.14 + .14 * pw + .14 * h + .1 * sw * up, sy: 1.14 + .14 * pw + .14 * h + .1 * sw * up }); me.style.filter = up > .05 ? `drop-shadow(0 0 ${(pw * 12).toFixed(0)}px #ff2f5a)` : ''; if (t >= B) return;
      const am = (n + 1) * .8 + sw * 4; T(lo, rnd(-am, am) - d * (n + 1) * 3 - d * 20 * h, rnd(-am, am) * .5, { r: -d * (n + 1) * 2.4 - d * 12 * h, sx: 1 - .16 * h - .1 * sw, sy: 1 + .1 * h - .1 * sw }); eyes.style.opacity = n >= 1 ? 1 : 0; redGlow(lo, (n + 1) / 5); if (n > 1 && Math.random() < .5) foam();
    });
  };

  /* ───── 라이더킥 ───── */
  FX.kick = (S) => {
    const d = S.dir, lo = S.pup(), W = el('div', 'wf__l'), halo = el('div', 'wf__halo'); S.front.appendChild(halo); S.front.appendChild(W); const boot = S.spr('boot', W), me = hero(S, W), X0 = S.WX, Y0 = S.WY + 6, leg = (k) => T(boot, -d * mix(14, 50, k), mix(14, 50, k), { sx: -d * mix(.3, 1, k), sy: mix(.3, 1, k), o: k > .02 ? 1 : 0 }); halo.style.opacity = 0; T(me, 0, 0);
    const trail = (x, y, n) => S.burst(n, () => ({ x: x + d * rnd(10, 50), y: y - rnd(0, 60), vx: d * rnd(30, 150), vy: rnd(-150, -30), s: pick([4, 5, 6]), c: pick(['#7af0a0', '#2fb866', '#fff', '#ffe34a']), life: rnd(220, 460) }));
    const sparks = (n) => S.burst(n, () => { const a = rnd(0, 6.28), v = rnd(90, 330); return { x: d * 20, y: -10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 2, s: pick([4, 5]), c: pick(['#7af0a0', '#fff', '#ffe34a']), life: 420 }; });
    const FO = [d * 72, -70];   // 발끝이 상대에 닿을 때 내 자리
    if (!S.crush) {
      const J = 260, A = 640, K0 = 1120, C = 1330, L = 1880, P = 2180, AP = [X0 * .72, -Math.min(210, S.Y - 60)], ash = S.spr('ash', S.back); ash.style.opacity = 0;
      S.at(J, () => snd('whop')); S.at(A, () => { snd('wcharge'); S.pop('라이더…', AP[0] + d * 6, AP[1] + 104, { fs: 24, c: '#7af0a0' }); }); S.at(K0, () => snd('wfall')); S.at(C, () => { snd('wkick'); snd('pound', 4); S.shake(true); S.flash('rgba(150,255,190,.6)', 180); S.pop('킥!!', d * 20, -92, { big: 1, c: '#7af0a0' }); sparks(34); ring(S, 0, -8, '#7af0a0', 6); });
      S.at(L, () => { snd('pound', 0); S.pop('척', X0, Y0 - 72, { fs: 20 }); }); S.at(P, () => { snd('boom'); S.shake(true); S.flash('rgba(255,150,40,.7)', 320); lo.style.display = 'none'; shards(S, -d * 24, 0); ring(S, -d * 24, 0, '#ffb52e', 9); S.pop('퍼엉!', -d * 12, -66, { fs: 34, c: '#ffb52e' }); S.burst(80, () => { const a = rnd(0, 6.28), v = rnd(40, 340); return { x: -d * 24, y: 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, drag: 1.4, g: 80, s: pick([6, 8, 10]), c: pick(['#ffb52e', '#ff7a1e', '#ffe66a', '#e8433c', '#6d686c']), life: rnd(420, 900) }; }); });
      S.done = () => { me.back(); boot.remove(); T(ash, 0, 34); ash.style.opacity = 1; S.leave(ash); };
      return S.run(3050, (t) => {
        let x = X0, y = Y0, r = 0, s = 1.14, k = 0; if (t < J) s -= .14 * Math.sin(seg(t, 60, J) * Math.PI); else if (t < A) { const q = seg(t, J, A, E.out); [x, y] = [mix(X0, AP[0], q), mix(Y0, AP[1], q)]; r = -d * 360 * q; }
        else if (t < K0) { [x, y] = AP; y += Math.sin((t - A) / 90) * 3; k = seg(t, A, A + 200, E.back); r = d * 10 * k; } else if (t < C) { const q = seg(t, K0, C, E.in); x = mix(AP[0], FO[0], q); y = mix(AP[1], FO[1], q); k = 1; trail(x, y, 6); } else { const q = seg(t, C + 90, L, E.io); [x, y] = arcTo(q, FO[0], FO[1], X0, Y0, 70); k = 1 - seg(t, C + 90, C + 330); r = d * 360 * q; if (t > L) { r = d * 9 * seg(t, L + 60, L + 180, E.out) * (1 - seg(t, 2750, 2950)); y += 8 * Math.exp(-(t - L) / 80); } }
        T(W, x, y, { r, sx: s, sy: s }); leg(k); T(halo, x, y, { r: t / 3, sx: .5 + .7 * seg(t, A, K0), sy: .5 + .7 * seg(t, A, K0), o: seg(t, A, A + 150) * (1 - seg(t, C, C + 120)) * .9 });
        if (t < P) { const q = seg(t, C, C + 260, E.out), z = seg(t, C + 500, P); T(lo, -d * 24 * q + (t > K0 && t < C ? rnd(-2, 2) : rnd(-2.6, 2.6) * z), 0, { r: -d * 14 * q * (1 - .5 * z), sx: 1 + z * .1, sy: 1 + z * .1 }); lo.style.filter = z > 0 && Math.floor(t / 60) % 2 ? 'brightness(2.2) sepia(1) hue-rotate(60deg)' : ''; if (z > 0 && Math.random() < .5) S.p({ x: -d * 24 + rnd(-40, 40), y: rnd(-40, 40), vx: rnd(-60, 60), vy: rnd(-60, 60), s: 4, c: pick(['#7af0a0', '#ffe34a', '#fff']), life: 240 }); }
        T(ash, 0, 34, { o: seg(t, P + 60, P + 300) });
      });
    }
    // 압살: 튕겨 올랐다 다시 차고 또 차고 → 하늘 끝에서 마지막 킥
    const HIT = (i) => 560 + i * 270, U = HIT(4) + 90, K0 = U + 660, B = K0 + 200; S.at(150, () => snd('whop')); for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('wkick'); snd('pound', i); S.shake(); sparks(12 + i * 3); ring(S, 0, -8, i % 2 ? '#ffe34a' : '#7af0a0', 4 + i * .6, 300); i ? S.pop('킥!', POPS[i][0] * 1.6, POPS[i][1], { rot: POPS[i][2], c: '#7af0a0' }) : S.pop('라이더킥!', d * 30, -100, { big: 1, nb: 1, c: '#7af0a0' }); });
    S.at(U + 200, () => { snd('wcharge'); S.pop('파이널…', 0, -128, { fs: 26, c: '#ffe34a' }); }); S.at(K0 - 40, () => snd('wfall')); const end = boom(S, B); S.at(B, () => { lo.remove(); sparks(70); }); const R1 = B + 950; S.at(R1, me.back); S.done = () => { me.back(); boot.remove(); };
    return S.run(end, (t) => {
      const n = nth(t, 5, HIT), top = [X0 * .55, -Math.min(230, S.Y - 56)]; let x, y, r = 0, k = 1, hz = 0; if (t < 150) { x = X0; y = Y0; k = 0; } else if (n < 0) { const q = seg(t, 150, HIT(0)); if (q < .6) { x = mix(X0, FO[0] + d * 50, q / .6); y = mix(Y0, FO[1] - 90, E.out(q / .6)); r = -d * 360 * q / .6; k = seg(q, .4, .6); } else { const z = E.in((q - .6) / .4); x = FO[0] + d * 50 * (1 - z); y = FO[1] - 90 * (1 - z); trail(x, y, 3); } }
      else if (t < U) { const q = n < 4 ? seg(t, HIT(n) + 30, HIT(n + 1)) : 0, w = Math.sin(q * Math.PI); x = FO[0] + d * 46 * w; y = FO[1] - 62 * w; r = d * 360 * E.io(cl(q * 1.5)); if (q > .66) trail(x, y, 3); }
      else if (t < K0) { const q = seg(t, U, U + 260, E.out); x = mix(FO[0], top[0], q); y = mix(FO[1], top[1], q) + rnd(-1, 1) * 2 * seg(t, U + 260, K0); r = d * 360 * q; hz = seg(t, U + 200, K0); } else if (t < B) { const q = seg(t, K0, B, E.in); x = mix(top[0], FO[0] * .6, q); y = mix(top[1], FO[1] * .6, q); hz = 1.3; trail(x, y, 12); } else { const q = seg(t, B + 260, R1 - 60, E.io); [x, y] = arcTo(q, FO[0] * .6, FO[1] * .6, X0, Y0, 90); r = d * 360 * q; k = 1 - seg(t, B + 260, B + 460); }
      const z = 1.14 + .3 * hz; T(W, x, y, { r, sx: z, sy: z }); leg(k); T(halo, x, y, { r: t / 2.4, sx: .5 + hz, sy: .5 + hz, o: t < B ? cl(hz) : 0 });
      if (t < B) { const h = n < 0 ? 0 : Math.exp(-(t - HIT(n)) / 80); T(lo, -d * (22 * h + (n + 1) * 2) + (t > U ? rnd(-3, 3) : 0), 0, { r: -d * (16 * h + (n + 1) * 1.6), sx: 1 - .14 * h, sy: 1 + .08 * h }); redGlow(lo, (n + 1) / 5); }
    });
  };

  /* ───── 작아졌다 커지기 ───── */
  FX.shrink = (S) => {
    const d = S.dir, lo = S.pup(), me = hero(S), X0 = S.WX, Y0 = S.WY + 6, TS = .2, IN = [d * 4, 12], HK2 = ['#fff', '#ffe27a', '#9ad0ff'];
    const twinkle = (x, y, n) => S.burst(n, (i) => { const a = i / n * 6.28; return { x: x + Math.cos(a) * 44, y: y + Math.sin(a) * 44, vx: -Math.cos(a) * 110, vy: -Math.sin(a) * 110, s: 4, c: pick(HK2), life: 360 }; });
    const bits = (n, v) => S.burst(n, () => { const a = rnd(0, 6.28), q = rnd(60, 380) * v; return { x: rnd(-30, 30), y: rnd(-30, 30), vx: Math.cos(a) * q, vy: Math.sin(a) * q - 110, g: 560, s: pick([4, 6, 8]), c: Math.random() < .7 ? S.col(rnd(0, 22), rnd(0, 22)) : pick(HK2), life: rnd(500, 1000) }; });
    // 뿅 작아져서 통통 뛰어가 쏙
    const enter = (t, a, b, c) => { if (t < a) return [X0, Y0, 1.14]; const s = mix(1.14, TS, seg(t, a, a + 180, E.out)); if (t < a + 180) return [X0, mix(Y0, Y0 + 34, seg(t, a, a + 180)), s]; const q = seg(t, a + 180, b), ex = d * 52; if (t < b) return [mix(X0, ex, q), Y0 + 34 - Math.abs(Math.sin(q * Math.PI * 3)) * 22, TS]; const z = seg(t, b, c), v = arcTo(z, ex, Y0 + 34, IN[0], IN[1], 34); return [v[0], v[1], mix(TS, .07, seg(z, .55, 1))]; };
    const blob = (t, n) => { const a = Math.sin(t / 47) * n, b = Math.sin(t / 61 + 1) * n; lo.a.style.borderRadius = `${18 + a * 14}px ${18 + b * 14}px ${18 - a * 14}px ${18 - b * 14}px`; return [1 + a * .07, 1 + b * .07, Math.sin(t / 39) * 5 * n]; };
    if (!S.crush) {
      const A = 320, N = 900, C = 1160, G = 2060, H = 2340, R0 = 2760, R1 = 3150; S.at(A, () => { snd('wshrink'); S.pop('뿅', X0, Y0 - 62, { fs: 24, c: '#ffe27a' }); twinkle(X0, Y0, 14); }); [A + 420, A + 560].forEach((q) => S.at(q, () => snd('click'))); S.at(C, () => { snd('wplop', 1); S.pop('쏙', d * 40, -40, { fs: 22 }); });
      S.at(C + 260, () => { snd('wplop'); S.pop('꿈틀', -d * 46, -30, { fs: 20, rot: 8 }); }); S.at(C + 560, () => { snd('wplop'); S.pop('꿈틀꿈틀', d * 40, 40, { fs: 20, rot: -8 }); }); S.at(G, () => { snd('wgrow'); S.pop('커져라!', 0, -92, { big: 1, nb: 1, c: '#ffe27a' }); });
      S.at(H, () => { snd('boom'); S.shake(true); S.flash('rgba(255,240,180,.75)', 220); lo.style.display = 'none'; shards(S, 0, 0, 1.4); bits(60, 1); ring(S, 0, 0, '#ffe27a', 9); S.puffs(48, 60); }); S.at(R0, () => snd('whop')); S.at(R1, me.back); S.done = me.back;
      return S.run(3250, (t) => {
        if (t < C) { const [x, y, s] = enter(t, A, N, C); T(me, x, y, { sx: s, sy: s, o: 1 }); } else if (t < H) me.style.opacity = 0; else { const q = t - H, s = mix(.9, 1.75, seg(t, H, H + 130, E.back)), z = seg(t, R0, R1, E.io), [x, y] = arcTo(z, 0, -10, X0, Y0, 60); const f = mix(s, 1.14, z); T(me, x, y, { sx: f * (1 + .08 * Math.exp(-q / 120) * Math.cos(q / 30)), sy: f * (1 - .08 * Math.exp(-q / 120) * Math.cos(q / 30)), r: d * 360 * z, o: 1 }); }
        if (t < H) { const n = t < C ? 0 : seg(t, C, C + 300) * (1 + seg(t, G - 300, G)), g = seg(t, G, H, E.in), [a, b, r] = n ? blob(t, n) : [1, 1, 0], gu = t > N && t < C ? .05 : 0; T(lo, t > G ? rnd(-3, 3) : 0, 0, { sx: a * (1 + g * .75), sy: b * (1 + g * .75) + gu, r: r * (1 - g) }); }
      });
    }
    // 압살: 안에서 다섯 번 부풀리고 → 거인이 되어 터뜨리기
    const A = 100, N = 480, C = 660, HIT = (i) => 920 + i * 250, B = HIT(4) + 620; S.at(A, () => { snd('wshrink'); twinkle(X0, Y0, 14); S.pop('뿅', X0, Y0 - 62, { fs: 24, c: '#ffe27a' }); }); S.at(C, () => { snd('wplop', 1); S.pop('쏙', d * 40, -40, { fs: 22 }); });
    const BU = [[.5, -.3], [-.55, .1], [.2, .5], [-.35, -.5], [0, 0]]; for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('pound', i); snd('wplop'); S.shake(); i ? S.pop(i === 4 ? '빵빵!' : '불룩!', BU[i][0] * 120, BU[i][1] * 90 - 20, { rot: POPS[i][2], c: '#ffe27a', fs: 24 + i * 2 }) : S.pop('불룩!', 0, -92, { big: 1, c: '#ffe27a' }); bits(6 + i * 2, .6); });
    S.at(B - 420, () => { snd('wgrow'); }); const end = boom(S, B); S.at(B, () => { lo.remove(); bits(120, 1.5); S.puffs(44, 90); }); const R0 = B + 640, R1 = B + 1080; S.at(R1, me.back); S.done = me.back;
    return S.run(end, (t) => {
      const n = nth(t, 5, HIT); if (t < C) { const [x, y, s] = enter(t, A, N, C); T(me, x, y, { sx: s, sy: s, o: 1 }); } else if (t < B) me.style.opacity = 0; else { const s = mix(1, 2.5, seg(t, B, B + 170, E.back)), z = seg(t, R0, R1, E.io), [x, y] = arcTo(z, 0, -24, X0, Y0, 40), f = mix(s, 1.14, z); T(me, x, y, { sx: f, sy: f, o: 1 }); }
      if (t >= B) return; const h = n < 0 ? 0 : Math.exp(-(t - HIT(n)) / 110), v = Math.max(0, n), g = seg(t, B - 420, B, E.in), z = 1 + (n + 1) * .055 + g * .7, [a, b, r] = t > C ? blob(t, .5 + v * .22) : [1, 1, 0]; T(lo, BU[v][0] * 26 * h + rnd(-4, 4) * g, BU[v][1] * 26 * h, { sx: z * a * (1 + .2 * h), sy: z * b * (1 + .16 * h), r: r * (1 - g) }); redGlow(lo, (n + 1) / 5);
    });
  };

  /* ───── 지옥행 ───── */
  FX.hell = (S) => {
    const d = S.dir, PY = 46, Z = .72, M = el('div', 'wf__l'); S.mid.appendChild(M); const bk = S.spr('pit-back', M), bowl = el('div', 'wf__bowl'); M.appendChild(bowl); const f0 = flames(S, bowl), pp = S.pup(null, bowl), hs = [-1, 1].map(() => S.spr('hhand', bowl)), fr = S.spr('pit-front', M);
    const pit = (k, x = 0, y = 0) => { T(M, x, PY + y); T(bk, 0, 0, { sx: Z * k, sy: Z * Math.min(1, k * 1.2), o: k > .02 ? 1 : 0 }); T(fr, 0, 0, { sx: Z * k, sy: Z * Math.min(1, k * 1.2), o: k > .02 ? 1 : 0 }); };
    const ember = (n, v = 1) => S.burst(n, () => ({ x: rnd(-46, 46), y: PY + rnd(-8, 8), vx: rnd(-40, 40) * v, vy: rnd(-230, -70) * v, g: v > 1.5 ? 500 : -20, s: pick([3, 4, 5]), c: pick(['#ffb02e', '#f0541c', '#fff0a0', '#a81c14']), life: rnd(420, 900) }));
    // 손 두 개: k 0 구멍 속 → 1 사진을 움켜쥠
    const hands = (k, y, w = 0) => hs.forEach((h, i) => { const s = i ? 1 : -1; T(h, s * mix(44, 34, k) + w, mix(96, 14, k) + y, { sx: s * .8, sy: .8, r: -s * mix(-16, 9, k) }); });
    if (!S.crush) {
      const O = 160, H0 = 620, GR = 960, D = 1260, E1 = 2120, CL = 2280; S.at(O, () => { snd('wrumble', .8); S.pop('쿠르릉', -d * 50, 74, { fs: 20 }); }); S.at(O + 260, () => { snd('wburn', 1.9); ember(24); S.shake(); }); S.at(GR, () => { snd('pound', 1); S.shake(); S.pop('덥석!', 0, -74, { fs: 28, c: '#ff7a5a' }); }); S.at(D, () => S.pop('으아악!', d * 58, -50, { fs: 22, rot: d * 8 }));
      S.at(E1, () => { snd('wburn', .5); ember(34, 1.3); }); S.at(CL + 170, () => { snd('pound', 3); snd('wevil'); S.shake(); S.pop('지옥행!', 0, -46, { big: 1, c: '#ff5a2a' }); S.puffs(52, 44); });
      const mk = S.spr('pit-back', S.back); mk.style.opacity = 0; S.done = () => { M.remove(); T(mk, 0, 30, { sx: .5, sy: .34 }); mk.style.opacity = 1; S.leave(mk); };
      return S.run(3350, (t) => {
        const k = seg(t, O, O + 340, E.back) * (1 - seg(t, CL, CL + 170, E.in)), sh = t > O && t < O + 400 ? rnd(-1.6, 1.6) : 0; pit(k, sh); f0.at(t, 0, 8, .8, (.5 + .1 * Math.sin(t / 70)) * (t < CL ? k : 0), k > .3 ? .85 : 0); if (k > .5 && Math.random() < .5) ember(1);
        const g = seg(t, H0, GR, E.out), st = seg(t, D, E1), stp = (Math.floor(st * 4) + E.in(cl((st * 4 % 1) * 1.6))) / 4, dn = Math.min(1, st >= 1 ? 1 : stp) * 118, w = t > GR && t < E1 ? Math.sin(t / 42) * 3.4 : 0;
        hands(g, dn + (t > E1 ? 60 * seg(t, E1, CL) : 0), w); hs.forEach((h) => { h.style.opacity = t > H0 - 40 && k > .1 ? 1 : 0; });
        T(pp, w + (t > O && t < H0 ? rnd(-1.6, 1.6) : 0), -PY + dn, { r: w * 1.5, o: t > E1 ? 0 : 1 }); pp.a.style.filter = st > .3 ? `brightness(${(1 - st * .4).toFixed(2)}) sepia(${(st * .8).toFixed(2)}) saturate(${1 + st * 2})` : ''; T(mk, 0, 30, { sx: .5, sy: .34, o: seg(t, 2750, 3000) });
      });
    }
    // 압살: 끌려 들어갔다 튕겨 나왔다 다섯 번 → 용암 폭발
    const O = 60, GR = 520, HIT = (i) => 760 + i * 280, B = HIT(4) + 720; S.at(O, () => snd('wrumble', .5)); S.at(O + 160, () => { snd('wburn', 1.8); ember(20); }); S.at(GR, () => { snd('pound', 0); S.pop('덥석!', 0, -74, { fs: 28, c: '#ff7a5a' }); });
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('pound', i); snd('wburn', .25); S.shake(); ember(14 + i * 6, 1 + i * .2); i ? S.pop('풍덩!', POPS[i][0] * 1.7, POPS[i][1] - 10, { rot: POPS[i][2], c: '#ffb02e' }) : S.pop('풍덩!', 0, -98, { big: 1, c: '#ffb02e' }); }); S.at(HIT(4) + 130, () => snd('wevil'));
    const end = boom(S, B, { y: 6 }); S.at(B, () => { pp.remove(); hs.forEach((h) => h.remove()); S.burst(170, () => ({ x: rnd(-34, 34), y: PY, vx: rnd(-230, 230), vy: rnd(-780, -180), g: 900, s: pick([5, 6, 8, 10]), c: pick(['#ffb02e', '#f0541c', '#fff0a0', '#a81c14', '#5c3a34']), life: rnd(800, 1400) })); });
    return S.run(end, (t) => {
      const n = nth(t, 5, HIT), k = seg(t, O, O + 260, E.back) * (1 - seg(t, B + 600, B + 800, E.in)), am = (n + 1) * .7 + 3 * seg(t, B - 300, B), z = (1 + (n + 1) * .03) * k; pit(z, t < B ? rnd(-am, am) : 0); f0.at(t, 0, 8, .8, (.5 + n * .1 + .1 * Math.sin(t / 60)) * k, k > .3 ? .85 : 0); if (t < B && Math.random() < .6) ember(1 + (n >> 1)); if (t >= B) return;
      let y = 0; if (n >= 0) { const e = n < 4 ? HIT(n + 1) : B + 300, q = seg(t, HIT(n), HIT(n) + 90, E.out), u = seg(t, HIT(n) + 90, e - 100, E.out), s = n < 4 ? seg(t, e - 100, e, E.in) : 0; y = mix(mix(0, 70, q), -26 - n * 3, u * (n < 4 ? 1 : .45)); y = mix(y, 0, s); } hands(seg(t, 260, GR, E.out), y); hs.forEach((h) => { h.style.opacity = t > 240 ? 1 : 0; });
      T(pp, t > GR ? Math.sin(t / 30) * 3 : 0, -PY + y, { r: Math.sin(t / 36) * 5 * (t > GR ? 1 : 0) }); redGlow(pp, (n + 1) / 5); pp.a.style.filter = n >= 0 ? `sepia(${(n + 1) * .15}) saturate(${1 + n * .4})` : '';
    });
  };

  /* ───── 좀비 ───── */
  FX.zombie = (S) => {
    const d = S.dir, lo = S.pup(), EDGE = d < 0 ? innerWidth - S.X : S.X, face = S.spr('zface', lo); face.style.cssText += ';position:absolute;left:44px;top:44px;opacity:0';
    const green = (k) => { lo.a.style.filter = k ? `sepia(${k.toFixed(2)}) hue-rotate(${(46 * k).toFixed(0)}deg) saturate(${(1 + k * .9).toFixed(2)}) brightness(${(1 - k * .12).toFixed(2)})` : ''; face.style.opacity = k; };
    const zom = (p) => { const z = S.spr('zom0', p); z.at = (t, x, y, dir, walk, r = 0, s = 1) => { z.set('zom' + (walk ? Math.floor(t / 130) % 2 : 0)); T(z, x, y - (walk ? Math.abs(Math.sin(t / 83)) * 4 : 0), { sx: dir * s, sy: s, r: r + (walk ? Math.sin(t / 130) * 4 : 0) }); }; return z; };
    const goo = (x, y, n) => S.burst(n, () => ({ x, y, vx: rnd(-150, 150), vy: rnd(-190, 20), g: 520, s: pick([4, 5]), c: pick(['#8cc262', '#c2e89a', '#5a8a40', '#b01c28']), life: 520 }));
    if (!S.crush) {
      const z = zom(), arm = S.spr('zarm', S.back), AR = 800, C = 1060, TU = 1700, zx = -d * 62; arm.style.opacity = 0; S.at(80, () => { snd('wgroan'); S.pop('으어어…', -d * Math.min(56, EDGE - 40), -66, { fs: 20, c: '#c2e89a' }); }); S.at(C, () => { snd('wbite'); S.shake(); S.pop('앙!', -d * 26, -74, { big: 1, c: '#c2e89a' }); goo(-d * 34, 0, 16); }); [C + 260, C + 420].forEach((q) => S.at(q, () => { snd('wbite', 1); S.pop('냠', -d * 40, -50 - (q - C) / 14, { fs: 18 }); }));
      S.at(TU, () => { snd('wplop', 1); S.burst(26, () => { const a = rnd(0, 6.28); return { x: Math.cos(a) * 40, y: Math.sin(a) * 40, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90 - 40, s: pick([4, 6]), c: pick(['#8cc262', '#c2e89a', '#5a8a40']), life: 600 }; }); }); S.at(TU + 180, () => { snd('wgroan', 1); S.pop('으어어어…', d * 30, -72, { fs: 26, c: '#c2e89a' }); });
      S.done = () => { green(1); lo.a.style.filter += ' saturate(2.4)'; arm.style.filter = 'saturate(2.6)'; T(lo, 0, 0, { r: d * 5 }); T(arm, d * 62, 8, { sx: d }); arm.style.opacity = 1; S.leave([arm, lo]); };
      return S.run(3000, (t) => {
        const w = seg(t, 0, AR), back = seg(t, TU + 250, TU + 1050); let x = mix(-d * (EDGE + 50), zx - d * 8, w), r = 0; if (t > AR && t < C) { const k = Math.sin(seg(t, AR, C - 90, E.out) * 1.57); x = zx - d * 8 - d * 14 * k; r = -d * 14 * k; if (t > C - 90) { const q = seg(t, C - 90, C, E.in); x = mix(zx - d * 22, -d * 46, q); r = mix(-d * 14, d * 16, q); } } else if (t >= C) { x = mix(-d * 46, -d * (EDGE + 60), back); r = t < TU ? d * (13 + Math.sin(t / 40) * 5) : 0; }
        z.at(t, x, 2, back > 0 ? -d : d, t < AR || back > 0, r); z.style.opacity = back >= 1 ? 0 : 1; const k = seg(t, C + 120, TU), h = t > C ? Math.exp(-(t - C) / 120) : 0, st = seg(t, TU, TU + 300, E.back); green(k); arm.style.opacity = st > 0 ? 1 : 0; const sw = Math.sin((t - TU) / 210) * 6 * st + d * 5 * st, bx = Math.sin((t - TU) / 210) * 4 * st, tr = t > 200 && t < C ? 1.8 : t < TU && t > C ? 2.6 * k : 0;
        T(lo, rnd(-tr, tr) + d * 10 * h + bx, 0, { r: d * 9 * h + (t < 2850 ? sw : d * 5) }); T(arm, d * (30 + 32 * st) + bx, 8 + Math.sin((t - TU) / 150) * 3 * st, { sx: d });
      });
    }
    // 압살: 좀비 떼가 하나씩 달려들어 물고 → 와르르 덮쳐요
    const HIT = (i) => 620 + i * 270, B = HIT(4) + 720, SP = [[-54, 4, 1], [54, 4, -1], [-38, 44, 1], [40, 46, -1], [0, -58, 1]], zs = SP.map((_, i) => zom(i === 4 ? S.mid : S.front)); S.at(20, () => snd('wgroan')); S.at(HIT(4) + 180, () => { snd('wgroan', 1); S.pop('으어어어어!', 0, -128, { fs: 28, c: '#c2e89a' }); });
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('wbite'); snd('pound', i); S.shake(); i ? S.pop('앙!', SP[i][0] * 1.3, SP[i][1] - 50, { rot: POPS[i][2], c: '#c2e89a' }) : S.pop('앙!', 0, -92, { big: 1, c: '#c2e89a' }); goo(SP[i][0] * .5, SP[i][1] * .4, 12); });
    const end = boom(S, B); S.at(B, () => { lo.remove(); goo(0, 0, 60); });
    return S.run(end, (t) => {
      const n = nth(t, 5, HIT), g = seg(t, B - 260, B, E.in), q = (t - B) / 1000; SP.forEach(([sx, sy, dir], i) => { const h = HIT(i), z = zs[i], far = (dir > 0 ? -S.X : innerWidth - S.X) - dir * 60; if (q > 0) { const a = [-1, 1, -.7, .8, .2][i]; T(z, sx + a * 420 * q, sy - 520 * q + 980 * q * q, { r: a * 900 * q, sx: dir, sy: 1, o: q > .95 ? 0 : 1 }); return; } if (t < h) { const k = seg(t, h - 560, h, E.in); z.at(t, i === 4 ? 0 : mix(far, sx, k), i === 4 ? mix(-S.Y - 80, sy, k) : sy, dir, true); z.style.opacity = t > h - 560 ? 1 : 0; } else z.at(t, sx * (1 - .3 * g), sy * (1 - .3 * g), dir, false, dir * (12 + Math.sin(t / 36 + i) * 7)); });
      if (q >= 0) return; const h = n < 0 ? 0 : Math.exp(-(t - HIT(n)) / 90), a = (n + 1) * .7 + g * 3; green(cl((n + 1) / 5)); T(lo, rnd(-a, a), rnd(-a, a) * .5 + 5 * h, { r: (n % 2 ? -8 : 8) * h, sx: 1 + .1 * h - .12 * g, sy: 1 - .14 * h + .06 * g }); redGlow(lo, (n + 1) / 5);
    });
  };

  /* ───── 5묶음 공통 ───── */
  function splits(lines) {   // 사진 네모를 직선들로 잘라요. lines: [지나는 x, y, 각도]
    let ps = [[[-44, -44], [44, -44], [44, 44], [-44, 44]]]; lines.forEach(([x, y, a]) => { const nx = -Math.sin(a * Math.PI / 180), ny = Math.cos(a * Math.PI / 180), out = []; ps.forEach((p) => [1, -1].forEach((s) => { const q = []; p.forEach((v, i) => { const w = p[(i + 1) % p.length], dv = s * ((v[0] - x) * nx + (v[1] - y) * ny), dw = s * ((w[0] - x) * nx + (w[1] - y) * ny); if (dv >= 0) q.push(v); if (dv * dw < 0) { const k = dv / (dv - dw); q.push([mix(v[0], w[0], k), mix(v[1], w[1], k)]); } }); if (q.length > 2) out.push(q); })); ps = out; }); return ps;
  }
  function pieces(S, lines, p) { return splits(lines).map((q) => { const e = S.pup(null, p); e.a.style.clipPath = `polygon(${q.map(([x, y]) => `${((x + 44) / .88).toFixed(1)}% ${((y + 44) / .88).toFixed(1)}%`).join(',')})`; e.cx = q.reduce((a, v) => a + v[0], 0) / q.length; e.cy = q.reduce((a, v) => a + v[1], 0) / q.length; e.style.transformOrigin = `${e.cx + 44}px ${e.cy + 44}px`; e.side = lines.map(([x, y, a]) => Math.sign(-(e.cx - x) * Math.sin(a * Math.PI / 180) + (e.cy - y) * Math.cos(a * Math.PI / 180))); return e; }); }
  function invert(ms) { const f = el('div', 'wf__inv'); document.body.appendChild(f); setTimeout(() => f.remove(), ms); }   // 화면 색이 한 번 뒤집혀요
  const slashLine = (g, X, Y, [x, y, a], k, w, c0, c1) => { const r = a * Math.PI / 180, L = 900, c = Math.cos(r), s = Math.sin(r), h = -L + 2 * L * k; [[w * 3, c1], [w, c0]].forEach(([z, q]) => { g.lineWidth = z; g.strokeStyle = q; g.beginPath(); g.moveTo(X + x - c * L, Y + y - s * L); g.lineTo(X + x + c * h, Y + y + s * h); g.stroke(); }); };

  /* ───── 빨간 복면 ───── */
  FX.merc = (S) => {
    const d = S.dir, XC = [[0, 0, 45], [0, 0, -45]], ps = pieces(S, XC), m = S.spr('merc0', S.back), k1 = S.spr('katana'), k2 = S.spr('katana'), f = -d; [k1, k2].forEach((k) => { k.style.transformOrigin = '50% 88%'; k.style.opacity = 0; });
    const put = (x, y, o = {}) => T(m, x, y, { sx: f * (o.s || 1) * (o.sx || 1), sy: (o.s || 1) * (o.sy || 1), r: o.r }), front = () => { S.front.insertBefore(m, S.front.firstChild); };
    const hearts = (x, y, n) => { for (let i = 0; i < n; i++) { const h = S.spr('heart'), t0 = S.t + i * 130, x0 = x + rnd(-24, 24); h.style.opacity = 0; S.tick((t) => { const q = (t - t0) / 900; if (q >= 1) { h.remove(); return true; } if (q > 0) T(h, x0 + Math.sin(q * 9 + i) * 7, y - 60 * q, { o: 1 - q * q, sx: .6 + .5 * E.back(cl(q * 4)), sy: .6 + .5 * E.back(cl(q * 4)) }); }); } };
    const cut = (n) => { snd('wslice', n); S.shake(); S.flash('rgba(255,255,255,.5)', 130); S.burst(18, () => { const a = (n ? -45 : 45) * Math.PI / 180, q = rnd(-60, 60); return { x: q * Math.cos(a), y: q * Math.sin(a), vx: rnd(-150, 150), vy: rnd(-170, 60), g: 420, s: 4, c: pick(['#fff', '#ffe27a', '#ff6a5a']), life: 420 }; }); };
    // 칼 두 자루: 손잡이는 용병 손, 시각 c 에 엇갈려 베어요
    const blades = (t, x, y, c1, c2, on) => { [[k1, c1, 1], [k2, c2, -1]].forEach(([k, c, s]) => { const q = seg(t, c - 110, c + 40, E.io); T(k, x - d * 14, y - 12 + s * 6, { r: f * (s > 0 ? mix(-50, 135, q) : mix(150, -30, q)), o: on * seg(t, c - 150, c - 100) * (1 - seg(t, c + 130, c + 220)), sx: f }); }); };
    let ln = null; S.draw = (g, t) => { if (!ln) return; ln.forEach(([c, a, w]) => { if (t > c - 20 && t < c + 240) { g.globalAlpha = 1 - seg(t, c + 60, c + 240); const r = a * Math.PI / 180, L = 92 * E.out(seg(t, c - 20, c + 40)); [[w * 2.4, 'rgba(255,80,70,.55)'], [w, '#fff']].forEach(([z, q]) => { g.lineWidth = z; g.strokeStyle = q; g.beginPath(); g.moveTo(S.X - Math.cos(r) * L, S.Y - Math.sin(r) * L); g.lineTo(S.X + Math.cos(r) * L, S.Y + Math.sin(r) * L); g.stroke(); }); g.globalAlpha = 1; } }); };
    if (!S.crush) {
      const HI = 330, J = 880, C1 = 1360, C2 = 1520, F = 1860, B = 2620, PX = d * 78; ln = [[C1, 45, 5], [C2, -45, 5]];
      S.at(HI, () => { snd('wplop', 1); m.set('merc1'); S.pop('안녕~?', d * 46, -112, { fs: 22, c: '#ff8a7a' }); }); S.at(J, () => { snd('whop'); m.set('merc0'); front(); }); S.at(C1, () => { cut(0); S.pop('샥!', d * 34, -74, { rot: -10, fs: 28 }); }); S.at(C2, () => { cut(1); S.pop('촤악!', 0, -96, { big: 1, c: '#ff6a5a' }); }); S.at(F, () => { snd('pound', 1); }); S.at(F + 40, () => { m.set('merc1'); snd('wgem', 4); S.pop('찡긋', PX + d * 4, -92, { fs: 20, c: '#ff9ab0' }); hearts(PX, -50, 4); }); S.at(B, () => { snd('whop'); m.set('merc0'); });
      const lie = ps.map((p) => [p.cx * .34, 22 + p.cy * .3 + (p.cy < -10 ? 16 : 0), Math.sign(p.cx || (p.cy > 0 ? .2 : -.2)) * (18 + Math.abs(p.cx) * .4)]); S.done = () => { ps.forEach((p, i) => T(p, lie[i][0], lie[i][1], { r: lie[i][2], sx: .86, sy: .86 })); S.leave(ps); };
      return S.run(3150, (t) => {
        if (t < J) put(-d * 2, 8 - 72 * seg(t, 120, HI, E.back), { s: mix(.62, 1, seg(t, 120, HI)), r: t > HI ? Math.sin((t - HI) / 70) * 5 : 0 }); else if (t < J + 300) { const q = seg(t, J, J + 300), [x, y] = arcTo(q, -d * 2, -64, PX, 2, 40); put(x, y, { r: d * 360 * q }); } else if (t < B) put(PX - d * 20 * Math.sin(seg(t, C1 - 80, C2 + 200) * Math.PI), 2 - (t > F ? Math.abs(Math.sin((t - F) / 120)) * 5 : 0)); else { const q = seg(t, B, B + 330, E.in); put(PX + d * 30 * q, 2 - 520 * q, { sy: 1.1 }); }
        blades(t, PX - d * 20, 6, C1, C2, seg(t, J + 300, J + 380) * (1 - seg(t, C2 + 160, C2 + 260)));
        const q = seg(t, F - 260, F, E.in), sl = t > C2 ? 3 * seg(t, C2, C2 + 100) : 0, b = t > F ? Math.abs(Math.sin((t - F) / 55)) * 6 * Math.exp(-(t - F) / 90) : 0, tr = t > HI && t < C1 ? 1.6 : 0; ps.forEach((p, i) => T(p, p.cx * .05 * sl + (lie[i][0]) * q + rnd(-tr, tr), p.cy * .05 * sl + lie[i][1] * q - b, { r: lie[i][2] * q, sx: 1 - .14 * q, sy: 1 - .14 * q }));
      });
    }
    // 압살: 탕탕탕 → 뛰어올라 쌍칼 X
    const HIT = (i) => 560 + i * 210, U = HIT(4) + 140, C = U + 620, B = C + 200, PX = d * 92, gun = S.spr('gun'); gun.style.opacity = 0; ln = [[C, 45, 9], [C + 70, -45, 9]]; S.at(0, front); S.at(300, () => { snd('click'); S.pop('철컥', PX, -84, { fs: 20, c: '#ff8a7a' }); });
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('wgun'); S.shake(); i ? S.pop('탕!', POPS[i][0] * 1.6, POPS[i][1], { rot: POPS[i][2], c: '#ffe27a' }) : S.pop('탕!', 0, -92, { big: 1, c: '#ffe27a' }); const y = [-6, 12, -20, 22, 0][i]; S.burst(9, () => ({ x: d * 58, y: 2, vx: d * rnd(-160, 60), vy: rnd(-90, 90), s: pick([5, 6]), c: pick(['#ffe66a', '#fff', '#ff9a2e']), life: 160 })); S.burst(12, () => ({ x: d * 24, y, vx: rnd(-200, 200), vy: rnd(-200, 60), g: 460, s: pick([4, 5]), c: Math.random() < .5 ? S.col(rnd(0, 22), rnd(0, 22)) : '#ffe27a', life: 460 })); });
    S.at(U, () => { snd('whop'); S.pop('마무리~', 0, -112, { fs: 24, c: '#ff9ab0' }); }); S.at(C, () => cut(4)); S.at(C + 70, () => cut(5)); const end = boom(S, B, { noShard: 1 }); S.at(B + 420, () => { m.set('merc1'); hearts(PX, -50, 5); });
    return S.run(end, (t) => {
      const n = nth(t, 5, HIT), h = n < 0 ? 0 : Math.exp(-(t - HIT(n)) / 70); if (t < U) { put(PX + d * 160 * (1 - seg(t, 0, 260, E.out)) + d * 6 * h, 2); T(gun, PX - d * 40 + d * (9 * h + 160 * (1 - seg(t, 0, 260, E.out))), 6 - 5 * h, { sx: f, r: -f * 22 * h, o: 1 }); } else { gun.style.opacity = 0; if (t < C - 60) { const q = seg(t, U, C - 160, E.out); put(mix(PX, d * 40, q), 2 - 150 * q, { r: d * 720 * q, s: 1 + .2 * q }); } else if (t < B) { const q = seg(t, C - 60, C + 60, E.in); put(mix(d * 40, d * 64, q), mix(-148, 0, q), { s: 1.2 }); } else { const q = seg(t, B, B + 260, E.out), z = seg(t, end - 330, end - 40, E.in); put(mix(d * 64, PX, q), 2 - 460 * z, { s: 1.2 - .2 * q }); } }
      blades(t, mix(d * 40, d * 62, seg(t, C - 60, C + 60)), mix(-140, 0, seg(t, C - 60, C + 60)), C, C + 70, seg(t, U + 200, U + 300) * (1 - seg(t, B, B + 120)));
      const am = (n + 1) * .6, x = rnd(-am, am) - d * 13 * h, q = (t - C - 80) / 1000; ps.forEach((p) => { if (q > 0) T(p, x + p.cx * 9 * q, p.cy * 9 * q + 500 * q * q, { r: p.cx * 14 * q, o: 1 - seg(q, .45, .7) }); else T(p, x, 0, {}); redGlow(p, t < C ? (n + 1) / 5 : 0); });
    });
  };

  /* ───── 초콜릿 ───── */
  FX.choco = (S) => {
    const d = S.dir, CC = ['#a8663c', '#7a4224', '#4e2614', '#c98a58'], box = el('div', 'wf__l'); S.mid.appendChild(box); const lo = S.pup(null, box), co = S.pup(null, box), gr = S.spr('chgrid', co), st = el('div'), foil = S.spr('foil', S.back), me = hero(S), X0 = S.WX, Y0 = S.WY + 6, N = 22, jit = [...Array(N)].map((_, i) => Math.abs(Math.sin(i * 1.7)) * .16);
    gr.style.position = 'absolute'; gr.style.left = gr.style.top = '44px'; gr.style.opacity = 0; foil.style.opacity = 0; co.a.style.filter = 'grayscale(1) sepia(1) saturate(3) hue-rotate(-22deg) brightness(.78) contrast(.8)'; st.style.cssText = `width:46px;height:260px;margin:-260px 0 0 -23px;transform-origin:50% 0;background:linear-gradient(90deg,${CC[3]} 0 14%,${CC[0]} 14% 34%,${CC[1]} 34% 78%,${CC[2]} 78%)`; S.back.appendChild(st); st.style.opacity = 0;
    const coat = (k) => { const pts = ['0% 0%', '100% 0%']; for (let c = N - 1; c >= 0; c--) { const y = cl(k * 1.2 - jit[c]) * 100; pts.push(`${(c + 1) / N * 100}% ${y}%`, `${c / N * 100}% ${y}%`); } co.a.style.clipPath = k >= 1 ? '' : `polygon(${pts.join(',')})`; };
    // e: 이긴 쪽에서부터 먹힌 정도(0~1), 자국은 이빨 모양
    const eat = (e) => { if (e <= 0) { box.style.clipPath = ''; return; } const pts = []; for (let r = 0; r <= 24; r++) { const y = -50 + r / 24 * 100, q = e * 100 - 50 + Math.abs(Math.sin(r / 24 * Math.PI * 3)) * 11 - Math.pow((r - 12) / 12, 2) * 9; pts.push(`${(-d * q).toFixed(0)}px ${y.toFixed(0)}px`); } box.style.clipPath = `polygon(${pts.join(',')},${-d * 70}px 60px,${-d * 70}px -60px)`; };
    box.style.width = box.style.height = '0px';
    const crumbs = (x, n, v = 1) => S.burst(n, () => ({ x: x + rnd(-10, 10), y: rnd(-30, 30), vx: rnd(-150, 150) * v, vy: rnd(-210, -20) * v, g: 620, fl: v > 1 ? 0 : 54, s: pick([4, 5, 6]), c: pick(CC), life: rnd(500, 900) }));
    const pour = (t, a, b) => { const k = seg(t, a, b); T(st, Math.sin(t / 50) * 2, -36, { o: t > a - 160 && t < b + 60 ? 1 : 0, sy: 1 }); st.style.clipPath = `inset(${(seg(t, b - 120, b + 60) * 100).toFixed(0)}% 0 ${((1 - seg(t, a - 160, a)) * 100).toFixed(0)}% 0)`; if (t > a && t < b) S.p({ x: rnd(-42, 42), y: mix(-44, 44, k), vx: rnd(-50, 50), vy: rnd(-60, 20), g: 420, s: pick([4, 5]), c: pick(CC), life: 420 }); return k; };
    const shine = (t, a) => { gr.style.opacity = seg(t, a, a + 120); const k = seg(t, a, a + 380); return Math.sin(k * Math.PI) * .1; };
    if (!S.crush) {
      const A = 280, Z = 1000, G = 1080, J = 1260, L = 1600, BT = [1760, 2080, 2400], DP = [.36, .7, 1.25], R0 = 2620, R1 = 2990; S.at(A - 80, () => { snd('wpour', .8); S.pop('주르륵', d * 58, -76, { fs: 22, c: '#e8b888' }); }); S.at(G, () => { snd('wgem', 5); S.pop('초콜릿 완성!', d * 34, -80, { fs: 24, c: '#ffd9a8' }); S.burst(12, (i) => ({ x: Math.cos(i) * 44, y: Math.sin(i * 1.7) * 44, vy: -20, s: 4, c: '#fff', life: 380 })); }); S.at(J, () => snd('whop'));
      BT.forEach((q, i) => S.at(q, () => { snd('wcrunch', i); S.shake(); i ? S.pop(i === 1 ? '냠냠' : '꿀꺽!', d * 30, -78, { fs: 24, rot: i === 1 ? 8 : -8, c: '#ffd9a8' }) : S.pop('와작!', 0, -94, { big: 1, c: '#e8a868' }); crumbs(d * (44 - 88 * Math.min(.9, DP[i])), 14); })); S.at(R1, me.back); S.done = () => { me.back(); T(foil, 0, 24); foil.style.opacity = 1; S.leave(foil); };
      return S.run(3150, (t) => {
        coat(pour(t, A, Z)); const w = shine(t, G), i = nth(t, 3, (j) => BT[j]), h = i < 0 ? 0 : Math.exp(-(t - BT[i]) / 80); eat(i < 0 ? 0 : DP[i]); T(box, -d * 8 * h + (t > 200 && t < A + 200 ? rnd(-1.5, 1.5) : 0), 0, { sx: 1 + w, sy: 1 + w, r: -d * 4 * h }); if (i === 2) box.style.opacity = 0; T(foil, 0, 24 + 6 * (1 - seg(t, BT[2], BT[2] + 160)), { o: i === 2 ? 1 : 0 });
        let x = X0, y = Y0, r = 0, sx = 1.14, sy = 1.14; if (t >= J && t < L) { [x, y] = arcTo(seg(t, J, L), X0, Y0, d * 96, 0, 50); sx = sy = mix(1.14, .92, seg(t, J, L)); r = -d * 360 * seg(t, J, L, E.io); } else if (t >= L && t < R0) { const e = i < 0 ? 0 : DP[Math.min(i, 1)]; x = d * (96 - 84 * e); y = 0; sx = sy = .92; const nx = BT[i + 1] || 9e9, wd = seg(t, nx - 150, nx - 50, E.out), go = seg(t, nx - 50, nx, E.in); x += d * 16 * wd - d * 38 * go - d * 22 * h; r = d * 10 * wd - d * 24 * go; const ch = i >= 0 && t < BT[i] + 260 ? Math.sin((t - BT[i]) / 26) * .07 : 0; sx += ch; sy -= ch; } else if (t >= R0) { [x, y] = arcTo(seg(t, R0, R1), d * 37, 0, X0, Y0, 50); sx = sy = mix(.92, 1.14, seg(t, R0, R1)); r = d * 360 * seg(t, R0, R1, E.io); }
        T(me, x, y, { r, sx, sy });
      });
    }
    const A = 140, Z = 470, HIT = (i) => 780 + i * 240, U = HIT(4) + 120, B = U + 560, R1 = B + 1000; S.at(60, () => { snd('wpour', .4); }); S.at(Z + 40, () => { snd('wgem', 5); S.pop('초콜릿!', 0, -84, { fs: 24, c: '#ffd9a8' }); }); S.at(420, () => snd('whop'));
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('wcrunch', i); S.shake(); i ? S.pop('와작!', POPS[i][0] * 1.6, POPS[i][1], { rot: POPS[i][2], c: '#e8a868' }) : S.pop('와작!', 0, -94, { big: 1, c: '#e8a868' }); crumbs(d * (40 - i * 13), 12 + i * 3); }); S.at(U + 40, () => { snd('wgrow'); S.pop('한입에!', d * 40, -128, { fs: 28, c: '#ffd9a8' }); }); const end = boom(S, B, { noShard: 1 }); S.at(B, () => { box.remove(); crumbs(0, 130, 2.4); snd('wcrunch', 5); }); S.at(R1, me.back); S.done = me.back;
    return S.run(end, (t) => {
      coat(pour(t, A, Z)); shine(t, Z); const n = nth(t, 5, HIT), h = n < 0 ? 0 : Math.exp(-(t - HIT(n)) / 70); if (t < B) { eat((n + 1) * .13); const a = (n + 1) * .7 + 3 * seg(t, U, B); T(box, rnd(-a, a) - d * 10 * h, 0, { r: -d * 6 * h }); redGlow(co, (n + 1) / 5); }
      let x, y = 0, r = 0, s = 1.14; const at = d * (100 - (n + 1) * 11); if (t < 420) { x = X0; y = Y0; } else if (n < 0) { [x, y] = arcTo(seg(t, 420, HIT(0), E.in), X0, Y0, d * 70, 0, 60); r = -d * 360 * seg(t, 420, HIT(0) - 60); } else if (t < U) { const q = n < 4 ? seg(t, HIT(n) + 30, HIT(n + 1)) : 0; x = at - d * 14 + d * 34 * Math.sin(q * Math.PI); r = -d * 18 * Math.cos(q * Math.PI * 2); s = .95 + .08 * h; } else if (t < B) { const q = seg(t, U, U + 330, E.back), z = seg(t, B - 130, B, E.in); s = mix(1.14, 2.3, q); x = mix(at + d * 30 * q, 0, z); y = -30 * q * (1 - z); r = d * 14 * q * (1 - z); } else { const z = seg(t, B + 450, R1, E.io); s = mix(2.3, 1.14, z); x = mix(0, X0, z); y = mix(0, Y0, z) - 40 * Math.sin(z * Math.PI); const c = t < B + 420 ? Math.sin((t - B) / 30) * .06 : 0; T(me, x, y, { sx: s * (1 + c), sy: s * (1 - c) }); return; }
      T(me, x, y, { r, sx: s, sy: s });
    });
  };

  /* ───── 원펀치 ───── */
  FX.punch = (S) => {
    const d = S.dir, lo = S.pup(), fist = S.spr('fist'), me = hero(S), X0 = S.WX, Y0 = S.WY + 6, f = -d, EDGE = d < 0 ? innerWidth - S.X : S.X; fist.style.opacity = 0;
    let bm = [9e9, 0], ch = 0; const X = S.X, Y = S.Y;
    S.draw = (g, t) => { const [b, w] = bm, q = (t - b) / 1000; if (q >= 0 && q < .62) { const k = 1 - seg(q, .12, .62), L = 900 * seg(q, 0, .1); [['rgba(255,190,70,.45)', 1.7], ['#ffe98a', 1.1], ['#fff', .6]].forEach(([c, z]) => { g.fillStyle = c; g.globalAlpha = Math.min(1, k * 1.4); g.beginPath(); g.moveTo(X + d * 30, Y); g.lineTo(X - d * 30, Y - w * z * k * .5); g.lineTo(X - d * L, Y - w * z * k); g.lineTo(X - d * L, Y + w * z * k); g.lineTo(X - d * 30, Y + w * z * k * .5); g.fill(); }); g.globalAlpha = 1; }
      if (ch) { g.globalAlpha = ch; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + Math.floor(t / 50) * .7, r0 = 120 + (i * 37 % 40), r1 = 620; g.fillStyle = i % 2 ? '#fff' : '#ffe98a'; g.beginPath(); g.moveTo(X + d * 10 + Math.cos(a) * r0, Y + Math.sin(a) * r0); g.lineTo(X + Math.cos(a - .022) * r1, Y + Math.sin(a - .022) * r1); g.lineTo(X + Math.cos(a + .022) * r1, Y + Math.sin(a + .022) * r1); g.fill(); } g.globalAlpha = 1; } };
    const wind = (n) => S.burst(n, () => ({ x: rnd(-60, 40) * -d, y: rnd(-90, 90), vx: -d * rnd(300, 900), vy: rnd(-60, 60), drag: 1.5, s: pick([4, 5, 6]), c: pick(['#fff', '#ffe98a', '#c9bfbb', '#a59c9a']), life: rnd(360, 800) }));
    if (!S.crush) {
      const W = 560, A = 1020, P = 1330, F = 1640, R0 = 2700, R1 = 3080; S.at(180, () => S.pop('……', X0, Y0 - 72, { fs: 26 })); [W, W + 150, W + 300].forEach((q) => S.at(q, () => snd('click'))); S.at(P, () => { snd('wpaw', 0); S.pop('톡', d * 34, -58, { fs: 20 }); });
      S.at(F - 90, () => { if (!S.still) invert(90); }); S.at(F, () => { snd('wpunch'); S.shake(true); S.flash('rgba(255,250,220,.9)', 260); S.pop('한 방!!', -d * 4, -96, { big: 1, c: '#ffe34a' }); bm = [F, 74]; wind(60); ring(S, 0, 0, '#fff', 14, 460, 7); }); S.at(F + 860, () => { S.pop('……끝?', d * 74, -74, { fs: 20 }); }); S.at(R1, me.back); S.done = me.back;
      return S.run(3180, (t) => {
        const w = seg(t, W, A - 60), b = seg(t, R0, R1, E.io); let x = mix(mix(X0, d * 112, w), X0, b), y = mix(mix(Y0, 0, w), Y0, b) - Math.abs(Math.sin((w + b) * Math.PI * 3)) * 5; T(me, x, y, { sx: 1.14, sy: 1.14, r: t > P - 110 && t < R0 ? f * 7 * seg(t, P - 110, P) * (1 - seg(t, F + 300, F + 500)) : 0 });
        const k = seg(t, P - 130, P, E.in) * (1 - seg(t, F + 300, F + 480)), p2 = seg(t, F - 40, F, E.in); T(fist, d * mix(92, 74 - 20 * p2, k), 6, { sx: f * mix(.4, .74, k), sy: mix(.4, .74, k), o: k > .03 ? 1 : 0 });
        ch = t > P && t < F ? seg(t, P, F) * .5 : 0; const q = (t - F) / 1000, h = t > P ? 1 : 0; if (q < 0) T(lo, h ? rnd(-1, 1) * 2.4 * seg(t, P, F) - d * 3 : 0, 0, { sx: 1 - .16 * h * seg(t, P, P + 80), sy: 1 + .05 * h }); else T(lo, -d * (EDGE + 160) * seg(q, 0, .2, E.in), 0, { sx: 1 + 5 * q, sy: Math.max(.3, 1 - 2.4 * q), r: 0, o: q > .22 ? 0 : 1 });
      });
    }
    // 압살: 연속 주먹 → 진심 펀치
    const HIT = (i) => 620 + i * 210, U = HIT(4) + 170, B = U + 900, R0 = B + 520, R1 = B + 980, gs = [0, 1, 2, 3].map(() => S.spr('fist')); gs.forEach((g) => { g.style.opacity = 0; }); S.at(150, () => { snd('whop'); }); for (let i = 0; i < 5; i++) { S.at(HIT(i), () => { snd('pound', i); S.shake(); i ? S.pop('퍽!', POPS[i][0] * 1.6, POPS[i][1], { rot: POPS[i][2], c: '#ffe27a' }) : S.pop('연속 펀치!', d * 36, -98, { big: 1, nb: 1, c: '#ffe34a' }); S.burst(12, () => ({ x: d * 30, y: rnd(-24, 24), vx: -d * rnd(-80, 260), vy: rnd(-200, 80), g: 420, s: pick([4, 5]), c: pick(['#fff', '#ffe27a']), life: 380 })); }); S.at(HIT(i) + 100, () => snd('wpaw', 5)); }
    S.at(U + 60, () => { snd('wcharge'); S.pop('진심…', d * 70, -112, { fs: 28, c: '#ff7a5a' }); }); S.at(B - 110, () => { if (!S.still) invert(110); }); const end = boom(S, B, { noShard: 0 }); S.at(B, () => { snd('wpunch'); lo.remove(); bm = [B, 150]; wind(110); ring(S, 0, 0, '#fff', 20, 560, 8); }); S.at(R1, me.back); S.done = me.back;
    return S.run(end, (t) => {
      const n = nth(t, 5, HIT), h = n < 0 ? 0 : Math.exp(-(t - HIT(n)) / 70), go = seg(t, 150, HIT(0) - 60, E.io), b = seg(t, R0, R1, E.io), wd = seg(t, U, U + 420, E.out), p = seg(t, B - 70, B, E.in); T(me, mix(mix(X0, d * 116, go), X0, b) + d * 22 * wd * (1 - p) * (1 - b), mix(mix(Y0, 0, go), Y0, b), { sx: 1.14, sy: 1.14, r: f * (10 * go * (1 - b)) - f * 24 * wd * (1 - p) + (wd > .5 && t < B ? rnd(-1.4, 1.4) : 0) });
      const fl = t > HIT(0) - 80 && t < U; gs.forEach((g, i) => { const q = ((t / 105) + i * .25) % 1, k = Math.sin(q * Math.PI); T(g, d * mix(100, 54, k), [-26, 14, -8, 30][i], { sx: f * .62, sy: .62, o: fl ? .35 + .6 * k : 0 }); }); const z = mix(.5, 1.25, wd); T(fist, d * mix(mix(92, 128, wd), 44, p), 4, { sx: f * z, sy: z, o: t > U && t < B + 300 ? 1 : 0 });
      ch = t > U + 200 && t < B ? seg(t, U + 200, B) * .7 : 0; if (t < B) { const a = (n + 1) * .9 + wd * 2; T(lo, rnd(-a, a) - d * 9 * h - d * (n + 1), rnd(-a, a) * .5, { sx: 1 - .18 * h, sy: 1 + .08 * h, r: (n % 2 ? 5 : -5) * h }); redGlow(lo, (n + 1) / 5); }
    });
  };

  /* ───── 공간 절단 ───── */
  FX.cutspace = (S) => {
    const d = S.dir, X = S.X, Y = S.Y, dark = el('div'), vd = el('div', 'wf__void'), LN = S.crush ? [[0, 6, -34], [4, -4, 24], [-6, 0, 82], [0, -20, -8], [2, 16, 58]] : [[0, 4, -34], [2, -6, 26], [-4, 0, 80]]; dark.style.cssText = `left:${-X}px;top:${-Y}px;width:${innerWidth}px;height:${innerHeight}px;opacity:0;background:rgba(6,2,20,.86)`; S.back.appendChild(dark); S.back.appendChild(vd); vd.style.opacity = 0; const ps = pieces(S, LN);
    const AT = S.crush ? (i) => 480 + i * 270 : (i) => 560 + i * 150, NL = LN.length; const dust = (n, v = 1) => S.burst(n, () => { const a = rnd(0, 6.28); return { x: Math.cos(a) * 40, y: Math.sin(a) * 40, vx: Math.cos(a) * rnd(30, 200) * v, vy: Math.sin(a) * rnd(30, 200) * v, drag: 1.2, s: pick([3, 4, 5]), c: pick(['#fff', '#c9a8ff', '#7a3aff', '#4aa8ff']), life: rnd(360, 800) }; });
    let hold = 0, gone = 9e9; S.draw = (g, t) => { LN.forEach((l, i) => { const q = t - AT(i); if (q < -10 || t > gone + 260) return; const k = seg(q, -10, 60, E.out), fade = Math.exp(-Math.max(0, q - 60) / 130); g.globalAlpha = Math.max(fade, hold) * (1 - seg(t, gone, gone + 260)); slashLine(g, X, Y, l, k, 1.5 + 5 * fade + (hold ? 1 : 0), '#fff', fade > .3 ? 'rgba(150,90,255,.6)' : 'rgba(122,58,255,.5)'); }); g.globalAlpha = 1; };
    const slip = (p, k) => { let x = 0, y = 0; LN.forEach(([, , a], i) => { const r = a * Math.PI / 180, v = p.side[i] * k(i); x += Math.cos(r) * v; y += Math.sin(r) * v; }); return [x, y]; };
    if (!S.crush) {
      const Q = 1500, F = 1960; S.at(120, () => { snd('whum'); }); LN.forEach((_, i) => S.at(AT(i), () => { snd('wslash', i); S.shake(); dust(8); if (i === 0) S.pop('서걱', d * 54, -58, { fs: 24, c: '#c9a8ff' }); })); S.at(AT(2) + 80, () => { hold = .55; }); S.at(Q, () => { snd('wslash', 4); S.pop('공간 절단!', d * 44, -98, { big: 1, c: '#c9a8ff' }); S.flash('rgba(160,110,255,.4)', 220); }); S.at(F, () => { gone = F; hold = 0; snd('wshat', 1); S.shake(); dust(50, 1.5); }); S.at(F + 460, () => { snd('wplop', 1); dust(14, .5); });
      return S.run(2850, (t) => {
        dark.style.opacity = seg(t, 60, 420) * (1 - seg(t, F + 350, F + 750)); const k = seg(t, Q, Q + 260, E.out), q = (t - F) / 1000, v = seg(t, Q - 60, Q + 120) * (1 - seg(t, F + 200, F + 480, E.in)); T(vd, 0, 0, { sx: .96 * (q > 0 ? 1 - seg(t, F + 200, F + 480, E.in) : 1), sy: .96, r: q > 0 ? 40 * seg(t, F + 100, F + 480, E.in) : 0, o: v });
        ps.forEach((p) => { const [x, y] = slip(p, () => 9 * k); if (q > 0) T(p, x + p.cx * 5 * q, y + p.cy * 2 * q - 60 * q + 620 * q * q, { r: p.cx * 9 * q, o: 1 - seg(q, .4, .7) }); else T(p, x, y); });
      });
    }
    const B = AT(4) + 700; S.at(60, () => snd('whum')); LN.forEach((_, i) => S.at(AT(i), () => { snd('wslash', i); snd('pound', i); S.shake(); dust(12 + i * 4); S.flash(`rgba(160,110,255,${.18 + i * .05})`, 170); i ? S.pop('서걱!', POPS[i][0] * 1.7, POPS[i][1], { rot: POPS[i][2], c: '#c9a8ff' }) : S.pop('공간 절단!', d * 44, -98, { big: 1, c: '#c9a8ff' }); })); S.at(AT(4) + 100, () => { hold = .7; }); S.at(B - 120, () => { invert(110); }); const end = boom(S, B, { noShard: 1 }); S.at(B, () => { gone = B; hold = 0; snd('wshat', 1); dust(110, 2.6); });
    return S.run(end, (t) => {
      const n = nth(t, 5, AT); dark.style.opacity = seg(t, 40, 380) * (1 - seg(t, B + 200, B + 600)); const su = seg(t, B - 300, B, E.in), q = (t - B) / 1000, a = (n + 1) * .5 + su * 3; T(vd, 0, 0, { sx: 1 + .12 * n, sy: 1 + .12 * n, o: n < 0 || q > 0 ? 0 : 1 }); const jx = rnd(-a, a), jy = rnd(-a, a);
      ps.forEach((p) => { const [x, y] = slip(p, (i) => (t > AT(i) ? 7 * seg(t, AT(i), AT(i) + 90, E.out) * (1 - .8 * su) : 0)); if (q > 0) T(p, x + p.cx * 14 * q, y + p.cy * 12 * q + 380 * q * q, { r: p.cx * 20 * q, o: 1 - seg(q, .3, .6) }); else T(p, x + jx, y + jy); redGlow(p, q > 0 ? 0 : (n + 1) / 9); });
    });
  };

  /* ───── 지우개 ───── */
  FX.eraser = (S) => {
    const d = S.dir, gh = S.pup(null, S.back), er = S.spr('eraser'); gh.a.style.filter = 'grayscale(.8)'; gh.style.opacity = 0; const rub = (x, y, n) => S.burst(n, () => ({ x: x + rnd(-24, 24), y: y + rnd(-4, 12), vx: rnd(-90, 90), vy: rnd(-90, 10), g: 460, fl: rnd(48, 58), s: pick([3, 4, 5]), c: Math.random() < .5 ? S.col(rnd(0, 22), cl(y / 4 + 11, 0, 21)) : pick(['#e8e4ec', '#a8a4b0', '#6d686c']), life: rnd(700, 1300) }));
    if (!S.crush) {
      const lo = S.pup(), A = 480, Z = 1940, NR = 6, N = 22, jit = [...Array(N)].map((_, i) => Math.sin(i * 2.3) * .03), sw = (Z - A) / NR, W = 2180; S.at(A - 40, () => S.pop('쓱쓱', d * 58, -64, { fs: 24, c: '#9ac4ff' })); for (let i = 0; i < NR; i++) S.at(A + i * sw, () => snd('wrub', i)); S.at(A + 2 * sw, () => { S.pop('벅벅!', 0, -92, { big: 1, c: '#9ac4ff' }); }); S.at(A + 4 * sw, () => S.pop('쓱쓱', -d * 56, -10, { fs: 22, c: '#9ac4ff' }));
      S.at(W, () => { snd('wdust'); S.pop('후~', d * 62, 6, { fs: 24 }); S.burst(46, () => ({ x: rnd(-44, 44), y: rnd(20, 54), vx: -d * rnd(120, 420), vy: rnd(-130, -10), g: 60, drag: 1, s: pick([3, 4, 5]), c: pick(['#e8e4ec', '#a8a4b0', '#6d686c', S.col(rnd(0, 22), rnd(0, 22))]), life: rnd(500, 1000) })); }); S.done = () => { gh.style.opacity = .22; S.leave(gh); };
      return S.run(2850, (t) => {
        const k = seg(t, A, Z), r = k * NR, i = Math.min(NR - 1, Math.floor(r)), u = r - i, side = i % 2 ? 1 - u : u, ex = d * (44 - 88 * E.io(side)), top = i / NR, bot = (i + 1) / NR; let x = ex, y = -44 + 88 * mix(top, bot, .5) - 6; if (t < A) { const q = seg(t, 160, A - 60, E.out); x = mix(d * 220, d * 44, q); y = mix(-150, -40, q); } else if (t > Z) { const q = seg(t, Z + 60, Z + 380, E.in); x = ex + d * 60 * q; y -= 330 * q; }
        T(er, x, y, { r: t > A && t < Z ? (i % 2 ? 1 : -1) * d * 9 : -8, sx: 1.05, sy: 1.05, o: seg(t, 160, 220) }); if (t > A && t < Z) rub(x, y + 10, 2);
        const pts = []; if (k < 1) { for (let c = 0; c <= N; c++) { const px = c / N, wiped = d < 0 ? (i % 2 ? px > 1 - (1 - side) - .04 : px < side + .04) : (i % 2 ? px < 1 - side + .04 : px > 1 - side - .04), yy = cl((wiped ? bot : top) + (k > 0 ? jit[c % N] : 0)); pts.push(`${(px * 100).toFixed(1)}% ${(yy * 100).toFixed(1)}%`); } lo.a.style.clipPath = k > 0 ? `polygon(${pts.join(',')},100% 100%,0 100%)` : ''; } else lo.style.opacity = 0;
        const sh = t > A && t < Z ? Math.cos(t / 40) * 1.6 : 0; T(lo, sh, 0, { o: k < 1 ? 1 : 0 }); T(gh, sh, 0, { o: k > 0 ? .22 : 0 });
      });
    }
    // 압살: 다섯 번 벅벅 → 종이처럼 구겨서 내던지기
    const OD = [2, 0, 4, 1, 3], bs = OD.map((o) => { const p = S.pup(); p.o = o; return p; }), wad = S.spr('wad'), HIT = (i) => 480 + i * 250, U = HIT(4) + 260, C = U + 280, B = C + 520; wad.style.opacity = 0; for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('wrub', i); snd('pound', i); S.shake(); i ? S.pop('벅!', POPS[i][0] * 1.7, POPS[i][1], { rot: POPS[i][2], c: '#9ac4ff' }) : S.pop('벅벅벅!', 0, -96, { big: 1, c: '#9ac4ff' }); });
    S.at(U, () => { snd('wcrumple'); S.pop('에잇!', d * 50, -80, { fs: 26 }); }); S.at(C + 60, () => snd('whop')); S.at(B - 200, () => snd('wfall')); const end = boom(S, B, { noShard: 1 }); S.at(B, () => { wad.remove(); S.burst(90, () => { const a = rnd(0, 6.28), v = rnd(60, 460); return { x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 420, drag: .8, s: pick([5, 7, 9]), c: Math.random() < .5 ? pick(['#fff', '#ece6da', '#bdb4a4']) : S.col(rnd(0, 22), rnd(0, 22)), life: rnd(700, 1300) }; }); });
    return S.run(end, (t) => {
      const n = nth(t, 5, HIT), cr = seg(t, U, C, E.in), sh = n < 0 || t > U ? 0 : Math.cos(t / 22) * (2 + n * .6); let ex = d * 190, ey = -120; if (n < 0) { const q = seg(t, 120, HIT(0) - 40, E.out); ex = mix(d * 200, d * 50, q); ey = mix(-140, 0, q); } else if (t < U) { const q = seg(t, HIT(n), HIT(n) + 200), y = -44 + 17.6 * (OD[n] + .5) - 6; ex = d * (48 - 96 * (q < .5 ? E.io(q * 2) : 1 - E.io((q - .5) * 2))); ey = y; rub(ex, ey + 10, 3); } else { const q = seg(t, U, U + 240, E.in); ex = d * mix(48, 200, q); ey = -220 * q; }
      T(er, ex, ey, { r: Math.sin(t / 30) * 8 * (n < 0 ? 0 : 1), sx: 1.15, sy: 1.15, o: seg(t, 120, 180) * (t > U + 240 ? 0 : 1) });
      bs.forEach((p, i) => { const e = seg(t, HIT(i), HIT(i) + 110), a = p.o / 5 * 100, x0 = d < 0 ? e * 100 : 0, x1 = d < 0 ? 0 : e * 100; p.a.style.clipPath = `inset(${a}% ${x1}% ${80 - a}% ${x0}%)`; T(p, sh, 0, { o: e < 1 ? 1 : 0 }); redGlow(p, (n + 1) / 8); }); T(gh, sh, 0, { o: n >= 0 && cr < 1 ? .3 : 0, sx: 1 - .62 * cr, sy: 1 - .62 * cr, r: 50 * cr });
      const q = seg(t, C, C + 300, E.out), z = seg(t, B - 200, B, E.in); if (t < B) T(wad, 0, -190 * q * (1 - z), { r: t * .9, sx: mix(.4, 1.1, seg(t, U + 120, C, E.back)) * (1 + .5 * z), sy: mix(.4, 1.1, seg(t, U + 120, C, E.back)) * (1 + .5 * z), o: seg(t, U + 100, U + 200) });
    });
  };

  /* ───── 6묶음 공통 ───── */
  const stick = (p, e, x, y, o) => { e.style.position = 'absolute'; e.style.left = e.style.top = '44px'; p.appendChild(e); T(e, x, y, o); return e; };   // 사진에 붙어 같이 움직이는 것
  const spray = (S, n, o) => S.burst(n, () => { const a = rnd(0, 6.28), v = rnd(o.v0 || 60, o.v || 260); return { x: o.x || 0, y: o.y || 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0), g: o.g == null ? 420 : o.g, drag: o.drag || .6, s: pick(o.s || [4, 5]), c: pick(o.c), life: rnd(360, o.life || 760) }; });

  /* ───── 무한성 ───── */
  FX.infinity = (S) => {
    const d = S.dir, HY = 54, Z = .9, dark = el('div'); dark.style.cssText = `left:${-S.X}px;top:${-S.Y}px;width:${innerWidth}px;height:${innerHeight}px;opacity:0;background:radial-gradient(circle at ${S.X}px ${S.Y + 30}px,rgba(150,70,20,.25),rgba(16,4,24,.86) 62%)`; S.back.appendChild(dark);
    // 뒤에 둥둥 떠 있는 방문들: 비파가 울릴 때마다 드르륵 미끄러져요
    const fl = [[-120, -190, 24], [96, -230, -38], [-30, -262, 90], [150, -96, 64], [-150, 128, -52], [60, 190, 16], [-64, 232, -12], [156, 132, 40]].map(([x, y, r]) => { const e = S.spr('if-door', S.back); e.style.opacity = 0; return { e, x, y, r }; });
    const room = (t, o, n) => { dark.style.opacity = o; fl.forEach((f, i) => { const a = f.r * Math.PI / 180, q = ((i % 2 ? 1 : -1) * 26) * n; T(f.e, f.x + Math.cos(a) * q, f.y + Math.sin(a) * q + Math.sin(t / 500 + i) * 4, { r: f.r, sx: .9, sy: .9, o: o * .62 }); }); };
    const hatch = (p, flip) => { const M = el('div', 'wf__l'), H = el('div', 'wf__hatch'); p.appendChild(M); M.appendChild(H); S.spr('if-hole', H); const in_ = S.pup(null, H); in_.style.opacity = 0; const a = S.spr('if-door', H), b = S.spr('if-door', H), ed = el('div', 'wf__edge'), top = S.pup(null, ed); M.appendChild(ed); const sl = S.spr('if-sill', M); T(sl, 0, 36, { sx: .94 }); M.open = (k) => { T(a, -39 - 82 * k, 0); T(b, 39 + 82 * k, 0); }; M.place = (k, y, x = 0) => { T(M, x, y, { sx: Z * k, sy: Z * (flip ? -1 : 1) * Math.min(1, k * 1.3), o: k > .02 ? 1 : 0 }); }; M.in_ = in_; M.top = top; M.open(0); return M; };
    const M = hatch(S.mid), L = 1 / Z;
    // 떨어지는 사진: k 0 바닥 위 → 1 아득히 먼 방 (앞 문틀에 가려지다가 안쪽으로 넘어가요)
    const fall = (k, r, y0 = -HY * L) => { if (k < .45) { const q = E.in(k / .45), s = mix(1, .5, q) * L; T(M.top, 0, mix(y0, 4, q), { r, sx: s, sy: s, o: 1 }); M.in_.style.opacity = 0; } else { const q = (k - .45) / .55, s = mix(.5, .05, E.out(q)) * L; M.top.style.opacity = 0; T(M.in_, 0, mix(4, 0, q), { r, sx: s, sy: s, o: q >= 1 ? 0 : 1 }); M.in_.style.filter = `brightness(${mix(1, .55, q).toFixed(2)})`; } };
    const bw = S.spr('if-biwa'), pk = S.spr('if-pick'), biwa = (t, o, hit) => { const h = hit < 0 ? 0 : Math.exp(-(t - hit) / 110), BX = d * 96, BY = 4 + 60 * (1 - o); T(bw, BX + Math.sin(t / 13) * 2.4 * h, BY, { r: d * 20, o: Math.min(1, o * 2), sx: .94, sy: .94 }); T(pk, BX - d * 4 - d * 2, BY + 32 + (hit < 0 ? -12 : mix(16, -12, seg(t, hit + 60, hit + 330, E.io))), { r: d * 14, sx: -d, o: Math.min(1, o * 2) }); };
    const note = (k) => { snd('wbiwa', k); ring(S, d * 96, 30, '#ffe0a0', 5, 520, 3); S.burst(10, () => ({ x: d * 96 + rnd(-16, 16), y: 20, vx: rnd(-90, 90), vy: rnd(-150, -40), g: 40, s: 4, c: pick(['#ffe0a0', '#ff9a4a', '#fff']), life: 620 })); };
    if (!S.crush) {
      const P1 = 560, P2 = 1040, FA = 1400, CL = 2260, sw = S.spr('sweat'); sw.style.opacity = 0; S.at(P1, () => { note(0); S.pop('띵…', d * 92, -88, { fs: 24, c: '#ffe0a0' }); }); S.at(P2, () => { note(1); snd('wdoor'); S.shake(); S.pop('드르륵!', 0, 108, { fs: 24, c: '#ffe0a0' }); }); S.at(P2 + 170, () => S.pop('어?', -d * 46, -58, { fs: 22 })); S.at(FA, () => { snd('wfall'); S.pop('으아아아…', 0, -84, { fs: 24 }); });
      S.at(CL, () => { snd('wshut'); S.shake(); S.pop('탁!', 0, -30, { big: 1, c: '#ffe0a0' }); S.puffs(64, 66); });
      S.done = () => { T(M, 0, 14, { sx: .6, sy: .6 }); M.top.style.opacity = M.in_.style.opacity = 0; S.leave(M); };
      return S.run(3150, (t) => {
        const o = seg(t, 120, 480) * (1 - seg(t, 2640, 2960)), hit = t >= P2 ? P2 : t >= P1 ? P1 : -1; room(t, o, E.back(seg(t, P1, P1 + 240)) + E.back(seg(t, P2, P2 + 240))); biwa(t, seg(t, 180, 470, E.out) * (1 - seg(t, 2500, 2760)), hit);
        const fin = seg(t, 2700, 3050, E.io), b = t > CL ? Math.exp(-(t - CL) / 70) * 4 * Math.cos((t - CL) / 16) : 0; M.place(seg(t, 620, 860, E.back) * mix(1, .6 / Z, fin), mix(HY, 14, fin) + b); M.open(seg(t, P2, P2 + 170, E.out) * (1 - seg(t, CL - 130, CL, E.in)));
        // 문이 열려도 잠깐은 안 떨어져요 (만화처럼 허둥지둥)
        const w = t > P2 && t < FA ? Math.sin(t / 22) * 5 : 0; fall(seg(t, FA, FA + 720), t < FA ? w : -d * (t - FA) * .5); if (t < FA) T(M.top, w * .4, -HY * L, { r: w, sx: L, sy: L, o: 1 }); if (t < 860) { M.top.style.opacity = 0; if (!S.pp0) { S.pp0 = S.pup(); } T(S.pp0, 0, 0); } else if (S.pp0) { S.pp0.remove(); S.pp0 = null; }
        T(sw, 36, -34 + ((t / 5) % 30), { o: t > P2 + 120 && t < FA ? 1 : 0 });
      });
    }
    // 압살: 천장 문 ↔ 바닥 문, 빙글빙글 계속 떨어지다가… 바닥 문이 닫혀요
    const HIT = (i) => 620 + i * 250, B = HIT(4) + 560, U = hatch(S.back, 1), CY = -142, lo = S.pup(null, S.front); [M, U].forEach((m) => { m.top.style.opacity = 0; }); S.at(330, () => { note(1); snd('wdoor'); });
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { note(i); snd('pound', i); S.shake(); i ? S.pop('또!', POPS[i][0] * 1.6, POPS[i][1], { rot: POPS[i][2], c: '#ffe0a0' }) : S.pop('띵!', 0, -92, { big: 1, c: '#ffe0a0' }); spray(S, 10 + i * 3, { y: HY, up: 120, c: ['#ffe0a0', '#e89a3a', '#f6e8c8'] }); });
    S.at(B - 170, () => { snd('wshut'); S.pop('탁!', d * 64, 86, { fs: 30, c: '#ffe0a0' }); }); const end = boom(S, B, { y: 10 }); S.at(B, () => { lo.remove(); M.remove(); spray(S, 90, { y: 40, v: 520, up: 180, g: 800, life: 1300, s: [6, 8, 10], c: ['#f6e8c8', '#a8622a', '#7a4020', '#fff'] }); });
    return S.run(end, (t) => {
      const n = nth(t, 5, HIT), o = seg(t, 0, 260) * (1 - seg(t, B + 500, B + 1000)), am = (n + 1) * .6; room(t, o, (n + 1) * .8 + (n < 0 ? 0 : E.out(seg(t, HIT(n), HIT(n) + 120)) * .3)); biwa(t, seg(t, 40, 280, E.out) * (1 - seg(t, B, B + 260)), n < 0 ? (t > 330 ? 330 : -1) : HIT(n));
      U.place(seg(t, 200, 380, E.back) * (1 - seg(t, B, B + 200)), CY); U.open(seg(t, 380, 480)); if (t >= B) return; M.place(seg(t, 120, 320, E.back), HY + rnd(-am, am)); M.open(seg(t, 330, 440, E.out) * (1 - seg(t, B - 250, B - 170, E.in)));
      let y = 0, s = 1; if (t < HIT(0)) { const q = seg(t, 470, HIT(0), E.in); y = mix(0, HY, q); s = mix(1, .2, q); } else { const e = n < 4 ? HIT(n + 1) : B, q = seg(t, HIT(n), e), k = E.in(q) * .75 + q * .25, last = n === 4; y = mix(CY, last ? 14 : HY, k); s = q < .35 ? mix(.15, 1, q / .35) : last ? 1 : mix(1, .2, seg(q, .7, 1)); }
      T(lo, 0, y, { r: -d * (t > 470 ? (t - 470) * .62 : 0) * (n === 4 ? 1.2 : 1), sx: s, sy: s }); redGlow(lo, (n + 1) / 5);
    });
  };

  /* ───── 몬스터 캡슐 ───── */
  const CPC = ['#b8fff0', '#4ecdb8', '#fff8c0', '#fff'];
  FX.capsule = (S) => {
    const d = S.dir, lo = S.pup(), wh = el('div'), G = el('div', 'wf__l'); S.front.appendChild(G); wh.style.cssText = 'position:absolute;inset:0;background:#e8fff8;opacity:0;box-shadow:0 0 22px #8affe0'; lo.appendChild(wh);
    const l = S.spr('cp-l', G), r = S.spr('cp-r', G), w = S.spr('cp', G); let on = 0;
    const cap = (x, y, o = {}) => { const k = o.open || 0, s = o.s || 1; T(G, x, y, { r: o.r || 0, sx: s * (o.sx || 1), sy: s * (o.sy || 1) }); w.style.opacity = k ? 0 : 1; l.style.opacity = r.style.opacity = k ? 1 : 0; T(l, -15 * k, -4 * k, { r: -32 * k }); T(r, 15 * k, -4 * k, { r: 32 * k }); G.x = x; G.y = y; };
    let bm = 0, sz = 44; S.draw = (g, t) => { if (bm < .02) return; const x0 = S.X + G.x, y0 = S.Y + G.y, f = .75 + .25 * Math.sin(t / 24); [[1, 'rgba(120,255,220,.4)'], [.6, 'rgba(255,255,255,.65)']].forEach(([z, c]) => { g.globalAlpha = bm * f; g.fillStyle = c; g.beginPath(); g.moveTo(x0 - 5, y0); g.lineTo(x0 + 5, y0); g.lineTo(S.X + lo.x + sz * z, S.Y + lo.y); g.lineTo(S.X + lo.x - sz * z, S.Y + lo.y); g.fill(); }); g.globalAlpha = 1; };
    const body = (x, y, s, v, o = {}) => { lo.x = x; lo.y = y; sz = 44 * s; T(lo, x, y, { sx: s * (o.sx || 1), sy: s * (o.sy || 1), r: o.r || 0, o: s < .08 ? 0 : 1 }); wh.style.opacity = v; };
    const X0 = S.WX, Y0 = S.WY, AX = d * 30, AY = -92, GY = 30;
    // 빨려 들어가기: k 0 그대로 → 1 캡슐 속
    const suck = (k) => { const q = E.in(k); body(mix(0, AX, q) + Math.sin(k * 20) * 4 * (1 - k), mix(0, AY, q), mix(1, .05, q), cl(k * 3.4), { r: -d * 200 * q }); };
    if (!S.crush) {
      const H = 620, IN = 760, C = 1200, FL = 1480, WB = [1700, 2080, 2460], K0 = 2860; S.at(230, () => { snd('whop'); S.pop('가랏!', cl(X0, -S.X + 50, innerWidth - S.X - 50), Y0 - 70, { fs: 24, c: '#b8fff0' }); }); S.at(H, () => { snd('wplop', 1); S.flash('rgba(220,255,245,.55)', 180); spray(S, 14, { x: AX, y: AY, c: CPC }); }); S.at(IN, () => snd('wbeam')); S.at(C, () => { snd('wshut'); }); S.at(FL, () => { snd('pound', 0); S.puffs(56, 40); });
      WB.forEach((q, i) => S.at(q, () => { snd('wwob', i); S.pop(['흔들', '흔들…', '흔들……'][i], (i % 2 ? -1 : 1) * 62, -4 - i * 8, { fs: 20, rot: (i % 2 ? -8 : 8) }); }));
      S.at(K0, () => { on = 1; w.set('cp-on'); snd('wcatch'); S.pop('딸깍!', 0, -52, { big: 1, c: '#ffe34a' }); ring(S, 0, GY, '#ffe34a', 5, 460, 4); spray(S, 26, { y: GY - 10, up: 130, c: ['#ffe34a', '#fff', '#b8fff0'], life: 900 }); buzz([30, 40, 60]); }); S.done = () => { w.set('cp-on'); cap(0, 14); S.leave(G); };
      return S.run(3650, (t) => {
        if (t < H) { const q = seg(t, 230, H), [x, y] = arcTo(q, X0, Y0, AX, AY, 46); cap(x, y, { r: -d * 720 * q, s: t < 230 ? 0.01 : mix(.6, 1, cl(q * 3)) }); body(t > 400 ? rnd(-1.4, 1.4) : 0, 0, 1, 0); return; }
        if (t < C) { cap(AX, AY + Math.sin(t / 60) * 2, { open: E.back(seg(t, H, H + 140)) * (1 - seg(t, C - 90, C, E.in)) || .001 }); const k = seg(t, IN, C - 90); suck(k); bm = seg(t, IN - 90, IN) * (1 - seg(t, C - 130, C - 60)); if (k > 0 && k < 1 && Math.random() < .7) S.p({ x: lo.x + rnd(-30, 30) * (1 - k), y: lo.y + rnd(-30, 30) * (1 - k), to: [AX, AY], s: 4, c: pick(CPC), life: 420 }); return; }
        bm = 0; lo.style.opacity = 0; const y = t < FL ? mix(AY, GY, seg(t, C + 60, FL, E.in)) : GY - Math.abs(Math.sin(seg(t, FL, FL + 190) * Math.PI)) * 11, x = mix(AX, 0, seg(t, C + 60, FL)); let r = 0; WB.forEach((q) => { if (t > q && t < q + 300) r = Math.sin((t - q) / 300 * Math.PI * 2) * 26 * (1 - (t - q) / 700); }); const p = on ? Math.sin(seg(t, K0, K0 + 240) * Math.PI) * .2 : 0, e = seg(t, 3300, 3560, E.io);
        cap(x + r * .7, mix(y, 14, e), { r, s: 1 + p });
      });
    }
    // 압살: 두 번 튀어나오고 → 집채만 한 캡슐이 꿀꺽, 안에서 우당탕
    const TH = [120, 1000], GA = 2330, HIT = (i) => GA + 330 + i * 130, B = HIT(5) + 60; TH.forEach((a, j) => { S.at(a, () => snd('whop')); S.at(a + 260, () => { snd('wplop', 1); snd('wbeam'); S.flash('rgba(220,255,245,.5)', 140); }); S.at(a + 500, () => snd('wwob', j)); S.at(a + 720, () => { snd('boom'); S.shake(); S.pop(j ? '또 튕!' : '튕!', 0, -90, { big: 1, c: '#ff9a8a' }); spray(S, 30, { v: 360, c: CPC.concat('#d0a878') }); }); });
    S.at(GA - 430, () => { S.pop('그렇다면…', 0, 72, { fs: 22, c: '#b8fff0' }); snd('wcharge'); }); S.at(GA + 130, () => { snd('pound', 4); S.shake(true); S.pop('꿀꺽!', 0, -128, { big: 1, c: '#b8fff0' }); S.puffs(60, 110); }); for (let i = 0; i < 5; i++) S.at(HIT(i), () => { snd('pound', i); S.shake(); S.pop(['쿵', '쾅', '우당', '탕탕', '살려!'][i], POPS[i][0] * 2.3, POPS[i][1] * 1.3, { rot: POPS[i][2], fs: 24 }); });
    const end = boom(S, B); S.at(B, () => { G.remove(); spray(S, 90, { v: 560, up: 120, g: 700, life: 1300, s: [6, 8, 10], c: CPC.concat('#2a8a86', '#fbe8c6', '#ffe34a') }); });
    return S.run(end, (t) => {
      if (t >= B) return; const j = t < TH[1] ? 0 : 1, a = TH[j], u = t - a; bm = 0;
      if (t < GA) { if (u < 0) { cap(X0, Y0, { s: .01 }); body(0, 0, 1, 0); } else if (u < 260) { const q = u / 260, [x, y] = arcTo(q, X0, Y0, AX, AY, 34); cap(x, y, { r: -d * 720 * q }); body(0, 0, 1, 0); } else if (u < 480) { const k = (u - 260) / 220; cap(AX, AY, { open: Math.sin(k * Math.PI) || .001 }); suck(cl(k * 1.15)); bm = Math.sin(k * Math.PI); } else if (u < 720) { const k = (u - 480) / 240; lo.style.opacity = 0; cap(mix(AX, 0, k) + rnd(-5, 5), mix(AY, 0, E.out(cl(k * 1.6))) + rnd(-4, 4), { s: 1 + .35 * k, r: rnd(-14, 14) }); } else { const k = (u - 720) / 1000, s = E.back(cl(k * 5)); body(0, 0, Math.max(.1, s), 1 - cl(k * 6)); const fly = k * 1000; G.style.opacity = 1; cap(d * fly * .5, -fly * .7 + 900 * k * k, { open: 1.4, r: d * k * 900, s: k > .5 ? .01 : 1 }); redGlow(lo, (j + 1) / 3); if (t > TH[1] + 1080) body(rnd(-2, 2), 0, 1, 0); } return; }
      const q = seg(t, GA, GA + 130, E.in), n = nth(t, 5, HIT), h = n < 0 ? 0 : Math.exp(-(t - HIT(n)) / 60), z = seg(t, B - 200, B, E.in); body(0, 0, 1, 0); if (q >= 1) lo.style.opacity = 0; cap(d * 16 + (n % 2 ? 1 : -1) * 12 * h + rnd(-3, 3) * z, mix(-S.Y - 180, -6, q) - 10 * h, { s: 2.3 + .3 * z, r: (n % 2 ? 9 : -9) * h, sx: 1 + .12 * h, sy: 1 - .1 * h }); redGlow(G, cl((n + 1) / 5));
    });
  };

  /* ───── 인형뽑기 ───── */
  FX.claw = (S) => {
    const d = S.dir, CX = d * 58, CY = 74, Q = .76, TOP = -S.Y - 90, bk = S.spr('cl-back', S.back), lo = S.pup(), fr = S.spr('cl-front'), line = el('div'), cw = S.spr('cl-claw0'); line.style.cssText = `width:6px;height:900px;margin:-900px 0 0 -3px;background:linear-gradient(90deg,#dfe8f0,#8391a1 60%,#39414f)`; S.front.insertBefore(line, cw);
    const claw = (x, y, r = 0) => { T(cw, x, y - 26, { r, sx: .94, sy: .94 }); T(line, x, y - 86); }, box = (k, x = CX) => { const y = CY + 190 * (1 - k); T(fr, x, y, { sx: Q, sy: Q, o: k > .01 ? 1 : 0 }); T(bk, x, y - 36, { sx: Q, sy: Q, o: k > .01 ? 1 : 0 }); };
    const coins = (n, x, y) => spray(S, n, { x, y, v: 320, up: 200, g: 620, life: 1100, s: [4, 6], c: ['#ffe34a', '#ff8ab0', '#8ae4ff', '#b8a0ff', '#fff'] });
    if (!S.crush) {
      const A = 760, LF = 1000, MV = 1480, DR = 2060, LD = 2330; S.at(140, () => { snd('wmotor', .6); S.pop('위이잉', d * 54, -96, { fs: 20, c: '#ffb0c8' }); }); S.at(A, () => { cw.set('cl-claw1'); snd('wshut'); S.pop('덥석!', 0, -92, { fs: 28, c: '#ffb0c8' }); }); S.at(LF, () => snd('wmotor', .95)); S.at(MV - 60, () => S.pop('제발…', d * 74, -128, { fs: 20 })); S.at(DR, () => { cw.set('cl-claw0'); snd('wplop'); });
      S.at(LD, () => { snd('pound', 2); S.shake(); }); S.at(LD + 90, () => { snd('wcatch'); S.pop('뽑았다!', CX * .5, -60, { big: 1, c: '#ffe34a' }); coins(46, CX, 40); });
      const park = (k) => { const a = mix(Q, .66, k), b = mix(Q, .6, k), x = CX * (1 - k); T(bk, x, mix(CY - 36, 0, k), { sx: a, sy: b }); T(lo, x, mix(52, -4, k), { sx: mix(.74, .58, k), sy: mix(.74, .58, k), r: d * 8 }); T(fr, x, mix(CY, 24, k), { sx: a, sy: b }); }; S.done = () => { park(1); line.remove(); S.leave([bk, lo, fr]); };
      return S.run(3250, (t) => {
        const sw = t > LF ? Math.sin((t - LF) / 120) * 6 * (1 - seg(t, DR - 160, DR)) : 0, y = t < LF ? 0 : -96 * seg(t, LF, MV, E.io), x = CX * seg(t, MV, DR - 130, E.io); box(seg(t, 1180, 1460, E.back));
        const up = seg(t, LD, LD + 420, E.in), cy = t < A ? mix(TOP, 0, seg(t, 140, A - 70, E.out)) : y; claw(x, cy + up * (TOP - 40), t < DR ? sw * .5 : 0);
        if (t < DR) { const b = t > A && t < LF ? Math.exp(-(t - A) / 80) * 7 : 0; T(lo, x + sw * .6, y + b, { r: sw * 1.5, sx: 1 - b * .012 }); } else { const q = seg(t, DR, LD, E.in), e = Math.min(1, (t - LD) / 260); T(lo, x, mix(y, 52, q) - (t > LD ? Math.sin(cl(e) * Math.PI) * 18 : 0), { r: mix(0, d * 8, q), sx: mix(1, .74, q), sy: mix(1, .74, q) }); }
        if (t > 2820) park(seg(t, 2820, 3120, E.io));
      });
    }
    // 압살: 놓치고, 또 놓치고 → 세 번째는 아주 높이 데려가서
    const AT = [[420, 700, -74, 860], [1080, 1400, -128, 1590]], A3 = 1830, UP = 2230, MV = 2420, DR = 2560, B = 2760; S.at(60, () => snd('wmotor', .3));
    AT.forEach(([g, u, , h], j) => { S.at(g, () => { cw.set('cl-claw1'); snd('wshut'); S.pop('덥석', d * 56, -70, { fs: 22, c: '#ffb0c8' }); }); S.at(g + 60, () => snd('wmotor', .25)); S.at(u, () => { cw.set('cl-claw0'); snd('wplop'); }); S.at(h, () => { snd('pound', 1 + j * 2); S.shake(); S.puffs(52, 54); S.pop(j ? '아 또!!' : '앗!', 0, -88, { big: 1, nb: 1, c: '#ff9a8a' }); spray(S, 16 + j * 8, { y: 40, up: 120, c: ['#fff', '#ffe34a', '#ff8ab0'] }); }); });
    S.at(A3, () => { cw.set('cl-claw1'); snd('wshut'); S.pop('이번엔 진짜', 0, 74, { fs: 24, c: '#ffe34a' }); }); S.at(A3 + 60, () => snd('wmotor', .5)); S.at(DR, () => { cw.set('cl-claw0'); snd('wfall'); });
    const end = boom(S, B, { x: CX, y: 44 }); S.at(B, () => { [lo, fr, bk].forEach((e) => e.remove()); snd('wcatch'); coins(120, CX, 40); });
    return S.run(end, (t) => {
      let y = 0, x = 0, r = 0, c = 0, sq = 0; const fell = nth(t, 2, (i) => AT[i][3]);
      if (t < A3) { c = mix(TOP, 0, seg(t, 60, AT[0][0] - 20, E.out)); AT.forEach(([g, u, top, h], j) => { if (t >= g && t < h) { y = t < u ? top * seg(t, g + 50, u - 30, E.io) : mix(top, 0, seg(t, u, h, E.in)); r = t < u ? Math.sin(t / 34) * 6 : d * 20 * seg(t, u, h); } if (t >= g) c = t < u ? y : mix(top, 0, seg(t, h + 30, (j ? A3 : AT[1][0]) - 20, E.io)); if (t >= h) sq = Math.max(sq, t > h ? Math.exp(-(t - h) / 90) * (j ? .34 : .24) : 0); }); }
      else { y = -176 * seg(t, A3 + 50, UP, E.io); x = CX * seg(t, UP, MV, E.io); r = Math.sin(t / 30) * 7; c = y; if (t > DR) { const q = seg(t, DR, B, E.in); y = mix(-176, 50, q); r = d * 540 * q; c = mix(-176, TOP, seg(t, DR + 60, B + 260, E.in)); } }
      claw(x, c); if (t >= B) return; box(seg(t, 1900, 2150, E.back)); const s = t > DR ? mix(1, .8, seg(t, DR, B)) : 1; T(lo, x, y + 40 * sq, { r, sx: s * (1 + sq), sy: s * (1 - sq) }); redGlow(lo, (fell + 1 + (t > A3 ? 2 : 0)) / 4);
    });
  };

  /* ───── 총알 세례 ───── */
  const GUN = {   // 그림, 크기, 총구까지 거리(px), 뜨는 높이
    water: ['gn-water', 1, 44, 0], pistol: ['gun', 1.25, 40, 4], shot: ['gn-shot', .95, 70, 2], mg: ['gn-mg', .95, 74, 6], gat: ['gn-gat0', .95, 80, 4], baz: ['gn-baz', .84, 88, -4]
  };
  FX.guns = (S) => {
    const d = S.dir, lo = S.pup(), GX = d * Math.min(122, Math.abs(S.WX) + 6), gs = {}, hl = [], tr = []; Object.keys(GUN).forEach((k) => { gs[k] = S.spr(GUN[k][0]); gs[k].style.opacity = 0; }); const shell = S.spr('gn-shell'); shell.style.opacity = 0;
    let kick = 0, last = -999, spin = 0; const mx = (k) => GX - d * GUN[k][2] * .72;
    S.draw = (g, t) => { for (let i = tr.length - 1; i >= 0; i--) { const q = (t - tr[i][0]) / 90; if (q >= 1) { tr.splice(i, 1); continue; } const [, x0, y0, x1, y1, c] = tr[i]; g.globalAlpha = 1 - q; g.lineWidth = 4; g.strokeStyle = c; g.beginPath(); g.moveTo(S.X + mix(x0, x1, q * .6), S.Y + mix(y0, y1, q * .6)); g.lineTo(S.X + x1, S.Y + y1); g.stroke(); } g.globalAlpha = 1; };
    const hole = (x, y) => { if (hl.length < 15) hl.push(stick(lo, S.spr('gn-hole'), x, y, { r: rnd(0, 90), sx: .62, sy: .62 })); };
    const fire = (k, o = {}) => { const x0 = mx(k), y0 = GUN[k][3] - 6, n = o.n || 1; last = S.t; kick = o.kick || 8; S.burst(7, () => ({ x: x0, y: y0, vx: -d * rnd(20, 260), vy: rnd(-90, 90), s: pick([5, 6, 8]), c: pick(['#ffe66a', '#fff', '#ff9a2e']), life: 120 })); S.p({ x: GX, y: y0 - 6, vx: d * rnd(60, 150), vy: rnd(-260, -150), g: 800, s: 5, c: '#e0b040', life: 620 }); for (let i = 0; i < n; i++) { const x = rnd(-32, 32), y = rnd(-32, 32); tr.push([S.t, x0, y0, x, y, '#fff3b0']); hole(x, y); S.burst(o.bits || 4, () => ({ x, y, vx: rnd(-200, 200), vy: rnd(-230, 60), g: 520, s: pick([3, 4, 5]), c: Math.random() < .6 ? S.col(rnd(0, 22), rnd(0, 22)) : '#ffe27a', life: 480 })); } };
    const show = (t, k, a, b) => { const e = gs[k], [, s, , y] = GUN[k], on = t >= a && t < b + 130; if (!on) { e.style.opacity = 0; return; } const i = seg(t, a, a + 150, E.back), o = seg(t, b, b + 130, E.in), h = Math.exp(-(t - last) / 60) * kick; T(e, GX + d * (h + 90 * (1 - i)), y + 110 * o, { sx: -d * s, sy: s, r: d * (h * 1.3 - 40 * (1 - i)), o: Math.min(1, i * 2) * (1 - o) }); };
    const hitx = (t) => -d * Math.exp(-(t - last) / 70) * kick, blast = (x, y, big) => { snd('boom'); S.shake(big); if (big) S.flash('rgba(255,220,140,.7)', 200); ring(S, x, y, '#ffb02e', 7, 420, 7); ring(S, x, y, '#fff', 4, 320, 4); spray(S, 46, { x, y, v: 420, up: 60, g: 260, drag: 1.6, s: [6, 8, 10, 12], c: ['#ffb02e', '#f0541c', '#fff0a0', '#5c3a34', '#3a3036'], life: 820 }); };
    const fly = (t, a, b) => { const q = seg(t, a, b); shell.style.opacity = t >= a && t < b ? 1 : 0; const x = mix(mx('baz'), d * 20, E.in(q)); T(shell, x, -10, { sx: -d }); if (t >= a && t < b) S.p({ x: x + d * 24, y: -10 + rnd(-4, 4), vx: d * 60, vy: rnd(-20, 20), s: pick([6, 8]), c: pick(['#e8e4ec', '#a8a4b0', '#ffb02e']), life: 420 }); };
    if (!S.crush) {
      const WG = 480, PS = [900, 1040], SG = 1390, MG = [...Array(8)].map((_, i) => 1740 + i * 68), BZ = 2560, IM = 2730; S.at(WG, () => { snd('wsquirt'); last = S.t; kick = 3; S.pop('찍-', d * 34, -66, { fs: 22, c: '#8ae4ff' }); S.burst(26, () => ({ x: mx('water'), y: -6, vx: -d * rnd(160, 420), vy: rnd(-90, 30), g: 420, s: pick([4, 5]), c: pick(['#6fc8f0', '#a8e4fb', '#fff']), life: 420, t: -rnd(0, 120) })); }); S.at(WG + 160, () => S.pop('…?', 0, -74, { fs: 20 }));
      PS.forEach((q, i) => S.at(q, () => { snd('wgun'); fire('pistol', { kick: 9 }); S.shake(); S.pop('탕!', POPS[i][0], POPS[i][1] - 14, { rot: POPS[i][2], c: '#ffe27a' }); })); S.at(SG - 130, () => snd('click')); S.at(SG, () => { snd('wshotgun'); fire('shot', { n: 6, kick: 20 }); S.shake(); S.pop('쾅!', 0, -92, { big: 1, c: '#ffe27a' }); });
      MG.forEach((q, i) => S.at(q, () => { snd('wgun'); fire('mg', { kick: 6 }); if (i % 3 === 0) { S.shake(); S.pop('두두두', POPS[i % 5][0] * 1.4, POPS[i % 5][1] - 8, { rot: POPS[i % 5][2], c: '#ffe27a', fs: 22 }); } })); S.at(BZ, () => { snd('wlaunch', .2); last = S.t; kick = 24; S.pop('마지막!', d * 50, -84, { fs: 22 }); }); S.at(IM, () => { blast(0, 0, true); S.pop('퍼엉!', 0, -96, { big: 1, c: '#ff8a2e' }); lo.a.style.filter = 'grayscale(.8) brightness(.42)'; }); S.at(IM + 620, () => snd('wsquash'));
      S.done = () => { T(lo, 0, 10, { r: -d * 78, sx: .9, sy: .9 }); S.leave(lo); };
      return S.run(3750, (t) => {
        show(t, 'water', 120, 660); show(t, 'pistol', 740, 1130); show(t, 'shot', 1190, 1550); show(t, 'mg', 1590, 2270); show(t, 'baz', 2330, IM + 320); fly(t, BZ, IM);
        if (t < IM) { const m = t > 1740 && t < 2290 ? 3 : 0; T(lo, hitx(t) + rnd(-m, m), rnd(-m, m) * .6, { r: -d * Math.exp(-(t - last) / 80) * kick * .7 }); } else { const q = seg(t, IM, IM + 620), b = t > IM + 620 ? Math.sin(seg(t, IM + 620, IM + 800) * Math.PI) * 9 : 0; T(lo, -d * 26 * Math.sin(q * Math.PI), mix(0, 10, q) - 360 * q * (1 - q) - b, { r: -d * 438 * q, sx: mix(1, .9, q), sy: mix(1, .9, q) }); if (Math.random() < .35) S.p({ x: rnd(-20, 20), y: -14, vx: rnd(-14, 14), vy: -70, s: pick([5, 7]), c: pick(['#6d686c', '#a8a4b0', '#4a4448']), life: 700 }); }
      });
    }
    // 압살: 총이 점점 커져요. 권총 → 산탄총 → 기관총 → 개틀링 → 바주카 세 발
    const seqs = [['pistol', 60, [260, 350, 440]], ['shot', 540, [720, 900]], ['mg', 1010, [...Array(8)].map((_, i) => 1140 + i * 50)], ['gat', 1560, [...Array(18)].map((_, i) => 1760 + i * 36)]], BZ = [2640, 2780, 2920], IM = (i) => BZ[i] + 120, B = IM(2);
    seqs.forEach(([k, , sh], j) => sh.forEach((q, i) => S.at(q, () => { if (k === 'shot') snd('wshotgun'); else if (i % (j === 3 ? 2 : 1) === 0) snd('wgun'); fire(k, { n: k === 'shot' ? 6 : 1, kick: [10, 20, 7, 8][j], bits: j === 3 ? 3 : 5 }); if (i % [1, 1, 4, 6][j] === 0) { S.shake(); const p = POPS[(i + j) % 5], tx = ['탕!', '쾅!', '두두두!', '드르르륵!'][j]; i || j ? S.pop(tx, p[0] * 1.5, p[1] - 6, { rot: p[2], c: '#ffe27a', fs: 24 + j * 2 }) : S.pop(tx, 0, -92, { big: 1, c: '#ffe27a' }); } })));
    S.at(1570, () => { snd('wmotor', .25); }); BZ.forEach((q, i) => { S.at(q, () => { snd('wlaunch', .15); last = S.t; kick = 22; }); if (i < 2) S.at(IM(i), () => { blast(rnd(-16, 16), rnd(-16, 16)); S.pop('펑!', POPS[i][0] * 1.7, POPS[i][1], { rot: POPS[i][2], c: '#ff8a2e' }); lo.a.style.filter = `grayscale(.6) brightness(${i ? .5 : .7})`; }); });
    const end = boom(S, B); S.at(B, () => { lo.remove(); spray(S, 90, { v: 560, up: 100, g: 500, life: 1200, s: [6, 8, 10, 12], c: ['#ffb02e', '#f0541c', '#fff0a0', '#5c3a34', '#3a3036'] }); });
    return S.run(end, (t) => {
      seqs.forEach(([k, a], j) => show(t, k, a, j < 3 ? seqs[j + 1][1] - 60 : 2420)); show(t, 'baz', 2470, B + 300); BZ.forEach((q, i) => { if (t >= q && (i === 2 || t < BZ[i + 1])) fly(t, q, IM(i)); }); const f = Math.floor(t / 40) % 2; if (f !== spin && t > 1560 && t < 2480) { spin = f; gs.gat.set('gn-gat' + f); } if (t >= B) return;
      const v = seg(t, 240, B), m = last > 0 ? 1.5 + 4 * v : 0; T(lo, hitx(t) + rnd(-m, m), rnd(-m, m), { r: -d * Math.exp(-(t - last) / 80) * kick * .6 + rnd(-m, m) }); redGlow(lo, v);
    });
  };

  /* ───── 엄마 등짝 스매싱 ───── */
  FX.mom = (S) => {
    const d = S.dir, lo = S.pup(), mo = S.spr('mm-mom0'), hd = S.spr('mm-hand'), sw = S.spr('sweat'), EDGE = d < 0 ? S.X : innerWidth - S.X, MX = d * 88, FAR = d * (EDGE + 80); hd.style.opacity = sw.style.opacity = 0;
    const put = (x, y, o = {}) => T(mo, x, y - 6, { sx: d * .86 * (o.sx || 1), sy: .86 * (o.sy || 1), r: o.r || 0 }), print = (x, y, r, z = .68) => stick(lo, S.spr('mm-print'), x, y, { r, sx: z, sy: z, o: 0 });
    const slap = (n, x, y) => { snd('wslap', n); S.shake(n > 3); if (n > 3) S.flash('rgba(255,240,240,.55)', 130); ring(S, x, y, '#fff', 5, 300, 5); spray(S, 16, { x, y, v: 300, c: ['#fff', '#ffe27a', '#ff8ab0'] }); };
    // 손바닥: 때리는 시각 h, 오른손 왼손 s
    const swing = (t, h, s, z = 1.5) => { if (t < h - 150 || t > h + 230) return false; const q = seg(t, h - 150, h, E.in), o = seg(t, h + 50, h + 230, E.out); T(hd, s * mix(mix(118, 8, q), -66, o), mix(mix(-84, 0, q), 34, o), { r: s * mix(mix(58, -22, q), -80, o), sx: s * z, sy: z, o: seg(t, h - 150, h - 90) * (1 - o) }); return true; };
    if (!S.crush) {
      const ST = [160, 330, 500, 670], Y = 860, UP = 1130, H = 1500, p = print(2, 4, -d * 14); ST.forEach((q, i) => S.at(q, () => { snd('wstep', i); S.pop('탁', d * (Math.min(EDGE - 30, 128) - i * 14), 70 - (i % 2) * 14, { fs: 16 + i * 3 }); })); S.at(Y, () => { snd('wyell'); S.shake(); S.pop('야!!', MX, -108, { fs: 34, c: '#ff8a7a' }); }); S.at(UP, () => { mo.set('mm-mom1'); snd('whop'); });
      S.at(H, () => { slap(4, 0, 0); S.pop('쫘악!!', 0, -94, { big: 1, c: '#ff8ab0' }); p.style.opacity = 1; buzz([90]); mo.set('mm-mom0'); }); S.at(H + 560, () => { snd('wshrink'); S.pop('으앙ㅠㅠ', -d * 24, -66, { fs: 22, c: '#8ae4ff' }); }); S.at(H + 950, () => { S.pop('자!!', MX, -108, { fs: 26 }); }); S.at(H + 1180, () => snd('wstep', 1)); S.at(H + 1340, () => snd('wstep', 0));
      let tr = 0; S.done = () => { T(lo, 0, 6, { r: -d * 16 }); S.leave(lo); };
      return S.run(3350, (t) => {
        const w = seg(t, 200, 760, E.out), b = seg(t, H + 1100, H + 1700, E.in), walk = (t > 200 && t < 760) || b > 0, yl = t > Y && t < Y + 260 ? 1 : 0, hit = t > H - 110 && t < H + 260 ? Math.sin(seg(t, H - 110, H + 260) * Math.PI) : 0; put(mix(mix(FAR, MX, w), FAR, b) - d * 24 * hit + (yl ? rnd(-2, 2) : 0), walk ? -Math.abs(Math.sin(t / 55)) * 7 : 0, { r: -d * (12 * hit) + (walk ? Math.sin(t / 55) * 4 : 0), sy: 1 + .1 * yl }); if (!swing(t, H, d, 1.6)) hd.style.opacity = 0;
        const fear = t > 400 && t < H ? 1 + seg(t, Y, H) * 2 : 0; T(sw, -d * 36, -34 + ((t / 4) % 34), { o: fear ? 1 : 0 }); const q = (t - H) / 1000;
        if (q < 0) T(lo, rnd(-fear, fear) - d * 6 * seg(t, Y, Y + 120), 0); else { const k = E.out(cl(q / .62)); T(lo, -d * 34 * Math.sin(Math.min(1, q / .62) * Math.PI), mix(0, 6, k) - 30 * Math.sin(Math.min(1, q / .62) * Math.PI), { r: -d * (720 * k + 16 * k) + (q > .62 ? Math.sin(t / 50) * 2 * (1 - seg(t, 3000, 3250)) : 0) }); if (q > .56 && t < 3050 && t - tr > 70) { tr = t; [-1, 1].forEach((s) => S.p({ x: s * 18, y: -6, vx: s * rnd(50, 120), vy: rnd(-170, -90), g: 560, s: 5, c: pick(['#6fc8f0', '#a8e4fb', '#fff']), life: 620 })); } }
      });
    }
    // 압살: 한 대에 한 마디씩. 게임! 그만! 하고! 빨리! 자!!
    const WD = ['게임!', '그만!', '하고!', '빨리!', '자!!!'], HIT = (i) => 760 + i * 290, B = HIT(4) + 420, pr = [[-22, -20, -20, .46], [22, -16, 18, .46], [-20, 22, -30, .46], [22, 22, 26, .46], [0, 0, 0, .74]].map((a) => print(...a)); [80, 210, 340].forEach((q, i) => S.at(q, () => snd('wstep', i + 1))); S.at(480, () => { mo.set('mm-mom1'); snd('wyell'); S.pop('야!!', MX, -108, { fs: 30, c: '#ff8a7a' }); });
    for (let i = 0; i < 5; i++) S.at(HIT(i), () => { const s = i % 2 ? -d : d; slap(i, s * 18, 0); pr[i].style.opacity = 1; i === 0 || i === 4 ? S.pop(WD[i], 0, -98, { big: 1, c: '#ff8ab0', fs: i ? 46 : 0 }) : S.pop(WD[i], POPS[i][0] * 1.5, POPS[i][1] - 24, { rot: POPS[i][2], c: '#ff8ab0', fs: 30 }); S.burst(6, () => ({ x: -s * 20, y: -8, vx: -s * rnd(60, 240), vy: rnd(-220, -60), g: 560, s: 5, c: pick(['#6fc8f0', '#a8e4fb']), life: 600 })); });
    const end = boom(S, B); S.at(B, () => { lo.remove(); mo.set('mm-mom0'); });
    return S.run(end, (t) => {
      const n = nth(t, 5, HIT), h = n < 0 ? 0 : Math.exp(-(t - HIT(n)) / 85), s = n % 2 ? -d : d, w = seg(t, 60, 440, E.out), z = seg(t, end - 420, end - 40, E.in); put(mix(mix(FAR, MX, w), FAR, z) + d * 5 * h, t < 440 ? -Math.abs(Math.sin(t / 42)) * 7 : n >= 0 && t < B ? -12 * Math.abs(Math.sin((t - HIT(0)) / 290 * Math.PI)) : 0, { r: t < B ? -d * 9 * h : 0 });
      let on = false; for (let i = 0; i < 5; i++) if (!on) on = swing(t, HIT(i), i % 2 ? -d : d, i === 4 ? 2.1 : 1.45); if (!on) hd.style.opacity = 0; if (t >= B) return;
      const e = seg(t, B - 230, B, E.in), am = (n + 1) * .6 + 3 * e; T(lo, -s * 30 * h + rnd(-am, am), 4 * h + rnd(-am, am) * .5, { r: -s * 26 * h, sx: 1 - .12 * h + .16 * e, sy: 1 + .08 * h + .16 * e }); redGlow(lo, (n + 1) / 5); T(sw, -d * 36, -34 + ((t / 4) % 34), { o: t > 120 && t < HIT(0) ? 1 : 0 });
    });
  };

  /* ───── 동작 줄이기: 날아가거나 흔들리지 않고 소품이 스르륵 나타났다가 사진과 함께 사라져요 ───── */
  const QUIET = {
    guillotine: { text: '댕강!', snd: 'wslice', put: (S) => { const a = S.spr('gl-frame', S.back), b = S.spr('gl-blade', S.back); T(a, 0, -42); T(b, 0, -92); return [a, b]; } },
    snap: { text: '딱!', snd: 'wsnap', put: (S) => { const h = S.spr('sn-hand0'); T(h, S.dir * 96, 18, { sx: S.dir < 0 ? 1 : -1 }); S.at(620, () => h.set('sn-hand1')); return [h]; } },
    blender: { text: '위잉!', snd: 'wwhir', arg: { d: .6, l: 0 }, put: (S) => { const a = S.spr('bl-base', S.back), b = S.spr('bl-jar'), c = S.spr('bl-lid'); T(a, 0, 60); T(b, 11, -34); T(c, 0, -100); return [a, b, c]; }, left: (S) => { const c = juiceCup(S); c.jl.lv(.82, 0, 0); return c.cup; } },
    blackhole: { text: '슈우욱!', snd: 'wsuck', arg: 1, put: (S) => { const h = el('div', 'wf__bh'); S.back.appendChild(h); T(h, S.dir * 66, -62, { sx: .76, sy: .76 }); return [h]; } },
    stomp: { text: '찌부!', snd: 'wsquash', put: (S) => [-46, 0, 46].map((x) => { const s = S.spr('star'); T(s, x, x ? 14 : 2); return s; }), left: (S) => { const p = S.pup(); p.style.transformOrigin = '50% 100%'; T(p, 0, 0, { sx: 1.34, sy: .16 }); return p; } },
    burn: { text: '화르륵!', snd: 'wburn', arg: .6, put: (S) => { const l = S.spr('log', S.back), f = flames(S); T(l, 0, 56); f.at(0, 0, 54, 1, .9, 0); return [l, f]; }, left: (S) => { const a = S.spr('ash'); T(a, 0, 44); return a; } },
    freeze: { text: '꽁꽁!', snd: 'wice', arg: 0, put: (S) => [S.spr('ice', S.front)] },
    shock: { text: '찌릿!', snd: 'wzap', arg: 0, put: (S) => { const c = S.spr('cloud'), k = S.spr('skel'); T(c, 0, -104); return [c, k]; } },
    bump: { text: '툭!', snd: 'wsquash', put: (S) => { const s = S.spr('star'); T(s, S.dir * 48, 0, { sx: 2, sy: 2 }); return [s]; } },
    soccer: { text: '슛!', snd: 'wkick', put: (S) => { const g = S.spr('goal', S.back), b = S.spr('ball'); T(g, S.dir * 74, -128); return [g, b]; } },
    paw: { text: '냥!', snd: 'wmeow', put: (S) => { const p = S.spr('paw'); T(p, 0, -96, { sx: .82, sy: .82 }); return [p]; }, left: (S) => { const a = S.spr('pawpad'); T(a, 0, 4); return a; } },
    meteor: { text: '쿠웅!', snd: 'pound', put: (S) => { const e = el('div', 'wf__tile', '2048'); e.style.cssText = 'width:92px;height:92px;margin:-46px 0 0 -46px;line-height:86px;font-size:29px;background:#edc22e;color:#fff'; S.front.appendChild(e); T(e, 0, -70); return [e]; } },
    rocket: { text: '발사!', snd: 'wlaunch', arg: .8, put: (S) => { const r = S.spr('rocket'); T(r, 0, 7); return [r]; } },
    flush: { text: '쏴아아!', snd: 'wflush', arg: .8, put: (S) => { const a = S.spr('wc-back', S.back), b = S.spr('wc-front'); T(a, 0, 40); T(b, 0, 40); return [a, b]; } },
    ufo: { text: '납치!', snd: 'wufo', arg: .7, put: (S) => { const u = S.spr('ufo'), b = el('div', 'wf__beam'); S.back.appendChild(b); T(u, 0, -128); T(b, 0, -104); return [u, b]; } },
    haki: { text: '패왕색!', snd: 'whaki', put: (S) => [[-52, -46, 0], [52, -46, 1], [-52, 46, 2], [52, 46, 3]].map(([x, y]) => { const g = el('div', 'wf__glow'); g.style.background = 'radial-gradient(circle,#ff2f5a 0 14%,#5a0a24 40%,transparent 68%)'; S.front.appendChild(g); T(g, x, y, { sx: 1.5, sy: 1.5 }); return g; }), left: (S) => { const p = S.pup(); T(p, 0, 0, { r: -S.dir * 90 }); return p; } },
    kick: { text: '라이더킥!', snd: 'wkick', put: (S) => { const b = S.spr('boot'); T(b, S.dir * 40, -40, { sx: -S.dir }); return [b]; }, left: (S) => { const a = S.spr('ash'); T(a, 0, 34); return a; } },
    shrink: { text: '커져라!', snd: 'wgrow', put: (S) => { const p = S.pup(S.wv, S.front); T(p, 0, 8, { sx: .4, sy: .4 }); return [p]; } },
    hell: { text: '지옥행!', snd: 'wburn', arg: .6, put: (S) => { const a = S.spr('pit-back', S.back), h = [-1, 1].map((s) => { const e = S.spr('hhand'); T(e, s * 36, 10, { sx: s * .8, sy: .8 }); return e; }), b = S.spr('pit-front'); T(a, 0, 46, { sx: .72, sy: .72 }); T(b, 0, 46, { sx: .72, sy: .72 }); return [a, ...h, b]; } },
    zombie: { text: '앙!', snd: 'wbite', put: (S) => { const z = S.spr('zom0'); T(z, -S.dir * 50, 2, { sx: S.dir }); return [z]; }, left: (S) => { const p = S.pup(), f = S.spr('zface', p); p.a.style.filter = 'sepia(1) hue-rotate(46deg) saturate(1.9) brightness(.88)'; f.style.position = 'absolute'; f.style.left = f.style.top = '44px'; return p; } },
    merc: { text: '촤악!', snd: 'wslice', put: (S) => { const m = S.spr('merc1'), k = S.spr('katana'); T(m, S.dir * 78, 2, { sx: -S.dir }); T(k, S.dir * 34, 0, { r: -S.dir * 60 }); return [m, k]; } },
    choco: { text: '와작!', snd: 'wcrunch', put: (S) => [S.spr('chgrid')], left: (S) => { const f = S.spr('foil'); T(f, 0, 24); return f; } },
    punch: { text: '한 방!', snd: 'wpunch', put: (S) => { const f = S.spr('fist'); T(f, S.dir * 62, 6, { sx: -S.dir * .8, sy: .8 }); return [f]; } },
    cutspace: { text: '서걱!', snd: 'wslash', put: (S) => [-34, 26, 80].map((a) => { const l = el('div'); l.style.cssText = 'width:220px;height:4px;margin:-2px 0 0 -110px;background:#fff;box-shadow:0 0 10px #7a3aff'; S.front.appendChild(l); T(l, 0, 0, { r: a }); return l; }) },
    eraser: { text: '벅벅!', snd: 'wrub', put: (S) => { const e = S.spr('eraser'); T(e, S.dir * 34, -30); return [e]; }, left: (S) => { const p = S.pup(); p.a.style.filter = 'grayscale(.8)'; p.a.style.opacity = .22; return p; } },
    infinity: { text: '띵!', snd: 'wbiwa', put: (S) => { const a = S.spr('if-hole', S.back), b = S.spr('if-biwa'); T(a, 0, 52, { sx: .9, sy: .9 }); T(b, S.dir * 96, 4, { r: S.dir * 20 }); return [a, b]; }, left: (S) => { const a = S.spr('if-door'); T(a, 0, 14, { sx: 1.1, sy: .6 }); return a; } },
    capsule: { text: '딸깍!', snd: 'wcatch', put: (S) => { const c = S.spr('cp'); T(c, 0, 14); return [c]; }, left: (S) => { const c = S.spr('cp-on'); T(c, 0, 14); return c; } },
    claw: { text: '뽑았다!', snd: 'wcatch', put: (S) => { const c = S.spr('cl-claw1'); T(c, 0, -26); return [c]; } },
    guns: { text: '탕!', snd: 'wgun', put: (S) => ['gun', 'gn-shot', 'gn-mg'].map((n, i) => { const g = S.spr(n); T(g, S.dir * 92, -44 + i * 44, { sx: -S.dir * .8, sy: .8 }); return g; }).concat([[-14, -12], [12, 4], [-4, 20]].map(([x, y]) => { const h = S.spr('gn-hole'); T(h, x, y); return h; })) },
    mom: { text: '쫘악!', snd: 'wslap', put: (S) => { const m = S.spr('mm-mom1'), h = S.spr('mm-print'); T(m, S.dir * 88, -6, { sx: S.dir * .86, sy: .86 }); T(h, 0, 2, { r: -S.dir * 14, sx: .74, sy: .74 }); return [m, h]; }, left: (S) => { const p = S.pup(), h = stick(p, S.spr('mm-print'), 2, 4, { r: -S.dir * 14, sx: .74, sy: .74 }); h.style.opacity = 1; T(p, 0, 6, { r: -S.dir * 16 }); return p; } }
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
