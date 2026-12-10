// 점검 화면의 '멍때리기 판' — 작은 2048 판이 혼자 굴러가요 (보기만 해요, 기록·골드와 상관없어요)
// - #maintScreen(admin.js) 이 보일 때만 돌고, 숨으면 멈춰요. 앱이 뒤로 가 있을 때(document.hidden)도 멈춰요
// - 수 고르기: 4방향을 한 수씩 둬 보고 [빈칸 · 큰 수가 구석에 · 줄이 한쪽으로 커지는지 · 이웃끼리 비슷한지] 점수가 높은 쪽
//   두 수 앞까지만 봐서 보통 512~2048 근처에서 지고, 잠깐 쉬었다가 새 판을 시작해요
// - 동작 줄이기(html[data-rm='1'])면 미끄러지는 움직임 없이 천천히 바뀌기만 해요
(() => {
  'use strict';

  const N = 4;
  const STEP = 620, STEP_RM = 1300, REST = 2600;   // 한 수 간격(ms) · 판이 끝나고 쉬는 시간
  const root = document.documentElement;
  const rm = () => root.getAttribute('data-rm') === '1';

  function init() {
    const scr = document.getElementById('maintScreen');
    if (!scr) return;
    const wrap = document.createElement('div');
    wrap.className = 'mtg';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML = '<div class="mtg__head"><span>멍때리기 판</span><b id="mtgScore">0</b></div><div class="mtg__board"><div class="mtg__cells"></div><div class="mtg__tiles"></div><div class="mtg__end">다시 한 판!</div></div>';
    const foot = document.getElementById('mtFoot');
    foot.parentNode.insertBefore(wrap, foot);
    const cells = wrap.querySelector('.mtg__cells'), layer = wrap.querySelector('.mtg__tiles');
    const scoreEl = wrap.querySelector('#mtgScore');
    for (let i = 0; i < N * N; i++) cells.appendChild(document.createElement('i'));

    let grid, tiles, score, nextId, timer = 0, ended = false;

    // ── 판 계산 (값만) ──
    const empties = (g) => { const e = []; for (let i = 0; i < N * N; i++) if (!g[i]) e.push(i); return e; };
    const idx = (dir, line, k) => {   // dir 0 왼 1 오 2 위 3 아래, line 번째 줄의 k 번째(미는 방향 앞쪽부터)
      if (dir === 0) return line * N + k;
      if (dir === 1) return line * N + (N - 1 - k);
      if (dir === 2) return k * N + line;
      return (N - 1 - k) * N + line;
    };
    // 값만 미는 계산. moves: [from, to, merged] 목록도 같이 줘요
    function slide(g, dir) {
      const out = new Array(N * N).fill(0), done = new Array(N * N).fill(false), moves = [];
      let gain = 0, moved = false;
      for (let l = 0; l < N; l++) {
        let k = 0;
        for (let j = 0; j < N; j++) {
          const from = idx(dir, l, j), v = g[from];
          if (!v) continue;
          const prev = k > 0 ? idx(dir, l, k - 1) : -1;
          if (prev >= 0 && out[prev] === v && !done[prev]) {
            out[prev] = v * 2; done[prev] = true; gain += v * 2;
            moves.push([from, prev, true]); moved = true;
          } else {
            const to = idx(dir, l, k++);
            out[to] = v; moves.push([from, to, false]);
            if (to !== from) moved = true;
          }
        }
      }
      return { g: out, moves, gain, moved };
    }
    function heur(g) {
      let emp = 0, mono = 0, smooth = 0, max = 0;
      for (let i = 0; i < N * N; i++) { if (!g[i]) emp++; if (g[i] > max) max = g[i]; }
      const L = (v) => (v ? Math.log2(v) : 0);
      for (let r = 0; r < N; r++) for (let c = 0; c < N - 1; c++) {
        const a = L(g[r * N + c]), b = L(g[r * N + c + 1]); mono += a >= b ? 0 : b - a; if (a && b) smooth -= Math.abs(a - b);
        const d = L(g[c * N + r]), e = L(g[(c + 1) * N + r]); mono += d >= e ? 0 : e - d; if (d && e) smooth -= Math.abs(d - e);
      }
      const corner = g[0] === max ? L(max) * 3 : 0;
      return emp * 2.7 + corner - mono * 1.0 + smooth * 0.2 + L(max);
    }
    // 한 수 두고 → 새 타일이 나올 자리 몇 곳(2·4)을 가정해 → 그다음 가장 좋은 수까지 봐요
    function after(g) {
      const e = empties(g);
      if (!e.length) return heur(g);
      const pickE = e.length > 6 ? e.sort(() => Math.random() - 0.5).slice(0, 6) : e;
      let sum = 0;
      for (const i of pickE) for (const [v, w] of [[2, 0.9], [4, 0.1]]) {
        g[i] = v;
        let b = -50;
        for (let d = 0; d < 4; d++) { const s = slide(g, d); if (s.moved) b = Math.max(b, heur(s.g)); }
        sum += b * w;
        g[i] = 0;
      }
      return sum / pickE.length;
    }
    function pick() {
      let best = -1, bs = -Infinity;
      for (const d of [0, 2, 3, 1]) {   // 왼·위 먼저 (큰 수를 왼쪽 위 구석에 모아요)
        const s = slide(grid, d);
        if (!s.moved) continue;
        const v = after(s.g) + (d === 1 ? -1.5 : 0) + Math.random() * 0.4;
        if (v > bs) { bs = v; best = d; }
      }
      return best;
    }

    // ── 그리기 ──
    const pos = (i) => `translate(${(i % N) * 100}%, ${Math.floor(i / N) * 100}%)`;
    function makeTile(i, v) {
      const el = document.createElement('div');
      el.className = 'mtg__t is-new';
      el.dataset.v = v > 2048 ? 'big' : String(v);
      el.style.transform = pos(i);
      el.innerHTML = `<span>${v}</span>`;
      layer.appendChild(el);
      return { id: nextId++, v, i, el };
    }
    function addRandom() {
      const e = empties(grid);
      if (!e.length) return;
      const i = e[Math.floor(Math.random() * e.length)], v = Math.random() < 0.9 ? 2 : 4;
      grid[i] = v; tiles[i] = makeTile(i, v);
    }
    function reset() {
      layer.textContent = ''; wrap.classList.remove('mtg--end'); ended = false;
      grid = new Array(N * N).fill(0); tiles = new Array(N * N).fill(null); score = 0; nextId = 1;
      scoreEl.textContent = '0';
      addRandom(); addRandom();
    }
    function step() {
      if (ended) { reset(); return; }
      const d = pick();
      if (d < 0) { ended = true; wrap.classList.add('mtg--end'); return; }
      const s = slide(grid, d), nt = new Array(N * N).fill(null);
      for (const [from, to, merged] of s.moves) {
        const t = tiles[from];
        t.el.style.transform = pos(to);
        t.el.classList.remove('is-new', 'is-pop');
        if (merged) {   // 먼저 있던 타일이 두 배가 되고, 따라온 타일은 미끄러진 뒤 사라져요
          const keep = nt[to];
          keep.v *= 2; const el = keep.el, gone = t.el;
          setTimeout(() => { el.dataset.v = keep.v > 2048 ? 'big' : String(keep.v); el.firstChild.textContent = keep.v; el.classList.toggle('long', keep.v >= 1024); el.classList.add('is-pop'); gone.remove(); }, rm() ? 0 : 130);
        } else { t.i = to; nt[to] = t; }
      }
      grid = s.g; tiles = nt; score += s.gain;
      scoreEl.textContent = score.toLocaleString('ko-KR');
      setTimeout(addRandom, rm() ? 0 : 140);
    }

    // ── 돌리기 · 멈추기 ──
    const visible = () => !scr.hidden && !document.hidden;
    function loop() {
      timer = 0;
      if (!visible()) return;
      step();
      timer = setTimeout(loop, ended ? REST : rm() ? STEP_RM : STEP);
    }
    function sync() {
      if (visible() && !timer) { if (!grid) reset(); timer = setTimeout(loop, 900); }
      else if (!visible() && timer) { clearTimeout(timer); timer = 0; }
    }
    new MutationObserver(sync).observe(scr, { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('visibilitychange', sync);
    sync();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
