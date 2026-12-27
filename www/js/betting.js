// 배팅 이벤트 — 두 편 중 한 편을 골라서, 이벤트 기간 동안 모은 점수의 합으로 겨뤄요
// - 이벤트 내용(기간·보상·두 편의 이름과 그림)은 events/events.json 에 적어요 (관리 도구가 만들어 줘요)
//   앱은 먼저 웹(GitHub Pages)에 올라간 최신 파일을 보고, 안 되면 앱 안에 들어 있는 파일을 써요
//   → 새 이벤트는 git push 만 하면 앱을 새로 깔지 않아도 나타나요
// - 내 문서의 ev 필드: { id: 이벤트 id, side: 내가 고른 편, s: 내가 모은 점수 }  (편은 한 번 고르면 못 바꿔요)
// - 겨루는 점수: 두 편 중 사람이 적은 편의 인원 K명(최소 1명)만큼, 편마다 점수가 높은 K명의 합으로 겨뤄요 (12/5~)
//   '상위 N명 합' 대결(events.json 의 top: N, 예전 avg: true 도 3명으로 봐요)이면 K 는 N명을 넘지 않아요
//   예) 1명 대 5명이면 1등끼리, 3명 대 4명이면 상위 3명끼리 겨뤄요. 사람이 많다고 무조건 이기지 않아요
// - 편 고르기 제한: 상대 편보다 2명 이상 많은 편에는 새로 들어갈 수 없어요 (이미 들어간 사람은 그대로예요)
// - 지난 이벤트 기록 evp (12/7~): 새 이벤트에 참가하면 앞 이벤트 기록 ev 를 evp 로 옮겨 둬요
//   예전엔 먼저 다음 이벤트로 넘어간 사람이 앞 이벤트 집계에서 빠져서, 나중에 결과를 본 사람에게 승패가 뒤집혀 보였어요
//   (키르아 vs 사스케: 키르아 혼자인 대장이 다음 이벤트에 참가하자 키르아 편이 0명이 되어 사스케가 이긴 걸로 기록됨)
// - 결과 고정 win: events.json 에 win: 'a' | 'b' | 'draw' 가 있으면 계산 대신 그 결과를 써요 (관리 프로그램에서 정해요)
//   결과를 고정한 이벤트는 이미 남은 승/패 기록이 다르면 앱을 열 때 고쳐요 (골드는 건드리지 않아요)
// - 이긴 편(겨루는 점수가 높은 편)을 고른 사람이 이벤트가 끝난 뒤 골드를 한 번 받아요 (owned 에 'ec:이벤트' 표시를 남겨요. evClaim 은 마지막에 받은 이벤트 하나뿐이에요)
// - '골드 걸기' 이벤트(events.json 에 stake: {min, max} 가 있는 것): 편을 고를 때 골드를 걸어요 (ev.g = 건 골드)
//   · 끝나면 이긴 편(점수 합이 높은 편)은 건 골드를 돌려받고, 진 편이 잃은 골드의 절반을 이긴 편이 건 금액 비율대로 나눠 가져요
//   · 진 편은 건 골드의 절반을 돌려받아요. 골드가 새로 생기지 않아요
//   · 무승부이거나 한쪽에만 걸었으면 전부 돌려받아요 (참가자 2명 미만도 같아요)
//   · 편을 고르고 골드를 걸기 전에는 편별 점수·인원·건 골드를 숨겨요 (블라인드, 건 뒤에는 보여요)
// - 다음 대결 아이디어 댓글(12/14~): game2048_ev_ideas 컬렉션, 점수 카드와 응원단 카드 사이에 보여요 (하루 3개·50자, 내 것·관리자만 지워요)
// - 서버 없이 앱이 계산하는 방식이라 기술적으로는 조작이 가능해요 (친구끼리 쓰는 용도)
(() => {
  'use strict';

  const REMOTE = 'https://ricochet-cloud.github.io/Demon-2048/events/';   // 웹에 올라간 최신 이벤트 파일
  const LOCAL = './events/';                                              // 앱 안에 들어 있는 파일
  const SHOW_DAYS = 7;          // 끝난 뒤에도 결과·보상 받기를 이만큼(일) 보여줘요
  const GRACE_MS = 3600e3;      // 끝난 직후 늦게 올라가는 점수를 받아 주는 시간
  const KEY = 'game2048.bet.v1', CACHE = 'game2048.events.v1';
  const ID_RE = /^[a-z0-9_-]{1,20}$/, DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/, IMG_RE = /^[\w./-]{1,100}$/;
  const DAY_START_HOUR = 6;     // 하루가 바뀌는 시각 (gold.js 와 같아요)

  const C = window.AppCloud;
  let events = [], loadedOnce = false, loading = null;

  // ---------- 이벤트 목록 읽기 ----------
  const dayStart = (key) => { const m = DAY_RE.exec(key); return new Date(+m[1], +m[2] - 1, +m[3], DAY_START_HOUR, 0, 0); };
  const startsAt = (ev) => dayStart(ev.start);
  const endsAt = (ev) => { const d = dayStart(ev.end); d.setDate(d.getDate() + 1); return d; };   // 끝나는 날 다음 날 오전 6시

  function norm(e, base) {
    if (!e || !ID_RE.test(String(e.id)) || !DAY_RE.test(String(e.start)) || !DAY_RE.test(String(e.end))) return null;
    if (!Array.isArray(e.sides) || e.sides.length !== 2) return null;
    const url = (p) => (typeof p === 'string' && IMG_RE.test(p) && !p.startsWith('/') ? new URL(p, base).href : '');
    const sides = e.sides.map((s, i) => ({
      id: ID_RE.test(String(s && s.id)) ? String(s.id) : '',
      name: String((s && s.name) || '').slice(0, 12) || (i ? '파랑' : '빨강'),
      image: url(s && s.image),
      color: /^#[0-9a-fA-F]{6}$/.test((s && s.color) || '') ? s.color : (i ? '#3b6fd4' : '#c0392b')
    }));
    if (!sides[0].id || !sides[1].id || sides[0].id === sides[1].id) return null;
    const ev = { id: String(e.id), title: String(e.title || '이벤트').slice(0, 30), desc: String(e.desc || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80), start: e.start, end: e.end, image: url(e.image), sides,
      reward: Math.max(0, Math.min(100000, Number.isInteger(e.reward) ? e.reward : 0)), stake: null,
      top: Number.isInteger(e.top) && e.top >= 1 && e.top <= 20 ? e.top : e.avg === true ? 3 : 0,   // top: 상위 몇 명의 합으로 겨룰지 (0 이면 모두의 합)
      win: ['a', 'b', 'draw'].includes(e.win) ? e.win : '' };   // win: 관리자가 고정한 결과 (비어 있으면 점수로 계산)
    const st = e.stake;
    if (st && Number.isInteger(st.min) && Number.isInteger(st.max) && st.min >= 1 && st.max >= st.min && st.max <= 100000) { ev.stake = { min: st.min, max: st.max }; ev.reward = 0; }
    return endsAt(ev) > startsAt(ev) ? ev : null;
  }

  async function fetchFrom(base) {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const t = setTimeout(() => ctl && ctl.abort(), 6000);
    try {
      const r = await fetch(base + 'events.json?t=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return { base: new URL(base, location.href).href, data: await r.json() };
    } finally { clearTimeout(t); }
  }

  async function load(force) {
    if (loading) return loading;
    if (loadedOnce && !force) return events;
    loading = (async () => {
      let got = null;
      try { got = await fetchFrom(REMOTE); } catch (e) { /* 웹 파일을 못 읽으면 앱 안 파일을 써요 */ }
      if (!got) { try { got = await fetchFrom(LOCAL); } catch (e) { /* 아래에서 저장해 둔 것을 써요 */ } }
      if (got) { try { localStorage.setItem(CACHE, JSON.stringify(got)); } catch (e) { /* 무시 */ } }
      else { try { got = JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch (e) { got = null; } }
      events = got && got.data && Array.isArray(got.data.events) ? got.data.events.map((e) => norm(e, got.base)).filter(Boolean) : [];
      loadedOnce = true;
      return events;
    })();
    try { return await loading; } finally { loading = null; }
  }

  const phase = (ev, now) => { const t = (now || new Date()).getTime(); return t < startsAt(ev).getTime() ? 'upcoming' : t < endsAt(ev).getTime() ? 'live' : 'ended'; };
  // 지금 보여줄 이벤트: 진행 중 > 막 끝난 것(일주일 안) > 곧 시작할 것
  function current(now) {
    now = now || new Date();
    const t = now.getTime(), by = (f) => events.filter((e) => phase(e, now) === f);
    const live = by('live').sort((a, b) => endsAt(a) - endsAt(b))[0];
    if (live) return live;
    const ended = by('ended').filter((e) => t - endsAt(e).getTime() < SHOW_DAYS * 86400e3).sort((a, b) => endsAt(b) - endsAt(a))[0];
    if (ended) return ended;
    return by('upcoming').sort((a, b) => startsAt(a) - startsAt(b))[0] || null;
  }
  function leftText(ev, now) {
    now = now || new Date();
    const ph = phase(ev, now);
    if (ph === 'ended') return '';
    const ms = Math.max(0, (ph === 'live' ? endsAt(ev) : startsAt(ev)).getTime() - now.getTime());
    const d = Math.floor(ms / 86400e3), h = Math.floor(ms % 86400e3 / 3600e3);
    const t = d > 0 ? `D-${d}` : h > 0 ? `${h}시간` : '곧';
    return ph === 'live' ? (d > 0 ? `끝나기까지 ${t}` : h > 0 ? `${t} 남음` : '곧 끝나요') : (d > 0 ? `시작까지 ${t}` : h > 0 ? `${t} 뒤 시작` : '곧 시작해요');
  }
  const mmdd = (key) => { const m = DAY_RE.exec(key); return `${+m[2]}.${+m[3]}`; };
  const period = (ev) => `${mmdd(ev.start)} ~ ${mmdd(ev.end)}`;

  // ---------- 집계 ----------
  // list: 모두의 문서. 편마다 { total, members(점수 높은 순) } 를 만들고, 이긴 편을 가려요 (같으면 둘 다 이겨요)
  // 그 사람의 이 이벤트 기록: 지금 참가 중인 ev, 없으면 다음 이벤트로 넘어가며 남겨 둔 evp
  const entryOf = (u, ev) => (u.ev && u.ev.id === ev.id ? u.ev : u.evp && u.evp.id === ev.id ? u.evp : null);
  function tally(ev, list) {
    const out = {}; ev.sides.forEach((s) => { out[s.id] = { side: s, total: 0, gold: 0, members: [] }; });
    (list || []).forEach((u) => {
      const e = entryOf(u, ev);
      if (!e || !out[e.side]) return;
      const s = Math.max(0, Number.isInteger(e.s) ? e.s : 0);
      const g = ev.stake && Number.isInteger(e.g) ? Math.max(0, Math.min(ev.stake.max, e.g)) : 0;
      out[e.side].total += s; out[e.side].gold += g; out[e.side].members.push({ user: u, score: s, gold: g });
    });
    const a = out[ev.sides[0].id], b = out[ev.sides[1].id];
    // k: 겨루는 인원. 사람이 적은 편의 인원(최소 1명), 상위 N명 합 대결(ev.top)이면 N명까지
    // val: 겨루는 점수 = 편마다 점수 높은 k명의 합 (0명인 편은 0점)
    // 점수가 같으면 먼저 편을 고른 순서 대신 uid 순으로 정해서 누구 화면에서나 같은 k명이 들어가요
    const k = kOf(ev, a.members.length, b.members.length);
    [a, b].forEach((x) => {
      x.members.sort((p, q) => q.score - p.score || String(p.user.uid || '').localeCompare(String(q.user.uid || '')));
      x.members.forEach((m, i) => { m.counted = i < k; });
      x.val = x.members.slice(0, k).reduce((n, m) => n + m.score, 0);
    });
    let winners = a.val + b.val === 0 ? [] : a.val === b.val ? [a.side.id, b.side.id] : [a.val > b.val ? a.side.id : b.side.id];
    let lead = a.val === b.val ? null : a.val > b.val ? a : b;
    if (ev.win && phase(ev) === 'ended') {   // 관리자가 고정한 결과가 계산보다 먼저예요
      winners = ev.win === 'draw' ? [a.side.id, b.side.id] : [ev.win === 'a' ? a.side.id : b.side.id];
      lead = ev.win === 'draw' ? null : ev.win === 'a' ? a : b;
    }
    return { a, b, k, winners, lead, fixed: !!(ev.win && phase(ev) === 'ended') };
  }
  function kOf(ev, na, nb) {
    const k = Math.max(1, Math.min(na, nb));
    return ev.top ? Math.min(ev.top, k) : k;
  }
  // 편 고르기 제한: 그 편이 상대 편보다 MAX_GAP명 이상 많으면 새로 못 들어가요. 들어갈 수 있으면 '', 막히면 이유를 돌려줘요
  const MAX_GAP = 2;
  function full(ev, list, sideId) {
    const t = tally(ev, list), me = t.a.side.id === sideId ? t.a : t.b, other = me === t.a ? t.b : t.a;
    return me.members.length - other.members.length >= MAX_GAP ? `${me.side.name} 편은 사람이 많아서 지금은 들어갈 수 없어요. ${other.side.name} 편을 골라 주세요.` : '';
  }
  // 이미 받았는지: 'ec:' 표시나 마지막에 받은 이벤트(evClaim). 표시가 없던 때(12/28 전)에 받은 건 전적으로 알아봐요
  // (전적은 보상을 받은 뒤에 남겨요. 골드 걸기는 진 편도 절반을 받으니 진 기록도 받은 것으로 봐요)
  function claimedOf(u, ev) {
    const has = (k) => Array.isArray(u.owned) && u.owned.includes(k + ev.id);
    return u.evClaim === ev.id || has('ec:') || has('ew:') || (!!ev.stake && has('el:'));
  }
  // 내 상태: { side: 내 편 id 또는 '', score, win: 이겼는지, claimed: 이미 받았는지 }
  function mine(ev, list, uid) {
    const u = (list || []).find((x) => x.uid === uid) || {};
    const e = entryOf(u, ev), t = tally(ev, list);
    const side = e && t.a.side.id === e.side ? t.a.side.id : e && t.b.side.id === e.side ? t.b.side.id : '';
    const win = !!side && phase(ev) === 'ended' && t.winners.includes(side);
    const final = phase(ev) === 'ended' && Date.now() > endsAt(ev).getTime() + GRACE_MS;   // 늦게 올라가는 점수까지 끝난 뒤에야 결과가 확정돼요
    const claimed = claimedOf(u, ev);
    if (!ev.stake) return { side, score: side ? (e.s || 0) : 0, win, final, claimed, claimable: final && win && ev.reward > 0 && !claimed, stake: 0, payout: 0, refunded: false };
    // 골드 걸기: 정산 결과 (끝난 뒤에만 의미가 있어요)
    const g = side ? Math.max(0, Math.min(ev.stake.max, Number.isInteger(e.g) ? e.g : 0)) : 0, ended = phase(ev) === 'ended';
    const sc = settle(ev, t), payout = side && ended ? payoutOf(sc, side, g) : 0;
    return { side, score: side ? (e.s || 0) : 0, win: win && !sc.refund, final, claimed, claimable: final && ended && !!side && g > 0 && payout > 0 && !claimed, stake: g, payout, refunded: !!side && ended && sc.refund };
  }
  // 골드 걸기 정산 방법: 이긴 편이 한 편으로 가려지고 양쪽에 건 골드가 있어야 나눠요. 아니면 모두 돌려받아요
  function settle(ev, t) {
    const a = t.a, b = t.b;
    if (t.winners.length !== 1 || !a.gold || !b.gold) return { refund: true };
    const w = t.winners[0] === a.side.id ? a : b, l = w === a ? b : a;
    return { refund: false, win: w.side.id, pool: Math.floor(l.gold / 2), winGold: w.gold };   // pool: 진 편이 잃는 골드의 절반 (이긴 편이 나눠 가져요)
  }
  function payoutOf(sc, side, g) {
    if (sc.refund) return g;
    return side === sc.win ? g + Math.floor(sc.pool * g / sc.winGold) : Math.floor(g / 2);
  }

  const userError = (msg) => Object.assign(new Error(msg), { user: true });
  const needNet = () => userError('인터넷 연결이 필요해요. 잠시 뒤에 다시 눌러 주세요.');

  // ---------- 점수 모으기 ----------
  // 이벤트가 진행 중이면 얻은 점수를 모았다가 4초 뒤(또는 게임이 끝날 때) 내 편 점수에 더해요
  let S = { owner: null, pending: 0, pid: '' };
  try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 무시 */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 무시 */ } };
  let lastGain = 0, timer = null, chain = Promise.resolve();

  const mission = () => { if (window.AppGold) window.AppGold.mission('ev'); };   // 오늘 미션(보너스): 편 고르기·점수 올리기
  function flush() {
    chain = chain.then(async () => {
      clearTimeout(timer);
      if (!C.enabled || !C.loaded || !S.pending || !S.pid) return;
      const d = S.pending, pid = S.pid, ev = events.find((e) => e.id === pid);
      if (!ev || Date.now() > endsAt(ev).getTime() + GRACE_MS) { S.pending -= d; save(); return; }   // 이미 끝난 이벤트 점수는 받지 않아요
      let scored = false;
      await C.tx(async (t, ref) => {
        scored = false;
        const snap = await t.get(ref), e = snap.exists ? snap.data().ev : null;
        if (!e || e.id !== pid || !e.side) return;   // 이 이벤트에 참가하지 않았으면 버려요
        const nx = { id: e.id, side: e.side, s: Math.max(0, (Number.isInteger(e.s) ? e.s : 0) + d) };
        if (Number.isInteger(e.g)) nx.g = e.g;   // 건 골드는 그대로 둬요
        t.set(ref, { ev: nx }, { merge: true });
        scored = d > 0;
      });
      S.pending -= d; S.owner = C.uid; save();
      if (scored) mission();
    }).catch((e) => console.warn('이벤트 점수 저장 실패', e));
    return chain;
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(flush, 4000); };

  window.addEventListener('game2048:score', (e) => {
    const g = (e.detail && e.detail.gain) || 0;
    lastGain = g;
    if (!C.enabled || !g) return;
    const ev = current();
    if (!ev || phase(ev) !== 'live') return;
    if (S.pid !== ev.id) { S.pid = ev.id; S.pending = 0; }
    S.pending += g; save(); later();
  });
  // 듀얼(타임어택·수 제한·일반)에서 얻은 점수도 같이 모아요
  window.addEventListener('game2048:dscore', (e) => {
    const g = (e.detail && e.detail.gain) || 0;
    if (!C.enabled || !g) return;
    const ev = current();
    if (!ev || phase(ev) !== 'live') return;
    if (S.pid !== ev.id) { S.pid = ev.id; S.pending = 0; }
    S.pending += g; save(); later();
  });
  window.addEventListener('game2048:duel', () => flush());
  window.addEventListener('game2048:undo', () => {   // 되돌리기로 얻은 점수는 빼요
    if (!C.enabled || !lastGain || !S.pid || !S.pending) return;
    S.pending -= lastGain; lastGain = 0; save(); later();
  });
  window.addEventListener('game2048:over', () => flush());
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('cloud:ready', () => {
    if (S.owner && S.owner !== C.uid) S.pending = 0;   // 다른 계정 점수는 버려요
    S.owner = C.uid; save();
    load().then(() => window.dispatchEvent(new Event('events:ready'))).catch(() => {});
  });

  // ---------- 편 고르기 (한 번 고르면 못 바꿔요) ----------
  // 끝난 이벤트 중 내가 이겼는데 아직 못 받은 보상을 모두 받아요 (skipId 는 건너뛸 이벤트). 받은 이벤트 목록을 돌려줘요
  let claiming = false;
  async function claimOld(list, skipId) {
    if (claiming || !C.enabled || !C.loaded) return [];
    claiming = true;
    const got = [], meDoc = (list || []).find((u) => u.uid === C.uid) || {};
    try {
      for (const e of events) {
        if (e.id === skipId || phase(e) !== 'ended') continue;
        const m = mine(e, list, C.uid);
        if (!m.side) continue;   // 참가하지 않은 이벤트
        if (!m.final) continue;   // 아직 점수가 더 올라올 수 있어서 확정 뒤에 받고 기록해요 (사람마다 승패가 달라지지 않게)
        if (m.claimable) {
          const amount = e.stake ? m.payout : e.reward;
          try { await window.AppGold.claimEvent(e.id, amount); got.push(Object.assign({}, e, { reward: amount })); } catch (err) { if (!err.claimed) { console.warn('이벤트 보상 받기 실패', err); continue; } }   // 못 받았으면 전적도 남기지 않아요 (전적이 있으면 받은 것으로 보니까요)
        }
        // 이긴 이벤트·진 이벤트 모두 전적에 남겨요 (이미 남겼으면 건너뛰어요)
        const has = (k) => window.AppGold.owns(k) || (Array.isArray(meDoc.owned) && meDoc.owned.includes(k));   // 이 기기 골드 정보가 아직 안 왔어도 문서 기록으로 확인해요
        const hasW = has('ew:' + e.id), hasL = has('el:' + e.id);
        if (!m.refunded && !hasW && !hasL) {   // 전액 환불된 이벤트는 승패로 세지 않아요
          try { await window.AppGold.recordEvent(e.id, m.win); } catch (err) { if (!err.user) console.warn('이벤트 전적 기록 실패', err); }
        } else if (e.win && !m.refunded && (hasW !== m.win || hasL === m.win)) {   // 결과를 고정한 이벤트: 잘못 남은 승/패를 바로잡아요
          try { await window.AppGold.fixEvent(e.id, m.win); } catch (err) { if (!err.user) console.warn('이벤트 전적 고치기 실패', err); }
        }
      }
    } finally { claiming = false; }
    return got;
  }

  // 새 이벤트에 참가하면 내 기록이 새 이벤트로 바뀌어요. 그 전에 앞 이벤트 보상이 남아 있으면 먼저 받아요
  async function join(ev, sideId, stake) {
    if (!C.enabled) throw userError('로그인하면 참가할 수 있어요.');
    if (!C.loaded) throw needNet();
    if (phase(ev) === 'ended') throw userError('이미 끝난 이벤트예요.');
    if (!ev.sides.some((s) => s.id === sideId)) throw userError('없는 편이에요.');
    let list;
    try { list = await C.loadAll(true); } catch (e) { throw needNet(); }   // 앞 이벤트 결과를 확인하지 못하면 참가하지 않아요
    const got = await claimOld(list, ev.id);
    const me = list.find((u) => u.uid === C.uid);
    const prev = me && me.ev && me.ev.id !== ev.id ? events.find((e) => e.id === me.ev.id) : null;
    if (prev && phase(prev) === 'ended' && !got.some((e) => e.id === prev.id) && mine(prev, list, C.uid).claimable) throw userError('앞 이벤트 보상을 먼저 받아야 해요. 잠시 뒤에 다시 해 주세요.');
    if (prev && phase(prev) === 'ended') {   // 앞 이벤트 결과가 확정되기 전에 새로 참가하면 앞 기록이 사라져서, 확정될 때까지 기다려요
      const pm = mine(prev, list, C.uid);
      if (pm.side && !pm.final && !window.AppGold.owns('ew:' + prev.id) && !window.AppGold.owns('el:' + prev.id)) throw userError('앞 이벤트 결과를 정리하는 중이에요. 끝난 뒤 1시간쯤 지나면 참가할 수 있어요.');
    }
    const me2 = list.find((u) => u.uid === C.uid);
    if (!(me2 && me2.ev && me2.ev.id === ev.id)) { const why = full(ev, list, sideId); if (why) throw userError(why); }   // 사람이 많은 편에는 못 들어가요
    S.pending = 0; S.pid = ev.id; save();   // 참가하기 전에 얻은 점수는 세지 않아요
    try {
      if (ev.stake) await window.AppGold.joinStake(ev.id, sideId, stake, ev.stake.min, ev.stake.max);   // 골드 빼기 + 참가 기록을 한 번에
      else await C.tx(async (t, ref) => {
        const snap = await t.get(ref), d = snap.exists ? snap.data() : {};
        if (d.ev && d.ev.id === ev.id) throw userError('이미 편을 골랐어요. 바꿀 수 없어요.');
        const nx = { ev: { id: ev.id, side: sideId, s: 0 } };
        if (d.ev && d.ev.id) nx.evp = d.ev;   // 앞 이벤트 기록은 evp 로 남겨서 다른 사람 집계에서 빠지지 않게 해요
        t.set(ref, nx, { merge: true });
      });
    } catch (e) { if (e.user) throw e; console.warn('편 고르기 실패', e); throw needNet(); }
    mission();
    return got;
  }

  // 내 전적: { w: 이긴 수, l: 진 수, streak: 지금 연승, best: 최고 연승 } — 기록은 이벤트 시작 순서로 세요
  // owned 를 넘기면 그 사람(순위표의 다른 사용자)의 전적을 세요. 안 넘기면 나예요
  function stats(owned) {
    const has = Array.isArray(owned) ? (k) => owned.includes(k) : (k) => window.AppGold.owns(k);
    let w = 0, l = 0, streak = 0, best = 0;
    [...events].sort((a, b) => String(a.start).localeCompare(String(b.start))).forEach((e) => {
      if (has('ew:' + e.id)) { w++; streak++; best = Math.max(best, streak); }
      else if (has('el:' + e.id)) { l++; streak = 0; }
    });
    return { w, l, streak, best };
  }

  // ---------- 다음 대결 아이디어 (댓글) ----------
  // 이벤트마다 따로가 아니라 한 줄로 이어져요 (끝난 이벤트 화면에서도, 다음 이벤트에서도 그대로 보여요). 최근 30개만 보여요
  const IDEA_MAX = 50, IDEA_PER_DAY = 3, IDEA_SHOW = 30;
  const cleanIdea = (s) => String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').trim();
  async function ideas() { return C.loadEvIdeas(IDEA_SHOW); }
  // day: 오늘 키(gold.js dayKey). 오늘 올린 게 3개면 못 올려요
  async function addIdea(text, day, list) {
    if (!C.enabled) throw userError('로그인하면 남길 수 있어요.');
    const t = cleanIdea(text);
    if (!t) throw userError('아이디어를 적어 주세요.');
    if ([...t].length > IDEA_MAX) throw userError(`${IDEA_MAX}글자까지 쓸 수 있어요.`);
    const used = new Set((list || []).filter((i) => i.uid === C.uid && i.id.includes('_' + day + '_')).map((i) => i.id.split('_').pop()));
    const n = [1, 2, 3].find((k) => !used.has(String(k)));
    if (!n) throw userError(`하루에 ${IDEA_PER_DAY}개까지 남길 수 있어요.`);
    try { await C.addEvIdea(t, day, n); } catch (e) { console.warn('이벤트 아이디어 저장 실패', e); throw userError('올리지 못했어요. 인터넷 연결을 확인해 주세요.'); }
  }

  window.AppBetting = { ideas, addIdea, ideaMax: IDEA_MAX, ideaPerDay: IDEA_PER_DAY, settle, stats, full, MAX_GAP, load, current, phase, leftText, period, tally, mine, join, claimOld, flush, startsAt, endsAt,
    get list() { return events; }, get ready() { return loadedOnce; } };
})();
