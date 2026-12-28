// 몬스터 교환소 (12/23) — 화면 #trade, 모양은 css/trade.css
// - 교환 글: game2048_trades. 게시판 글은 문서 id 가 내 uid(한 사람 1개), 친구에게 직접 신청은 '내uid_d'(한 번에 1개). 48시간 지나면 안 보여요
// - 바꾸기: 요청 문서 game2048_trade_reqs 를 만들면 서버 함수 g2048Trade 가 두 사람 몬스터를 한 번에 바꾸고 결과를 적어요 (functions/logic.js tradeApply)
//   앱은 몬스터를 직접 옮기지 않아요. 결과를 기다리다 너무 늦으면 요청을 지워서 취소해요
// - 등급이 달라도 되고 경험치·단계는 그대로 넘어가요. 대신 등급을 크게 보여 주고, 낮은 등급을 받는 쪽은 꾹 눌러야 돼요
// - owned 표시: mnd:<몬스터>:<경험치> 보낸 적 있음 · mnw:<몬스터>:<uid> 누구에게서 왔는지 · mnx:<날짜> 마지막 교환한 날
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const M = () => window.AppMonster, C = () => window.AppCloud, G = () => window.AppGold;
  const LIVE_MS = 48 * 3600e3, WAIT_MS = 25e3, MSG_MAX = 30, WANT_MAX = 3;
  const ERR = {
    late: '연결이 느려서 바꾸지 못했어요. 다시 눌러 주세요.', gone: '이미 다른 친구와 바꿨거나 내려간 글이에요.', old: '시간이 지나 내려간 글이에요.',
    who: '이 글로는 바꿀 수 없어요.', want: '구하는 몬스터가 아니에요.', aBusy: '친구가 그 몬스터를 파티나 키우미집에 넣었거나 파견 보내서 지금은 바꿀 수 없어요.',
    bBusy: '내 몬스터가 파티나 키우미집, 파견지에 있어요.', aHas: '친구가 그 몬스터를 이미 얻었어요.', bHas: '이미 가진 몬스터예요.',
    aDay: '친구가 오늘 교환을 이미 했어요. 내일 다시 해 주세요.', bDay: '오늘 교환은 이미 했어요. 내일 오전 6시부터 또 할 수 있어요.',
    diff: '그사이 몬스터가 더 자랐어요. 새 내용을 보고 다시 눌러 주세요.', low: '구하는 단계보다 낮아요.', full: '보관함이 꽉 차서 바꿀 수 없어요.', server: '서버에서 문제가 생겼어요. 몬스터는 그대로예요.'
  };
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn) { const b = el('button', cls, text); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; }
  const sfx = (n, a) => { try { if (window.AppSound) window.AppSound.play(n, a); } catch (e) { /* 소리는 없어도 돼요 */ } };
  let toastT = null;
  function toast(msg) { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2800); }
  const nf = (n) => Number(n || 0).toLocaleString('ko-KR');
  const man = (n) => (n >= 10000 ? nf(Math.floor(n / 10000)) + '만' : nf(n));
  const db = () => firebase.firestore();
  const posts = () => db().collection('game2048_trades');
  const reduce = () => !!(window.AppMotion && window.AppMotion.reduce && window.AppMotion.reduce());
  const gi = (m) => M().GRADES.findIndex((g) => g.id === m.g);
  const minXp = (m, s) => (s > 1 ? M().gradeOf(m.g).evo[s - 2] : 0);

  // ============ 자료 ============
  let users = [], list = [], tab = 'b', loadSeq = 0, state = '', avatarOf = null, showing = false, trading = false;
  const shown = new Set();
  const uid = () => C().uid;
  const userOf = (u) => users.find((x) => x.uid === u);
  const nickOf = (u) => (userOf(u) || {}).nickname || '친구';
  const today = () => 'mnx:' + G().dayKey().replace(/-/g, '');
  const usedOf = (owned) => (owned || []).includes(today());
  const atMs = (p) => (p.at && p.at.toMillis ? p.at.toMillis() : 0);
  // 한 사람의 몬스터: has(id) 경험치(없으면 -1) · busy(id) '대표' | '파티 중' | '키우미집' | ''
  function bagOf(owned) {
    const st = M().parse(owned || []), care = Object.values(st.care).map((c) => c.id);
    // 서버와 같은 기준: 파티에 다 안 들어간 옛 표시(mnc·mnt·mnk)가 남아 있어도 막혀요
    const raw = new Set(); (owned || []).forEach((x) => { const r = /^(?:mnc|mnt:[2-4]|mnk:[12]|mnh:[1-3]):([a-z0-9]{1,12})(?::\d+)?$/.exec(String(x)); if (r) raw.add(r[1]); });
    return { st, used: usedOf(owned), has: (id) => (id in st.mons ? st.mons[id] : -1), busy: (id) => (id in st.away ? '파견 중' : care.includes(id) ? '키우미집' : id === st.comp ? '대표' : raw.has(id) ? '파티 중' : '') };
  }
  const myBag = () => bagOf(G().ownedList());
  const wantsOf = (p) => (p.w || []).map((s) => { const r = String(s).split(':'), m = M().monOf(r[0]); return m && { m, min: +r[1] || 0, s: M().stageOf(m, +r[1] || 0) }; }).filter(Boolean);
  const alive = (p) => p.st === 'o' && Date.now() - atMs(p) < LIVE_MS && !!M().monOf(p.m);
  const boardOf = () => list.filter((p) => p.k === 'b' && p.u !== uid() && alive(p) && userOf(p.u) && bagOf(userOf(p.u).owned).has(p.m) >= 0);
  const inbox = () => list.filter((p) => p.k === 'd' && p.to === uid() && alive(p) && userOf(p.u) && wantsOf(p).length);
  const mineOf = (k) => list.find((p) => p.u === uid() && p.k === k);
  const doneMine = () => list.filter((p) => p.u === uid() && p.st === 'y');
  const leftTxt = (p) => { const h = (LIVE_MS - (Date.now() - atMs(p))) / 3600e3; return h >= 1 ? `${Math.floor(h)}시간 남음` : `${Math.max(1, Math.ceil(h * 60))}분 남음`; };

  async function load(quiet) {
    const seq = ++loadSeq;
    if (!quiet) { state = 'load'; draw(); }
    try {
      const [us, qs] = await Promise.all([C().loadAll(true), posts().get()]);
      if (seq !== loadSeq) return;
      users = us; list = qs.docs.map((d) => Object.assign({ id: d.id }, d.data())); state = '';
    } catch (e) { if (seq !== loadSeq) return; console.warn('교환소 불러오기 실패', e); state = e && e.code === 'permission-denied' ? 'rule' : 'err'; }
    changed(); draw();
    if (!state) showDone();
  }
  const changed = () => window.dispatchEvent(new Event('trade:change'));
  // 홈·광장 버튼용으로 내 것만 가볍게 (교환소를 열면 전부 읽어요)
  async function peek() {
    if (!C() || !C().enabled || !C().loaded) return;
    try {
      const me = uid(), [a, b] = await Promise.all([posts().where('u', '==', me).get(), posts().where('to', '==', me).get()]);
      if (me !== uid() || state === 'load') return;
      const got = new Map(list.map((p) => [p.id, p]));
      list.filter((p) => p.u === me || p.to === me).forEach((p) => got.delete(p.id));
      [...a.docs, ...b.docs].forEach((d) => got.set(d.id, Object.assign({ id: d.id }, d.data())));
      list = [...got.values()]; changed();
    } catch (e) { /* 규칙 게시 전이거나 오프라인 */ }
  }
  // { text, hot } 광장 버튼 아래 줄
  function badge() {
    if (doneMine().length) return { text: '🎉 교환이 됐어요! 눌러서 만나기', hot: true };
    const n = list.filter((p) => p.k === 'd' && p.to === (C() && C().uid) && alive(p)).length;
    return n ? { text: `💌 받은 교환 신청 ${n}개`, hot: true, n } : { text: '친구와 몬스터 바꾸기', hot: false };
  }

  // ============ 그림 조각 ============
  const NS = 'http://www.w3.org/2000/svg';
  function arrows() {
    const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 13 13'); s.setAttribute('class', 'trar'); s.setAttribute('shape-rendering', 'crispEdges'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', 'M0 3h8V0h1v1h1v1h1v1h1v1h1v1H0zM13 10H5v3H4v-1H3v-1H2v-1H1V9H0V8h13z'); p.setAttribute('fill', 'currentColor'); s.appendChild(p); return s;
  }
  const plate = (m) => M().gradeBar(m, 'trgp');
  // 등급 틀: 맨 위에 등급 띠(색·글자·별), 그림, 이름, 아랫줄
  const SC = { s: [0.9, 0.7, 0.62], m: [1.1, 0.88, 0.8], l: [1.4, 1.15, 1.08] };   // 단계별 배율
  function frame(m, s, sub, size, cls) {
    const f = el('div', `trgf trgf--${size} mg-${m.g}` + (cls ? ' ' + cls : ''));
    f.appendChild(plate(m));
    const pic = el('div', 'trgf__pic'); pic.style.setProperty('--ts', SC[size][s - 1]); pic.appendChild(M().sprite(m, s, 1, 'idle')); f.appendChild(pic);
    const n = el('div', 'trgf__nm', M().nameOf(m, s)); if (sub) n.appendChild(el('small', '', sub)); f.appendChild(n);
    return f;
  }
  const subOf = (m, xp) => { const s = M().stageOf(m, xp); return `${s}단 · ` + (s === 3 ? `전투력 ${nf(M().powerOf(m, xp))}` : `경험치 ${man(xp)}`); };
  const minTxt = (s) => (s > 1 ? (s === 3 ? '3단' : `${s}단 이상`) : '아무 단계');
  const tagEl = (t, ok) => el('span', 'trgf__tag' + (ok ? ' trgf__tag--ok' : ''), t);

  // ============ 화면 ============
  function msgBox(t) { return el('p', 'trnone', t); }
  function draw() {
    const box = $('tradeBox'); if (!box || !document.querySelector('.screen--trade.active')) return;
    const okLogin = C() && C().enabled;
    const n = okLogin && !state ? inbox().length : 0;
    $('tradeLeft').textContent = !okLogin ? '' : myBag().used ? '오늘 교환 완료 · 내일 오전 6시부터 가능' : '오늘 교환 1번 남음';
    const bb = okLogin ? boardOf().length : 0;
    $('tradeSay').textContent = n ? '자네한테 교환 신청이 왔어! 받은 신청을 봐.' : bb ? '어서 와! 친구들이 내놓은 몬스터야. 마음에 드는 게 있나?' : '어서 와! 오늘은 한산하군. 자네 몬스터를 먼저 내놓아 보겠나?';
    const tabs = $('tradeTabs'); tabs.textContent = '';
    [['b', bb ? `게시판 ${bb}` : '게시판'], ['m', '내 글'], ['r', n ? `받은 신청 ${n}` : '받은 신청']].forEach(([k, t]) => { const b = btn('trtab' + (tab === k ? ' on' : '') + (k === 'r' && n ? ' trtab--hot' : ''), t, () => { tab = k; sfx('click'); draw(); }); b.setAttribute('aria-pressed', tab === k); tabs.appendChild(b); });
    box.textContent = '';
    $('tradeNew').hidden = !okLogin || !!state;
    if (!okLogin) return box.appendChild(msgBox('로그인하면 친구와 몬스터를 바꿀 수 있어요.'));
    if (state === 'load') return box.appendChild(msgBox('불러오는 중이에요...'));
    if (state === 'rule') return box.appendChild(msgBox('교환소를 준비하고 있어요. 조금만 기다려 주세요.'));
    if (state) { box.appendChild(msgBox('교환소를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.')); return box.appendChild(btn('btn btn--wide', '다시 불러오기', () => load())); }
    if (tab === 'b') drawBoard(box); else if (tab === 'm') drawMine(box); else drawInbox(box);
  }
  function paper(who, right) {
    const p = el('div', 'trpp'), t = el('div', 'trpp__top'), w = el('b', ''); const u = userOf(who);
    if (u && avatarOf) { const a = el('span', 'trpp__av'); a.appendChild(avatarOf(u)); w.appendChild(a); }
    w.appendChild(document.createTextNode(who === uid() ? '내 글' : nickOf(who))); t.appendChild(w); t.appendChild(el('span', '', right)); p.appendChild(t); return p;
  }
  function row(p, left, right, lt, rt) {
    const r = el('div', 'trrow'), a = el('div', 'trrow__a'), b = el('div', 'trrow__b');
    a.appendChild(el('p', 'trlbl', lt)); a.appendChild(left); b.appendChild(el('p', 'trlbl', rt)); b.appendChild(right); r.appendChild(a); r.appendChild(arrows()); r.appendChild(b); p.appendChild(r);
  }
  // 게시판 글에서 내가 줄 수 있는 것: [{ m, xp }] 와 각 칸 꼬리표
  function fit(w, bag) {
    const xp = bag.has(w.m.id); if (xp < 0) return { t: '' };
    if (bag.busy(w.m.id)) return { t: bag.busy(w.m.id) };
    return xp < w.min ? { t: '단계 부족' } : { t: '내가 있음', ok: true, m: w.m, xp };
  }
  function drawBoard(box) {
    const bag = myBag();
    const rows = boardOf().map((p) => { const o = bagOf(userOf(p.u).owned), fits = wantsOf(p).map((w) => fit(w, bag)); return { p, o, fits, can: fits.some((f) => f.ok) && bag.has(p.m) < 0 && !o.busy(p.m) }; }).sort((a, b) => b.can - a.can || atMs(b.p) - atMs(a.p));
    if (!rows.length) box.appendChild(msgBox('아직 올라온 몬스터가 없어요. 아래 버튼으로 먼저 올려 보세요!'));
    rows.forEach(({ p, o, fits, can }) => {
      const m = M().monOf(p.m), xp = o.has(p.m), pp = paper(p.u, leftTxt(p)), ws = el('div', 'trwant');
      wantsOf(p).forEach((w, i) => { const f = frame(w.m, w.s, minTxt(w.s), 's'); if (fits[i].t) f.appendChild(tagEl(fits[i].t, fits[i].ok)); ws.appendChild(f); });
      row(pp, frame(m, M().stageOf(m, xp), subOf(m, xp), 'm'), ws, '줄게요', fits.length > 1 ? '이 중 하나 구해요' : '구해요');
      if (p.msg) pp.appendChild(el('p', 'trmsg', `“${p.msg}”`));
      const why = o.busy(p.m) ? `잠시 멈춤 · 친구가 ${o.busy(p.m) === '파티 중' ? '파티에 넣었어요' : o.busy(p.m) === '대표' ? '대표로 골랐어요' : '키우미집에 맡겼어요'}` : bag.has(p.m) >= 0 ? '이미 가진 몬스터예요' : !can ? '바꿀 수 있는 몬스터가 아직 없어요' : bag.used ? '오늘 교환은 마쳤어요' : o.used ? '친구가 오늘 교환을 마쳤어요 · 내일 바꿀 수 있어요' : '';
      if (why) pp.appendChild(el('p', 'trno', why));
      else pp.appendChild(btn('btn trgo', '교환하기', () => accept(p, m, xp, fits.filter((f) => f.ok))));
      box.appendChild(pp);
    });
  }
  function drawInbox(box) {
    const bag = myBag(), rows = inbox();
    if (!rows.length) box.appendChild(msgBox('받은 신청이 없어요.'));
    rows.forEach((p) => {
      const o = bagOf(userOf(p.u).owned), m = M().monOf(p.m), xp = o.has(p.m), w = wantsOf(p)[0], gx = bag.has(w.m.id), pp = paper(p.u, leftTxt(p));
      row(pp, frame(m, M().stageOf(m, Math.max(0, xp)), xp < 0 ? '지금 없음' : subOf(m, xp), 'm'), frame(w.m, M().stageOf(w.m, Math.max(0, gx)), gx < 0 ? '지금 없음' : subOf(w.m, gx), 'm'), '친구가 줄게요', '내 몬스터를 구해요');
      if (p.msg) pp.appendChild(el('p', 'trmsg', `“${p.msg}”`));
      const why = xp < 0 ? '친구에게 그 몬스터가 지금 없어요' : o.busy(p.m) ? '친구가 그 몬스터를 쓰고 있어요' : gx < 0 ? '나에게 그 몬스터가 지금 없어요' : bag.busy(w.m.id) === '대표' ? '내 대표 몬스터예요. 다른 몬스터를 대표로 먼저 골라 주세요' : bag.busy(w.m.id) ? `내 몬스터가 ${bag.busy(w.m.id) === '파티 중' ? '파티' : '키우미집'}에 있어요. 먼저 빼 주세요` : bag.has(p.m) >= 0 ? '이미 가진 몬스터예요' : o.has(w.m.id) >= 0 ? '친구가 그 몬스터를 이미 얻었어요' : bag.used ? '오늘 교환은 마쳤어요 · 내일 바꿀 수 있어요' : o.used ? '친구가 오늘 교환을 마쳤어요 · 내일 바꿀 수 있어요' : '';
      if (why) pp.appendChild(el('p', 'trno', why));
      const bs = el('div', 'trbtns');
      bs.appendChild(btn('btn btn--sub', '거절', async (e) => { const b = e.currentTarget; b.disabled = true; try { await posts().doc(p.id).update({ st: 'n' }); toast('신청을 거절했어요'); } catch (x) { toast('거절하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); } load(true); }));
      if (!why) bs.appendChild(btn('btn', '수락하기', () => accept(p, m, xp, [{ m: w.m, xp: gx }])));
      pp.appendChild(bs); box.appendChild(pp);
    });
  }
  function drawMine(box) {
    const bag = myBag(), b = mineOf('b'), d = mineOf('d');
    const one = (p) => {
      const m = M().monOf(p.m); if (!m || p.st === 'y') return;
      const xp = bag.has(p.m), dir = p.k === 'd', dead = p.st === 'o' && !alive(p), pp = paper(uid(), p.st === 'n' ? '거절됨' : dead ? '시간 지남' : leftTxt(p)), ws = el('div', 'trwant');
      if (dir) pp.querySelector('.trpp__top b').lastChild.textContent = `${nickOf(p.to)}에게 신청`;
      wantsOf(p).forEach((w) => ws.appendChild(frame(w.m, dir ? M().stageOf(w.m, p.gx || 0) : w.s, dir ? subOf(w.m, p.gx || 0) : minTxt(w.s), 's')));
      row(pp, frame(m, M().stageOf(m, Math.max(0, xp)), xp < 0 ? '지금 없음' : subOf(m, xp), 'm'), ws, '줄게요', dir ? '이걸 구해요' : '이 중 하나 구해요');
      if (p.msg) pp.appendChild(el('p', 'trmsg', `“${p.msg}”`));
      const why = p.st === 'n' ? '친구가 이번엔 거절했어요' : dead ? '48시간이 지나 내려갔어요' : xp < 0 ? '이 몬스터가 지금 없어서 친구들에게 안 보여요' : bag.busy(p.m) === '대표' ? '잠시 멈춤 · 다른 몬스터를 대표로 고르면 다시 바꿀 수 있어요' : bag.busy(p.m) ? `잠시 멈춤 · ${bag.busy(p.m) === '파티 중' ? '파티' : '키우미집'}에서 빼면 다시 바꿀 수 있어요` : dir ? '친구의 답을 기다리고 있어요' : '바꿀 친구를 기다리고 있어요';
      pp.appendChild(el('p', 'trno', why));
      pp.appendChild(btn('btn btn--sub trgo', p.st === 'o' && !dead ? (dir ? '신청 취소' : '글 내리기') : '지우기', async (e) => { const q = e.currentTarget; q.disabled = true; try { await posts().doc(p.id).delete(); toast(dir ? '신청을 지웠어요' : '글을 내렸어요'); } catch (x) { toast('지우지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); } load(true); }));
      box.appendChild(pp);
    };
    if (b) one(b); if (d) one(d);
    if (!box.childElementCount) box.appendChild(msgBox('올린 몬스터가 없어요.'));
    box.appendChild(btn('btn btn--sub btn--wide trdir', '친구 한 명에게 직접 신청하기', () => compose('d')));
  }

  // ============ 확인 창 ============
  // 양쪽 등급을 크게. 받는 쪽 등급이 낮으면 빨간 경고 + 꾹 누르기. picks 가 여럿이면 줄 몬스터를 고를 수 있어요. run(고른 것) 이 끝나면 닫혀요
  function confirmBox({ title, picks, get, getSub, note, label, run }) {
    let i = 0, busy = false, hold = null;
    const ov = el('div', 'trov'), cd = el('div', 'trcf'); ov.appendChild(cd); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    const close = () => { clearTimeout(hold); ov.remove(); };
    const go = async () => {
      if (busy) return; busy = true;
      cd.querySelectorAll('button').forEach((b) => { b.disabled = true; }); const g = cd.querySelector('.trcf__go span') || cd.querySelector('.trcf__go'); g.textContent = '잠깐만요...';
      try { await run(picks[i]); } catch (e) { toast(e.user ? e.message : '저장하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
      close();
    };
    const paint = () => {
      const p = picks[i], low = gi(p.m) - gi(get.m); cd.textContent = '';
      cd.appendChild(el('h2', '', title));
      if (picks.length > 1) { const r = el('div', 'trcf__pk'); r.appendChild(el('small', '', '보낼 몬스터 고르기')); picks.forEach((q, k) => r.appendChild(btn('trchip mg-' + q.m.g + (k === i ? ' on' : ''), `${M().gradeOf(q.m.g).name} ${M().nameOf(q.m, M().stageOf(q.m, q.xp))}`, () => { i = k; paint(); }))); cd.appendChild(r); }
      const two = el('div', 'trtwo'), a = el('div', ''), b = el('div', '');
      a.appendChild(el('p', 'trtwo__a', '내가 보내요')); a.appendChild(frame(p.m, M().stageOf(p.m, p.xp), subOf(p.m, p.xp), 'l'));
      b.appendChild(el('p', 'trtwo__b', '내가 받아요')); b.appendChild(frame(get.m, M().stageOf(get.m, get.xp), getSub || subOf(get.m, get.xp), 'l'));
      two.appendChild(a); two.appendChild(arrows()); two.appendChild(b); cd.appendChild(two);
      if (low > 0) { const w = el('div', 'trwarn'); w.appendChild(el('b', '', M().gradeOf(p.m.g).name)); w.append(' 등급을 보내고 '); w.appendChild(el('b', '', M().gradeOf(get.m.g).name)); w.append(' 등급을 받아요.'); w.appendChild(el('br')); w.append('내 쪽이 '); w.appendChild(el('b', '', `${low}등급 낮은`)); w.append(' 몬스터를 받게 돼요.'); cd.appendChild(w); }
      cd.appendChild(el('p', 'trcf__nt', note));
      if (low > 0) {
        const h = btn('trhold trcf__go', null); h.appendChild(el('i')); h.appendChild(el('span', '', `꾹 눌러서 ${label}`));
        const stop = () => { clearTimeout(hold); h.classList.remove('on'); };
        h.addEventListener('pointerdown', (e) => { if (busy) return; e.preventDefault(); h.classList.add('on'); clearTimeout(hold); hold = setTimeout(go, 1000); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach((k) => h.addEventListener(k, stop)); h.addEventListener('contextmenu', (e) => e.preventDefault());
        h.addEventListener('click', (e) => { if (e.detail === 0) go(); });   // 키보드·화면 읽기
        cd.appendChild(h);
      } else cd.appendChild(btn('btn trcf__go', label, go));
      cd.appendChild(btn('btn btn--sub', '그만두기', close));
    };
    paint(); document.body.appendChild(ov);
  }

  // ============ 바꾸기 ============
  function accept(p, m, xp, picks) {
    confirmBox({ title: '이렇게 바꿀까요?', picks, get: { m, xp }, label: '교환하기', note: '경험치와 단계는 키운 그대로 옮겨 가요. 교환은 하루 1번이고, 바꾼 뒤에는 되돌릴 수 없어요.', run: (q) => trade(p, { m, xp }, q) });
  }
  async function trade(p, get, give) {
    if (trading) return; trading = true;
    let ref = null, res = '';
    try {
      const at = firebase.firestore.FieldValue.serverTimestamp();
      ref = await db().collection('game2048_trade_reqs').add({ by: uid(), t: p.id, pat: atMs(p), g: give.m.id, x: get.xp, gx: give.xp, at });
      res = await new Promise((ok) => {
        let un = null; const end = (v) => { clearTimeout(t); if (un) un(); ok(v); }, t = setTimeout(() => end('time'), WAIT_MS);
        un = ref.onSnapshot((s) => { const d = s.exists ? s.data() : null; if (d && d.st) end(d.st === 'ok' ? 'ok' : d.err || 'server'); }, () => end('time'));
      });
      await ref.delete().catch(() => {});   // 답이 없었으면 이걸로 취소돼요
      if (res === 'time') {   // 지우기 직전에 됐을 수도 있으니 글을 한 번 더 확인해요
        const s = await posts().doc(p.id).get({ source: 'server' }), d = s.exists ? s.data() : null;
        if (d && d.st === 'y' && d.by === uid() && atMs(d) === atMs(p)) res = 'ok';
      }
    } catch (e) { console.warn('교환 요청 실패', e); res = res === 'ok' ? 'ok' : 'net'; }
    trading = false;
    if (res !== 'ok') {
      toast(ERR[res] || (res === 'time' ? '교환 서버가 대답하지 않아 취소했어요. 잠시 뒤에 다시 해 주세요.' : '인터넷 연결이 필요해요. 잠시 뒤에 다시 눌러 주세요.'));
      await C().resync().catch(() => {}); load(true); return;
    }
    await C().resync().catch(() => {});
    show(give, get, p.u, () => load(true));
  }
  // 내 글이 바뀌어 있으면(내가 없는 사이) 연출을 보여 주고 글을 지워요
  async function showDone() {
    if (showing || trading) return;
    const p = doneMine().find((x) => !shown.has(x.id + x.done)); if (!p) return;
    const a = M().monOf(p.m), b = M().monOf(p.g); showing = true; shown.add(p.id + p.done);   // 글 지우기가 실패해도 같은 연출을 또 보여 주지 않아요
    await C().resync().catch(() => {});
    const end = () => { showing = false; posts().doc(p.id).delete().catch(() => {}).then(() => load(true)); };
    if (!a || !b) return end();
    if (!document.querySelector('.screen--trade.active')) { showing = false; shown.delete(p.id + p.done); return; }
    show({ m: a, xp: p.x || 0 }, { m: b, xp: p.gx || 0 }, p.by, end);
  }

  // ============ 교환 연출 ============ 두 몬스터가 빛이 되어 자리를 바꾸고, 새 친구가 앞으로 나와요. 누르면 건너뛰어요. 동작 줄이기면 빛 없이 결과만
  function show(give, get, from, then) {
    const css = (m) => ({ n: '#b9c0c8', a: '#6fd08a', r: '#6fb6ff', h: '#c08aff', l: '#ffcf4a' })[m.g];
    const ov = el('div', 'trsw'), st = el('div', 'trsw__st'), cv = el('canvas'); cv.width = 195; cv.height = 350; st.appendChild(cv);
    const mk = (o, c) => { const e = el('div', 'trsw__m ' + c), s = M().stageOf(o.m, o.xp); e.appendChild(M().sprite(o.m, s, 1, 'idle')); st.appendChild(e); return e; };
    const A = mk(give, 'a'), B = mk(get, 'b'), na = el('b', 'trsw__n a', '나'), nb = el('b', 'trsw__n b', nickOf(from)); st.appendChild(na); st.appendChild(nb);
    const s = M().stageOf(get.m, get.xp), en = el('div', 'trsw__end mg-' + get.m.g); en.appendChild(plate(get.m)); en.appendChild(el('h2', '', M().nameOf(get.m, s))); en.appendChild(el('p', '', subOf(get.m, get.xp))); en.appendChild(el('p', 'trsw__fr', `${nickOf(from)}에게서 온 친구`));
    const ok = btn('btn btn--wide', '반가워!', () => { cancelAnimationFrame(raf); clearInterval(iv); ov.remove(); if (then) then(); }); en.appendChild(ok); st.appendChild(en); ov.appendChild(st); document.body.appendChild(ov);
    st.style.setProperty('--k', Math.min(1, innerWidth / 390, innerHeight / 700));
    const c = cv.getContext('2d'), quiet = reduce(), ca = css(give.m), cb = css(get.m), Y = 380, L = 98, R = 292, X = 195;
    const cl = (x) => Math.max(0, Math.min(1, x)), ez = (x) => (x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2);
    let t0 = performance.now() - (quiet ? 3400 : 0), raf = 0; const heard = {};
    const say = (k, n) => { if (!heard[k]) { heard[k] = 1; sfx(n); } };
    const px = (x, y, r, col, a) => { c.globalAlpha = a; c.fillStyle = col; c.fillRect(Math.round(x / 2 - r / 2), Math.round(y / 2 - r / 2), r, r); };
    const disc = (x, y, r, col, a) => { c.globalAlpha = a; c.fillStyle = col; x = Math.round(x / 2); y = Math.round(y / 2); for (let d = -Math.ceil(r); d <= r; d++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - d * d))); if (w) c.fillRect(x - w, y + d, w * 2, 1); } };
    const paint = (t) => {
      c.clearRect(0, 0, 195, 350);
      const up = cl((t - 0.6) / 0.7), g = ez(cl((t - 1.3) / 1.3)), dn = cl((t - 2.6) / 0.5), fin = ez(cl((t - 3.3) / 0.5)), arr = t >= 2.6, tt = quiet ? 0 : t;
      const pad = (x, col) => {
        const a = 1 - fin; if (a <= 0) return;
        for (let k = 0; k < 48; k++) { const an = k / 48 * 6.283 + tt * 0.8; px(x + Math.cos(an) * 72, Y + 4 + Math.sin(an) * 18, k % 4 ? 2 : 4, col, a); }
        for (let k = 0; k < 26; k++) { const f = (k * 0.137 + tt * 0.7) % 1; px(x + Math.cos(k * 2.4) * 62, Y - f * 150, 2, col, (1 - f) * a * (up > 0 ? 1 : 0.45)); }
      };
      pad(L, ca); pad(R, cb);
      if (t > 1.2 && t < 2.65 && !quiet) {
        const orb = (path, col) => { for (let k = 0; k < 30; k++) { const p = path(Math.max(0, g - k * 0.014)); disc(p[0] + Math.sin(k * 3 + t * 9) * k * 0.5, p[1] + Math.cos(k * 2) * k * 0.4, Math.max(1, 8 - k * 0.27), col, (1 - k / 30) * 0.6); } const h = path(g); disc(h[0], h[1], 9, col, 1); disc(h[0], h[1], 5, '#fff', 1); };
        orb((q) => [L + (R - L) * q, Y - 60 - Math.sin(q * 3.1416) * 190], ca); orb((q) => [R - (R - L) * q, Y - 60 + Math.sin(q * 3.1416) * 110], cb);
        if (g > 0.4 && g < 0.6) { const f = 1 - Math.abs(g - 0.5) * 10; for (let k = 0; k < 16; k++) for (let r = 0; r < 14; r++) px(X + Math.cos(k * 0.3927) * r * 12 * f, Y - 40 + Math.sin(k * 0.3927) * r * 12 * f, 3, '#fff', f * (1 - r / 14)); }
      }
      if (fin > 0) for (let k = 0; k < 20; k++) for (let r = 6; r < 40; r++) { const an = k * 0.314 + tt * 0.25; px(X + Math.cos(an) * r * 7, Y - 90 + Math.sin(an) * r * 7, 3, k % 2 ? '#ffe9a8' : cb, fin * 0.45 * (1 - r / 40)); }
      const sq = arr ? 1 - dn : up, vis = t < 1.3 || arr ? 1 : 0;
      const put = (e, x, y, k, o) => { e.style.transform = `translate(${x - 56}px, ${y - 112}px) scale(${1.25 * (1 - sq * 0.85) * k}, ${1.25 * (1 + sq * 0.5) * k})`; e.style.opacity = o; e.style.filter = sq > 0 ? `brightness(${1 + sq * 3}) saturate(${1 - sq})` : ''; };
      put(A, arr ? R : L, Y, 1, vis * (1 - fin)); put(B, arr ? L + (X - L) * fin : R, Y + fin * 10, 1 + fin * 0.75, vis);
      na.style.opacity = nb.style.opacity = 1 - fin; const e = cl((t - 3.7) / 0.3); en.style.opacity = e; en.style.visibility = e ? 'visible' : 'hidden';
      if (t > 0.6) say(1, 'gauge'); if (t > 1.35 && !quiet) say(2, 'swap'); if (t > 2.6) say(3, 'hatch'); if (t > 3.6) say(4, 'record');
    };
    const tick = () => { const t = (performance.now() - t0) / 1000; paint(t); if (!quiet || t < 4.2) raf = requestAnimationFrame(tick); };
    const iv = setInterval(() => { if (!ov.isConnected) { clearInterval(iv); cancelAnimationFrame(raf); } }, 1000);
    ov.addEventListener('click', (e) => { if (e.target !== ok && (performance.now() - t0) < 3600 && (performance.now() - t0) > 500) { t0 = performance.now() - 3650; heard[1] = heard[2] = heard[3] = 1; } });
    ov._at = (t) => { cancelAnimationFrame(raf); paint(t); };   // 시험·미리보기용
    raf = requestAnimationFrame(tick);
  }

  // ============ 올리기 · 직접 신청 ============
  let io = null;
  function lazy(cell, fill) {   // 몬스터가 많아서 보이는 칸만 그림을 불러와요
    if (!window.IntersectionObserver) return fill();
    if (!io) io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); e.target._fill(); } }), { rootMargin: '150px' });
    cell._fill = fill; io.observe(cell);
  }
  function compose(kind) {
    const bag = myBag(), friends = users.filter((u) => u.uid !== uid() && Array.isArray(u.owned)).map((u) => ({ u, bag: bagOf(u.owned) })).filter((f) => Object.keys(f.bag.st.mons).length);
    let give = '', want = [], to = '', g = '', all = false, msg = '', saving = false;
    const ov = el('div', 'trcp'), bar = el('div', 'trcp__bar'), body = el('div', 'trcp__bd'), ft = el('div', 'trcp__ft'); ov.setAttribute('role', 'dialog');
    bar.appendChild(btn('topbar__back', '뒤로', () => ov.remove())); bar.appendChild(el('b', '', kind === 'b' ? '몬스터 올리기' : '친구에게 신청하기')); bar.appendChild(el('span', 'topbar__space')); ov.appendChild(bar); ov.appendChild(body); ov.appendChild(ft);
    const sec = (t, sub) => { const s = el('div', 'trsec'), h = el('h3', '', t); h.appendChild(el('small', '', sub)); s.appendChild(h); body.appendChild(s); return s; };
    const cell = (m, s, sub, on, off, fn) => {
      const b = btn(`trcell mg-${m.g}` + (on ? ' on' : '') + (off ? ' off' : ''), null, fn); b.disabled = !!off; b.setAttribute('aria-pressed', !!on);
      b.appendChild(plate(m)); const pic = el('div', 'trgf__pic'); pic.style.setProperty('--ts', SC.s[s - 1]); b.appendChild(pic); lazy(b, () => pic.appendChild(M().sprite(m, s, 1, 'idle')));
      const n = el('div', 'trgf__nm', M().nameOf(m, s)); n.appendChild(el('small', '', sub)); b.appendChild(n); if (off) b.appendChild(el('span', 'trcell__off', off)); return b;
    };
    const byGrade = (a, b) => gi(b) - gi(a);
    let sGive, sTo, sWant, n = 0;
    if (kind === 'd') sTo = sec(`${++n}. 누구에게`, '몬스터가 있는 친구');
    sGive = sec(`${++n}. 보낼 몬스터`, '등급 높은 순');
    sWant = sec(`${++n}. 구하는 몬스터`, kind === 'b' ? `최대 ${WANT_MAX}마리 · 내가 없는 것만` : '친구가 가진 것 중 1마리');
    const sMsg = sec(`${++n}. 한마디`, '안 써도 돼요'), inp = el('input', 'field'); inp.maxLength = MSG_MAX; inp.placeholder = '예: 잘 키워 줄 사람 구해요'; inp.setAttribute('aria-label', '한마디'); inp.addEventListener('input', () => { msg = inp.value; }); sMsg.appendChild(inp);
    const goB = btn('btn', kind === 'b' ? '48시간 동안 올리기' : '신청 보내기', () => send()), hint = el('p', 'trhint'); ft.appendChild(hint); ft.appendChild(goB);
    const clear = (s) => { while (s.childNodes.length > 1) s.lastChild.remove(); };
    const keep = (s, f) => { const o = s.querySelector('.trgrid'), y = o ? o.scrollTop : 0; f(); const q = s.querySelector('.trgrid'); if (q) q.scrollTop = y; };
    const drawGive = () => keep(sGive, () => {
      clear(sGive); const gr = el('div', 'trgrid'), have = M().MONS.filter((m) => bag.has(m.id) >= 0).sort((a, b) => !!bag.busy(a.id) - !!bag.busy(b.id) || byGrade(a, b) || bag.has(b.id) - bag.has(a.id)), f = friends.find((x) => x.u.uid === to);
      have.forEach((m) => { const xp = bag.has(m.id), s = M().stageOf(m, xp), off = bag.busy(m.id) || (f && f.bag.has(m.id) >= 0 ? '친구가 있음' : ''); gr.appendChild(cell(m, s, `${s}단`, give === m.id, off, () => { give = give === m.id ? '' : m.id; sfx('click'); drawGive(); foot(); })); });
      sGive.appendChild(have.length ? gr : el('p', 'trhint', '아직 몬스터가 없어요. 알을 먼저 깨 보세요!'));
      if (have.some((m) => bag.busy(m.id))) sGive.appendChild(el('p', 'trhint', '대표 몬스터와 파티, 키우미집에 있는 몬스터는 먼저 빼야 보낼 수 있어요.'));
    });
    const holders = (id) => friends.filter((f) => f.bag.has(id) >= 0 && !f.bag.busy(id));
    const drawWant = () => keep(sWant, () => {
      clear(sWant);
      if (kind === 'd') {
        const f = friends.find((x) => x.u.uid === to); if (!f) return sWant.appendChild(el('p', 'trhint', '친구를 먼저 골라 주세요.'));
        const ms = M().MONS.filter((m) => f.bag.has(m.id) >= 0 && bag.has(m.id) < 0).sort((a, b) => !!f.bag.busy(a.id) - !!f.bag.busy(b.id) || byGrade(a, b) || f.bag.has(b.id) - f.bag.has(a.id)), gr = el('div', 'trgrid');
        ms.forEach((m) => { const s = M().stageOf(m, f.bag.has(m.id)); gr.appendChild(cell(m, s, `${s}단`, want[0] && want[0].id === m.id, f.bag.busy(m.id), () => { want = want[0] && want[0].id === m.id ? [] : [{ id: m.id, s: 1 }]; sfx('click'); drawWant(); foot(); })); });
        return sWant.appendChild(ms.length ? gr : el('p', 'trhint', '이 친구에게는 내가 없는 몬스터가 없어요.'));
      }
      if (want.length) {   // 고른 몬스터 + 최소 단계
        const r = el('div', 'trw3');
        want.forEach((w) => { const m = M().monOf(w.id), d = el('div', ''), f = frame(m, w.s, minTxt(w.s), 's'), st = el('div', 'trst'); const x = btn('trw3__x', '✕', () => { want = want.filter((q) => q !== w); drawWant(); foot(); }); x.setAttribute('aria-label', '빼기'); f.appendChild(x); d.appendChild(f); [['아무', 1], ['2단', 2], ['3단', 3]].forEach(([t, v]) => st.appendChild(btn(w.s === v ? 'on' : '', t, () => { w.s = v; drawWant(); foot(); }))); d.appendChild(st); r.appendChild(d); });
        sWant.appendChild(r); sWant.appendChild(el('p', 'trhint', '아래 버튼은 최소 단계예요. 경험치가 그대로 오니까 몇 단부터 받을지 정할 수 있어요.'));
      }
      const ch = el('div', 'trchips'), chip = (t, on, fn, cls) => ch.appendChild(btn('trchip' + (cls ? ' ' + cls : '') + (on ? ' on' : ''), t, () => { fn(); drawWant(); const q = sWant.querySelector('.trgrid'); if (q) q.scrollTop = 0; }));
      chip('친구가 가진 것', !all, () => { all = false; }); chip('전부', all, () => { all = true; });
      M().GRADES.slice().reverse().forEach((x) => chip(x.name, g === x.id, () => { g = g === x.id ? '' : x.id; }, 'mg-' + x.id)); sWant.appendChild(ch);
      const ms = M().MONS.filter((m) => bag.has(m.id) < 0 && (!g || m.g === g)).map((m) => ({ m, h: holders(m.id) })).filter((x) => all || x.h.length).sort((a, b) => byGrade(a.m, b.m) || b.h.length - a.h.length), gr = el('div', 'trgrid');
      ms.forEach(({ m, h }) => { const on = want.some((w) => w.id === m.id), s = Math.max(1, ...h.map((f) => M().stageOf(m, f.bag.has(m.id)))); gr.appendChild(cell(m, s, h.length ? `친구 ${h.length}명` : '아무도 없음', on, '', () => { if (on) want = want.filter((w) => w.id !== m.id); else { if (want.length >= WANT_MAX) return toast(`${WANT_MAX}마리까지 고를 수 있어요`); want.push({ id: m.id, s: 1 }); } sfx('click'); drawWant(); foot(); })); });
      sWant.appendChild(ms.length ? gr : el('p', 'trhint', '이 조건의 몬스터가 없어요.'));
    });
    const drawTo = () => { clear(sTo); const r = el('div', 'trfr'); friends.forEach((f) => { const b = btn('trfr__b' + (to === f.u.uid ? ' on' : ''), null, () => { to = f.u.uid; want = []; if (give && f.bag.has(give) >= 0) give = ''; sfx('click'); drawTo(); drawGive(); drawWant(); foot(); }); if (avatarOf) b.appendChild(avatarOf(f.u)); b.appendChild(el('span', '', f.u.nickname || '친구')); r.appendChild(b); }); sTo.appendChild(friends.length ? r : el('p', 'trhint', '아직 몬스터를 가진 친구가 없어요.')); };
    const foot = () => { const old = mineOf(kind); goB.disabled = saving || !give || !want.length; hint.textContent = kind === 'd' && !to ? '친구를 골라 주세요' : !give ? '보낼 몬스터를 골라 주세요' : !want.length ? '구하는 몬스터를 골라 주세요' : old && old.st === 'o' && alive(old) ? `지금 있는 ${kind === 'b' ? '글' : '신청'}은 새 것으로 바뀌어요` : ''; hint.hidden = !hint.textContent; };
    async function save() {
      const m = M().monOf(give), f = friends.find((x) => x.u.uid === to);
      const d = { k: kind, u: uid(), m: give, x: bag.has(give), w: want.map((w) => `${w.id}:${minXp(M().monOf(w.id), w.s)}`), msg: msg.replace(/\s+/g, ' ').trim().slice(0, MSG_MAX), at: firebase.firestore.FieldValue.serverTimestamp(), st: 'o' };
      if (kind === 'd') { d.to = to; d.gx = f.bag.has(want[0].id); }
      const ref = posts().doc(kind === 'b' ? uid() : uid() + '_d');
      // 그사이 교환이 됐으면 덮어쓰지 않아요 (새 친구를 만나는 화면이 사라지지 않게)
      await db().runTransaction(async (t) => { const s = await t.get(ref); if (s.exists && s.data().st === 'y') throw Object.assign(new Error('방금 교환이 됐어요! 먼저 만나 보세요.'), { user: true, done: true }); t.set(ref, d); });
      ov.remove(); tab = 'm'; toast(kind === 'b' ? `${M().nameOf(m, M().stageOf(m, d.x))}을(를) 게시판에 올렸어요` : `${nickOf(to)}님에게 신청했어요`); load(true);
    }
    async function send() {
      if (saving || goB.disabled) return;
      const run = async () => { saving = true; foot(); try { await save(); } catch (e) { if (e.done) { ov.remove(); load(true); } saving = false; foot(); throw e; } };
      const m = M().monOf(give), f = friends.find((x) => x.u.uid === to), lowest = want.slice().sort((a, b) => gi(M().monOf(a.id)) - gi(M().monOf(b.id)))[0], lm = M().monOf(lowest.id);
      if (kind === 'd' || gi(lm) < gi(m)) {
        return confirmBox({ title: kind === 'd' ? '이렇게 신청할까요?' : '이렇게 올릴까요?', picks: [{ m, xp: bag.has(give) }], get: { m: lm, xp: kind === 'd' ? f.bag.has(lm.id) : minXp(lm, lowest.s) }, getSub: kind === 'd' ? '' : minTxt(lowest.s), label: kind === 'd' ? '신청하기' : '올리기',
          note: kind === 'd' ? '친구가 수락하면 바로 바뀌어요. 수락하기 전에는 언제든 취소할 수 있어요.' : '조건이 맞는 친구가 누르면 바로 바뀌어요. 그 전에는 언제든 글을 내릴 수 있어요.', run });
      }
      try { await run(); } catch (e) { toast(e.user ? e.message : '올리지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
    }
    if (sTo) drawTo(); drawGive(); drawWant(); foot(); document.body.appendChild(ov);
  }

  // ============ 열기 ============
  window.addEventListener('screenchange', () => { document.querySelectorAll('.trov, .trcp').forEach((x) => x.remove()); });
  window.addEventListener('cloud:ready', () => { if (document.querySelector('.screen--trade.active')) { if (!trading && !showing && !list.length) load(); } else setTimeout(peek, 3000); });
  if ($('tradeNew')) $('tradeNew').addEventListener('click', () => { if (!Object.keys(myBag().st.mons).length) return toast('아직 몬스터가 없어요. 알을 먼저 깨 보세요!'); compose('b'); });
  if ($('tradeKeeper') && M()) { const k = M().monOf('scorpion'); if (k) $('tradeKeeper').appendChild(M().sprite(k, 2, 1, 'idle')); }

  window.AppTrade = {
    open(opts) { avatarOf = (opts && opts.avatar) || avatarOf; if (C() && C().enabled && C().loaded) load(); else { state = C() && C().enabled ? (C().failed ? 'err' : 'load') : ''; draw(); } },
    badge, peek,
    ui: { frame, plate, arrows },   // 등급 틀 (경험치 옮기기 창 monster-xp.js 도 같이 써요)
    // 교환소에 내놓은 몬스터인지 (경험치가 바뀌면 교환이 멈추니 옮기기 전에 막아요)
    posted: (id) => !!(C() && C().uid) && list.some((p) => p.u === uid() && p.m === id && alive(p)),
    // '○○에게서 온 친구' 줄 (몬스터 관리 창·도감): 이름은 불러오는 대로 채워요
    fromLine(u, cls) { const e = el('p', cls || '', '친구에게서 온 친구'); const put = (l) => { const x = l.find((q) => q.uid === u); if (x && x.nickname) e.textContent = `🎁 ${x.nickname}에게서 온 친구`; }; if (users.length) put(users); else if (C() && C().enabled) C().loadAll().then(put, () => {}); return e; },
    _debug: { show, compose, load, set(us, ps) { users = us; list = ps; state = ''; draw(); } }
  };
})();
