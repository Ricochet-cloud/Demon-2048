// 새해 광장 (12/27): 몬스터 광장(#plaza)에 해마다 12월 27일 ~ 1월 15일(한국 시간) 동안만 저절로 걸리는 장식. 모양은 css/plaza-newyear.css
// - 청사초롱 줄 · 풍등 · 불꽃놀이 · 눈 · 눈사람 · 새해 숫자 타일(2027처럼 다가오는/막 온 해)
// - 설정 > 연말 꾸미기를 껐거나(game2048.xmas = 'off') 관리자 화면에서 연말 꾸미기를 끄면 같이 꺼져요
// - monster.js plaza() 가 부르고, 바닥에 놓인 물건 자리를 돌려줘요 (몬스터가 그 자리를 피해 서요)
(() => {
  'use strict';
  const kst = (t) => new Date((t == null ? Date.now() : +t) + 9 * 3600e3);
  const season = (t) => { const d = kst(t), m = d.getUTCMonth(), n = d.getUTCDate(); return (m === 11 && n >= 27) || (m === 0 && n <= 15); };
  const year = (t) => { const d = kst(t); return d.getUTCFullYear() + (d.getUTCMonth() === 11 ? 1 : 0); };
  const off = () => { try { if (localStorage.getItem('game2048.xmas') === 'off') return true; } catch (e) { /* 저장소를 못 읽어도 켜 둬요 */ } return !!(window.AppAdmin && !window.AppAdmin.flag('xmas')); };
  const on = (t) => season(t) && !off();

  const add = (box, cls, css) => { const e = document.createElement('i'); e.className = cls; Object.assign(e.style, css || {}); box.appendChild(e); return e; };
  const pc = (v) => v.toFixed(2) + '%';

  // 불꽃 한 송이 = 점 하나의 그림자 여러 개 (겹겹이 동그랗게). 크기는 css 에서 키워요
  function burst(colors) {
    const sh = [];
    [9, 17, 25].forEach((r, j) => {
      const n = 8 + j * 5;
      for (let i = 0; i < n; i++) { const a = (i / n + j * 0.03) * Math.PI * 2; sh.push(`calc(${(Math.cos(a) * r).toFixed(1)}px * var(--z, 1)) calc(${(Math.sin(a) * r).toFixed(1)}px * var(--z, 1)) ${colors[j]}`); }
    });
    return sh.join(', ');
  }
  const BOOM = [   // [x%, y%, 크기, 색 셋(안→밖), 시작 늦추기 초]
    [17, 13, 1.5, ['#fff3c4', '#ffd76a', '#ffb03a'], 0], [53, 10, 1.7, ['#fff', '#ff9cc0', '#ff5f8f'], 1.3],
    [71, 19, 1.1, ['#fff', '#a6f0ff', '#58ccff'], 2.6], [36, 18, 1.1, ['#fff', '#c9a6ff', '#9a6bff'], 3.6], [86, 12, 1.3, ['#fffbd0', '#b8ff9a', '#5fe08a'], 4.6],
  ];
  const WIRES = [[-2, 20, 50, 23], [50, 23, 102, 20]];   // 청사초롱 줄 [x1, y1, x2, y2] (%), 가운데가 처져요
  const SAG = 17;
  const SKY = [[8, 9, 9], [31, 26, 10], [43, 15, 8], [62, 21, 9], [78, 27, 11], [94, 24, 10]];   // 풍등 [x%, y%, 폭 px]

  function decorate(scene, tm, at) {
    const back = document.createElement('div'); back.className = 'pny pny--back'; back.setAttribute('aria-hidden', 'true');
    BOOM.forEach(([x, y, s, c, d], i) => {
      if (tm === 'day' && i > 1) return;   // 낮에는 조금만
      const b = add(back, 'pny-boom', { left: pc(x), top: pc(y), animationDelay: d + 's' }); b.style.setProperty('--b', s); b.style.boxShadow = burst(c);
    });
    SKY.forEach(([x, y, w], i) => { const b = add(back, 'pny-sky', { left: pc(x), top: pc(y), animationDelay: (-i * 2.3) + 's' }); b.style.setProperty('--w', w); });
    WIRES.forEach(([x1, y1, x2, y2], k) => {
      const q = (t) => { const u = 1 - t, cx = (x1 + x2) / 2, cy = (y1 + y2) / 2 + SAG; return [u * u * x1 + 2 * t * u * cx + t * t * x2, u * u * y1 + 2 * t * u * cy + t * t * y2]; };
      const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
      svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none');
      p.setAttribute('d', `M${x1} ${y1} Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + SAG} ${x2} ${y2}`); svg.appendChild(p); back.appendChild(svg);
      for (let i = 1; i < 7; i++) { const [x, y] = q(i / 7); add(back, 'pny-lan', { left: pc(x), top: pc(y), animationDelay: (-(i + k * 6) * 0.6) + 's' }); }
    });
    scene.appendChild(back);

    const put = (node, x, d) => { node.style.left = pc(x * 100); node.style.bottom = pc(at.bottom(d)); node.style.zIndex = String(at.z(d)); node.style.setProperty('--k', at.scale(d).toFixed(3)); scene.appendChild(node); };
    const sign = document.createElement('div'); sign.className = 'pny-year'; sign.setAttribute('aria-hidden', 'true');
    String(year()).split('').forEach((c) => { const b = document.createElement('b'); b.textContent = c; sign.appendChild(b); });
    put(sign, 0.5, 0.94);
    [[0.94, 0.1], [0.05, 0.42]].forEach(([x, d]) => { const s = document.createElement('i'); s.className = 'pny-snowman'; put(s, x, d); });

    const snow = document.createElement('div'); snow.className = 'pny pny--snow'; snow.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 34; i++) {
      const t = 7 + Math.random() * 7, s = add(snow, 'pny-f', { left: pc((i + Math.random()) * 100 / 34), top: pc(Math.random() * 100), animationDuration: t.toFixed(1) + 's', animationDelay: (-Math.random() * t).toFixed(1) + 's' });
      s.style.setProperty('--f', (1.2 + Math.random() * 1.8).toFixed(1));
    }
    scene.appendChild(snow);
    return [{ x: 0.5, d: 0.94, w: 0.24 }, { x: 0.94, d: 0.1, w: 0.1 }, { x: 0.05, d: 0.42, w: 0.1 }];
  }

  window.AppPlazaNY = { on, season, year, decorate, SAY: ['새해 복 많이 받아요!', '새해에도 한 판 더!'] };
})();
