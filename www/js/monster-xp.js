// 경험치 옮기기 창 (12/23) — 몬스터 관리 창(#monDetail)에서 열어요. 모양은 css/monster-xp.css + trade.css 의 등급 틀
// 계산과 저장은 monster.js (XFER·spareXp·xferGet·moveXp). 지금 단계에 필요한 경험치는 남기고 넘치는 만큼만 옮겨요
(() => {
  'use strict';
  const M = () => window.AppMonster, T = () => window.AppTrade;
  const nf = (n) => Number(n || 0).toLocaleString('ko-KR');
  const man = (n) => (n >= 10000 ? nf(Math.floor(n / 1000) / 10) + '만' : nf(n));   // 반올림하면 가진 것보다 많아 보여서 내림
  const sfx = (n) => { try { if (window.AppSound) window.AppSound.play(n); } catch (e) { /* 소리는 없어도 돼요 */ } };
  let toastT = null;
  function toast(msg) { const t = document.getElementById('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2800); }
  const reduce = () => document.documentElement.dataset.rm === '1';
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn) { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  let closeNow = null;

  function open(id, done) {
    if (closeNow) closeNow();
    const st = M().parse(window.AppGold.ownedList()), mons = st.mons, caring = Object.values(st.care).map((c) => c.id);
    const spare = (x) => M().spareXp(M().monOf(x), mons[x]), can = (x) => spare(x) >= M().XFER.min;
    const posted = (x) => !!(T().posted && T().posted(x));
    // 넘치는 경험치가 있으면 보내는 쪽, 없으면 받는 쪽으로 시작
    let from = can(id) && !posted(id) ? id : '', to = from ? '' : posted(id) ? '' : id, side = from ? 'to' : 'from', amt = 0, busy = false, arm = 0, res = null;
    const ov = el('div', 'trcp mxf'), bar = el('div', 'trcp__bar'), bd = el('div', 'trcp__bd'), ft = el('div', 'trcp__ft');
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '경험치 옮기기');
    const close = () => { if (busy) return; end(); if (done) done(); };
    const end = () => { clearTimeout(arm); closeNow = null; window.removeEventListener('hashchange', end); document.removeEventListener('keydown', esc); ov.remove(); };
    const esc = (e) => { if (e.key === 'Escape') close(); };
    closeNow = end; window.addEventListener('hashchange', end); document.addEventListener('keydown', esc);
    bar.appendChild(btn('mxf__x', '✕', close)); bar.lastChild.setAttribute('aria-label', '닫기'); bar.appendChild(el('b', '', '경험치 옮기기')); bar.appendChild(el('span', 'mxf__x'));
    ov.appendChild(bar); ov.appendChild(bd); ov.appendChild(ft);

    const off = () => { clearTimeout(arm); arm = 0; };
    const subXp = (x, xp) => { const m = M().monOf(x), s = M().stageOf(m, xp); return `${s}단 · ` + (s === 3 ? `전투력 ${nf(M().powerOf(m, xp))}` : `경험치 ${man(xp)}`); };
    function slot(k) {
      const x = k === 'from' ? from : to, d = el('div', '');
      d.appendChild(el('p', k === 'from' ? 'trtwo__a' : 'trtwo__b', k === 'from' ? '보내는 몬스터' : '받는 몬스터'));
      const b = btn('mxf__slot' + (side === k ? ' on' : ''), null, () => { if (busy || res) return; off(); side = side === k && from && to ? '' : k; sfx('click'); draw(); });
      if (x) b.appendChild(T().ui.frame(M().monOf(x), M().stageOf(M().monOf(x), mons[x]), subXp(x, mons[x]), 'l'));
      else b.appendChild(el('span', 'mxf__none', '아래에서\n골라 주세요'));
      d.appendChild(b);
      return d;
    }
    function choose(x) {
      off(); amt = 0; sfx('click');
      if (side === 'from') { from = x; if (to === x) to = ''; } else { to = x; if (from === x) from = ''; }
      side = !from ? 'from' : !to ? 'to' : '';
      if (!side) amt = Math.min(100000, spare(from));
      draw();
    }
    function picker() {
      const sec = el('div', 'trsec'), h = el('h3', '', side === 'from' ? '보내는 몬스터 고르기' : '받는 몬스터 고르기'), gr = el('div', 'trgrid');
      h.appendChild(el('small', '', side === 'from' ? '옮길 수 있는 경험치 순' : '파티 먼저')); sec.appendChild(h);
      const g = (x) => M().GRADES.findIndex((q) => q.id === M().monOf(x).g), p = (x) => { if (x === st.comp) return -1; const i = st.party.indexOf(x); return i < 0 ? 9 : i; };
      const ids = Object.keys(mons).filter((x) => x !== (side === 'from' ? to : from));
      ids.sort(side === 'from' ? (a, b) => (posted(a) - posted(b)) || spare(b) - spare(a) : (a, b) => (posted(a) - posted(b)) || p(a) - p(b) || g(b) - g(a) || mons[b] - mons[a]);
      ids.forEach((x) => {
        const m = M().monOf(x), s = M().stageOf(m, mons[x]), bad = posted(x) ? '교환소' : side === 'from' && !can(x) ? '여유 없음' : '';
        const f = T().ui.frame(m, s, side === 'from' ? man(spare(x)) : `${s}단` + (x === st.comp ? ' · 대표' : st.party.includes(x) ? ' · 파티' : caring.includes(x) ? ' · 키우미' : x in st.away ? ' · 파견' : ''), 's');
        const c = btn('trcell mg-' + m.g + ((side === 'from' ? from : to) === x ? ' on' : '') + (bad ? ' off' : ''), null, () => choose(x));
        [...f.childNodes].forEach((n) => c.appendChild(n)); if (bad) { c.disabled = true; c.appendChild(el('span', 'trcell__off', bad)); }
        gr.appendChild(c);
      });
      sec.appendChild(gr);
      sec.appendChild(el('p', 'trhint', side === 'from' ? '이미 진화한 단계는 지켜져요. 그 단계에서 남는 경험치만 옮길 수 있어요.' : '파티나 키우미집, 파견 중이어도 받을 수 있어요.'));
      return sec;
    }
    function amount() {
      const sec = el('div', 'trsec'), a = M().monOf(from), b = M().monOf(to), max = spare(from), min = M().XFER.min, s = M().stageOf(b, mons[to]);
      const h = el('h3', '', '얼마나 옮길까요?'); h.appendChild(el('small', '', `최대 ${man(max)}`)); sec.appendChild(h);
      const row = el('div', 'mxf__sum'), l = el('div', ''), r = el('div', ''), lv = el('b', ''), rv = el('b', '');
      l.appendChild(el('small', '', '보내요')); l.appendChild(lv); r.appendChild(el('small', '', `도착해요 (${M().XFER.rate}%)`)); r.appendChild(rv);
      row.appendChild(l); row.appendChild(el('i', '', '→')); row.appendChild(r); sec.appendChild(row);
      const rg = el('input', 'mxf__rg'); rg.type = 'range'; rg.min = 1; rg.max = Math.ceil(max / min); rg.step = 1; rg.setAttribute('aria-label', '옮길 경험치');
      sec.appendChild(rg);
      const need = s < 3 ? Math.ceil((M().gradeOf(b.g).evo[s - 1] - mons[to]) * 100 / M().XFER.rate) : 0, chips = el('div', 'trchips');
      const opts = [['10만', 100000], ['절반', Math.floor(max / 2)], ['전부', max]]; if (need) opts.push([`${s + 1}단 진화까지`, Math.max(min, need)]);
      opts.forEach(([t, v]) => { const c = btn('trchip', t, () => { amt = v; sfx('click'); sync(); }); c.disabled = v > max || v < min; c.dataset.v = v; chips.appendChild(c); });
      sec.appendChild(chips);
      const out = el('div', 'mxf__out'), oa = el('p', ''), ob = el('p', ''); out.appendChild(oa); out.appendChild(ob); sec.appendChild(out);
      const line = (p, m, x0, x1) => {
        const s0 = M().stageOf(m, x0), s1 = M().stageOf(m, x1), p0 = M().powerOf(m, x0), p1 = M().powerOf(m, x1); p.textContent = '';
        p.appendChild(el('span', '', M().nameOf(m, s0)));
        p.appendChild(el('b', s1 > s0 ? 'up' : '', s1 > s0 ? `🎉 ${s1}단으로 진화!` + (p1 ? ` 전투력 ${nf(p1)}` : '') : p0 ? `전투력 ${nf(p0)} → ${nf(p1)}` : `${s0}단 · ${man(x0)} → ${man(x1)}`));
      };
      const sync = () => {
        off(); amt = Math.max(min, Math.min(max, amt)); rg.value = Math.ceil(amt / min);
        lv.textContent = man(amt); rv.textContent = man(M().xferGet(amt));
        chips.querySelectorAll('button').forEach((c) => c.classList.toggle('on', +c.dataset.v === amt));
        line(oa, a, mons[from], mons[from] - amt); line(ob, b, mons[to], mons[to] + M().xferGet(amt)); foot();
      };
      rg.addEventListener('input', () => { amt = Math.min(max, +rg.value * min); sync(); });
      sync();
      return sec;
    }
    function foot() {
      ft.textContent = '';
      if (res) { ft.appendChild(btn('btn', '확인', close)); return; }
      const ready = from && to && !side;
      ft.appendChild(el('p', 'trhint', ready ? '몬스터를 누르면 바꿀 수 있어요 · 옮긴 뒤에는 되돌릴 수 없어요' : side === 'from' ? '보내는 몬스터를 골라 주세요' : '받는 몬스터를 골라 주세요'));
      const b = btn('btn', busy ? '옮기는 중이에요...' : arm ? '한 번 더 누르면 옮겨요!' : '경험치 옮기기', () => { if (!arm) { arm = setTimeout(() => { arm = 0; foot(); }, 4000); foot(); } else go(); });
      b.disabled = !ready || busy; ft.appendChild(b);
    }
    function draw() {
      bd.textContent = '';
      const two = el('div', 'trtwo mxf__two'); two.appendChild(slot('from')); two.appendChild(el('span', 'mxf__ar', '➜')); two.appendChild(slot('to')); bd.appendChild(two);
      if (res) { const d = el('div', 'trsec mxf__done'); d.appendChild(el('b', '', `경험치 ${man(res.got)} 도착!`)); d.appendChild(el('small', '', `${M().nameOf(res.b, res.to)}이(가) 기뻐해요`)); bd.appendChild(d); }
      else if (side) bd.appendChild(picker()); else bd.appendChild(amount());
      foot();
    }
    // 빛 구슬이 보내는 쪽에서 받는 쪽으로 (동작 줄이기면 받는 쪽만 은은하게 밝아져요)
    async function fly() {
      const s = bd.querySelectorAll('.mxf__slot'), a = s[0].getBoundingClientRect(), b = s[1].getBoundingClientRect();
      if (!reduce()) {
        for (let i = 0; i < 14; i++) {
          const o = el('i', 'mxf__orb'); o.style.left = Math.round(a.left + a.width * (.3 + Math.random() * .4)) + 'px'; o.style.top = Math.round(a.top + a.height * (.35 + Math.random() * .3)) + 'px';
          o.style.setProperty('--dx', Math.round(b.left - a.left) + 'px'); o.style.setProperty('--up', -Math.round(30 + Math.random() * 60) + 'px'); o.style.animationDelay = i * 55 + 'ms';
          ov.appendChild(o); setTimeout(() => o.remove(), 1700);
        }
        await wait(1100);
      }
      s[1].classList.add('mxf__slot--glow'); await wait(500);
    }
    async function go() {
      if (busy) return; off(); busy = true; foot(); bd.querySelectorAll('button, input').forEach((b) => { b.disabled = true; });
      let r = null, err = null;
      try { r = await M().moveXp(from, to, amt); } catch (e) { err = e; }
      if (err) {
        toast(err.user ? err.message : '저장하지 못했어요. 잠시 뒤에 다시 눌러 주세요.');
        busy = false; if (!ov.isConnected) return;
        const now = M().parse(window.AppGold.ownedList()).mons; Object.keys(mons).forEach((x) => { if (x in now) mons[x] = now[x]; else delete mons[x]; });
        if (!(from in mons) || !can(from)) from = ''; if (!(to in mons)) to = ''; side = !from ? 'from' : !to ? 'to' : ''; draw(); return;
      }
      sfx('bell'); if (ov.isConnected) await fly();
      busy = false; if (!ov.isConnected) return;
      if (r.to > r.from) { close(); return; }   // 진화했으면 바로 진화 연출로
      mons[from] -= r.sent; mons[to] += r.got; res = r; draw();
      const sp = bd.querySelectorAll('.mxf__slot')[1].querySelector('.mspr'); if (sp && sp.parentElement) sp.parentElement.classList.add('mxf__hop');
    }
    draw(); document.body.appendChild(ov);
  }
  window.AppMonsterXp = { open };
})();
