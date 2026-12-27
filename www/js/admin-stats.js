// 관리자 화면 6단계: 현황 보기 (관리자 화면 #admin 맨 위 '현황' 카드)
// - 오늘(아침 6시부터 지금까지): 한 판 이상 한 친구 수, 판 수, 골드가 생기고 쓰인 양, 많이 한 친구·골드가 크게 바뀐 친구
// - 최근 7일: 하루 판 수 · 한 판 이상 한 친구 수 · 골드 증감 막대 (막대를 누르면 그날 숫자가 아래에 나와요, 표로도 볼 수 있어요)
// - 하루 기록은 서버 함수 g2048DailyStats 가 매일 아침 5시 55분에 game2048_stats/{날짜} 에 적어요 { day, at, n, act, plays, gold, u: { uid: [판 수, 골드] } }
// - '골드 증감'을 고르면 막대 아래에 친구별 골드 명단(그날 처음 → 끝, 달라진 양)이 나와요. 막대를 누르면 그날 명단으로 바뀌어요
//   오늘 숫자 = 지금 친구 기록 − 어제 기록. 기록이 하나도 없으면(함수 배포 전) 처음 연 지금을 기준으로 한 장 적어 두고 그때부터 세요
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const AD = window.AppAdmin, A = window.AppAuth;
  if (!AD || !$('admStats')) return;
  const store = () => AD._store();
  const C = () => window.AppCloud;
  const p2 = (n) => String(n).padStart(2, '0');
  const nf = (n) => Number(n || 0).toLocaleString('ko-KR');
  const sgn = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + nf(Math.abs(n));
  const WD = ['일', '월', '화', '수', '목', '금', '토'];

  // 하루는 아침 6시에 바뀌어요 (gold.js 와 같아요)
  const dayKey = (t) => { const x = new Date((t == null ? Date.now() : t) - 6 * 3600e3); return `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`; };
  const shift = (k, n) => { const [y, m, d] = k.split('-').map(Number); const t = new Date(y, m - 1, d + n); return `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`; };
  const short = (k) => { const [y, m, d] = k.split('-').map(Number); return `${m}/${d}`; };
  const long = (k) => { const [y, m, d] = k.split('-').map(Number); return `${m}월 ${d}일 (${WD[new Date(y, m - 1, d).getDay()]})`; };

  const nowSnap = (users, day) => {
    const u = {}; let act = 0;
    users.forEach((x) => {
      u[x.uid] = [Math.max(0, Math.floor(Number(x.plays) || 0)), Math.max(0, Math.floor(Number(x.gold) || 0))];
      if (x.daily && x.daily.day === day && Array.isArray(x.daily.done) && x.daily.done.includes('play')) act++;
    });
    return { day, u, act, n: users.length };
  };
  // 두 장 사이의 변화: 판 수(사람마다 줄어든 건 0, 기록 초기화 때문), 골드 생김·쓰임
  function diff(prev, cur) {
    let plays = 0, gain = 0, spend = 0;
    const per = [];
    Object.keys(cur.u).forEach((uid) => {
      const [p1, g1] = cur.u[uid], [p0, g0] = (prev && prev.u && prev.u[uid]) || [p1, g1];   // 어제 기록에 없던 사람은 오늘부터 세요
      const dp = Math.max(0, p1 - p0), dg = g1 - g0;
      plays += dp; if (dg > 0) gain += dg; else spend -= dg;
      per.push({ uid, dp, dg, g0, g1 });
    });
    return { plays, gain, spend, net: gain - spend, per };
  }

  let users = [], snaps = {}, view = 'plays', pickDay = '', table = false;

  async function load() {
    const err = $('admStErr'); err.textContent = '';
    try {
      users = C() && C().enabled ? await C().loadAll(true) : [];
      const qs = await store().collection('game2048_stats').orderBy('day', 'desc').limit(10).get();
      snaps = {}; qs.forEach((d) => { const v = d.data(); if (v && v.day) snaps[v.day] = v; });
      const today = dayKey();
      if (!Object.keys(snaps).length && users.length) {   // 서버 함수가 아직 한 번도 안 돌았으면: 지금을 어제 기록으로 삼아 한 장 적어 둬요
        const base = Object.assign(nowSnap(users, shift(today, -1)), { at: Date.now(), plays: 0, gold: 0, src: 'app' });
        base.plays = Object.values(base.u).reduce((s, v) => s + v[0], 0); base.gold = Object.values(base.u).reduce((s, v) => s + v[1], 0);
        await store().collection('game2048_stats').doc(base.day).set(base);
        snaps[base.day] = base;
      }
      draw();
    } catch (e) {
      console.warn('현황 읽기 실패', e);
      err.className = 'form-err';
      err.textContent = /permission|insufficient/i.test(String(e && e.message)) ? '현황을 못 읽었어요. Firestore 규칙을 확인해 주세요.' : '현황을 못 읽었어요. 인터넷 연결을 확인해 주세요.';
    }
  }

  // 하루 d 의 숫자 (오늘은 지금 기록으로)
  function dayStats(d) {
    const today = dayKey(), cur = d === today ? nowSnap(users, today) : snaps[d], prev = snaps[shift(d, -1)];
    if (!cur || !prev) return null;
    const x = diff(prev, cur);
    return { d, act: cur.act || 0, plays: x.plays, net: x.net, gain: x.gain, spend: x.spend, per: x.per };
  }

  function tile(box, label, value, sub) {
    const t = document.createElement('div'); t.className = 'admtile';
    const a = document.createElement('span'); a.textContent = label;
    const b = document.createElement('b'); b.textContent = value;
    t.appendChild(a); t.appendChild(b);
    if (sub) { const c = document.createElement('small'); c.textContent = sub; t.appendChild(c); }
    box.appendChild(t);
  }
  const nameOf = (uid) => { const u = users.find((x) => x.uid === uid); return (u && u.nickname) || '친구'; };

  function draw() {
    const today = dayKey(), t = dayStats(today), base = snaps[shift(today, -1)];
    const tiles = $('admStTiles'); tiles.textContent = '';
    const goldNow = users.reduce((s, u) => s + Math.max(0, Number(u.gold) || 0), 0);
    if (!t) {
      tile(tiles, '오늘 한 판 이상', `${nowSnap(users, today).act}명`, `전체 ${users.length}명`);
      tile(tiles, '전체 골드', nf(goldNow), '');
      $('admStBase').textContent = '어제 기록이 아직 없어요. 서버 함수를 배포하면 내일 아침부터 오늘 판 수와 골드 흐름이 나와요.';
    } else {
      tile(tiles, '오늘 한 판 이상', `${t.act}명`, `전체 ${users.length}명`);
      tile(tiles, '오늘 판 수', `${nf(t.plays)}판`, t.act ? `한 명당 ${nf(Math.round(t.plays / Math.max(1, t.act)))}판` : '');
      tile(tiles, '오늘 생긴 골드', `+${nf(t.gain)}`, `쓴 골드 −${nf(t.spend)}`);
      tile(tiles, '전체 골드', nf(goldNow), `오늘 ${sgn(t.net)}`);
      const at = new Date(base.at || 0);
      $('admStBase').textContent = base.src === 'app' ? `서버 기록이 아직 없어서 ${at.getMonth() + 1}/${at.getDate()} ${p2(at.getHours())}:${p2(at.getMinutes())}에 처음 연 때부터 셌어요.` : '오늘 아침 6시부터 지금까지예요.';
    }
    // 오늘의 친구
    const top = $('admStTop'); top.textContent = '';
    if (t) {
      const lines = [];
      const many = t.per.filter((x) => x.dp > 0).sort((a, b) => b.dp - a.dp).slice(0, 3);
      if (many.length) lines.push(['많이 한 친구', many.map((x) => `${nameOf(x.uid)} ${nf(x.dp)}판`).join(' · ')]);
      const up = t.per.filter((x) => x.dg > 0).sort((a, b) => b.dg - a.dg)[0], down = t.per.filter((x) => x.dg < 0).sort((a, b) => a.dg - b.dg)[0];
      if (up) lines.push(['골드 가장 늘어남', `${nameOf(up.uid)} +${nf(up.dg)}`]);
      if (down) lines.push(['골드 가장 줄어듦', `${nameOf(down.uid)} −${nf(-down.dg)}`]);
      lines.forEach(([k, v]) => { const r = document.createElement('div'); r.className = 'admrow'; const a = document.createElement('span'); a.textContent = k; const b = document.createElement('b'); b.textContent = v; r.appendChild(a); r.appendChild(b); top.appendChild(r); });
    }
    drawChart();
  }

  // ───────── 친구별 골드 명단 ('골드 증감'을 골랐을 때) ─────────
  // 12/28 배팅 이벤트 보상이 번갈아 계속 받아지던 날: 앞 이벤트를 이기고 그다음 이벤트에 골드를 건 친구가 해당돼요
  const LOOP = { day: '2026-12-28', won: 'evavstiti', staked: 'idol1' };
  function looped(uid) {
    const u = users.find((x) => x.uid === uid) || {}, bet = [u.ev, u.evp].find((e) => e && e.id === LOOP.staked);
    return !!bet && bet.g > 0 && Array.isArray(u.owned) && u.owned.includes('ew:' + LOOP.won);
  }
  function drawGold(d, s) {
    const box = $('admStGold'); box.hidden = view !== 'gold'; box.textContent = '';
    if (box.hidden) return;
    const add = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; box.appendChild(e); return e; };
    add('h3', 'admgold__h', `${d === dayKey() ? '오늘' : long(d)} 친구별 골드`);
    if (!s) { add('p', 'admhint', '이날은 기록이 없어서 비교할 수 없어요.'); return; }
    const tb = add('table', 'admtable', '');
    const tr = (cells, th) => { const r = document.createElement('tr'); cells.forEach((c) => { const e = document.createElement(th ? 'th' : 'td'); e.textContent = c; r.appendChild(e); }); tb.appendChild(r); return r; };
    tr(['친구', '처음', d === dayKey() ? '지금' : '끝', '달라짐'], true);
    let any = false;
    s.per.slice().sort((a, b) => b.dg - a.dg).forEach((x) => {
      const r = tr([nameOf(x.uid), nf(x.g0), nf(x.g1), sgn(x.dg)]);
      if (d === LOOP.day && looped(x.uid)) { any = true; const m = document.createElement('small'); m.className = 'admgold__loop'; m.textContent = '반복 대상'; r.firstChild.appendChild(m); }
    });
    add('p', 'admhint', '정상으로 벌거나 쓴 골드도 섞여 있어요.' + (any ? " '반복 대상'은 배팅 이벤트 보상이 계속 받아질 수 있던 친구예요." : ''));
  }

  // ───────── 최근 7일 막대 ─────────
  const VIEWS = {
    plays: { label: '판 수', val: (s) => s.plays, fmt: (v) => `${nf(v)}판` },
    act: { label: '한 판 이상 한 친구', val: (s) => s.act, fmt: (v) => `${nf(v)}명` },
    gold: { label: '골드 증감', val: (s) => s.net, fmt: (v) => sgn(v), signed: true }
  };
  function drawChart() {
    document.querySelectorAll('#admStViews [data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === view));
    const today = dayKey(), days = [];
    for (let i = 6; i >= 0; i--) days.push(shift(today, -i));
    const rows = days.map((d) => ({ d, s: dayStats(d) }));
    const V = VIEWS[view], vals = rows.map((r) => (r.s ? V.val(r.s) : 0));
    const max = Math.max(1, ...vals.map((v) => Math.abs(v)));
    const box = $('admStChart'); box.textContent = '';
    box.className = 'admchart' + (V.signed ? ' admchart--signed' : '');
    rows.forEach((r, i) => {
      const col = document.createElement('button'); col.type = 'button';
      col.className = 'admchart__col' + (r.d === today ? ' admchart__col--today' : '') + (pickDay === r.d ? ' on' : '');
      const v = vals[i], h = r.s ? Math.max(v ? 3 : 0, Math.round(Math.abs(v) / max * 100)) : 0;
      const bar = document.createElement('i');
      bar.className = 'admchart__bar' + (v < 0 ? ' admchart__bar--neg' : '') + (r.s ? '' : ' admchart__bar--none');
      bar.style.setProperty('--h', (V.signed ? h / 2 : h) + '%');   // 골드 증감은 가운데 0 선에서 위(늘어남)·아래(줄어듦)
      const lab = document.createElement('span'); lab.className = 'admchart__x'; lab.textContent = r.d === today ? '오늘' : short(r.d);
      const plot = document.createElement('span'); plot.className = 'admchart__plot'; plot.appendChild(bar);
      col.appendChild(plot); col.appendChild(lab);
      col.setAttribute('aria-label', `${long(r.d)} ${V.label} ${r.s ? V.fmt(v) : '기록 없음'}`);
      const show = () => { pickDay = r.d; $('admStPick').textContent = `${long(r.d)} · ${V.label} ${r.s ? V.fmt(v) : '기록 없음'}`; box.querySelectorAll('.admchart__col').forEach((c) => c.classList.toggle('on', c === col)); drawGold(r.d, r.s); };
      col.addEventListener('click', show); col.addEventListener('mouseenter', show); col.addEventListener('focus', show);
      box.appendChild(col);
    });
    const last = rows[rows.length - 1];
    if (!pickDay || !days.includes(pickDay)) $('admStPick').textContent = `오늘 · ${V.label} ${last.s ? V.fmt(V.val(last.s)) : '기록 없음'} (막대를 누르면 그날 숫자)`;
    else { const r = rows.find((x) => x.d === pickDay); $('admStPick').textContent = `${long(r.d)} · ${V.label} ${r.s ? V.fmt(V.val(r.s)) : '기록 없음'}`; }
    const pick = rows.find((x) => x.d === pickDay) || last; drawGold(pick.d, pick.s);
    // 표로 보기
    const tb = $('admStTable'); tb.hidden = !table; $('admStTableBtn').textContent = table ? '표 닫기' : '표로 보기';
    if (table) {
      tb.textContent = '';
      const tr = (cells, th) => { const r = document.createElement('tr'); cells.forEach((c) => { const e = document.createElement(th ? 'th' : 'td'); e.textContent = c; r.appendChild(e); }); tb.appendChild(r); };
      tr(['날짜', '친구', '판 수', '골드'], true);
      rows.slice().reverse().forEach((r) => tr([r.d === today ? '오늘' : short(r.d), r.s ? `${r.s.act}명` : '-', r.s ? nf(r.s.plays) : '-', r.s ? sgn(r.s.net) : '-']));
    }
  }

  $('admStViews').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { view = b.dataset.v; pickDay = ''; drawChart(); } });
  $('admStReload').addEventListener('click', () => load());
  $('admStTableBtn').addEventListener('click', () => { table = !table; drawChart(); });
  window.addEventListener('screenchange', (e) => { if (e.detail === 'admin' && AD.isAdmin()) load(); });
  window.AppAdminStats = { reload: load, _diff: diff, _dayKey: dayKey };
})();
