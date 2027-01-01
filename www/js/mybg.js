// 내가 만든 카드 배경 (1/1) — 색·무늬·스티커로 직접 꾸미는 프로필 카드 배경. 모양은 css/mybg.css
// - 저장: 계정 owned 에 표시로 (규칙 변경 없음). 쓰는 배경은 다른 배경처럼 bg 칸에 'my1'~'my3'
//     'cbg:<1~3>:<색1><색2>.<방향>.<어둡게>|<무늬>.<무늬 색>.<크기>.<진하기>|<스티커>;<스티커>…'
//     스티커 = '<그림>,<x>,<y>,<크기>,<기울기>,<뒤집기>'. 그림은 '<몬스터 id>-<단계>' 또는 '@<그림 이름>'. x·y 는 카드의 %, 크기는 카드 폭의 %
// - 친구 문서에서 온 글자도 여기서 읽으므로, parse 가 숫자 범위·색·이름을 다 확인한 값만 화면에 넣어요
// - 층은 카드 안 z-index -1 (카드에 isolation). 글자·불꽃 테두리·세트 효과보다 늘 아래라 카드 내용은 안 건드려요
// - 안 가진 몬스터(교환으로 보냄) 스티커는 안 보여요. 되찾으면 다시 나와요 (내 몬스터 타일과 같아요)
(() => {
  'use strict';
  const SLOTS = 3, MAX = 6;
  const M = () => window.AppMonster, G = () => window.AppGold, C = () => window.AppCloud;
  const $ = (id) => document.getElementById(id);
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn) { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  const sfx = (n) => { try { if (window.AppSound) window.AppSound.play(n); } catch (e) { /* 소리는 없어도 돼요 */ } };
  let toastT = null;
  function toast(msg) { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); }

  const COLORS = ['5b2a86', 'e0679a', 'c4503f', 'd9622b', 'f6c945', '3c7a4b', '2f7fb8', '9fdcf0', '1f2a5a', 'fbf1dc', '8a8f9c', '1a1413', 'f7b6c8', 'a9cf6b', '7a4a2c', 'ffe9a8'];
  const DIRS = [[135, '↘'], [90, '→'], [180, '↓'], [45, '↗']];
  const svg = (w, h, b) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}'>${b}</svg>`)}")`;
  // 무늬: [이름, 가로÷세로 1 기준 높이, 그림(색)]
  const PAT = {
    none: ['없음'],
    dot: ['물방울', 1, (c) => svg(20, 20, `<g fill='${c}'><circle cx='5' cy='5' r='2.6'/><circle cx='15' cy='15' r='2.6'/></g>`)],
    check: ['체크', 1, (c) => svg(20, 20, `<path d='M0 0h10v10H0zM10 10h10v10H10z' fill='${c}'/>`)],
    line: ['빗금', 1, (c) => svg(20, 20, `<path d='M-5 5L5 -5M-5 25L25 -5M15 25L25 15' stroke='${c}' stroke-width='5'/>`)],
    star: ['별', 1, (c) => svg(24, 24, `<path d='M12 3l2.6 6 6.4.5-5 4.2 1.600 6.300L12 16.600 6.400 20 8 13.700 3 9.500 9.400 9z' fill='${c}'/>`)],
    heart: ['하트', 1, (c) => svg(24, 24, `<path d='M6 6h4v2h4v-2h4v2h2v5h-2v2h-2v2h-2v2h-4v-2h-2v-2h-2v-2h-2v-5h2z' fill='${c}'/>`)],
    flower: ['꽃', 1, (c) => svg(24, 24, `<g fill='${c}'><circle cx='12' cy='7' r='3.300'/><circle cx='17' cy='11' r='3.300'/><circle cx='15' cy='17' r='3.300'/><circle cx='9' cy='17' r='3.300'/><circle cx='7' cy='11' r='3.300'/></g><circle cx='12' cy='12.500' r='2' fill='#3a2418' fill-opacity='.45'/>`)],
    wave: ['물결', 0.5, (c) => svg(24, 12, `<path d='M-6 6q3 -6 6 0t6 0 6 0 6 0 6 0' fill='none' stroke='${c}' stroke-width='2'/>`)],
    paw: ['발자국', 1, (c) => svg(24, 24, `<g fill='${c}'><ellipse cx='12' cy='15.500' rx='4.600' ry='3.800'/><circle cx='5.500' cy='11.500' r='2'/><circle cx='9.500' cy='7.500' r='2.100'/><circle cx='14.500' cy='7.500' r='2.100'/><circle cx='18.500' cy='11.500' r='2'/></g>`)],
    snow: ['눈꽃', 1, (c) => svg(24, 24, `<path d='M12 3v18M4.200 7.500l15.600 9M4.200 16.500l15.600 -9M9.500 4.500l2.500 2.500 2.500 -2.500M9.500 19.500l2.500 -2.500 2.500 2.500' fill='none' stroke='${c}' stroke-width='1.600'/>`)]
  };
  const PICS = { moon: '🌙', star: '⭐', spark: '✨', sun: '☀️', cloud: '☁️', rainbow: '🌈', bolt: '⚡', fire: '🔥', drop: '💧', snow: '❄️', sakura: '🌸', rose: '🌹', clover: '🍀', maple: '🍁', mush: '🍄', heart: '❤️', ribbon: '🎀', crown: '👑', gem: '💎', music: '🎵', coffee: '☕', cake: '🍰', berry: '🍓', fish: '🐟', cat: '🐱', bfly: '🦋', ghost: '👻', skull: '💀', sword: '⚔️', rocket: '🚀' };
  const PNAME = { moon: '달', star: '별', spark: '반짝', sun: '해', cloud: '구름', rainbow: '무지개', bolt: '번개', fire: '불', drop: '물방울', snow: '눈꽃', sakura: '벚꽃', rose: '장미', clover: '클로버', maple: '단풍', mush: '버섯', heart: '하트', ribbon: '리본', crown: '왕관', gem: '보석', music: '음표', coffee: '커피', cake: '케이크', berry: '딸기', fish: '물고기', cat: '고양이', bfly: '나비', ghost: '유령', skull: '해골', sword: '칼', rocket: '로켓' };

  // ============ 저장 글자 ↔ 값 ============
  const RE = /^cbg:([1-3]):([0-9a-f]{12})\.([0-3])\.(\d{1,2})\|([a-z]{1,8})\.([0-9a-f]{6})\.(\d{1,2})\.(\d{1,3})\|([a-z0-9@,;.\-]{0,300})$/;
  const KEY_RE = /^([a-z0-9]{1,12})-([1-3])$/;
  const lim = (v, a, b) => Math.max(a, Math.min(b, Math.round(Number(v)) || 0));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  function parse(line) {
    const r = RE.exec(String(line)); if (!r) return null;
    const st = r[9].split(';').filter(Boolean).slice(0, MAX).map((x) => {
      const q = x.split(','), k = q[0]; if (!(k[0] === '@' ? has(PICS, k.slice(1)) : KEY_RE.test(k))) return null;
      return { k, x: lim(q[1], 0, 100), y: lim(q[2], 0, 100), z: lim(q[3], 5, 60), r: lim(q[4], -180, 180), f: q[5] === '1' ? 1 : 0 };
    }).filter(Boolean);
    return { n: +r[1], d: { c1: r[2].slice(0, 6), c2: r[2].slice(6), dir: +r[3], dark: lim(r[4], 0, 80), p: has(PAT, r[5]) ? r[5] : 'none', pc: r[6], ps: lim(r[7], 12, 60), po: lim(r[8], 5, 100), st } };
  }
  const text = (d) => `${d.c1}${d.c2}.${d.dir}.${d.dark}|${d.p}.${d.pc}.${d.ps}.${d.po}|${d.st.map((s) => [s.k, lim(s.x, 0, 100), lim(s.y, 0, 100), lim(s.z, 5, 60), lim(s.r, -180, 180), s.f].join(',')).join(';')}`;
  const isMine = (x) => /^cbg:/.test(String(x));
  function read(owned) { const out = new Array(SLOTS).fill(null); (owned || []).forEach((x) => { if (!isMine(x)) return; const r = parse(x); if (r) out[r.n - 1] = r.d; }); return out; }
  function of(bg, owned) { const r = /^my([1-3])$/.exec(bg || ''); return r ? read(owned)[r[1] - 1] : null; }
  const fresh = () => ({ c1: '5b2a86', c2: 'e0679a', dir: 0, dark: 30, p: 'star', pc: 'ffe9a8', ps: 28, po: 30, st: [] });

  // ============ 그리기 ============
  // 밝은 색을 고르면 흰 글자가 안 보여서, 밝기에 따라 꼭 필요한 만큼은 어둡게 깔아요
  function lum(h) { const f = (i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(0) + 0.7152 * f(2) + 0.0722 * f(4); }
  function needDark(d) { const L = Math.max(lum(d.c1), lum(d.c2)); return L <= 0.27 ? 0 : 1 - Math.pow(0.27 / L, 1 / 2.2); }
  // 어둡게 까는 색: 검정이면 밝은 색이 잿빛이 돼서, 첫째 색과 같은 계열의 진한 색으로
  function shade(h) { const v = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)), lo = Math.min(...v) * 0.75, q = v.map((x) => x - lo), k = 46 / Math.max(1, ...q); return q.map((x) => Math.round(x * k)).join(', '); }
  const cut = new Map();   // '<몬스터>-<단계>' → 빈 곳을 잘라 낸 그림 주소
  function monPic(key) {
    if (!cut.has(key)) {
      const p = window.AppMonTile.cutOf(key).then((a) => new Promise((ok, no) => {
        const S = Math.max(a.w, a.h), c = document.createElement('canvas'); c.width = c.height = S;
        c.getContext('2d').drawImage(a.c, a.x, a.y, a.w, a.h, (S - a.w) / 2, (S - a.h) / 2, a.w, a.h);
        c.toBlob((b) => (b ? ok(URL.createObjectURL(b)) : no(new Error('그림을 못 만들었어요'))));
      }));
      p.catch(() => cut.delete(key)); cut.set(key, p);
    }
    return cut.get(key);
  }
  function sticker(s) {
    const e = el('i', 'cbg__s');
    e.style.cssText = `left:${s.x}%;top:${s.y}%;--z:${s.z};transform:translate(-50%,-50%) rotate(${s.r}deg) scaleX(${s.f ? -1 : 1})`;
    if (s.k[0] === '@') e.textContent = PICS[s.k.slice(1)];
    else monPic(s.k).then((u) => { e.style.backgroundImage = `url("${u}")`; }, () => {});
    return e;
  }
  function layer(d, mons) {
    const box = el('div', 'cbg'); box.setAttribute('aria-hidden', 'true');
    box.style.background = `linear-gradient(${DIRS[d.dir][0]}deg, #${d.c1}, #${d.c2})`;
    const P = PAT[d.p];
    if (P[2]) { const p = el('i', 'cbg__p'); p.style.backgroundImage = P[2]('#' + d.pc); p.style.backgroundSize = `${d.ps}px ${d.ps * P[1]}px`; p.style.opacity = d.po / 100; box.appendChild(p); }
    const a = Math.max(d.dark / 100, needDark(d)), k = el('i', 'cbg__d'); k.style.background = `rgba(${shade(d.c1)}, ${a.toFixed(2)})`; box.appendChild(k);
    d.st.forEach((s) => { const r = KEY_RE.exec(s.k); if (r && !(M() && M().monOf(r[1]) && M().monOf(r[1]).art && r[1] in mons)) return; box.appendChild(sticker(s)); });
    return box;
  }
  const monsOf = (owned) => (M() ? M().parse(owned || []).mons : {});
  function paint(host, d, mons) {
    const old = host.querySelector(':scope > .cbg'); if (old) old.remove();
    host.classList.toggle('has-cbg', !!d);
    if (d) host.insertBefore(layer(d, mons), host.firstChild);
    return host;
  }
  // app.js 의 카드들이 불러요. cls: className 에 붙일 것 · put: 층 붙이기(내가 만든 배경이 아니면 떼기)
  const cls = (bg, owned) => (of(bg, owned) ? ' bg-my' : '');
  function put(host, bg, owned) { const d = of(bg, owned); return paint(host, d, d && d.st.length ? monsOf(owned) : {}); }

  // ============ 꾸미는 화면 ============
  let closeNow = null, kept = null;   // kept: 저장 안 하고 뒤로 나간 배경 (같은 칸을 다시 열면 이어서)
  function open(n, after) {
    if (closeNow) closeNow();
    const owned = G().ownedList(), mons = monsOf(owned), saved = read(owned)[n - 1], uid = C().uid || '';
    const was = saved ? text(saved) : '';
    let d = saved || fresh(); const start = text(d);
    if (kept && kept.uid === uid && kept.n === n) d = kept.d;
    kept = null;
    const list = M() ? Object.keys(mons).map((id) => ({ id, m: M().monOf(id) })).filter((q) => q.m && q.m.art)
      .sort((a, b) => M().GRADES.findIndex((g) => g.id === b.m.g) - M().GRADES.findIndex((g) => g.id === a.m.g) || mons[b.id] - mons[a.id]) : [];
    let tab = 'base', sel = -1, kind = list.length ? 'mon' : 'pic', busy = false, sheet = null;
    const dirty = () => text(d) !== start;

    const ov = el('div', 'trcp cbe'), bar = el('div', 'trcp__bar'), top = el('div', 'cbe__top'), tabs = el('div', 'cbe__tabs'), bd = el('div', 'trcp__bd cbe__bd'), ft = el('div', 'trcp__ft cbe__ft');
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '내 배경 만들기');
    const end = () => { closeNow = null; window.removeEventListener('hashchange', gone); document.removeEventListener('keydown', esc); ov.remove(); };
    const gone = () => { if (dirty() && !busy) kept = { uid, n, d }; end(); };
    const shut = () => { if (sheet) { sheet.remove(); sheet = null; } };
    const close = () => { if (busy) return; if (dirty()) ask('바꾼 배경을 저장할까요?', '저장 안 함', end, '저장하고 닫기', () => save(false)); else end(); };
    const esc = (e) => { if (e.key === 'Escape') { if (sheet) shut(); else close(); } };
    closeNow = gone; window.addEventListener('hashchange', gone); document.addEventListener('keydown', esc);
    const x = btn('mte__x', '✕', close); x.setAttribute('aria-label', '닫기');
    bar.append(x, el('b', '', `내 배경 만들기 ${n}`), el('span', 'mte__x'));
    function ask(title, no, onNo, yes, onYes) {
      shut(); const w = el('div', 'mtdim'), p = el('div', 'mtsheet'), r = el('div', 'mte__row'); w.addEventListener('click', (e) => { if (e.target === w) shut(); });
      r.append(btn('btn btn--sub', no, () => { shut(); onNo(); }), btn('btn', yes, () => { shut(); onYes(); })); p.append(el('b', 'mtsheet__t', title), r); w.appendChild(p); ov.appendChild(w); sheet = w;
    }

    // 미리보기: 내 프로필 카드를 그대로 베낀 것 + 랭킹 줄
    const card = $('meCard').cloneNode(true), row = el('div', 'rank__item bg-my'), pad = el('div', 'cbe__pad'), box = el('div', 'cbe__sel');
    card.className = card.className.replace(/ ?\bbg-\S+/g, '') + ' bg-my'; card.classList.remove('has-set'); card.removeAttribute('id'); card.removeAttribute('title');
    card.querySelectorAll('.cbg, .setfx, .roomgo, .rkall').forEach((e) => e.remove());
    card.querySelectorAll('[id], [data-go]').forEach((e) => { e.removeAttribute('id'); e.removeAttribute('data-go'); });
    card.querySelectorAll('button, a, [tabindex]').forEach((e) => { e.tabIndex = -1; });
    const who = el('div', 'rank__who'), nm = el('div', 'rank__name', C().nickname || '닉네임'), sc = el('div', 'rank__score');
    who.append(el('b', '', '1위'), nm); sc.append(el('b', '', String((window.Game2048 && window.Game2048.records().best) || 2048)), document.createTextNode('랭킹에서')); row.append(who, sc);
    pad.append(box); card.appendChild(pad); top.append(card, row, tabs);
    const del = el('i', 'cbe__h cbe__h--x', '✕'), siz = el('i', 'cbe__h cbe__h--z'); box.append(del, siz);

    function frame() {   // 고른 스티커 둘레 네모
      const s = d.st[sel]; box.hidden = !s; if (!s) return;
      const w = pad.clientWidth, h = pad.clientHeight, z = Math.min(s.z / 100 * w, h * 0.86);
      box.style.cssText = `left:${s.x / 100 * w}px;top:${s.y / 100 * h}px;width:${z}px;height:${z}px`;
    }
    function draw() { paint(card, d, mons); paint(row, d, mons); frame(); }
    let drawT = 0; const soon = () => { if (!drawT) drawT = requestAnimationFrame(() => { drawT = 0; draw(); }); };
    const pick = (i) => { sel = i; if (i >= 0 && tab !== 'st') { tab = 'st'; render(); } else if (tab === 'st') ctl(); frame(); };
    // 끌기: 스티커를 누르면 고르고 옮겨요. ✕ 는 빼기, 오른쪽 아래 동그라미는 크기
    pad.addEventListener('pointerdown', (e) => {
      if (busy) return; e.preventDefault();
      const R = pad.getBoundingClientRect(), px = e.clientX - R.left, py = e.clientY - R.top, near = (h) => { const q = h.getBoundingClientRect(); return !box.hidden && Math.hypot(e.clientX - q.left - q.width / 2, e.clientY - q.top - q.height / 2) < 20; };
      if (near(del)) { drop(); return; }
      const grow = near(siz);
      if (!grow) {
        let hit = -1;
        d.st.forEach((s, i) => { const z = Math.max(30, Math.min(s.z / 100 * R.width, R.height * 0.86)) / 2; if (Math.abs(px - s.x / 100 * R.width) <= z && Math.abs(py - s.y / 100 * R.height) <= z) hit = i; });
        if (hit !== sel || tab !== 'st') pick(hit);
        if (hit < 0) return;
      }
      const s = d.st[sel], dx = px - s.x / 100 * R.width, dy = py - s.y / 100 * R.height, z0 = s.z, r0 = Math.hypot(dx, dy) || 1;
      try { pad.setPointerCapture(e.pointerId); } catch (err) { /* 시험용 이벤트 */ }
      const mv = (v) => {
        const qx = v.clientX - R.left, qy = v.clientY - R.top;
        if (grow) { s.z = lim(z0 * Math.hypot(qx - s.x / 100 * R.width, qy - s.y / 100 * R.height) / r0, 5, 60); ctl(); }
        else { s.x = lim((qx - dx) / R.width * 100, 0, 100); s.y = lim((qy - dy) / R.height * 100, 0, 100); }
        soon();
      };
      const up = () => { pad.removeEventListener('pointermove', mv); pad.removeEventListener('pointerup', up); pad.removeEventListener('pointercancel', up); };
      pad.addEventListener('pointermove', mv); pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    });
    const drop = () => { if (!d.st[sel]) return; d.st.splice(sel, 1); sel = -1; sfx('click'); draw(); if (tab === 'st') ctl(); };
    function add(k) {
      if (d.st.length >= MAX) { toast(`스티커는 ${MAX}개까지 붙일 수 있어요`); return; }
      const i = d.st.length; d.st.push({ k, x: [80, 62, 92, 70, 52, 88][i], y: [54, 30, 20, 76, 62, 82][i], z: k[0] === '@' ? 11 : 26, r: 0, f: 0 });
      sel = i; sfx('click'); draw(); ctl();
    }

    // 아래 도구들
    const line = (t, ...k) => { const r = el('div', 'cbe__row'); r.append(el('span', '', t), ...k); return r; };
    function slider(t, lo, hi, v, fn) { const i = el('input', 'cbe__sl'); i.type = 'range'; i.min = lo; i.max = hi; i.value = v; i.setAttribute('aria-label', t); i.addEventListener('input', () => { fn(+i.value); soon(); }); return line(t, i); }
    function chips(t, list2, on, fn) { return line(t, ...list2.map(([k, n2, lb]) => { const b = btn('chip' + (k === on ? ' on' : ''), n2, () => { fn(k); sfx('click'); draw(); render(); }); b.setAttribute('aria-pressed', k === on); if (lb) b.setAttribute('aria-label', lb); return b; })); }
    function colors(t, cur, fn) {
      const w = el('div', 'cbe__col'), h = el('div', 'cbe__ch'), g = el('div', 'cbe__sw'), lb = el('label', 'cbe__own', '직접 고르기'), own = el('input'); own.type = 'color'; own.value = '#' + cur; own.setAttribute('aria-label', `${t} 직접 고르기`); lb.appendChild(own);
      const mark = (c) => g.querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b.dataset.c === c); b.setAttribute('aria-pressed', b.dataset.c === c); });
      COLORS.forEach((c) => { const b = btn('', null, () => { fn(c); own.value = '#' + c; sfx('click'); mark(c); soon(); }); b.dataset.c = c; b.style.background = '#' + c; b.setAttribute('aria-label', `${t} #${c}`); g.appendChild(b); });
      own.addEventListener('input', () => { const c = own.value.slice(1).toLowerCase(); if (!/^[0-9a-f]{6}$/.test(c)) return; fn(c); mark(c); soon(); });
      mark(cur); h.append(el('b', '', t), lb); w.append(h, g); return w;
    }
    let ctlBox = null, two = d.c1 !== d.c2;
    function ctl() {   // 고른 스티커 다루기
      if (!ctlBox) return; const s = d.st[sel], a = el('div', 'cbe__row'); ctlBox.textContent = '';
      ctlBox.appendChild(el('p', 'cbe__hint', s ? `${d.st.length} / ${MAX}개 · 카드 위에서 끌어서 옮겨요` : d.st.length ? `${d.st.length} / ${MAX}개 · 카드 위 스티커를 누르면 고칠 수 있어요` : '아래에서 고르면 카드에 붙어요'));
      if (!s) return;
      const r = KEY_RE.exec(s.k);
      if (r) ctlBox.appendChild(line('모습', ...[1, 2, 3].map((q) => { const b = btn('chip' + (+r[2] === q ? ' on' : ''), `${q}단`, () => { s.k = `${r[1]}-${q}`; sfx('click'); draw(); ctl(); }); b.setAttribute('aria-pressed', +r[2] === q); return b; })));
      const re = () => { sfx('click'); draw(); ctl(); };
      ctlBox.append(slider('크기', 5, 60, s.z, (v) => { s.z = v; }), slider('돌리기', -180, 180, s.r, (v) => { s.r = Math.abs(v) < 6 ? 0 : v; }));
      const to = (q) => { if (q < 0 || q >= d.st.length) return; d.st.splice(sel, 1); d.st.splice(q, 0, s); sel = q; re(); };
      const f = btn('chip', '앞으로', () => to(sel + 1)), k = btn('chip', '뒤로', () => to(sel - 1)); f.disabled = sel >= d.st.length - 1; k.disabled = sel <= 0;
      a.append(btn('chip', '좌우 뒤집기', () => { s.f = s.f ? 0 : 1; re(); }), f, k, btn('chip', '빼기', drop)); ctlBox.appendChild(a);
    }
    function render() {
      tabs.textContent = ''; bd.textContent = ''; ft.textContent = ''; ctlBox = null;
      [['base', '바탕'], ['pat', '무늬'], ['st', '스티커']].forEach(([k, t]) => { const b = btn('chip' + (tab === k ? ' on' : ''), t, () => { tab = k; if (k !== 'st') sel = -1; sfx('click'); render(); bd.scrollTop = 0; frame(); }); b.setAttribute('aria-pressed', tab === k); tabs.appendChild(b); });
      if (tab === 'base') {
        bd.appendChild(chips('칠하기', [[false, '한 색'], [true, '두 색 섞기']], two, (k) => { two = k; if (!k) d.c2 = d.c1; else if (d.c1 === d.c2) d.c2 = d.c1 === 'e0679a' ? '5b2a86' : 'e0679a'; }));
        bd.appendChild(colors(two ? '첫째 색' : '색', d.c1, (c) => { d.c1 = c; if (!two) d.c2 = c; }));
        if (two) bd.append(colors('둘째 색', d.c2, (c) => { d.c2 = c; }), chips('방향', DIRS.map((q, i) => [i, q[1], ['오른쪽 아래로', '오른쪽으로', '아래로', '오른쪽 위로'][i]]), d.dir, (k) => { d.dir = k; }));
        bd.append(slider('어둡게', 0, 80, d.dark, (v) => { d.dark = v; }), el('p', 'cbe__hint', '밝은 색은 글자가 보이게 조금 어둡게 나와요'));
        if (saved) bd.appendChild(btn('cbe__del', '이 배경 지우기', () => ask('이 배경을 지울까요? 되돌릴 수 없어요.', '안 지울래요', () => {}, '지우기', wipe)));
      } else if (tab === 'pat') {
        const g = el('div', 'cbe__pt');
        Object.keys(PAT).forEach((k) => { const b = btn(d.p === k ? 'on' : '', null, () => { d.p = k; sfx('click'); draw(); render(); }); b.setAttribute('aria-pressed', d.p === k); b.appendChild(el('small', '', PAT[k][0])); paint(b, Object.assign({}, d, { p: k, po: 70, ps: 22, st: [] }), {}); g.appendChild(b); });
        bd.appendChild(g);
        if (d.p !== 'none') bd.append(colors('무늬 색', d.pc, (c) => { d.pc = c; }), slider('크기', 12, 60, d.ps, (v) => { d.ps = v; }), slider('진하기', 5, 100, d.po, (v) => { d.po = v; }));
      } else {
        ctlBox = el('div', 'cbe__ctl'); bd.appendChild(ctlBox); ctl();
        bd.appendChild(chips('고르기', [['mon', '내 몬스터'], ['pic', '그림']], kind, (k) => { kind = k; }));
        const g = el('div', kind === 'mon' ? 'cbe__mon' : 'cbe__pic');
        if (kind === 'pic') Object.keys(PICS).forEach((k) => { const b = btn('', PICS[k], () => add('@' + k)); b.setAttribute('aria-label', `${PNAME[k]} 붙이기`); g.appendChild(b); });
        else list.forEach((q) => { const b = btn('mtp mg-' + q.m.g, null, () => add(q.id + '-3')); b.append(M().gradeBar(q.m), M().sprite(q.m, 3, 0.6, 'idle', true), el('small', '', M().nameOf(q.m, 3))); g.appendChild(b); });
        bd.appendChild(g);
        if (kind === 'mon' && !list.length) bd.appendChild(el('p', 'cbe__hint', '아직 몬스터가 없어요. 몬스터를 모으면 스티커로 붙일 수 있어요'));
      }
      const r = el('div', 'mte__row'), a = btn('btn btn--sub', '저장만', () => save(false)), b = btn('btn', busy ? '저장하는 중' : '이 배경 쓰기', () => save(true)); a.disabled = b.disabled = busy; r.append(a, b); ft.appendChild(r);
    }
    async function write(lineText, bg, msg) {
      if (busy) return; busy = true; render();
      try {
        await G().saveMonTile((o) => [...o.filter((q) => !String(q).startsWith(`cbg:${n}:`)), ...(lineText ? [`cbg:${n}:${lineText}`] : [])]);   // owned 를 고쳐 쓰는 공용 저장. 이 칸만 바꿔요
        if (bg != null) await C().saveBg(bg);
      } catch (e) { busy = false; toast(e && e.user ? e.message : '저장하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); if (ov.isConnected) render(); return; }
      busy = false; sfx('bell'); toast(msg); if (ov.isConnected) end(); if (after) after();
    }
    const cur = () => C().bg === `my${n}`;
    const save = (use) => write(text(d), use || cur() ? `my${n}` : null, use ? '내가 만든 배경으로 바꿨어요' : '배경을 저장했어요');
    const wipe = () => write('', cur() ? '' : null, '배경을 지웠어요');

    ov.append(bar, top, bd, ft); render(); document.body.appendChild(ov); draw();
    if (was === '' && !dirty()) toast('색부터 골라 보세요');
  }

  // 프로필 > 배경 탭 맨 위 칸 (app.js refreshProfile)
  let using = false;
  function entry(box, after) {
    if (!box) return; box.textContent = '';
    const owned = G().ownedList(), all = read(owned), r = el('div', 'cbnew__r');
    box.append(el('b', '', '내가 만든 배경'), el('p', '', '색·무늬·스티커로 나만의 배경을 만들어요'), r);
    all.forEach((d, i) => {
      const n = i + 1, on = !!d && C().bg === `my${n}`, c = el('div', 'cbnew__c');
      if (!d) { c.appendChild(btn('cbnew__s cbnew__s--add', '+ 만들기', () => { sfx('click'); open(n, after); })); r.appendChild(c); return; }
      const b = btn('cbnew__s' + (on ? ' on' : ''), null, async () => {
        if (on || using) return; using = true; sfx('click');
        try { await C().saveBg(`my${n}`); toast('내가 만든 배경으로 바꿨어요'); } catch (e) { toast('바꾸지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
        using = false; if (after) after();
      });
      b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `내가 만든 배경 ${n}${on ? ' (사용 중)' : ' 쓰기'}`);
      b.appendChild(el('span', '', on ? '사용 중' : '쓰기')); paint(b, d, monsOf(owned));
      c.append(b, btn('cbnew__e', '고치기', () => { sfx('click'); open(n, after); })); r.appendChild(c);
    });
  }

  window.AppMyBg = { of, cls, put, entry, open, _debug: { parse, text, read, needDark } };
})();
