// 새해맞이 매일 룰렛 (12/26) — 12월 27~31일, 하루 한 번 꽝 없는 룰렛. 화면 #roulette, 홈 카드 #homeRoulette, 모양은 css/roulette.css
// - 놓친 날 것도 기간 안에는 몰아서 돌릴 수 있어요. 5번 다 돌리면 칭호 '새해 첫 손님'(tools/shop-admin/add-newyear-title.js)
// - 칸 너비가 곧 확률이에요. 보상·확률은 아래 PRIZES 와 SLICES 만 고치면 바퀴·확률표가 같이 바뀌어요
// - 결과를 먼저 저장하고(gold.js spinRoulette) 바퀴를 돌려요. 도는 중에 앱을 꺼도 보상은 들어와 있어요
// - 돌린 표시는 owned 'nyr:<날 번호 1~5>:<보상 id>'. 하루는 오늘 미션처럼 오전 6시에 바뀌어요 (31일 것은 1월 1일 오전 6시까지)
(() => {
  'use strict';
  const DAYS = ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'];
  const SOON = '2026-12-26';           // 이 날은 '내일 열려요' 로 미리 보여요
  const TITLE = 'ny-first', TITLE_NAME = '새해 첫 손님';

  // 뽑기권 종류: e 알 · r 희귀 · h 영웅 · l 전설 (gold.js EGG_TK)
  const PRIZES = {
    g300:  { gold: 300, color: '#a8392c' },
    g500:  { gold: 500, color: '#2f6b43' },
    g700:  { gold: 700, color: '#a8392c' },
    g1000: { gold: 1000, color: '#c9811a' },
    e1:    { tk: 'e', n: 1, color: '#f3e3c4', ink: '#4a2614', label: '알 1장' },
    e2:    { tk: 'e', n: 2, color: '#f3e3c4', ink: '#4a2614', label: '알 2장' },
    r1:    { tk: 'r', n: 1, color: '#3a78b8', label: '희귀' },
    h1:    { tk: 'h', n: 1, color: '#8a45c4', label: '' },
    l1:    { tk: 'l', n: 1, color: '#fff3a6', label: '' }
  };
  // 바퀴 칸: 위에서부터 시계 방향 [보상, 확률(%)]. 같은 보상을 두 칸으로 나누면 확률이 더해져요. 합계는 100
  const SLICES = [['l1', 1], ['g300', 12], ['e1', 9], ['g500', 10], ['e2', 8], ['g700', 13], ['r1', 7], ['g300', 12], ['e1', 9], ['h1', 3], ['g500', 10], ['g1000', 6]];
  const TOTAL = SLICES.reduce((a, s) => a + s[1], 0);

  const G = () => window.AppGold, $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const num = (n) => n.toLocaleString('ko-KR');
  const egg = (k) => `./images/monsters/egg-${k === 'e' ? 'n' : k}.webp`;
  const nameOf = (id) => { const p = PRIZES[id]; return !p ? '보상' : p.gold ? `골드 ${num(p.gold)}` : `${G().EGG_TK[p.tk]} ${p.n}장`; };
  const snd = (name, arg) => { if (window.AppSound && window.AppSound.play) window.AppSound.play(name, arg); };
  const calm = () => !!(window.AppMotion && window.AppMotion.reduce());
  const on = () => { const s = document.querySelector('.screen--roulette'); return !!s && s.classList.contains('active'); };
  const loggedIn = () => { const A = window.AppAuth, C = window.AppCloud; return !!(A && A.enabled && A.user && C && C.enabled); };

  // ============ 상태 ============
  const RE = /^nyr:([1-5]):([a-z0-9]+)$/;
  // { phase: 'soon' | 'open' | 'off', got: { 날 번호: 보상 id }, today: 오늘 번호, left: 지금 돌릴 수 있는 날 번호들 }
  function state() {
    const day = G().dayKey(), got = {};
    G().ownedList().forEach((x) => { const r = RE.exec(String(x)); if (r) got[r[1]] = r[2]; });
    const phase = day < SOON || day > DAYS[DAYS.length - 1] ? 'off' : day < DAYS[0] ? 'soon' : 'open';
    const open = phase === 'open' ? DAYS.map((d, i) => i + 1).filter((n) => DAYS[n - 1] <= day) : [];
    return { phase, got, today: open.length, left: open.filter((n) => !got[n]), done: Object.keys(got).length };
  }
  function pick(r) {
    let x = (r == null ? Math.random() : r) * TOTAL;
    for (let i = 0; i < SLICES.length; i++) { x -= SLICES[i][1]; if (x < 0) return i; }
    return SLICES.length - 1;
  }

  // ============ 바퀴 ============
  const pt = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return `${(170 + r * Math.cos(a)).toFixed(2)} ${(170 + r * Math.sin(a)).toFixed(2)}`; };
  // 칸마다 시작·끝 각도 (맨 위가 0, 시계 방향)
  const ARCS = (() => { let a = 0; return SLICES.map(([id, w]) => { const d = w / TOTAL * 360, o = { id, a, d }; a += d; return o; }); })();
  function wheel(mini) {
    let cells = '', marks = '', bulbs = '';
    ARCS.forEach(({ id, a, d }) => {
      const p = PRIZES[id], m = a + d / 2, thin = d < 12;
      cells += `<path d="M170 170L${pt(146, a)}A146 146 0 ${d > 180 ? 1 : 0} 1 ${pt(146, a + d)}Z" fill="${p.color}" stroke="#4a2614" stroke-width="${d < 5 ? 1.5 : 3}"/>`;
      if (mini) return;
      const sz = thin ? 26 : 32;
      marks += `<g transform="rotate(${m.toFixed(2)} 170 170)">`
        + (p.gold ? '<circle cx="170" cy="45" r="11" fill="#f0b95a" stroke="#fff0b8" stroke-width="2.5"/><rect x="168" y="39" width="4" height="12" fill="#a86e00"/>'
          : `<image href="${egg(p.tk)}" x="${170 - sz / 2}" y="28" width="${sz}" height="${sz}"/>`)
        + (p.gold || p.label ? `<text x="170" y="79" text-anchor="middle" font-size="${p.gold ? (p.gold > 999 ? 13 : 15) : 12}" fill="${p.ink || '#fff3df'}">${p.gold || p.label}</text>` : '') + '</g>';
    });
    for (let i = 0; i < 20; i++) { const [x, y] = pt(157, i * 18).split(' '); bulbs += `<circle class="nyw__b" cx="${x}" cy="${y}" r="4.5"/>`; }
    const w = el('div', 'nyw' + (mini ? ' nyw--mini' : ''));
    w.setAttribute('aria-hidden', 'true');
    w.innerHTML = `<svg class="nyw__w" viewBox="0 0 340 340"><circle cx="170" cy="170" r="168" fill="#3a1d10"/><circle cx="170" cy="170" r="163" fill="#8a4a24"/><circle cx="170" cy="170" r="149" fill="#3a1d10"/>${bulbs}<g class="nyw__r">${cells}${marks}</g></svg>`
      + (mini ? '' : '<svg class="nyw__pin" viewBox="0 0 34 42"><path d="M3 3H31V20L17 40L3 20Z" fill="#ffd257" stroke="#5a2a12" stroke-width="4"/></svg><div class="nyw__hub">2027</div>');
    return w;
  }
  let angle = 0, raf = 0;
  const turn = (w, deg) => w.querySelector('.nyw__r').setAttribute('transform', `rotate(${deg.toFixed(2)} 170 170)`);
  // i 번 칸이 화살표에 오도록 돌리고, 멈추면 end 를 불러요. 칸을 넘을 때마다 '톡'
  function spinTo(w, i, end) {
    const { a, d } = ARCS[i], quiet = calm();
    const goal = -(a + d * (0.2 + Math.random() * 0.6)), from = angle;
    let to = goal - Math.floor((goal - from) / 360) * 360;       // 지금 각도보다 앞쪽(시계 방향)의 같은 자리
    to += quiet ? 0 : 360 * 6;
    const ms = quiet ? 1200 : 5600, t0 = performance.now(), pin = w.querySelector('.nyw__pin');
    const at = (deg) => { const x = ((-deg % 360) + 360) % 360; return ARCS.findIndex((s) => x >= s.a && x < s.a + s.d); };
    let last = at(from), lastT = 0;
    const step = (now) => {
      const k = Math.min(1, Math.max(0, (now - t0) / ms));
      angle = from + (to - from) * (1 - Math.pow(1 - k, quiet ? 2 : 3.4));
      turn(w, angle);
      const c = at(angle);
      if (c !== last) {
        last = c;
        if (now - lastT > 45) { lastT = now; snd('wheel', k); if (!quiet) { pin.classList.remove('hit'); void pin.getBoundingClientRect(); pin.classList.add('hit'); } }
      }
      if (k < 1) raf = requestAnimationFrame(step); else { raf = 0; angle = to % 360; end(); }
    };
    raf = requestAnimationFrame(step);
  }

  // ============ 화면 ============
  let busy = false, pending = null, win = null, err = '', odds = false, env = {}, wheelEl = null;

  async function spin() {
    const st = state();
    if (busy || win || !st.left.length) return;
    busy = true; err = ''; draw();
    const i = pick(), id = SLICES[i][0], p = PRIZES[id];
    let res;
    try { res = await G().spinRoulette({ id, gold: p.gold || 0, tk: p.tk || '', n: p.n || 0 }, st.left, DAYS.length, TITLE); }
    catch (e) { busy = false; err = e && e.user ? e.message : '지금은 돌릴 수 없어요. 잠시 뒤에 다시 눌러 주세요.'; draw(); return; }
    pending = { id, day: res.day, title: res.title };
    if (!on()) { leave(); return; }
    spinTo(wheelEl, i, () => { win = pending; pending = null; busy = false; snd(p.tk && 'rhl'.includes(p.tk) ? 'win' : 'record'); draw(); });
  }
  // 도는 중에 다른 화면으로 가면 결과를 짧게 알려줘요
  function leave() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (pending && env.toast) env.toast(`룰렛에서 ${nameOf(pending.id)} 당첨! 이미 받았어요`);
    pending = null; win = null; busy = false; odds = false; err = '';
  }

  const titleRow = () => { const S = window.SHOP; return S && S.titles ? S.titles.find((t) => t.id === TITLE) : null; };
  const titleName = () => (titleRow() || { name: TITLE_NAME }).name;

  function drawDays(st) {
    const box = el('div', 'nydays');
    DAYS.forEach((d, k) => {
      const n = k + 1, id = pending && pending.day === n ? '' : st.got[n], p = PRIZES[id], can = !id && n <= st.today;
      const c = el('div', 'nyd' + (id ? ' ok' : can ? ' can' : ''), `${+d.slice(8)}일`), v = el('i');
      if (p && p.tk) { v.style.backgroundImage = `url(${egg(p.tk)})`; if (p.n > 1) v.appendChild(el('u', '', '×' + p.n)); }
      else v.textContent = p ? `${num(p.gold)}G` : id ? '완료' : !can ? '-' : n === st.today ? '오늘' : '놓친 날';
      c.appendChild(v); box.appendChild(c);
    });
    return box;
  }
  function drawOdds() {
    const sum = {}; SLICES.forEach(([id, w]) => { sum[id] = (sum[id] || 0) + w; });
    const pop = el('div', 'nypop'), c = el('div', 'nypop__c'), t = el('div', 'nytable');
    c.appendChild(el('h3', '', '룰렛 확률표'));
    Object.keys(PRIZES).filter((id) => sum[id]).forEach((id) => { const r = el('div'); r.appendChild(el('span', '', nameOf(id))); r.appendChild(el('b', '', `${+(sum[id] / TOTAL * 100).toFixed(1)}%`)); t.appendChild(r); });
    c.appendChild(t); c.appendChild(el('p', '', '하루는 오전 6시에 바뀌어요. 놓친 날 것까지 1월 1일 오전 6시 전에 돌려 주세요.'));
    c.appendChild(btn('btn btn--sub', '닫기', () => { odds = false; draw(); }));
    pop.appendChild(c); return pop;
  }
  function drawWin() {
    const p = PRIZES[win.id], pop = el('div', 'nypop'), c = el('div', 'nypop__c');
    if (!calm()) for (let i = 0; i < 40; i++) { const x = el('i', 'nycf'); x.style.cssText = `left:${Math.random() * 100}%;background:${['#ffd257', '#ff5a4e', '#4fd27a', '#6cc8ff', '#fff3df'][i % 5]};animation-delay:${(Math.random() * 1.2).toFixed(2)}s;animation-duration:${(2.2 + Math.random() * 1.6).toFixed(2)}s`; pop.appendChild(x); }
    c.appendChild(el('h3', '', `${+DAYS[win.day - 1].slice(8)}일 룰렛 결과`));
    const im = el('div', 'nypop__im' + (p.tk ? '' : ' nypop__im--gold')); if (p.tk) im.style.backgroundImage = `url(${egg(p.tk)})`;
    c.appendChild(im); c.appendChild(el('b', 'nypop__n', nameOf(win.id)));
    c.appendChild(el('p', '', p.tk ? '몬스터 화면에서 바로 쓸 수 있어요' : '바로 지갑에 넣어 드렸어요'));
    if (win.title) c.appendChild(el('p', 'nypop__title', `5번 완료! 칭호 '${titleName()}'도 받았어요`));
    const close = () => { win = null; draw(); };
    if (p.tk) c.appendChild(btn('btn', '몬스터 뽑으러 가기', () => { win = null; if (env.go) env.go('mon'); }));
    c.appendChild(btn('btn' + (p.tk ? ' btn--sub' : ''), '확인', close));
    pop.appendChild(c); return pop;
  }

  function draw() {
    const box = $('nyBox'); if (!box || !on()) return;
    const st = state(), all = st.done >= DAYS.length && !pending;
    if (!wheelEl) { wheelEl = wheel(false); turn(wheelEl, angle); }
    box.textContent = '';
    const h = el('div', 'nyhead');
    h.appendChild(el('b', '', all ? '다섯 번 모두 돌렸어요!' : '꽝 없는 새해 룰렛'));
    h.appendChild(el('small', '', all ? '새해 복 많이 받으세요' : '칸 너비가 곧 나올 확률이에요'));
    box.appendChild(h); box.appendChild(wheelEl); box.appendChild(drawDays(st));
    const left = st.left.length;
    const b = btn('btn btn--wide nygo', busy ? '두근두근…' : st.phase === 'soon' ? '27일 오전 6시에 열려요' : st.phase === 'off' ? '이벤트가 끝났어요' : !loggedIn() ? '로그인하면 돌릴 수 있어요' : left ? `룰렛 돌리기 · ${left}번 남음` : all ? '모두 돌렸어요' : '오전 6시에 또 돌릴 수 있어요', spin);
    b.disabled = busy || !left || !loggedIn(); box.appendChild(b);
    if (err) box.appendChild(el('p', 'nyerr', err));
    const t = el('div', 'nyt'), s = el('span'); t.appendChild(s);
    if (all) {
      s.appendChild(el('b', '', `칭호 '${titleName()}' 획득!`)); s.appendChild(document.createTextNode('5번 완료 선물이에요'));
      if (titleRow() && env.saveTitle) {
        const worn = env.title && env.title() === TITLE;
        const w = btn('btn btn--sub nyt__b', worn ? '다는 중' : '달기', async () => { w.disabled = true; try { await env.saveTitle(TITLE); if (env.toast) env.toast('칭호를 달았어요'); draw(); } catch (e) { w.disabled = false; if (env.toast) env.toast('저장하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); } });
        w.disabled = worn; t.appendChild(w);
      }
    } else {
      s.appendChild(el('b', '', `5번 다 돌리면 칭호 '${titleName()}'`)); s.appendChild(document.createTextNode('놓친 날 것도 31일까지 몰아서 돌릴 수 있어요'));
      t.appendChild(el('b', 'nyt__n', `${st.done - (pending ? 1 : 0)} / ${DAYS.length}`));
    }
    box.appendChild(t);
    const o = btn('nyodds', '확률표 보기', () => { if (busy) return; odds = true; draw(); }); box.appendChild(o);
    if (win) box.appendChild(drawWin()); else if (odds) box.appendChild(drawOdds());
  }
  function open(e) { env = e || env; draw(); }

  // 홈 카드: 이벤트 전날부터 끝날 때까지, 다 돌리면 사라져요
  function home() {
    const box = $('homeRoulette'); if (!box) return;
    const st = state(), left = st.left.length;
    box.hidden = !loggedIn() || st.phase === 'off' || st.done >= DAYS.length;
    if (box.hidden) { box.textContent = ''; return; }
    if (!box.firstChild) box.appendChild(wheel(true));
    while (box.children.length > 1) box.lastChild.remove();
    const t = el('span', 'nyhome__t'); t.appendChild(el('b', '', '새해맞이 매일 룰렛'));
    t.appendChild(document.createTextNode(st.phase === 'soon' ? '27일 오전 6시에 열려요' : left ? `꽝 없음 · ${left}번 남음` : '오늘 것은 돌렸어요'));
    box.appendChild(t); box.appendChild(el('span', 'btn nyhome__b' + (left ? '' : ' btn--sub'), left ? '돌리기' : '보기'));
  }

  window.addEventListener('screenchange', (e) => { if (e.detail === 'home') home(); if (e.detail !== 'roulette') leave(); });
  window.addEventListener('gold:change', () => { home(); if (on() && !busy) draw(); });

  window.AppRoulette = { open, home, _debug: { state, pick, SLICES, PRIZES, ARCS, DAYS } };
})();
