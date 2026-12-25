// 대장 레이드 연출 (12/25, js/boss.js 가 불러요) — 등장 장면 · 타입별 큰 기술 · 땅 균열. 보이는 것만 있고 피해·막기 계산은 boss.js
// - 큰 기술 그림은 폭주 기술 그림(images/arena/rage/<타입>.webp, 160px 16칸)을 크게 키워 셋을 겹쳐요 (12/25 사용자): charge(앞 4칸으로 발밑에 힘 모으기) → impact(나머지 칸, 막았으면 방패)
// - 새 타입을 더하면 SK 에 이름만 넣으면 돼요 (폭주 기술 그림이 있어야 해요)
(() => {
  'use strict';
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const sfx = (n, a) => { try { if (window.AppSound) window.AppSound.play(n, a); } catch (e) { /* 소리는 없어도 돼요 */ } };
  const SK = { fire: '운석 낙하', water: '대해일', grass: '가시나무 숲', elec: '천벌의 번개', light: '심판의 빛', dark: '심연의 이빨' };
  const HIT = 1180, LAND = 330;   // 떨어지는 연출 길이, 땅에 닿는 때 (이때 피해가 들어가요)
  const N = 160, FN = 16, GATHER = 4;   // 폭주 기술 그림: 한 칸 크기, 칸 수, 앞쪽 모으는 칸
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const IMG = {}, ok = (i) => !!i && i.complete && i.naturalWidth > 0;
  const load = (src) => { if (!IMG[src]) { const i = new Image(); i.src = src; IMG[src] = i; } return IMG[src]; };
  let shield = null;   // 방패: 공용 보호막 그림(흰·회색 8칸)에 하늘색을 입혀 한 번만 만들어요
  function shieldArt() {
    const i = load('images/arena/fx/dome.webp?v=1'); if (shield || !ok(i)) return shield;
    const c = el('canvas'), g = c.getContext('2d'); c.width = i.naturalWidth; c.height = i.naturalHeight;
    g.drawImage(i, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#7fd8ff'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(i, 0, 0);
    return (shield = c);
  }

  // 무대 하나에 붙어요. type = 대장 타입, rm = 동작 줄이기
  function attach(st, type, rm) {
    const im = load(`images/arena/rage/${SK[type] ? type : 'fire'}.webp?v=1`), c = el('canvas', 'bsfx'), g = c.getContext('2d'); st.appendChild(c); shieldArt();
    let W = 0, H = 0, mode = '', from = 0, to = 0, blocked = false, last = 0, raf = 0;
    const size = () => { const q = Math.min(2, window.devicePixelRatio || 1), w = Math.max(40, Math.round(st.clientWidth * q)), h = Math.max(30, Math.round(st.clientHeight * q)); if (w !== W || h !== H) { W = c.width = w; H = c.height = h; } g.imageSmoothingEnabled = false; };
    const clear = () => { mode = ''; c.classList.remove('front'); if (W) g.clearRect(0, 0, W, H); };
    const cell = (k, x, y, s, a) => { if (k < 0 || k >= FN || !ok(im)) return; g.globalAlpha = a; g.drawImage(im, Math.floor(k) * N, 0, N, N, Math.round(x - s / 2), Math.round(y - s), Math.round(s), Math.round(s)); g.globalAlpha = 1; };   // y = 땅
    function charge(p, now) {   // 우리 편 발밑 세 곳에 점점 크게
      const k = rm ? 2 : [1, 2, 3, 2][Math.floor(now / 130) % 4], s = H * (0.42 + p * 0.4), a = 0.55 + p * 0.4;
      cell(k, W * 0.17, H * 0.99, s * 0.85, a); cell(k, W * 0.83, H * 0.99, s * 0.85, a); cell(k, W * 0.5, H * 1.01, s * 1.15, a);
    }
    function hit(p) {
      const n = FN - GATHER, f = rm ? 5 : p * (n + 2), y = blocked ? H * 0.6 : H * 1.02, a = rm ? cl((1 - p) * 3) : 1;
      if (blocked) { g.save(); g.beginPath(); g.rect(0, 0, W, H); g.moveTo(W * 0.12, H); g.ellipse(W / 2, H, W * 0.38, H * 0.5, 0, Math.PI, Math.PI * 2); g.closePath(); g.clip('evenodd'); }   // 방패 안쪽엔 안 들어와요
      cell(GATHER + f - 1.4, W * 0.16, blocked ? H * 0.98 : y, H * 1.02, a); cell(GATHER + f - 2, W * 0.84, blocked ? H * 0.98 : y, H * 1.02, a); cell(GATHER + f, W * 0.5, y, H * (blocked ? 1 : 1.5), a);
      if (blocked) {
        g.restore(); const d = shieldArt(); if (!d) return;
        const k = rm ? 5 : Math.min(7, Math.floor(p * 22)), w = W * 0.98, h = H * 0.8, z = p * HIT, boom = z > LAND && z < LAND + 150 && !rm;
        g.globalAlpha = 0.5 * cl((1 - p) * 5); g.drawImage(d, k * 128, 0, 128, 128, (W - w) / 2, H - h * 0.92, w, h); if (boom) g.drawImage(d, k * 128, 0, 128, 128, (W - w) / 2, H - h * 0.92, w, h); g.globalAlpha = 1;
      }
    }
    function frame(at) {
      raf = 0; if (!mode || !st.isConnected) return;
      const now = Date.now(); if (now >= to) { clear(); return; }
      if (at - last >= (rm ? 200 : 40)) { last = at; size(); g.clearRect(0, 0, W, H); const p = cl((now - from) / (to - from)); if (mode === 'charge') charge(p, now); else hit(p); }
      raf = requestAnimationFrame(frame);
    }
    const run = (m, a, b) => { mode = m; from = a; to = b; last = 0; c.classList.toggle('front', m === 'hit'); if (!raf) raf = requestAnimationFrame(frame); };
    return { charge: (a, b) => run('charge', a, b), impact(k) { blocked = !!k; const n = Date.now(); run('hit', n, n + HIT); sfx('boom'); }, clear };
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
