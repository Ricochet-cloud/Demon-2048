// 결투장 속성 각성 (12/28 사용자: 테라스탈처럼 한 판만 속성 바꾸기, "보석처럼 되는 이펙트만 + 반짝이"): 여기는 보이는 것과 고르는 창만. 규칙·숫자는 arena.js AW
// on(몬스터 자리, 속성, { ms, rm }) → 큰 수정이 솟아 몬스터를 감쌌다가(BREAK 에서) 깨지며 보석 몸으로 (ms 0 이면 바로 보석 몸 — 교체해서 다시 나올 때). off(몬스터 자리) → 원래 몸
//   보석 면 = 도트 그림 모양 그대로 자른 층(css mask) 위에 각진 면(FACET)과 훑는 빛. 늘 보이는 장식은 반짝이만 (왕관·발밑 수정·빛줄기는 사용자가 뺐어요)
//   그림이 칸마다 바뀌는 애니메이션이라 모양 층도 같은 칸이어야 해요 → sync() 가 시작 시각을 맞춰요 (안 맞으면 테두리에 점선이 생겨요)
// open(X) → 각성 속성·방어 작전 창 (X = arena.js openAw 가 넘겨 주는 것들)
(() => {
  'use strict';
  const C = { water: ['#3d8be0', '#bfe4ff', '#1c4f9e'], fire: ['#f0622c', '#ffd9a0', '#9c2a10'], grass: ['#4fb848', '#d8ffb8', '#1f6a2c'],
    elec: ['#f0c61f', '#fff6b0', '#a06a08'], light: ['#f3dc86', '#ffffff', '#b08a34'], dark: ['#8a5ad0', '#e2c8ff', '#3c1f70'] };   // 몸 · 밝은 면 · 어두운 면
  const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const mix = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.substr(i, 2), 16) * (1 - k) + parseInt(b.substr(i, 2), 16) * k).toString(16).padStart(2, '0')).join('');
  // 64×64 보석 면 (이어 붙는 무늬): 세모들 + 모서리 빛 줄
  const FACET = ['0,0 22,0 8,18', '22,0 40,14 8,18', '22,0 64,0 40,14', '64,0 64,24 40,14', '0,0 8,18 0,34', '8,18 40,14 26,36', '40,14 64,24 50,40', '40,14 50,40 26,36', '8,18 26,36 0,34', '0,34 26,36 14,54',
    '26,36 50,40 36,60', '26,36 36,60 14,54', '64,24 64,50 50,40', '50,40 64,50 36,60', '0,34 14,54 0,64', '14,54 36,60 20,64', '14,54 20,64 0,64', '36,60 64,50 64,64', '36,60 64,64 20,64'];
  const EDGE = 'M0 34L26 36M26 36L40 14M40 14L22 0M26 36L36 60M50 40L64 24M8 18L26 36';
  const made = {};
  function facet(t) {
    if (made[t]) return made[t];
    const [m, li, dk] = C[t], f = [[li, 0.42], [m, 0.34], [dk, 0.3], [m, 0.46], [li, 0.2]].map(([c, a]) => rgba(c, a));
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' shape-rendering='crispEdges'>${FACET.map((p, i) => `<polygon points='${p}' fill='${f[(i * 3 + (i >> 2)) % 5]}'/>`).join('')}<path d='${EDGE}' stroke='#fff' stroke-opacity='.5' fill='none'/></svg>`;
    return (made[t] = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  }
  function paint(e, t) { const [m, li, dk] = C[t]; e.style.setProperty('--ac', m); e.style.setProperty('--ac1', li); e.style.setProperty('--ac2', dk); }

  // 감싸는 수정 (66×75 도트): 뾰족한 기둥 다섯 개. 계단 없는 도트라 캔버스 길 대신 한 점씩 찍어요
  const BREAK = 0.68, gems = {};   // BREAK = 전체 시간 중 깨지는 때 (arena.js 가 체력·속성을 바꾸는 때와 같아요)
  function gem(t) {
    if (gems[t]) return gems[t];
    const W = 66, H = 75, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), [m, li, dk] = C[t];
    const poly = (p, col) => {
      x.fillStyle = col;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        let on = false; const X = i + 0.5, Y = j + 0.5;
        for (let a = 0, b = p.length - 1; a < p.length; b = a++) if ((p[a][1] > Y) !== (p[b][1] > Y) && X < ((p[b][0] - p[a][0]) * (Y - p[a][1])) / (p[b][1] - p[a][1]) + p[a][0]) on = !on;
        if (on) x.fillRect(i, j, 1, 1);
      }
    };
    const line = (p, q, col) => { const n = Math.ceil(Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]))); x.fillStyle = col; for (let k = 0; k <= n; k++) x.fillRect(Math.round(p[0] + ((q[0] - p[0]) * k) / n - 0.5), Math.round(p[1] + ((q[1] - p[1]) * k) / n), 1, 1); };
    [[12, 20, 46, -6], [54, 20, 50, 6], [23, 24, 62, -3], [44, 24, 60, 4], [33, 34, 74, 0]].forEach(([cx, w, h, l]) => {   // 가운데 · 너비 · 높이 · 기울기
      const top = [cx + l, H - h], L = [cx - w / 2 + l * 0.4, H - h * 0.55], R = [cx + w / 2 + l * 0.4, H - h * 0.62], bl = [cx - w * 0.36, H], br = [cx + w * 0.36, H], mid = [cx + l * 0.2 + w * 0.05, H - h * 0.4];
      const lt = mix(li, m, 0.35), md = mix(m, dk, 0.3), low = [cx + w * 0.02, H];
      poly([top, L, mid], li); poly([L, bl, low, mid], lt); poly([top, mid, R], m); poly([mid, low, br, R], md); poly([[mid[0] + w * 0.22, mid[1] + h * 0.02], low, br, R], mix(m, dk, 0.6));
      [[top, L], [L, bl], [top, R], [R, br]].forEach(([p, q]) => line(p, q, dk)); [[top, mid], [mid, low]].forEach(([p, q]) => line(p, q, '#ffffff')); line(mid, L, mix(li, '#ffffff', 0.6)); line(mid, R, li);
    });
    return (gems[t] = c.toDataURL());
  }
  function crystal(box, t, ms, rm) {
    const w = document.createElement('div'), g = document.createElement('i'); w.className = 'awkgem'; g.className = 'awkgem__c'; g.style.backgroundImage = `url(${gem(t)})`; w.appendChild(g);
    if (!rm) for (let k = 0; k < 18; k++) {   // 조각
      const s = document.createElement('i'), a = (k / 18) * Math.PI * 2 + Math.random() * 0.3, d = 55 + Math.random() * 55;
      s.className = 'awkgem__s'; s.style.setProperty('--w', 6 + Math.round(Math.random() * 11) + 'px'); s.style.setProperty('--dx', Math.round(Math.cos(a) * d) + 'px'); s.style.setProperty('--dy', Math.round(Math.sin(a) * d * 0.8) + 'px'); s.style.setProperty('--r', Math.round(Math.random() * 600 - 300) + 'deg'); w.appendChild(s);
    }
    box.appendChild(w); setTimeout(() => w.remove(), ms * BREAK + 800);
  }
  // 모양 층의 칸을 몸 그림과 맞추기: 서 있는 그림은 ::before, 걷기·공격 그림은 몸 자체가 기준
  function sync(i) {
    if (!i.getAnimations) return;
    let ref = null, mk = null;
    i.getAnimations({ subtree: true }).forEach((a) => { const n = a.animationName; if (n === 'msprLive' || (n === 'mspr' && !ref)) ref = a; else if (n === 'awkMask' || n === 'awkMaskW') mk = a; });
    if (ref && mk && ref.startTime != null) mk.startTime = ref.startTime; else if (ref && mk) mk.currentTime = ref.currentTime;
  }
  function wear(i) {   // 걷기·공격 그림도 같은 모양으로 자르게 주소를 넘겨요
    const bg = i.style.backgroundImage; if (bg && i._awbg !== bg) { i._awbg = bg; const u = /url\(["']?([^"')]+)/.exec(bg); if (u) i.style.setProperty('--wi', `url(${new URL(u[1], document.baseURI).href})`); }
    sync(i);
  }
  // 반짝이 자리: 몸이 실제로 있는 칸 안에서 (작은 몬스터 머리 위로 뜨지 않게). 그림을 못 읽으면 가운데 아래
  const boxes = {};
  function bodyBox(i) {
    const u = (/url\(["']?([^"')]+)/.exec(i.style.getPropertyValue('--li')) || [])[1], no = { x0: 20, x1: 92, y0: 40, y1: 104 };
    if (!u) return Promise.resolve(no);
    if (!boxes[u]) boxes[u] = new Promise((ok) => {
      const im = new Image(); im.onerror = () => ok(no);
      im.onload = () => { try {
        const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 128, 128, 0, 0, 128, 128);
        const d = x.getImageData(0, 0, 128, 128).data, b = { x0: 128, x1: 0, y0: 128, y1: 0 };
        for (let q = 0; q < 16384; q++) if (d[q * 4 + 3] > 120) { const X = q & 127, Y = q >> 7; if (X < b.x0) b.x0 = X; if (X > b.x1) b.x1 = X; if (Y < b.y0) b.y0 = Y; if (Y > b.y1) b.y1 = Y; }
        ok(b.x1 > b.x0 ? { x0: b.x0 - 8, x1: b.x1 - 8, y0: b.y0 - 18, y1: b.y1 - 18 } : no);
      } catch (e) { ok(no); } };
      im.src = u;
    });
    return boxes[u];
  }
  const SP = [[0.08, 0.3, 0], [0.86, 0.22, 0.3], [0.56, 0.06, 0.6], [0.94, 0.62, 0.9], [0.2, 0.72, 1.2], [0.5, 0.48, 1.5]];   // 몸 안 자리(가로·세로) · 늦추기(초)
  function sparkle(i) {
    bodyBox(i).then((b) => {
      if (!i.isConnected || i.querySelector('.awk__sp')) return;
      SP.forEach(([x, y, d]) => { const s = document.createElement('i'); s.className = 'awk__sp'; s.style.left = Math.round(b.x0 + (b.x1 - b.x0) * x) + 'px'; s.style.top = Math.round(b.y0 + (b.y1 - b.y0) * y) + 'px'; s.style.setProperty('--d', -d + 's'); i.appendChild(s); });
    });
  }
  function off(box) {
    if (!box) return;
    box.classList.remove('awk', 'awk--pop'); clearTimeout(box._awt); if (box._awo) { box._awo.disconnect(); box._awo = null; }
    box.querySelectorAll('.awk__sp, .awkgem').forEach((e) => e.remove());
  }
  function on(box, t, o) {
    const i = box && box.querySelector('.mspr__img'); if (!i || !C[t]) return;
    off(box); paint(box, t); box.style.setProperty('--acm', rgba(C[t][0], 0.42)); box.style.setProperty('--facet', facet(t));
    const ms = (o && o.ms) || 0;
    const go = () => {
      box.classList.add('awk'); wear(i); sparkle(i);
      if (window.MutationObserver) { box._awo = new MutationObserver(() => wear(i)); box._awo.observe(i, { attributes: true, attributeFilter: ['class', 'style'] }); }   // 공격할 때 걷기 그림으로 바뀌었다 돌아와요
    };
    if (!ms) { go(); return; }
    bodyBox(i);   // 반짝이 자리 미리 재기
    box.style.setProperty('--ams', ms + 'ms'); crystal(box, t, ms, !!(o && o.rm));
    box._awt = setTimeout(() => { if (!i.isConnected) return; go(); box.classList.add('awk--pop'); box._awt = setTimeout(() => box.classList.remove('awk--pop'), 500); }, ms * BREAK);   // 수정이 깨지는 순간 몸이 보석으로
  }

  // ============ 고르는 창 ============
  const PLAN = [['a', '🎲'], ['r', '🔥'], ['w', '💎']];
  const PLAN_TX = {
    a: '상성을 유리하게 뒤집을 기회가 오면 각성하고, 끝까지 없으면 마지막 몬스터가 폭주해요.',
    r: '마지막 몬스터의 체력이 절반 아래로 떨어지면 폭주해요.',
    w: '고른 몬스터가 상성을 유리하게 뒤집을 수 있을 때 각성해요. 기회가 없으면 체력이 절반 아래일 때 써요.'
  };
  function open(X) {
    const el = X.el, old = document.getElementById('arAwk'); if (old) old.remove();
    const ov = el('div', 'mslot'), box = el('div', 'mslot__box awp'); ov.id = 'arAwk'; ov.appendChild(box); document.body.appendChild(ov);
    let busy = false;
    const close = () => { ov.remove(); if (X.onClose) X.onClose(); };
    ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
    const run = async (fn, msg) => {
      if (busy) return; busy = true;
      try { await fn(); X.sfx('click'); if (msg) X.toast(msg); } catch (e) { X.toast('저장하지 못했어요. 다시 해 주세요'); }
      busy = false; if (ov.isConnected) draw();
    };
    const pic = (t, c) => { const i = el('img', c); i.src = X.typeImg(t); i.alt = X.TYPES[t].name; return i; };
    const face = (f, t, tag) => {
      const c = el(tag || 'span', 'armine__pm armine__pm--gr mg-' + f.m.g); c.appendChild(X.M().sprite(f.m, f.stage, 0.42, 'idle')); c.appendChild(pic(t, 'armine__pmty')); c.appendChild(el('i', 'armine__pmgr', X.M().gradeOf(f.m.g).name)); return c;
    };
    const has = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c % 28 > 0; };
    const nm = (t) => X.TYPES[t].name;
    function draw() {
      const team = X.team(), keep = box.scrollTop, p = X.plan(); box.textContent = '';
      const h = el('div', 'mslot__head'); h.appendChild(el('b', '', '💎 속성 각성·방어 작전'));
      const x = el('button', 'mdet__x', '✕'); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.addEventListener('click', close); h.appendChild(x); box.appendChild(h);
      box.appendChild(el('small', 'mslot__hint', '결투 중에 한 번, 싸우던 몬스터를 여기서 정한 속성으로 바꿔요. 폭주와는 한 판에 둘 중 하나만 쓸 수 있어요.'));
      team.forEach((f) => {
        const a = X.awOf(f.m.id), rec = X.rec(f.type), r = el('div', 'awp__row'), d = el('div', 'awp__r'), n = el('div', 'awp__n'), g = el('div', 'awp__t');
        n.appendChild(el('b', '', f.name)); n.appendChild(pic(f.type)); n.appendChild(el('i', '', '▶')); n.appendChild(pic(a));
        X.SIX.forEach((t) => {
          const c = el('button', t === a ? 'on' : ''); c.type = 'button'; paint(c, t); c.appendChild(pic(t)); c.disabled = t === f.type; c.setAttribute('aria-label', `${f.name} ${nm(t)} 속성으로 각성`); c.setAttribute('aria-pressed', String(t === a));
          if (t === rec) c.appendChild(el('em', '', '추천'));
          c.addEventListener('click', () => { if (t !== a) run(() => X.setAw(f.m.id, t), `${f.name}: ${nm(t)} 각성`); }); g.appendChild(c);
        });
        const up = X.BEATS[a], dn = X.beatenBy(a);
        d.appendChild(n); d.appendChild(g); d.appendChild(el('small', 'awp__d', up === dn ? `${nm(up)}${has(nm(up)) ? '과' : '와'}는 서로 강해져요` : `${nm(up)}에 강해지고, ${nm(dn)}에 약해져요`));
        r.appendChild(face(f, f.type)); r.appendChild(d); box.appendChild(r);
      });
      const h2 = el('div', 'awp__h'); h2.appendChild(el('b', '', '🛡 방어 작전')); h2.appendChild(el('small', '', '친구가 내 파티에 도전했을 때')); box.appendChild(h2);
      const g = el('div', 'awp__p'), tgt = team.some((f) => f.m.id === p.id) ? p.id : team[0] && team[0].m.id;
      PLAN.forEach(([k, ic]) => { const b = el('button', k === p.m ? 'on' : '', `${ic} ${X.planNm[k]}`); b.type = 'button'; b.setAttribute('aria-pressed', String(k === p.m)); b.addEventListener('click', () => { if (k !== p.m) run(() => X.setPlan(k, k === 'w' ? tgt : '0')); }); g.appendChild(b); });
      box.appendChild(g);
      if (p.m === 'w') {
        const w = el('div', 'awp__w');
        team.forEach((f) => { const c = face(f, X.awOf(f.m.id), 'button'); c.type = 'button'; c.classList.toggle('pick', f.m.id === p.id); c.setAttribute('aria-label', f.name + ' 각성'); c.addEventListener('click', () => { if (f.m.id !== p.id) run(() => X.setPlan('w', f.m.id)); }); w.appendChild(c); });
        box.appendChild(w);
      }
      box.appendChild(el('p', 'awp__x', p.m === 'w' && !team.some((f) => f.m.id === p.id) ? '고른 몬스터가 파티에 없어서 지금은 알아서 해요. 각성할 몬스터를 골라 주세요.' : PLAN_TX[p.m]));
      const ok = el('button', 'btn btn--wide', '완료'); ok.type = 'button'; ok.addEventListener('click', close); box.appendChild(ok);
      box.scrollTop = keep;
    }
    draw();
  }
  window.AppAwaken = { BREAK, on, off, open, C };
})();
