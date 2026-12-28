// 결투장 특성 연출 (12/23): 특성 25가지가 발동하는 순간을 짧게 보여줘요. 효과·수치는 arena.js, 여기는 보이는 것만
// play(id, o): o = { fx(#arbFx), self(특성 주인 .arb__mon), foe(상대 .arb__mon), up(3단 강화), tint(그림, 색) → 주소, rm(동작 줄이기), ... 특성별 값 }
// 늘 켜져 있는 특성(단단함·위압·가시·응원·수호)은 0.5초 안쪽으로 작게. 글자는 넣지 않아요(12/23 사용자: 이펙트 가리는 글자 싫어함)
(() => {
  'use strict';
  // --- 작은 픽셀 그림 (#: 테두리, a: 기본색, b: 어두운 색, c: 밝은 색, w: 흰색) ---
  const PAL = {
    shield: ['#1b2440', '#7fa8e8', '#4d74b8', '#b9d4ff'], leaf: ['#17361c', '#6fd06a', '#3f9a4a', '#c4f5a8'], blood: ['#3a0a18', '#f0436a', '#b01f48', '#ffa3b8'],
    thorn: ['#17361c', '#8bdc6a', '#4d9a45', '#e4ffc0'], heart: ['#3a0a18', '#ff5a78', '#c42a50', '#ffc0cc'], gem: ['#0d2a4a', '#5ac8ff', '#2a86cc', '#c8f0ff'],
    hand: ['#1d1430', '#6a4a9a', '#46306e', '#a98ae0'], clock: ['#16304a', '#dff2ff', '#8fc4e8', '#ffffff'], horn: ['#3a2408', '#ffc83a', '#d98a1a', '#fff0a8'],
    flame: ['#5a1408', '#ff8a2a', '#e0441a', '#ffe06a'], star: ['#4a3408', '#ffd83a', '#e0a01a', '#fff6b8'], drop: ['#2a1040', '#b06ae8', '#7a3ab8', '#e4c0ff'], sweat: ['#16304a', '#8fd8ff', '#4aa0d8', '#ffffff']
  };
  const PIX = {
    shield: ['#############', '#ccccwaaaaaa#', '#cwwcwaaaaab#', '#cwccwaaaaab#', '#cccawaaaabb#', '#ccaawaaaabb#', '#caaawaaaabb#', '#caaawaaaabb#', '.#aaawaaabb#.', '.#aaawaabbb#.', '..#aawabbb#..', '...#awbbb#...', '....#wbb#....', '.....###.....'],
    leaf: ['.......##', '.....##a#', '...##caa#', '..#ccaab#', '.#caabab#', '.#caabb#.', '#cabab#..', '#aabb#...', '###b#....', '#........'],
    blood: ['...#...', '..#a#..', '..#a#..', '.#caa#.', '#caaab#', '#caaab#', '#aaabb#', '.#bbb#.', '..###..'],
    thorn: ['....#....', '....#....', '...#c#...', '...#c#...', '..#cab#..', '..#cab#..', '.#caabb#.', '.#caabb#.', '#caaabbb#', '#########'],
    heart: ['..###...###..', '.#caa#.#aab#.', '#cwcaa#aaaab#', '#cccaaaaaaab#', '#ccaaaaaaabb#', '#caaaaaaaabb#', '.#aaaaaaabb#.', '..#aaaaabb#..', '...#aaabb#...', '....#abb#....', '.....#b#.....', '......#......'],
    gem: ['..#####..', '.#cwcaa#.', '#cwcaaab#', '#ccaaabb#', '.#caabb#.', '..#aab#..', '...#b#...', '....#....'],
    hand: ['..##.##.##...', '.#ca#ca#ca#..', '.#ca#ca#ca##.', '.#ca#ca#ca#a#', '.#caaaaaaa#a#', '.#caaaaaaaaa#', '#cbaaaaaaaab#', '#aabaaaaaabb#', '.#aaaaaaabb#.', '..#aaaaabb#..', '...#aaabb#...', '...#aaabb#...', '...#######...'],
    clock: ['....#####....', '..##aaaaa##..', '.#aaaa#aaaa#.', '.#aaaa#aaab#.', '#aaaaa#aaaab#', '#aaaaa#aaaab#', '#aaaaa####ab#', '#aaaaaaaaaab#', '#aaaaaaaaabb#', '.#aaaaaaaab#.', '.#aaaaaaabb#.', '..##abbbb##..', '....#####....'],
    horn: ['..........##.', '........##a#.', '......##aaa#.', '.######caaa#.', '#cc#ccccaaa##', '#ca#caaaaaa#a', '#ca#aaaaaab#a', '#ab#aaaaabb##', '.######bbbb#.', '...#ab##bbb#.', '...#ab#.##b#.', '...####...##.'],
    flame: ['....#....', '...#a#...', '..#aa#...', '..#aaa##.', '.#aacaab#', '#aacccab#', '#aaccccb#', '#bacwcab#', '.#bccab#.', '..#####..'],
    star: ['.....#.....', '....#c#....', '....#c#....', '#####ca####', '#cccccaaab#', '.#ccwcaab#.', '..#ccaab#..', '..#caaab#..', '.#caa#aab#.', '.#a##.##b#.', '.##.....##.'],
    drop: ['..###..', '.#aaa#.', '#acwaa#', '#acaab#', '#aaabb#', '.#bbb#.', '..###..'],
    sweat: ['..#..', '..#..', '.#a#.', '.#a#.', '#caa#', '#cab#', '#aab#', '.###.']
  };
  const URL_ = {};
  function pix(n) {   // 그림 이름 → { url, w, h } (한 번 만들고 기억)
    if (URL_[n]) return URL_[n];
    const g = PIX[n], p = PAL[n], w = Math.max(...g.map((r) => r.length)), h = g.length, c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'), C = { '#': p[0], a: p[1], b: p[2], c: p[3], w: '#ffffff' };
    g.forEach((r, j) => [...r].forEach((q, i) => { if (C[q]) { x.fillStyle = C[q]; x.fillRect(i, j, 1, 1); } }));
    return (URL_[n] = { url: c.toDataURL(), w, h });
  }
  const px = (x, y) => `${Math.round(x)}px ${Math.round(y)}px`;
  const KEY = [0.42, 0.24, 0.36, 0.48];   // 단계마다 몸 가운데 높이 (112칸 안에서 그림 키가 달라요)
  function at(o, el, st) {
    const f = o.fx.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2 - f.left, b: r.bottom - f.top, y: r.bottom - f.top - r.height * (KEY[st] || 0.42), h: r.height * (KEY[st] || 0.42) * 2, w: r.width };
  }
  // 픽셀 그림 한 개: x·y = 가운데, k = 몇 배, kf = 움직임
  function put(o, n, x, y, k, kf, ms, delay, ease) {
    const g = pix(n), e = document.createElement('i'); e.className = 'artr';
    e.style.cssText = `width:${g.w * k}px;height:${g.h * k}px;left:${x - g.w * k / 2}px;top:${y - g.h * k / 2}px;background-image:url(${g.url})`;
    o.fx.appendChild(e);
    const an = e.animate(o.rm ? [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }] : kf, { duration: o.rm ? 700 : ms, delay: delay || 0, fill: 'both', easing: ease || 'linear' });
    an.onfinish = an.oncancel = () => e.remove();
    return e;
  }
  // 공용 이펙트 그림(8칸) 재생
  function sheet(o, n, c, x, y, size, ms, delay, rot) {
    const go = () => {
      const url = o.fx.isConnected && o.tint(n, c); if (!url) return;
      const e = document.createElement('div'); e.className = 'aratk' + (o.rm ? ' aratk--rm' : '');
      e.style.cssText = `background-image:url(${url});width:${size}px;height:${size}px;left:${x - size / 2}px;top:${y - size / 2}px;--fd:${ms}ms` + (rot ? `;rotate:${rot}deg` : '');
      o.fx.appendChild(e); setTimeout(() => e.remove(), (o.rm ? 700 : ms) + 60);
    };
    if (delay > 0) setTimeout(go, delay); else go();
  }
  // 몬스터 그림 복사본 (잔상·그림자·분신). 상대 쪽이면 같이 뒤집어요
  function ghost(o, el, cls, kf, ms, delay, under) {
    const s = el.querySelector('.mspr'), im = s && s.querySelector('.mspr__img'); if (!im || o.rm) return null;
    const p = at(o, el, 0), gv = (k) => parseFloat(getComputedStyle(s).getPropertyValue(k)) || 1, sc = gv('--s') * gv('--e'), w = document.createElement('div'), c = im.cloneNode(false);
    w.className = 'artr-g ' + (cls || ''); c.style.transform = 'none'; w.appendChild(c);
    w.style.left = (p.x - 56) + 'px'; w.style.top = (p.b - 112) + 'px'; w.style.scale = `${el.classList.contains('arb__mon--foe') ? -sc : sc} ${sc}`;
    if (under) w.style.zIndex = 1;
    o.fx.appendChild(w);
    const an = w.animate(kf, { duration: ms, delay: delay || 0, fill: 'both', easing: 'ease-out' }); an.onfinish = an.oncancel = () => w.remove();
    return w;
  }
  const body = (o, el, kf, ms, delay) => { const s = el.querySelector('.mspr'); if (s && !o.rm) s.animate(kf, { duration: ms, delay: delay || 0, easing: 'ease-out' }); };
  const ring = (o, x, y, c, r, ms) => { if (o.rm) return; const e = document.createElement('i'); e.className = 'artr-ring'; e.style.cssText = `left:${x}px;top:${y}px;border-color:${c};width:${r * 2}px;height:${r * 2}px`; o.fx.appendChild(e); e.animate([{ scale: 0.2, opacity: 1 }, { scale: 1, opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'both' }).onfinish = () => e.remove(); };
  const arc = (dx, dy, up, n) => Array.from({ length: n + 1 }, (_, i) => { const v = i / n; return { translate: px(dx * v, dy * v - up * Math.sin(Math.PI * v)), opacity: i === n ? 0.2 : 1 }; });

  const FX = {
    // ----- 버티기 -----
    tough(o, S, D, d, u) {   // 맞는 순간 앞에 방패가 번쩍, 불똥이 튕겨요
      put(o, 'shield', S.x + d * 30, S.y, 3.4 * u, [{ scale: 0.4, opacity: 0 }, { scale: 1.15, opacity: 1, offset: 0.2 }, { scale: 1, opacity: 1, offset: 0.65 }, { scale: 1.1, opacity: 0 }], 460);
      sheet(o, 'multi', '#b9d4ff', S.x + d * 42, S.y - 6, 70 * u, 360, 40);
    },
    giant(o, S, D, d, u) {   // 나올 때 쿵: 흙먼지 + 상대가 살짝 튀어 올라요 (커진 몸은 .artr-big)
      body(o, o.self, [{ translate: '0 -70px' }, { translate: '0 0', offset: 0.45, easing: 'ease-out' }, { scale: '1.12 .84', offset: 0.6 }, { scale: '1 1' }], 520);
      sheet(o, 'boom', '#c9a06a', S.x - 34, S.b - 14, 74 * u, 460, 220); sheet(o, 'boom', '#c9a06a', S.x + 34, S.b - 14, 74 * u, 460, 220);
      body(o, o.foe, [{ translate: '0 0' }, { translate: '0 -14px', offset: 0.4 }, { translate: '0 0' }], 320, 240);
      if (o.shake) setTimeout(o.shake, 230);
    },
    agile(o, S, D, d, u) {   // 피할 때: 잔상을 남기며 옆으로
      if (o.rm) { sheet(o, 'aura', '#7fd8ff', S.x, S.b - 42, 98, 520); return; }
      const n = o.up ? 4 : 3;
      for (let i = 0; i < n; i++) ghost(o, o.self, 'artr-g--blue', [{ translate: px(-d * i * 13, 0), opacity: 0.75 - i * 0.12 }, { translate: px(-d * i * 13, 0), opacity: 0.6 - i * 0.12, offset: 0.4 }, { translate: px(-d * i * 13, 0), opacity: 0 }], 620, i * 45);
      body(o, o.self, [{ translate: '0 0' }, { translate: px(-d * n * 14, -6), offset: 0.25 }, { translate: px(-d * n * 14, 0), offset: 0.6 }, { translate: '0 0' }], 680);
    },
    guts(o, S, D, d, u) {   // 체력 1: 갈라진 심장이 다시 붙고 몸이 번쩍
      const y = S.y - 6, h = 3.4 * u;
      const l = put(o, 'heart', S.x, y, h, [{ translate: '0 0', rotate: '0deg' }, { translate: '-13px 4px', rotate: '-16deg', offset: 0.2 }, { translate: '-13px 4px', rotate: '-16deg', offset: 0.45 }, { translate: '0 0', rotate: '0deg', offset: 0.55 }, { scale: 1.3, offset: 0.65 }, { scale: 1, opacity: 1, offset: 0.85 }, { opacity: 0 }], 1050);
      const r = put(o, 'heart', S.x, y, h, [{ translate: '0 0', rotate: '0deg' }, { translate: '13px 4px', rotate: '16deg', offset: 0.2 }, { translate: '13px 4px', rotate: '16deg', offset: 0.45 }, { translate: '0 0', rotate: '0deg', offset: 0.55 }, { scale: 1.3, offset: 0.65 }, { scale: 1, opacity: 1, offset: 0.85 }, { opacity: 0 }], 1050);
      l.style.clipPath = 'polygon(0 0,46% 0,60% 30%,42% 55%,54% 75%,50% 100%,0 100%)'; r.style.clipPath = 'polygon(100% 0,46% 0,60% 30%,42% 55%,54% 75%,50% 100%,100% 100%)';
      if (!o.rm) setTimeout(() => ring(o, S.x, y, '#ffd83a', 62 * u, 420), 580);
      sheet(o, 'heal', '#ffcf4a', S.x, S.b - 50, 112 * u, 560, 560);
      body(o, o.self, [{ rotate: d * -14 + 'deg', translate: '0 8px' }, { rotate: d * -14 + 'deg', translate: '0 8px', offset: 0.5 }, { rotate: '0deg', translate: '0 -8px', offset: 0.65 }, { rotate: '0deg', translate: '0 0' }], 900);
    },
    regen(o, S, D, d, u) {   // 5초마다: 잎사귀가 돌며 올라와요
      const n = o.up ? 6 : 4;
      for (let i = 0; i < n; i++) { const a = i / n * 6.28, x = Math.cos(a) * 34; put(o, 'leaf', S.x, S.b - 14, 2.2, [{ translate: px(x, 0), rotate: '0deg', opacity: 0 }, { translate: px(-x * 0.8, -S.h * 0.4), rotate: '120deg', opacity: 1, offset: 0.4 }, { translate: px(x * 0.6, -S.h * 0.85), rotate: '260deg', opacity: 1, offset: 0.8 }, { translate: px(0, -S.h), rotate: '320deg', opacity: 0 }], 900, i * 60); }
      sheet(o, 'heal', '#7fe07a', S.x, S.b - 46 * u, 104 * u, 700, 60);
    },
    drain(o, S, D, d, u) {   // 준 피해의 일부가 붉은 방울이 되어 돌아와요
      const n = o.up ? 7 : 5;
      for (let i = 0; i < n; i++) put(o, 'blood', D.x + (i % 3 - 1) * 16, D.y + (i % 2 ? 12 : -10), 2.1 + (i % 2) * 0.6, arc(S.x - D.x, S.y - D.y, 26 + (i % 3) * 22, 8), 460, i * 55, 'ease-in');
      sheet(o, 'aura', '#f0436a', S.x, S.b - 44 * u, 100 * u, 460, 430);
    },
    spiky(o, S, D, d, u) {   // 맞으면 몸에서 가시가 돋고 때린 쪽으로 날아가요
      const n = o.up ? 11 : 9;
      for (let i = 0; i < n; i++) { const a = Math.PI * (i / (n - 1)) - Math.PI, r = 38 * (o.up ? 1.12 : 1), x = Math.cos(a) * r, y = Math.sin(a) * r * 1.05 + 8, t = `${a * 57.3 + 90}deg`; put(o, 'thorn', S.x, S.y, 2.1 * u, [{ translate: px(x * 0.5, y * 0.5), rotate: t, scale: 0.3, opacity: 0 }, { translate: px(x, y), rotate: t, scale: 1.15, opacity: 1, offset: 0.3 }, { translate: px(x, y), rotate: t, scale: 1, opacity: 1, offset: 0.7 }, { translate: px(x * 1.3, y * 1.3), rotate: t, opacity: 0 }], 430); }
      for (let i = 0; i < 3; i++) put(o, 'thorn', S.x + d * 34, S.y - 16 + i * 16, 1.8 * u, [{ translate: '0 0', rotate: d * 90 + 'deg' }, { translate: px(D.x - S.x - d * 40, 0), rotate: d * 90 + 'deg', opacity: 1, offset: 0.9 }, { translate: px(D.x - S.x - d * 30, 0), rotate: d * 90 + 'deg', opacity: 0 }], 260, 170 + i * 40, 'ease-in');
    },
    rebirth(o, S, D, d, u) {   // 재가 됐다가 불기둥 속에서 날개를 펴고 일어나요
      body(o, o.self, [{ filter: 'grayscale(1) brightness(.4)', scale: '1 1', opacity: 1 }, { filter: 'grayscale(1) brightness(.25)', scale: '1.25 .12', opacity: 0.8, offset: 0.35 }, { filter: 'brightness(4) sepia(1) saturate(6) hue-rotate(-20deg)', scale: '.7 .3', opacity: 1, offset: 0.5 }, { filter: 'brightness(1.8) saturate(1.6)', scale: '1.15 1.2', translate: '0 -22px', offset: 0.75 }, { filter: 'none', scale: '1 1', translate: '0 0' }], 1500);
      sheet(o, 'drop', '#ff8a2a', S.x, S.b - 78 * u, 170 * u, 620, 560); sheet(o, 'aura', '#ff5a1a', S.x, S.b - 56 * u, 130 * u, 640, 700); sheet(o, 'boom', '#ffb03a', S.x, S.y, 130 * u, 520, 720);
      for (let s = -1; s < 2; s += 2) for (let i = 0; i < 6; i++) { const a = 0.15 + i * 0.21, r = 72 + (i > 1 && i < 5 ? 16 : 0); put(o, 'flame', S.x, S.y, 2.6 - i * 0.12, [{ translate: '0 0', opacity: 0, rotate: '0deg' }, { translate: px(s * Math.cos(a) * r, -Math.sin(a) * r), rotate: s * (90 - a * 57) + 'deg', opacity: 1, offset: 0.35 }, { translate: px(s * Math.cos(a) * r, -Math.sin(a) * r + 6), rotate: s * (100 - a * 57) + 'deg', opacity: 1, offset: 0.75 }, { translate: px(s * Math.cos(a) * r, -Math.sin(a) * r - 14), opacity: 0, rotate: s * (80 - a * 57) + 'deg' }], 900, 760 + i * 30); }
      if (o.shake) setTimeout(o.shake, 720);
    },
    // ----- 때리기 -----
    mighty(o, S, D, d, u) {   // 맞는 순간 뒤쪽까지 터지는 충격 + 돌조각
      sheet(o, 'boom', '#ff6a3a', D.x + d * 8, D.y + 4, 108 * u, 460); ring(o, D.x, D.y, '#ffb08a', 78 * u, 380);
      if (!o.rm) for (let i = 0; i < (o.up ? 11 : 8); i++) { const e = document.createElement('i'); e.className = 'artr artr-rock'; e.style.left = D.x + 'px'; e.style.top = (D.b - 12) + 'px'; o.fx.appendChild(e); const x = (i - 4) * 17 + d * 14, r0 = i * 47; e.style.scale = 0.7 + (i * 5 % 4) * 0.22; e.animate([{ translate: '0 0', rotate: r0 + 'deg' }, { translate: px(x * 0.7, -40 - (i * 7 % 5) * 13), rotate: r0 + 200 + 'deg', offset: 0.45 }, { translate: px(x * 1.2, (i % 3) * 5), rotate: r0 + 400 + 'deg', opacity: 1, offset: 0.9 }, { translate: px(x * 1.2, (i % 3) * 5), rotate: r0 + 400 + 'deg', opacity: 0 }], { duration: 560, easing: 'ease-out' }).onfinish = () => e.remove(); }
      if (o.shake) o.shake();
    },
    first(o, S, D, d, u) {   // 첫 공격: 발밑에 불꽃이 튀고 노란 바람줄이 무대를 갈라요
      if (!o.rm) for (let i = 0; i < (o.up ? 9 : 6); i++) { const e = document.createElement('i'); e.className = 'artr-line'; e.style.left = Math.min(S.x, D.x) + 'px'; e.style.top = (S.y - 40 + i * (o.up ? 11 : 16)) + 'px'; e.style.width = Math.abs(D.x - S.x) + 'px'; e.style.transformOrigin = d > 0 ? '0 50%' : '100% 50%'; o.fx.appendChild(e); e.animate([{ scale: '0 1', opacity: 1 }, { scale: '1 1', opacity: 1, offset: 0.5 }, { scale: '1 .2', opacity: 0 }], { duration: 380, delay: 60 + (i * 37) % 130, fill: 'both', easing: 'ease-out' }).onfinish = () => e.remove(); }
      sheet(o, 'multi', '#ffe14a', S.x - d * 10, S.b - 22, 84 * u, 360);
      for (let i = 1; i < 4; i++) ghost(o, o.self, 'artr-g--gold', [{ translate: '0 0', opacity: 0 }, { translate: px((D.x - S.x) * i * 0.2, 0), opacity: 0.7, offset: 0.4 }, { translate: px((D.x - S.x) * i * 0.22, 0), opacity: 0 }], 420, i * 50);
    },
    crit(o, S, D, d, u) {   // 과녁이 조여들고 붉은 X
      const e = document.createElement('i'); e.className = 'artr-aim'; e.style.left = D.x + 'px'; e.style.top = D.y + 'px'; o.fx.appendChild(e);
      const hit = o.hit || 380;
      e.animate(o.rm ? [{ opacity: 1 }, { opacity: 0 }] : [{ scale: 2.4, rotate: '-90deg', opacity: 0 }, { scale: 1 * u, rotate: '0deg', opacity: 1, offset: 0.55 }, { scale: 0.85 * u, opacity: 1, offset: 0.7 }, { scale: 1.5 * u, opacity: 0 }], { duration: hit / 0.62, fill: 'both', easing: 'ease-out' }).onfinish = () => e.remove();
      sheet(o, 'slash', '#ff3a4a', D.x, D.y, 122 * u, 340, hit); sheet(o, 'slash', '#ff3a4a', D.x, D.y, 122 * u, 340, hit + 70, 90);
    },
    gamble(o, S, D, d, u) {   // 머리 위 주사위가 굴러 결과를 보여 주고, 대박이면 금별·꽝이면 연기
      const e = document.createElement('i'); e.className = 'artr-die' + (o.g >= 1.5 ? ' artr-die--win' : o.g < 0.8 ? ' artr-die--bad' : ''); e.style.left = S.x + 'px'; e.style.top = Math.max(20, S.y - S.h * 0.5 - 16) + 'px'; o.fx.appendChild(e);
      const last = Math.max(1, Math.min(6, Math.round((o.g - 0.5) / 1.5 * 5) + 1)), F = (n) => { e.dataset.n = n; };
      F(3); if (!o.rm) [70, 140, 210, 280].forEach((t, i) => setTimeout(() => F([5, 2, 6, 4][i]), t)); setTimeout(() => { F(last); e.classList.add('on'); }, o.rm ? 0 : 350);
      e.animate(o.rm ? [{ opacity: 1 }, { opacity: 0 }] : [{ translate: '-50% 0', rotate: '-200deg', scale: 0.5 }, { translate: '-50% -24px', rotate: '100deg', scale: 1, offset: 0.16 }, { translate: '-50% -50%', rotate: '360deg', scale: 1.25 * u, offset: 0.32 }, { translate: '-50% -50%', rotate: '360deg', scale: u, opacity: 1, offset: 0.85 }, { translate: '-50% -50%', rotate: '360deg', scale: u, opacity: 0 }], { duration: 1150, fill: 'both' }).onfinish = () => e.remove();
      const hit = o.hit || 380;
      if (o.g >= 1.5) { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; put(o, 'star', D.x, D.y, 2.2, [{ translate: '0 0', scale: 0.3 }, { translate: px(Math.cos(a) * 62, Math.sin(a) * 46), scale: 1, rotate: '160deg', opacity: 1, offset: 0.6 }, { translate: px(Math.cos(a) * 74, Math.sin(a) * 50 + 22), rotate: '260deg', opacity: 0 }], 620, hit); } } else if (o.g < 0.8) sheet(o, 'boom', '#8a8a96', D.x, D.y, 70, 420, hit);
    },
    ambush(o, S, D, d, u) {   // 연기로 사라졌다가 상대 등 뒤에서
      sheet(o, 'boom', '#8a6ac8', S.x, S.y, 104 * u, 420); sheet(o, 'boom', '#8a6ac8', D.x + d * 40, D.y, 96 * u, 420, 60);
      const g = ghost(o, o.self, 'artr-g--dark', [{ translate: px(D.x - S.x + d * 46, 0), opacity: 0 }, { translate: px(D.x - S.x + d * 46, 0), opacity: 1, offset: 0.35 }, { translate: px(D.x - S.x + d * 16, 0), opacity: 1, offset: 0.6 }, { translate: px(D.x - S.x + d * 40, 0), opacity: 0 }], 620, 30);
      if (g) g.style.scale = d > 0 ? '-1 1' : '1 1';
      body(o, o.self, [{ opacity: 1 }, { opacity: 0, offset: 0.15 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], 1000);
      sheet(o, 'slash', '#c9a6ff', D.x, D.y, 126 * u, 340, 300);
    },
    // ----- 방해 -----
    poison(o, S, D, d, u) {   // 보라 방울이 튀고 몸이 보랏빛 (독 도는 동안은 .artr-poison)
      sheet(o, 'boom', '#a04ae0', D.x, D.y, 92 * u, 420);
      for (let i = 0; i < (o.up ? 9 : 6); i++) { const x = (i - 3) * 15; put(o, 'drop', D.x + x * 0.4, D.y, 1.8 + (i % 3) * 0.7, [{ translate: '0 0', scale: 0.3, opacity: 0 }, { translate: px(x * 0.7, -16), scale: 1, opacity: 1, offset: 0.3 }, { translate: px(x + 5, -44 - (i % 3) * 12), scale: 1.1, opacity: 1, offset: 0.85 }, { translate: px(x, -52 - (i % 3) * 12), scale: 1.6, opacity: 0 }], 820, i * 60); }
    },
    slow(o, S, D, d, u) {   // 상대 머리 위에 언 시계, 몸이 파랗게 굳어요
      const ms = Math.max(800, (o.ms || 1000));
      put(o, 'clock', D.x, Math.max(24, D.y - D.h * 0.5 - 8), 2.6 * u, [{ scale: 0, rotate: '-40deg' }, { scale: 1.15, rotate: '0deg', offset: 0.14 }, { scale: 1, rotate: '-7deg', offset: 0.4 }, { scale: 1, rotate: '7deg', opacity: 1, offset: 0.85 }, { scale: 0.6, opacity: 0 }], ms);
      sheet(o, 'bind', '#8fd8ff', D.x, D.b - 38, 100 * u, 560);
      body(o, o.foe, [{ filter: 'sepia(1) hue-rotate(165deg) saturate(2.4) brightness(1.25)' }, { filter: 'sepia(1) hue-rotate(165deg) saturate(2.4) brightness(1.1)', offset: 0.85 }, { filter: 'none' }], ms);
    },
    awe(o, S, D, d, u) {   // 등 뒤에 커다란 그림자, 상대가 움찔 (0.5초)
      ghost(o, o.self, 'artr-g--awe', [{ scale: `${d} 1`, opacity: 0 }, { scale: `${d * 1.4 * u} ${1.4 * u}`, opacity: 0.8, offset: 0.35 }, { scale: `${d * 1.44 * u} ${1.44 * u}`, opacity: 0.75, offset: 0.7 }, { scale: `${d * 1.52 * u} ${1.52 * u}`, opacity: 0 }], 620, 0, true);
      body(o, o.foe, Array.from({ length: 9 }, (_, i) => ({ scale: i === 8 ? '1 1' : '.9 .88', translate: i === 8 ? '0 0' : (i % 2 ? 2 : -2) + 'px 0' })), 520);
      put(o, 'sweat', D.x - d * 24, D.y - D.h * 0.34, 2.4, [{ translate: '0 0', opacity: 0 }, { translate: '0 0', opacity: 1, offset: 0.2 }, { translate: '0 20px', opacity: 0 }], 560);
    },
    trick(o, S, D, d, u) {   // 색종이가 펑, 상대 머리 위로 별이 빙글빙글
      const ms = Math.max(1000, o.ms || 1500), y = Math.max(18, D.y - D.h * 0.5 - 2), n = o.up ? 5 : 3, C = ['#ff5a78', '#ffd83a', '#5ac8ff', '#7fe07a', '#c98aff'];
      if (!o.rm) for (let i = 0; i < 18; i++) { const e = document.createElement('i'); e.className = 'artr artr-conf'; e.style.cssText = `left:${D.x}px;top:${D.y}px;background:${C[i % 5]}`; o.fx.appendChild(e); const a = i / 18 * 6.28; e.animate([{ translate: '0 0', rotate: '0deg' }, { translate: px(Math.cos(a) * (46 + i % 4 * 9), Math.sin(a) * 40 - 20), rotate: '240deg', opacity: 1, offset: 0.4 }, { translate: px(Math.cos(a) * (54 + i % 4 * 9), Math.sin(a) * 40 + 34), rotate: '520deg', opacity: 0 }], { duration: 760, easing: 'ease-out', fill: 'both' }).onfinish = () => e.remove(); }
      for (let i = 0; i < n; i++) put(o, 'star', D.x, y, 1.9 * u, Array.from({ length: 17 }, (_, k) => { const a = (k / 16 * 2 + i / n) * 6.28; return { translate: px(Math.cos(a) * 30, Math.sin(a) * 9), scale: 0.85 + Math.sin(a) * 0.2, opacity: k === 16 ? 0 : 1 }; }), ms, 120);
      body(o, o.foe, Array.from({ length: 9 }, (_, i) => ({ rotate: i === 8 ? '0deg' : (i % 2 ? 7 : -7) + 'deg' })), ms);
    },
    thief(o, S, D, d, u) {   // 보라 손이 상대 게이지 구슬을 집어 와요
      const dx = S.x - D.x, dy = S.y - D.y;
      const K = (t) => [{ translate: px(dx, dy), opacity: 0 }, { translate: px(0, 0), opacity: 1, offset: 0.36 }, { translate: px(0, 0), scale: 0.88, opacity: 1, offset: 0.5 }, { translate: px(dx, dy), scale: 1, opacity: 1, offset: 0.92 }, { translate: px(dx, dy), opacity: 0 }];
      put(o, 'gem', D.x - d * 14, D.y - 4, 2.7 * u, [{ translate: '0 0', opacity: 0, scale: 0.4 }, { translate: '0 0', opacity: 1, scale: 1.2, offset: 0.36 }, { translate: '0 0', opacity: 1, scale: 1, offset: 0.5 }, { translate: px(dx, dy), opacity: 1, offset: 0.92 }, { translate: px(dx, dy), scale: 1.8, opacity: 0 }], 820);
      put(o, 'hand', D.x - d * 14, D.y + 8, 2.6 * u, K(), 820);
      if (!o.rm) setTimeout(() => ring(o, S.x, S.y, '#5ac8ff', 46 * u, 360), 760);
    },
    // ----- 돕기 -----
    focus(o, S, D, d, u) {   // 푸른 빛이 사방에서 몸으로 모여요
      const n = o.up ? 12 : 8;
      for (let i = 0; i < n; i++) { const a = i / n * 6.28, r = 66 + (i % 2) * 16; put(o, 'gem', S.x, S.y, 1.2 + (i % 2) * 0.5, [{ translate: px(Math.cos(a) * r, Math.sin(a) * r * 0.8), opacity: 0 }, { opacity: 1, offset: 0.3 }, { translate: px(Math.cos(a + 1) * 8, Math.sin(a + 1) * 8), opacity: 1, offset: 0.9 }, { translate: '0 0', opacity: 0 }], 560, i * 26, 'ease-in'); }
      sheet(o, 'aura', '#5ac8ff', S.x, S.b - 42 * u, 98 * u, 520, 400);
    },
    cheer(o, S, D, d, u) {   // 대기 중인 동료가 뒤에서 깡총 + 확성기, 싸우는 몬스터가 금빛
      mate(o, S, d, o.mate, [{ translate: '0 26px', opacity: 0 }, { translate: '0 -12px', opacity: 1, offset: 0.25 }, { translate: '0 0', opacity: 1, offset: 0.4 }, { translate: '0 -10px', opacity: 1, offset: 0.6 }, { translate: '0 0', opacity: 1, offset: 0.8 }, { translate: '0 20px', opacity: 0 }], 900, -46);
      const h = put(o, 'horn', S.x - d * 26, S.b - 58, 2.2 * u, [{ scale: `${d * 0.3} .3`, opacity: 0 }, { scale: `${d * 1.2} 1.2`, opacity: 1, offset: 0.3 }, { scale: `${d} 1`, opacity: 1, offset: 0.8 }, { scale: `${d} 1`, opacity: 0 }], 860);
      sheet(o, 'aura', '#ffc83a', S.x, S.b - 42 * u, 98 * u, 560, 160); return h;
    },
    guard(o, S, D, d, u) {   // 대기 중인 동료가 방패를 들고 앞으로 뛰어들어요
      mate(o, S, d, o.mate, [{ translate: px(-d * 60, 0), opacity: 0 }, { translate: px(-d * 6, -16), opacity: 1, offset: 0.25 }, { translate: '0 0', opacity: 1, offset: 0.4 }, { translate: px(-d * 5, 0), opacity: 1, offset: 0.7 }, { translate: px(-d * 56, 0), opacity: 0 }], 760, 40);
      put(o, 'shield', S.x + d * 58, S.b - 34, 2.4 * u, [{ translate: px(-d * 60, 0), opacity: 0 }, { translate: px(-d * 6, -16), opacity: 1, offset: 0.25 }, { translate: '0 0', scale: 1.15, opacity: 1, offset: 0.4 }, { translate: px(-d * 5, 0), scale: 1, opacity: 1, offset: 0.7 }, { translate: px(-d * 30, 0), opacity: 0 }], 760);
    },
    puzzle(o, S, D, d, u) {   // 황금 타일이 머리에서 튀어나와 퍼즐의 남은 수로 날아가요
      const g = document.getElementById('arbGoal'), box = document.getElementById('arBattle'); if (!g || !box) return;
      const R = box.getBoundingClientRect(), G = g.getBoundingClientRect(), F = o.fx.getBoundingClientRect();
      const e = document.createElement('i'); e.className = 'artr-tile'; e.textContent = '+1'; const x = S.x + F.left - R.left, y = S.y - S.h * 0.5 + F.top - R.top; e.style.left = (x - 15) + 'px'; e.style.top = Math.max(0, y - 15) + 'px'; box.appendChild(e);
      const tx = G.left - R.left + G.width * 0.33 - x, ty = G.top - R.top + G.height / 2 - y;
      e.animate(o.rm ? [{ opacity: 1 }, { opacity: 0 }] : [{ scale: 0, translate: '0 20px' }, { scale: 1.3, translate: '0 -8px', offset: 0.22 }, { scale: 1.1, translate: '0 -4px', offset: 0.45 }, { scale: 0.7, translate: px(tx, ty), opacity: 1, offset: 0.92 }, { scale: 1.2, translate: px(tx, ty), opacity: 0 }], { duration: 950, fill: 'both', easing: 'ease-in-out' }).onfinish = () => e.remove();
      sheet(o, 'multi', '#ffe14a', S.x, S.y - S.h * 0.3, 80 * u, 460, 60);
      if (!o.rm) g.animate([{ filter: 'none' }, { filter: 'brightness(1.9)', offset: 0.4 }, { filter: 'none' }], { duration: 460, delay: 850 });
    }
  };
  // 대기 동료 작은 모습 (sprite = AppMonster.sprite 로 만든 것)
  function mate(o, S, d, spr, kf, ms, off) {
    if (!spr) return; const w = document.createElement('div'); w.className = 'artr-m'; w.appendChild(spr); w.style.left = (S.x + d * off - 34) + 'px'; w.style.top = (S.b - 66) + 'px'; if (d < 0) spr.style.transform = 'scaleX(-1)';
    o.fx.appendChild(w); w.animate(o.rm ? [{ opacity: 1 }, { opacity: 0 }] : kf, { duration: ms, fill: 'both', easing: 'ease-out' }).onfinish = () => w.remove();
  }
  function play(id, o) {
    const f = FX[id]; if (!f || !o.fx || !o.self || !o.foe) return;
    const S = at(o, o.self, o.st), D = at(o, o.foe, o.foeSt), d = o.self.classList.contains('arb__mon--foe') ? -1 : 1;
    f(o, S, D, d, o.up ? 1.2 : 1);
  }
  // 계속 보이는 것: 열정 불씨(개수) · 역전 붉은 김 · 무리 분신(콤보) · 거대함(몸 크게) · 독 도는 몸. 바뀐 것만 고쳐요
  const SW = [[-40, 4, 0.5], [-54, -20, 0.42], [-26, 12, 0.42], [-66, 6, 0.38], [-12, -34, 0.36]];
  function state(el, s) {
    const key = [s.big, s.flame, s.back, s.swarm, s.poison, s.id, s.rm].join(); if (el._tr === key) return; el._tr = key;
    el.classList.toggle('artr-big', !!s.big); el.classList.toggle('artr-poison', !!s.poison);
    let b = el.querySelector(':scope > .artr-st'); if (b) b.remove();
    if (!s.flame && !s.back && !s.swarm) return;
    b = document.createElement('div'); b.className = 'artr-st'; el.insertBefore(b, el.querySelector('.mspr'));
    for (let i = 0; i < (s.flame || 0); i++) { const g = pix('flame'), e = document.createElement('i'), k = 2 + (i % 2) * 0.5, n = s.flame; e.className = 'artr-fl'; e.style.cssText = `background-image:url(${g.url});width:${g.w * k}px;height:${g.h * k}px;left:calc(50% + ${(i - (n - 1) / 2) * 17 - g.w * k / 2}px);animation-delay:${-i * 170}ms`; b.appendChild(e); }
    if (s.back) { const url = s.tint('aura', '#ff2a3a'); if (url) { const e = document.createElement('i'); e.className = 'artr-back'; e.style.backgroundImage = `url(${url})`; b.appendChild(e); } }
    const im = el.querySelector('.mspr__img');
    for (let i = 0; im && i < Math.min(5, s.swarm || 0); i++) { const w = document.createElement('div'), c = im.cloneNode(false), foe = el.classList.contains('arb__mon--foe'), q = SW[i]; w.className = 'artr-sw'; c.style.transform = 'none'; w.appendChild(c); w.style.cssText = `scale:${foe ? -q[2] : q[2]} ${q[2]};translate:${(foe ? -1 : 1) * q[0]}px ${q[1]}px;animation-delay:${-i * 130}ms`; b.appendChild(w); }
  }
  // 특성마다 쓰는 [공용 그림, 색]: 배틀 시작 신호 동안 arena.js fxWarm 이 미리 색을 입혀 둬요 (위에서 sheet 색을 바꾸면 여기도)
  const ART = { tough: [['multi', '#b9d4ff']], giant: [['boom', '#c9a06a']], agile: [['aura', '#7fd8ff']], guts: [['heal', '#ffcf4a']], regen: [['heal', '#7fe07a']], drain: [['aura', '#f0436a']], rebirth: [['drop', '#ff8a2a'], ['aura', '#ff5a1a'], ['boom', '#ffb03a']], mighty: [['boom', '#ff6a3a']], first: [['multi', '#ffe14a']], crit: [['slash', '#ff3a4a']], gamble: [['boom', '#8a8a96']], ambush: [['boom', '#8a6ac8'], ['slash', '#c9a6ff']], poison: [['boom', '#a04ae0']], slow: [['bind', '#8fd8ff']], focus: [['aura', '#5ac8ff']], cheer: [['aura', '#ffc83a']], puzzle: [['multi', '#ffe14a']], comeback: [['aura', '#ff2a3a']] };
  window.AppTrait = { play, state, arts: (id) => ART[id] || [], ids: Object.keys(FX) };
})();
