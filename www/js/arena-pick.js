// ============================================================
// AppArenaPick: 실시간 몬스터 배틀 픽창 화면 (12/29 3단계)
//   차례·시간 계산과 보내기는 arena-live.js 가 하고, 여기는 받은 모습(v)을 그리기만 해요. 왼쪽이 나(구경이면 신청한 사람)
//   open({ names: { L, R }, me: 고르는 사람인지, pool: 내 몬스터들, onPick(id), onHover(id), onAw(id, 속성), onSk(id, 2|3단, 기술), onOut })
//   draw(v): { N 마릿수, seq ['L'|'R'…], n 고른 수, turn, left 남은 ms, first, chose, intro, pk: { L, R }, hv: { L, R }, vs, free [id…] }
// ============================================================
(function () {
  'use strict';
  const A = window.AppArena, K = A.live;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const btn = (c, x, fn) => { const b = el('button', c, x); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const sfx = (n) => { try { window.AppSound.play(n); } catch (e) { /* 소리 없음 */ } };
  const ic = (t) => { const i = el('img'); i.src = K.typeImg(t); i.alt = A.TYPES[t].name; return i; };
  const spr = (f, sc, act, lazy) => window.AppMonster.sprite(f.m, f.stage, sc, act, lazy);
  const AWK = ['water', 'fire', 'grass', 'elec', 'light', 'dark'];   // 각성할 수 있는 속성 (코스믹 제외)
  const good = (f, foes) => foes.find((x) => A.mult(f.type, x.type) > 1);

  function open(o) {
    const P = el('div', 'pk' + (o.me ? '' : ' pk--w')); P.id = 'alPick'; P.setAttribute('role', 'dialog'); P.setAttribute('aria-label', '몬스터 고르기');
    const bg = el('div', 'rtl__bg'); ['rtl__half rtl__half--a', 'rtl__half rtl__half--b', 'rtl__seam'].forEach((c) => bg.appendChild(el('i', c))); P.appendChild(bg);
    const top = el('div', 'pk-top'), tm = el('div', 'pk-t', ''); top.appendChild(el('div', 'pk-n', o.names.L)); top.appendChild(tm); top.appendChild(el('div', 'pk-n pk-n--r', o.names.R));
    const turn = el('div', 'pk-turn', ''); turn.setAttribute('aria-live', 'polite');
    const ord = el('div', 'pk-ord'), two = el('div', 'pk-two'); ord.setAttribute('aria-hidden', 'true');
    [top, turn, ord, two].forEach((x) => P.appendChild(x));
    let inf, grid, go, out, sure = 0, sel = '', look = '', filt = '', last = null, seen = -1, boomT = 0, busy = false, vsOn = false, coin = null, lastSec = 0, lastTurn = '';
    const cells = {}, pool = o.pool || [], free = o.me ? K.free().map((m) => m.id) : [], isFree = (f) => free.includes(f.m.id);

    if (o.me) {
      inf = el('div', 'pk-in'); P.appendChild(inf);
      const ch = el('div', 'pk-ch'), types = ['', 'free', ...Object.keys(A.TYPES).filter((t) => pool.some((f) => f.type === t))];
      types.forEach((t) => { const b = btn(t ? '' : 'on', t === 'free' ? '무료' : t ? null : '전체', () => { filt = t; ch.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); pool.forEach((f) => { cells[f.m.id].hidden = t === 'free' ? !isFree(f) : !!t && f.type !== t; }); grid.scrollTop = 0; }); if (t && t !== 'free') { b.appendChild(ic(t)); b.setAttribute('aria-label', A.TYPES[t].name + ' 타입만 보기'); } ch.appendChild(b); });
      P.appendChild(ch);
      grid = el('div', 'pk-g');
      pool.forEach((f) => { const c = btn('pk-c' + (isFree(f) ? ' free' : ''), null, () => choose(f.m.id)); c.setAttribute('aria-label', f.name + (isFree(f) ? ' (오늘의 무료)' : '')); c.appendChild(spr(f, 0.52, 'idle', true)); c.appendChild(ic(f.type)); cells[f.m.id] = c; grid.appendChild(c); });
      P.appendChild(grid);
    } else P.appendChild(el('p', 'pk-see', '👀 구경 중이에요. 다 고르면 바로 배틀이 시작돼요'));
    const foot = el('div', 'pk-b');
    out = btn('btn btn--sub pk-out', '나가기', () => { if (o.me && Date.now() > sure) { sure = Date.now() + 3000; out.textContent = '정말요?'; setTimeout(() => { out.textContent = '나가기'; }, 3000); return; } o.onOut(); });
    foot.appendChild(out);
    if (o.me) { go = btn('btn pk-go', '', () => { if (!go.disabled && sel) { go.disabled = true; o.onPick(sel); } }); go.disabled = true; foot.appendChild(go); }
    P.appendChild(foot);
    document.body.appendChild(P);

    function choose(id) {
      if (!last || vsOn) return;
      if ((last.free || []).includes(id)) { look = id; if (sel !== id) { sel = id; sfx('click'); o.onHover(id); } }
      else if (last.pk.L.some((f) => f.m.id === id)) { look = id; sel = ''; sfx('click'); }   // 이미 고른 몬스터: 각성 속성만 바꿔요
      else return;
      paint();
    }
    // 내 몬스터 칸·설명 줄·확정 버튼
    function paint() {
      const v = last; if (!o.me || !v) return;
      const free = v.free || [], mine = v.pk.L.map((f) => f.m.id), op = v.pk.R.map((f) => f.m.id);
      if (sel && !free.includes(sel)) sel = '';
      if (look && !sel && !mine.includes(look)) look = '';
      pool.forEach((f) => {
        const id = f.m.id, c = cells[id], w = mine.includes(id) ? '골랐어요' : !free.includes(id) && op.includes(id) ? '상대가\n고름' : '', g = !w && good(f, v.pk.R);
        c.classList.toggle('no', !!w); c.classList.toggle('no--r', !!w && w[0] === '상'); c.dataset.w = w; c.classList.toggle('sel', id === look); c.classList.toggle('good', !!g); c.setAttribute('aria-pressed', id === sel); c.setAttribute('aria-disabled', !!w);
      });
      const f = pool.find((x) => x.m.id === look), key = f ? [look, f.aw, f.skill && f.skill.id, f.skill2 && f.skill2.id, v.pk.R.length, !sel, v.n >= v.seq.length].join() : '-';
      if (inf.dataset.k !== key) {
        inf.dataset.k = key; inf.textContent = '';
        if (f) {
          const d = el('div'), t = K.traitOf(f.m, f.stage), g = good(f, v.pk.R), bad = v.pk.R.find((x) => A.mult(x.type, f.type) > 1), p2 = el('p', '', `특성 ${t.name}  `);
          if (g) p2.appendChild(el('em', '', `▲ ${g.name}에게 유리해요`)); else if (bad) p2.appendChild(el('em', 'bad', `▼ ${bad.name}에게 불리해요`));
          const b = el('b', '', f.name); if (f.pow && !v.eq) b.appendChild(el('small', '', ` ⚔️${Math.round(f.pow)}`));
          if (!sel) b.appendChild(el('small', '', ' 골랐어요'));
          const aw = el('div', 'pk-aw'); aw.setAttribute('role', 'group'); aw.setAttribute('aria-label', '각성 속성'); aw.appendChild(el('span', '', '각성'));
          AWK.filter((x) => x !== f.type).forEach((x) => { const y = btn((x === f.aw ? 'on' : '') + (v.pk.R.some((z) => A.mult(x, z.type) > 1) ? ' good' : ''), null, () => { if (f.aw === x || vsOn) return; o.onAw(f.m.id, x); sfx('click'); two.dataset.k = ''; slots(last); paint(); }); y.appendChild(ic(x)); y.setAttribute('aria-label', `각성 ${A.TYPES[x].name}`); y.setAttribute('aria-pressed', x === f.aw); y.disabled = v.n >= v.seq.length; aw.appendChild(y); });
          inf.appendChild(ic(f.type)); d.appendChild(b); d.appendChild(p2); inf.appendChild(d); inf.appendChild(aw);
          const ks = [f.skill, f.skill2].filter(Boolean), k = btn('pk-sk', null, () => sheet(f)); k.appendChild(el('span', '', '기술'));
          if (ks.length) { ks.forEach((x) => k.appendChild(el('b', '', x.name))); k.appendChild(el('em', '', '바꾸기')); } else k.appendChild(el('i', '', '2단부터 기술을 써요'));
          k.disabled = !ks.length || v.n >= v.seq.length; inf.appendChild(k);
        } else inf.appendChild(el('div', 'pk-in__e', v.pk.R.length ? '몬스터를 눌러 보세요. 상대에게 강하면 유리 표시가 떠요' : '몬스터를 눌러 보세요'));
      }
      const my = v.turn === 'L' && !busy && !v.intro;
      go.disabled = !my || !sel; go.textContent = v.n >= v.seq.length ? '다 골랐어요!' : v.intro ? '순서를 정하고 있어요' : v.turn !== 'L' ? '상대가 고르고 있어요' : sel ? `${f.name} 확정!` : '몬스터를 골라요';
    }
    // 기술 고르기 창 (이번 판에만)
    function sheet(f) {
      const old = P.querySelector('.pk-sh'); if (old) old.remove();
      if (!f) return;
      const h = el('div', 'pk-sh'), hd = el('div', 'pk-sh__h'), all = K.skills(f.m), b = el('div', 'pk-sh__b'); h.setAttribute('role', 'group'); h.setAttribute('aria-label', `${f.name} 기술 고르기`);
      hd.appendChild(ic(f.type)); hd.appendChild(el('b', '', f.name)); hd.appendChild(el('small', '', '이 판에만 써요')); hd.appendChild(btn('btn btn--sub', '닫기', () => sheet(null))); h.appendChild(hd);
      const sec = (n, title, list, cur) => {
        b.appendChild(el('h3', '', title)); const g = el('div', 'pk-sh__g');
        list.forEach(([v, k]) => { const on = !!cur && k.id === cur.id, c = btn(on ? 'on' : '', null, () => { if (on || !last || vsOn || last.n >= last.seq.length) return; o.onSk(f.m.id, n, v); sfx('click'); const y = b.scrollTop; paint(); sheet(f); P.querySelector('.pk-sh__b').scrollTop = y; }); c.appendChild(el('b', '', (k.sig ? '👑 ' : k.book ? '📜 ' : '') + k.name)); c.appendChild(el('small', '', k.desc)); c.setAttribute('aria-pressed', on); g.appendChild(c); });
        if (list.length === 1) g.classList.add('one'); b.appendChild(g);
      };
      if (f.stage >= 2) sec(2, '2단 기술', all.s2, f.skill);
      if (f.stage >= 3) sec(3, all.s3.length === 1 && all.s3[0][1].sig ? '3단 기술 (전설은 고유 기술)' : '3단 기술', all.s3, f.skill2);
      h.appendChild(b); P.appendChild(h);
    }
    function slots(v) {
      const run = (() => { let k = 0; while (v.n + k < v.seq.length && v.seq[v.n + k] === v.turn) k++; return k; })();
      const key = [v.turn, v.n, v.hv.L && v.hv.L.m.id, v.hv.R && v.hv.R.m.id, v.N].join();
      if (two.dataset.k === key) return; two.dataset.k = key; two.textContent = '';
      ['L', 'R'].forEach((s) => {
        const c = el('div');
        for (let i = 0; i < v.N; i++) {
          const f = v.pk[s][i], n = v.pk[s].length, act = v.turn === s && i >= n && i < n + run, g = act && i === n ? v.hv[s] : null, w = f || g;
          const q = el('div', `pk-s${s === 'R' ? ' pk-s--r' : ''}${w ? '' : ' e'}${act ? ' on' : ''}${g ? ' gh' : ''}`); q.dataset.n = act ? '고르는 중…' : i + 1;
          if (w) { const m = el('div', 'pk-s__m'), x = el('div', 'pk-s__x'); m.appendChild(spr(w, 0.8, f ? 'happy' : 'idle')); x.appendChild(ic(w.type)); x.appendChild(el('span', '', w.name)); if (g) x.appendChild(el('small', '', o.me ? '고민 중' : '고민 중…')); q.appendChild(m); q.appendChild(x);
            const p = o.me && s === 'L' && f && pool.find((z) => z.m.id === f.m.id);   // 내 각성 속성은 나만 보여요
            if (p && p.aw) { const y = btn('pk-s__aw', '각성', () => choose(f.m.id)); y.appendChild(ic(p.aw)); y.setAttribute('aria-label', `${f.name} 각성 속성 바꾸기`); q.appendChild(y); q.addEventListener('click', (e) => { if (!y.contains(e.target)) choose(f.m.id); }); } }
          c.appendChild(q);
        }
        two.appendChild(c);
      });
      ord.textContent = '';
      v.seq.forEach((s, i) => { if (i && v.seq[i - 1] !== s) ord.appendChild(el('u')); ord.appendChild(el('i', `${s === 'R' ? 'r' : ''}${i < v.n ? ' d' : ''}${i >= v.n && i < v.n + run ? ' on' : ''}`, o.me ? (s === 'L' ? '나' : '상') : String(o.names[s]).slice(0, 1))); });
    }
    // 확정! (모두에게 같은 1.5초)
    function boom(v) {
      const s = v.seq[v.n - 1], f = v.pk[s][v.pk[s].length - 1]; if (!f) return;
      const b = el('div', 'pk-boom' + (s === 'R' ? ' pk-boom--r' : '')), t = window.AppMonText && window.AppMonText.of(f.m.id), m = el('div', 'pk-boom__m');
      b.appendChild(el('i', 'pk-boom__ray')); m.appendChild(spr(f, 1.9, 'happy')); b.appendChild(m);
      if (t && t.say) b.appendChild(el('div', 'pk-boom__say', t.say));
      b.appendChild(el('div', 'pk-boom__nm', `${o.names[s]}의 ${f.name}!`));
      const old = P.querySelector('.pk-boom'); if (old) old.remove();
      P.appendChild(b); busy = true; sfx('pound'); clearTimeout(boomT);
      boomT = setTimeout(() => { b.remove(); busy = false; if (last && !vsOn) paint(); }, 1400);
    }
    function vs(v) {
      vsOn = true; clearTimeout(boomT); P.querySelectorAll('.pk-boom,.pk-coin').forEach((x) => x.remove());
      [...P.children].forEach((x) => { if (x !== bg) x.remove(); });
      P.dataset.t = ''; P.classList.add('pk--vs'); P.appendChild(el('div', 'pk-turn pk-turn--vs', '대진 완성!'));
      const V = el('div', 'pk-vs'); V.style.setProperty('--n', v.N);
      for (let i = 0; i < v.N; i++) { const r = el('div', 'pk-row'); ['L', 'R'].forEach((s) => { const f = v.pk[s][i], h = el('div', 'pk-h' + (s === 'R' ? ' pk-h--r' : '')); h.style.setProperty('--i', i); if (f) { const n = el('span'); h.appendChild(spr(f, 1.2, 'happy')); n.appendChild(ic(f.type)); n.appendChild(document.createTextNode(f.name)); h.appendChild(n); } r.appendChild(h); }); V.appendChild(r); }
      P.appendChild(V); const x = el('div', 'pk-v'); x.appendChild(el('b', '', 'V')); x.appendChild(el('b', '', 'S')); P.appendChild(x);
      top.replaceChild(el('div', 'pk-t pk-t--s', '곧 시작!'), tm); P.appendChild(top); sfx('boom');
    }
    // 처음: 동전으로 순서 정하기 (한 판 더면 진 사람이 고른 대로)
    function intro(v) {
      if (!v.intro) { if (coin) { coin.remove(); coin = null; } return; }
      if (coin) return;
      const w = o.names[v.first], me = o.me && v.first === 'L';
      coin = el('div', 'pk-coin'); coin.dataset.f = v.first;
      if (!v.chose) { const c = el('div', 'pk-coin__c'); ['L', 'R'].forEach((s) => c.appendChild(el('b', s === 'R' ? 'r' : '', o.names[s]))); coin.appendChild(c); sfx('tok'); }
      else coin.appendChild(el('p', 'pk-coin__q', `지난 판에 진 ${o.names[v.chose]}님이 순서를 골랐어요`));
      coin.appendChild(el('p', 'pk-coin__w', me ? '내가 먼저 골라요!' : `${w}님이 먼저 골라요!`)); P.appendChild(coin);
    }
    return {
      draw(v) {
        last = v; if (vsOn) return;
        if (seen >= 0 && v.n > seen) { boom(v); if (v.n >= v.seq.length || (o.me && v.seq[v.n - 1] === 'L')) sheet(null); }
        seen = v.n;
        if (v.vs) { vs(v); return; }
        intro(v);
        P.dataset.t = v.turn;
        const sec = v.intro || busy || !v.turn ? 0 : Math.ceil(v.left / 1000), tx = v.intro || !v.turn ? '' : sec ? String(Math.min(15, sec)) : '·'; if (tm.textContent !== tx) tm.textContent = tx;
        tm.classList.toggle('hurry', !!sec && sec <= 5);
        const my = o.me && v.turn === 'L'; if (my && sec && sec <= 5 && sec !== lastSec) sfx('tok'); lastSec = sec;
        let k = 0; while (v.turn && v.n + k < v.seq.length && v.seq[v.n + k] === v.turn) k++;
        const msg = v.intro ? '순서를 정해요' : !v.turn ? '다 골랐어요!' : my ? `내 차례! ${k}마리를 골라요` : `${o.names[v.turn]}님이 고르는 중…`; if (turn.textContent !== msg) turn.textContent = msg;
        if (my && lastTurn !== 'L' && !v.intro) { try { navigator.vibrate && navigator.vibrate(40); } catch (e) { /* 진동 없음 */ } if (sel) o.onHover(sel); }
        lastTurn = v.intro ? '' : v.turn;
        slots(v); paint();
      },
      close() { clearTimeout(boomT); P.remove(); }
    };
  }
  // 결투장 친구 탭: 오늘의 무료 몬스터
  function freeBox() {
    const b = el('div', 'arfree'), g = el('div', 'arfree__g'), base = '없는 몬스터도 실시간 배틀 픽창에서 쓸 수 있어요', p = el('p', '', base); p.setAttribute('aria-live', 'polite');
    const h = el('h3', '', '🎁 오늘의 무료 몬스터'); h.appendChild(el('small', '', '매일 아침 6시에 바뀌어요')); b.appendChild(h);
    K.free().forEach((m) => {
      const t = A.typeOf(m.id), n = window.AppMonster.nameOf(m, 3), x = btn('arfree__c', null, () => { const on = x.classList.contains('on'); g.querySelectorAll('.on').forEach((y) => y.classList.remove('on')); x.classList.toggle('on', !on); p.textContent = on ? base : `${n} · 특성 ${K.traitOf(m, 3).name}`; });
      x.setAttribute('aria-label', n); x.appendChild(window.AppMonster.sprite(m, 3, 0.52, 'idle', true)); x.appendChild(ic(t)); g.appendChild(x);
    });
    b.appendChild(g); b.appendChild(p); return b;
  }
  window.AppArenaPick = { open, freeBox };
})();
