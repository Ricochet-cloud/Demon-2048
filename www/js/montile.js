// 내 몬스터 타일 (12/31) — 가진 몬스터를 숫자마다 골라 넣는 타일 테마 (테마 id 'mon', themes.js BUILTIN). 모양은 css/montile.css
// - 저장: 계정 owned 에 표시로 (규칙 변경 없음)
//     'mtl:<1~3>:<12칸>'  배치. 칸은 '.' 으로 나누고 칸마다 '<몬스터 id>-<단계>' 또는 빈칸(숫자 타일). 순서 = 2·4·8 … 2048·4096 이상
//     'mtu:<1~3>'         지금 쓰는 배치
// - 그림: 몬스터 시트의 첫 칸(서 있는 모습)을 숫자 색 바탕에 합쳐서 여기서 바로 만들어요 (새 그림 파일 없음, 판에서는 멈춘 그림)
// - 안 가진 몬스터(교환으로 보냄)나 아직 안 키운 단계는 그 칸만 숫자 타일로 보여요. 저장한 배치는 그대로라 되찾으면 다시 나와요
(() => {
  'use strict';
  const VALS = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096], N = VALS.length, SLOTS = 3;   // 마지막 칸 = 4096 이상 모두
  const MTL_RE = /^mtl:([1-3]):([a-z0-9.\-]{0,200})$/, MTU_RE = /^mtu:([1-3])$/, KEY_RE = /^([a-z0-9]{1,12})-([1-3])$/;
  // 바탕색 = 기본 숫자 타일과 같은 색 (game.css [data-plain="1"]). 숫자마다 달라서 몬스터가 비슷해도 구분돼요
  const BG = ['#fbf1dc', '#f6dfb4', '#f7c48a', '#f2a572', '#e8845f', '#c4503f', '#a6dccb', '#74c6cb', '#5aa3dc', '#4d5fc2', '#f6c945', '#2b2540'];
  const M = () => window.AppMonster, G = () => window.AppGold, T = () => window.AppThemes;
  const $ = (id) => document.getElementById(id);
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn) { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  const sfx = (n) => { try { if (window.AppSound) window.AppSound.play(n); } catch (e) { /* 소리는 없어도 돼요 */ } };
  let toastT = null;
  function toast(msg) { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); }
  const empty = () => new Array(N).fill('');
  const idx = (v) => Math.max(0, Math.min(N - 1, Math.round(Math.log2(v)) - 1));

  // ============ 저장한 배치 읽기 ============
  function read(owned) {
    const out = { use: 1, lay: [empty(), empty(), empty()] };
    (owned || []).forEach((x) => {
      let r = MTL_RE.exec(String(x));
      if (r) { const c = r[2].split('.'); out.lay[r[1] - 1] = empty().map((_, i) => (KEY_RE.test(c[i] || '') ? c[i] : '')); return; }
      r = MTU_RE.exec(String(x)); if (r) out.use = +r[1];
    });
    return out;
  }
  // 가진 몬스터와 키운 단계에 맞는 칸만 남기기
  function usable(cells, mons) {
    return cells.map((k) => { const r = KEY_RE.exec(k), m = r && M().monOf(r[1]); return m && m.art && r[1] in mons && +r[2] <= M().stageOf(m, mons[r[1]]) ? k : ''; });
  }
  const cellsOf = (owned) => { if (!M()) return empty(); const d = read(owned); return usable(d.lay[d.use - 1], M().parse(owned).mons); };
  let mine = empty(), sig = '';
  const mineNow = () => (G() ? G().ownedList() : []);
  const nameOf = (k) => { const r = KEY_RE.exec(k); return M().nameOf(M().monOf(r[1]), +r[2]); };
  function refresh() {
    mine = cellsOf(mineNow()); const s = mine.join('.');
    if (s === sig) return;
    sig = s;
    const t = T().byId('mon'); t.names = {}; mine.forEach((k, i) => { if (k && i < N - 1) t.names[VALS[i]] = nameOf(k); });   // '새 타일 발견!' 글에 나와요
    if (T().get().id !== 'mon') return;
    mine.forEach((k, i) => { if (k) make(k, i); });   // 미리 만들어 두면 처음 그 숫자가 나올 때 끊기지 않아요
    window.dispatchEvent(new CustomEvent('themechange', { detail: 'mon' }));
  }

  // ============ 타일 그림 만들기 ============
  const cut = new Map(), done = new Map(), wait = new Map(), hold = [];   // cut: 몬스터만 오려 낸 그림 · done: 만든 타일 주소
  function cutOf(key) {
    if (!cut.has(key)) {
      cut.set(key, new Promise((ok, no) => {
        const r = KEY_RE.exec(key), im = new Image();
        im.onerror = () => { cut.delete(key); no(new Error('그림을 못 받았어요')); };
        im.onload = () => {
          const S = 112, c = document.createElement('canvas'); c.width = c.height = S;
          const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, S, S, 0, 0, S, S);
          const d = g.getImageData(0, 0, S, S).data; let x0 = S, y0 = S, x1 = -1, y1 = -1;
          for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d[(y * S + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          if (x1 < 0) { no(new Error('빈 그림')); return; }
          ok({ c, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
        };
        im.src = M().artSrc(M().monOf(r[1]), +r[2]);
      }));
    }
    return cut.get(key);
  }
  function make(key, i) {   // → 그림 주소(blob). 한 번 만든 건 다시 써요
    const id = key + ':' + i;
    if (done.has(id)) return Promise.resolve(done.get(id));
    if (wait.has(id)) return wait.get(id);
    const p = cutOf(key).then((a) => new Promise((ok, no) => {
      const S = 240, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
      g.fillStyle = BG[i]; g.fillRect(0, 0, S, S);
      const gr = g.createRadialGradient(S / 2, S * 0.45, 10, S / 2, S * 0.45, S * 0.6); gr.addColorStop(0, 'rgba(255, 255, 255, .42)'); gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
      const k = Math.min(S * [0, 0.72, 0.84, 0.95][key.slice(-1)] / a.h, S * 0.95 / a.w), w = a.w * k, h = a.h * k;   // 단계가 오를수록 크게
      g.imageSmoothingEnabled = false; g.shadowColor = 'rgba(0, 0, 0, .45)'; g.shadowBlur = 5; g.shadowOffsetY = 3;
      g.drawImage(a.c, a.x, a.y, a.w, a.h, (S - w) / 2, (S - h) / 2, w, h);
      c.toBlob((b) => {
        if (!b) { no(new Error('그림을 못 만들었어요')); return; }
        const u = URL.createObjectURL(b), im = new Image(); im.src = u; hold.push(im);
        const end = () => { done.set(id, u); ok(u); };
        if (im.decode) im.decode().then(end, end); else end();
      });
    })).finally(() => wait.delete(id));
    p.catch(() => { /* 못 만들면 숫자 색 바탕으로 남아요 */ });
    wait.set(id, p);
    return p;
  }
  // 타일 글자 칸(span)에 그리기. key 가 비면 false (숫자 타일로)
  function draw(span, v, key) {
    if (!key) return false;
    const i = idx(v), id = key + ':' + i;
    span.textContent = ''; span.appendChild(el('small', 'mtn', String(v))); span.classList.add('mtile');
    if (span._mt === id && span.style.backgroundImage) return true;
    span._mt = id; span.style.backgroundImage = '';
    const put = (u) => { if (span._mt === id) span.style.backgroundImage = `url("${u}")`; };
    if (done.has(id)) put(done.get(id)); else make(key, i).then(put, () => {});
    return true;
  }
  function clear(span) { if (!span._mt) return; span._mt = ''; span.classList.remove('mtile'); span.style.backgroundImage = ''; }
  // themes.js face 가 불러요. theme.cells = 친구 방에서 보는 친구 배치 (없으면 내 배치)
  const face = (span, v, theme) => { const ok = draw(span, v, ((theme && theme.cells) || mine)[idx(v)]); if (!ok) clear(span); return ok; };
  const ofFriend = (owned) => Object.assign({}, T().byId('mon'), { cells: cellsOf(owned) });

  // ============ 한 번에 채우기 ============
  // 가진 몬스터를 등급 낮은 순(같으면 덜 키운 순)으로
  function pool(mons) {
    const g = (m) => M().GRADES.findIndex((x) => x.id === m.g);
    return Object.keys(mons).map((id) => { const m = M().monOf(id); return m && m.art ? { id, m, s: M().stageOf(m, mons[id]), g: g(m), xp: mons[id] } : null; })
      .filter(Boolean).sort((a, b) => a.g - b.g || a.xp - b.xp || (a.id < b.id ? -1 : 1));
  }
  const fill = (keys) => empty().map((_, i) => keys[i] || '');
  const last = (x) => `${x.id}-${x.s}`;
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // 여러 마리 중 n마리를 처음·끝이 들어가게 고르게 (일반부터 전설까지 다 나오게)
  const spread = (a, n) => (a.length <= n ? a : Array.from({ length: n }, (_, i) => a[Math.round(i * (a.length - 1) / (n - 1))]));
  const AUTO = {
    evo(p) {   // 많이 키운 몬스터부터 1·2·3단을 이어 놓고, 남는 뒤 칸은 다음 몬스터의 마지막 모습
      const best = [...p].sort((a, b) => b.s - a.s || b.xp - a.xp), lines = [], rest = []; let n = 0;
      best.forEach((x) => { if (n + x.s <= N && lines.length < 4) { lines.push(x); n += x.s; } else rest.push(x); });
      const by = (a, b) => p.indexOf(a) - p.indexOf(b);
      const keys = []; lines.sort(by).forEach((x) => { for (let s = 1; s <= x.s; s++) keys.push(`${x.id}-${s}`); });
      return [keys.concat(rest.slice(0, N - n).sort(by).map(last)), '진화 순서대로 채웠어요'];
    },
    grade: (p) => [spread(p, N).map(last), '등급 낮은 순으로 채웠어요'],
    type(p, ed) {   // 누를 때마다 다음 속성
      const n = {}; p.forEach((x) => { const t = M().typeOfM(x.m); n[t] = (n[t] || 0) + 1; });
      const list = Object.keys(n).sort((a, b) => n[b] - n[a]), t = list[(list.indexOf(ed.type) + 1) % list.length]; ed.type = t;
      return [spread(p.filter((x) => M().typeOfM(x.m) === t), N).map(last), `${M().typeInfo(t).name} 속성으로 채웠어요. 또 누르면 다음 속성이에요`];
    },
    random: (p) => [shuffle([...p]).slice(0, N).map(last), '아무거나 섞어서 채웠어요']
  };

  // ============ 배치 화면 ============
  let closeNow = null, kept = null;   // kept: 저장 안 하고 뒤로 나간 배치 (다시 열면 이어서)
  function open(after) {
    if (closeNow) closeNow();
    const owned = mineNow(), mons = M().parse(owned).mons, list = pool(mons), d0 = read(owned), uid = (window.AppCloud && window.AppCloud.uid) || '';
    const ed = { use: d0.use, lay: d0.lay.map((c) => usable(c, mons)), type: '' };
    const was = JSON.stringify([ed.use, ed.lay]);
    if (kept && kept.uid === uid) { ed.use = kept.use; ed.lay = kept.lay.map((c) => usable(c, mons)); }
    kept = null;
    let busy = false, sheet = null;
    const dirty = () => JSON.stringify([ed.use, ed.lay]) !== was;
    const ov = el('div', 'trcp mte'), bar = el('div', 'trcp__bar'), bd = el('div', 'trcp__bd'), ft = el('div', 'trcp__ft mte__ft');
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '내 몬스터 타일');
    const end = () => { closeNow = null; window.removeEventListener('hashchange', gone); document.removeEventListener('keydown', esc); ov.remove(); };
    const gone = () => { if (dirty()) kept = { uid, use: ed.use, lay: ed.lay }; end(); };
    const shut = () => { if (sheet) { sheet.remove(); sheet = null; } };
    const close = () => { if (busy) return; if (dirty()) ask(); else end(); };
    const esc = (e) => { if (e.key === 'Escape') { if (sheet) shut(); else close(); } };
    closeNow = gone; window.addEventListener('hashchange', gone); document.addEventListener('keydown', esc);
    const x = btn('mte__x', '✕', close); x.setAttribute('aria-label', '닫기');
    bar.append(x, el('b', '', '내 몬스터 타일'), el('span', 'mte__x')); ov.append(bar, bd, ft);

    // 아래에서 올라오는 창
    function pane(cls) {
      shut(); const w = el('div', 'mtdim'), p = el('div', 'mtsheet ' + (cls || '')); w.appendChild(p); w.addEventListener('click', (e) => { if (e.target === w && !busy) shut(); });
      ov.appendChild(w); sheet = w; return p;
    }
    function ask() {
      const p = pane(); p.appendChild(el('b', 'mtsheet__t', '바꾼 배치를 저장할까요?'));
      const r = el('div', 'mte__row'); r.append(btn('btn btn--sub', '저장 안 함', end), btn('btn', '저장하고 닫기', () => { shut(); save(false); })); p.appendChild(r);
    }
    function tile(i, key) {
      const t = el('div', 'tile tilepv'); t.dataset.v = i === N - 1 ? 'big' : VALS[i]; const s = el('span'); t.appendChild(s);
      if (!draw(s, VALS[i], key)) s.textContent = VALS[i];
      if (i === N - 1) (s.querySelector('.mtn') || s).textContent = '4096+';
      if (i >= 9) t.classList.add('long');
      return t;
    }
    function render() {
      const cells = ed.lay[ed.use - 1]; bd.textContent = ''; ft.textContent = '';
      const tabs = el('div', 'mte__tabs');
      ed.lay.forEach((c, i) => { const b = btn('chip' + (ed.use === i + 1 ? ' on' : ''), `배치 ${i + 1}`, () => { ed.use = i + 1; sfx('click'); render(); }); b.setAttribute('aria-pressed', ed.use === i + 1); if (!c.some(Boolean)) b.appendChild(el('small', '', '비어 있음')); tabs.appendChild(b); });
      bd.appendChild(tabs);
      const g = el('div', 'mte__grid theme-card__prev');
      cells.forEach((k, i) => {
        const b = btn('mte__c', null, () => { sfx('click'); pick(i); }), nm = k ? nameOf(k) : '숫자 그대로';
        b.setAttribute('aria-label', `${VALS[i]}${i === N - 1 ? ' 이상' : ''} 타일: ${nm}`); b.append(tile(i, k), el('small', '', nm)); g.appendChild(b);
      });
      bd.appendChild(g);
      if (!list.length) {
        bd.appendChild(el('p', 'mte__hint', '아직 몬스터가 없어요. 첫 알은 무료예요!'));
        bd.appendChild(btn('btn btn--wide', '알 받으러 가기', () => { end(); location.hash = '#mon'; })); return;
      }
      bd.appendChild(el('p', 'mte__hint', '타일을 누르면 넣을 몬스터를 고를 수 있어요'));
      bd.appendChild(el('h3', 'mte__h', '한 번에 채우기'));
      const a = el('div', 'mte__auto');
      [['evo', '진화 순서'], ['grade', '등급 순서'], ['type', '속성별'], ['random', '랜덤']].forEach(([k, t]) => a.appendChild(btn('btn btn--sub', t, () => { const [keys, msg] = AUTO[k](list, ed); ed.lay[ed.use - 1] = fill(keys); sfx('click'); toast(msg); render(); })));
      bd.appendChild(a);
      const r = el('div', 'mte__row'), c = btn('btn btn--sub', '모두 비우기', () => { ed.lay[ed.use - 1] = empty(); sfx('click'); render(); }), s = btn('btn', busy ? '저장하는 중' : '이 타일로 쓰기', () => save(true));
      c.disabled = busy || !cells.some(Boolean); s.disabled = busy || !cells.some(Boolean); r.append(c, s); ft.appendChild(r);
    }
    function pick(i) {
      const cells = ed.lay[ed.use - 1], r0 = KEY_RE.exec(cells[i]); let id = r0 ? r0[1] : '', st = r0 ? +r0[2] : 0, gf = '';
      const p = pane('mtsheet--pick'), v = VALS[i] + (i === N - 1 ? ' 이상' : '');
      const head = el('div', 'mtsheet__h theme-card__prev'), chips = el('div', 'mtsheet__chips'), grid = el('div', 'mtsheet__g'), sts = el('div', 'mtsheet__st'), row = el('div', 'mte__row');
      const at = (k) => cells.findIndex((q, j) => q === k && j !== i);
      const ok = btn('btn', '넣기', () => {
        const k = `${id}-${st}`, j = at(k); if (j >= 0) cells[j] = cells[i];   // 다른 숫자에 쓰던 그림이면 자리 바꾸기
        cells[i] = k; sfx('click'); shut(); const y = bd.scrollTop; render(); bd.scrollTop = y;
      });
      row.append(btn('btn btn--sub', '숫자로 두기', () => { cells[i] = ''; sfx('click'); shut(); const y = bd.scrollTop; render(); bd.scrollTop = y; }), ok);
      const max = () => (list.find((q) => q.id === id) || { s: 0 }).s;
      function top() {
        head.textContent = ''; const k = id ? `${id}-${st}` : '', j = k ? at(k) : -1, t = el('div', 'mtsheet__tx');
        t.append(el('b', '', `${v} 타일에 넣을 몬스터`), el('p', '', !k ? '아래에서 골라 주세요' : j >= 0 ? `${VALS[j]} 타일에 있는 그림이에요. 넣으면 자리를 바꿔요` : nameOf(k)));
        head.append(tile(i, k), t); ok.disabled = !k; sts.textContent = '';
        [1, 2, 3].forEach((s) => { const b = btn('chip' + (s === st ? ' on' : ''), `${s}단`, () => { st = s; sfx('click'); top(); }); b.disabled = s > max(); b.setAttribute('aria-pressed', s === st); sts.appendChild(b); });
      }
      function body() {
        chips.textContent = ''; grid.textContent = '';
        [['', '전체'], ...M().GRADES.map((g) => [g.id, g.name])].forEach(([k, t]) => { const b = btn('chip' + (gf === k ? ' on' : ''), t, () => { gf = k; sfx('click'); body(); grid.scrollTop = 0; }); b.disabled = !!k && !list.some((q) => q.m.g === k); chips.appendChild(b); });
        [...list].reverse().filter((q) => !gf || q.m.g === gf).forEach((q) => {
          const b = btn('mtp mg-' + q.m.g + (q.id === id ? ' on' : ''), null, () => {
            if (id !== q.id) { id = q.id; st = q.s; } sfx('click'); grid.querySelectorAll('.mtp').forEach((n) => { n.classList.toggle('on', n === b); n.setAttribute('aria-pressed', n === b); }); top();
          });
          b.setAttribute('aria-pressed', q.id === id);
          b.append(M().gradeBar(q.m), M().sprite(q.m, q.s, 0.6, 'idle', true), el('small', '', M().nameOf(q.m, q.s)));
          const on = cells.map((c, j) => (c.startsWith(q.id + '-') ? VALS[j] : 0)).filter(Boolean);
          if (on.length) { b.classList.add('used'); b.appendChild(el('em', '', on.length > 1 ? `${on[0]} 외 ${on.length - 1}` : String(on[0]))); }
          grid.appendChild(b);
        });
      }
      top(); body(); p.append(head, chips, grid, sts, row);
      const on = grid.querySelector('.mtp.on'); if (on) grid.scrollTop = Math.max(0, on.offsetTop - grid.offsetTop - 8);
    }
    async function save(use) {
      if (busy) return; busy = true; render();
      try {
        await G().saveMonTile((o) => {   // 다른 기기에서 고친 배치는 지금 화면의 배치로 덮어써요 (안 바꾼 배치는 그대로)
          const cur = read(o), old = JSON.parse(was)[1];
          const lay = ed.lay.map((c, i) => (c.join('.') === old[i].join('.') ? cur.lay[i] : c));
          return [...o.filter((q) => !MTL_RE.test(String(q)) && !MTU_RE.test(String(q))), ...lay.map((c, i) => (c.some(Boolean) ? `mtl:${i + 1}:${c.join('.')}` : '')).filter(Boolean), `mtu:${ed.use}`];
        });
      } catch (e) { busy = false; toast(e && e.user ? e.message : '저장하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); if (ov.isConnected) render(); return; }
      busy = false; refresh();
      if (use) { T().set('mon'); sfx('bell'); toast('내 몬스터 타일로 바꿨어요'); } else toast('배치를 저장했어요');
      if (ov.isConnected) end();
      if (after) after();
    }
    render(); document.body.appendChild(ov);
  }

  // 프로필 > 타일 탭 맨 위 칸 (app.js renderTilePicker)
  function entry(box, after) {
    box.textContent = '';
    const has = mine.some(Boolean), on = T().get().id === 'mon', pv = el('div', 'mtnew__p theme-card__prev'), tx = el('div', 'mtnew__t'), r = el('div', 'mtnew__r');
    const four = has ? mine.map((k, i) => (k ? i : -1)).filter((i) => i >= 0) : [];
    (four.length >= 4 ? spread(four, 4) : [2, 5, 8, 10]).forEach((i) => {
      const t = el('div', 'tile tilepv'); t.dataset.v = i === N - 1 ? 'big' : VALS[i]; const s = el('span'); t.appendChild(s); if (!draw(s, VALS[i], mine[i])) s.textContent = VALS[i]; pv.appendChild(t);
    });
    tx.append(el('b', '', '내 몬스터 타일'), el('p', '', on ? '지금 쓰는 타일이에요' : has ? '내가 고른 몬스터가 타일에 나와요' : '모은 몬스터를 숫자마다 골라서 나만의 타일을 만들어요'));
    if (has && !on) r.appendChild(btn('btn', '쓰기', () => { T().set('mon'); toast('내 몬스터 타일로 바꿨어요'); if (after) after(); }));
    r.appendChild(btn('btn' + (has && !on ? ' btn--sub' : ''), has ? '배치 바꾸기' : '만들기', () => open(after)));
    tx.appendChild(r); box.append(pv, tx);
  }

  window.AppMonTile = { face, clear, ofFriend, open, entry, refresh, cellsOf, _debug: { read, usable, AUTO, pool } };
  window.addEventListener('gold:change', refresh);
  window.addEventListener('themechange', () => { if (T().get().id === 'mon') mine.forEach((k, i) => { if (k) make(k, i); }); });
  refresh();
  if (T().get().id === 'mon' && !mine.some(Boolean)) window.dispatchEvent(new CustomEvent('themechange', { detail: 'mon' }));
})();
