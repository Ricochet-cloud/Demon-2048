// 둘이서 한 판 (12/24) — 친구와 한 보드를 번갈아 두며 같이 2048 을 만들어요
// - 따로 접속: 한 차례 TURN(30)수. PASS_MIN(10)수를 뒀으면 '넘기기'로 먼저 넘길 수 있어요
// - 둘 다 이 판을 보고 있으면(접속 신호): 한 수씩 번갈아 둬요. 한 명이 나가면 저절로 30수 방식으로 돌아가요
// - 약속 구석(k): 큰 숫자를 모을 구석에 깃발. 두 사람 판에 똑같이 보여요
// - 판 문서: game2048_coop/{id}
//   { a: 초대한 사람, b: 받은 사람, pl: [a, b], st: 'p' 초대 | 'a' 진행 | 'e' 끝 | 'x' 거절, k: 약속 구석(0 왼위·1 오른위·2 왼아래·3 오른아래), at: 초대한 시각(서버),
//     g: 보드 16칸(칸마다 log2 를 36진수 한 글자, 빈칸 '0'), r: 새 타일 순서를 정하는 수, s: 점수, mt: 최고 타일, n: 모두 둔 수, na·nb: 각자 둔 수,
//     t: 지금 차례 'a'|'b', l: 이번 차례에 남은 수, d: 마지막에 민 방향, by: 마지막에 둔 사람, ua·ub: 되돌리기 쓴 횟수, p: 되돌릴 판 { g, r, s, mt, x } 또는 null,
//     x: 하트·돌덩이·미션·필살기 게이지 (coop-rules.js 맨 위). 예전 판에는 없고, 다음 수부터 생겨요. 보드 g 에는 돌덩이 자리가 빈칸으로 적혀요
//     mk: 512 부터 처음 만든 기록 { '512': { by, at(ms) } }, v: 바뀔 때마다 1씩 커지는 번호, u: 판이 마지막으로 바뀐 시각(서버),
//     mg: 한마디 { by, x } 또는 null, pk: 콕 찌른 시각(서버) 또는 null, pb: 콕 찌른 사람 }
//   판(g·s·n…)은 자기 차례인 사람만 써요 (규칙). 다른 기기에서 먼저 바뀌었으면(v) 쓰기가 막히고, 최신 판을 다시 받아요
// - 접속 신호: game2048_coop_live/{판 id}_{a|b} { g, sd, u, w: 마지막 신호(나가면 null), e: 한마디 기호, en: 보낸 횟수 } — 각자 자기 것만 써요
// - 짝꿍 순위: game2048_coop_rank/{달}_{uid}_{uid} { k: 달, pl, s, mt, by, at } — 짝마다 그 달 최고 점수 하나 (시즌은 season.js, 매달 1일 오전 6시)
// - 보상은 각자 자기 앱이 받아요 (gold.js coopClaim·coopCrown). 규칙·이유는 docs/개발노트.md 4장
(() => {
  'use strict';

  // ============ 설정 ============
  const TURN = 30;                  // 따로 접속했을 때 한 차례 수
  const PASS_MIN = 10;              // 이만큼 두면 넘길 수 있어요
  const UNDO_MAX = 2;               // 판마다 각자 쓸 수 있는 되돌리기
  const MAX_OPEN = 3;               // 동시에 할 수 있는 판 (보낸 초대 포함)
  const REWARDS = { 512: 100, 1024: 200, 2048: 500, 4096: 1000 };   // 처음 만들면 둘 다 각자 받는 골드 (같은 짝은 숫자마다 한 주에 한 번)
  const SHARE_MIN = 0.3;            // 전체 수의 30% 이상 둔 사람만 받아요
  const CROWN_GOLD = 500;           // 월간 짝꿍 1위 (칭호 coop-best 와 함께)
  const DAY = 864e5;
  const TAKE_MS = DAY;              // 친구가 이만큼 안 두면 내가 이어서 둘 수 있어요
  const POKE_MS = DAY;              // 콕 찌르기 간격
  const DEAD_MS = 7 * DAY;          // 둘 다 이만큼 안 두면 그때 기록으로 끝나요. 초대도 이만큼 지나면 사라져요
  const CLAIM_MS = 28 * DAY;        // 보상을 받을 수 있는 기간
  const KEEP_MS = 30 * DAY;         // 끝난 판을 지우는 때
  const HERE_MS = 15e3, BEAT_MS = 6e3, SEND_GAP = 700;

  const COL = 'game2048_coop', LIVE = 'game2048_coop_live', RANK = 'game2048_coop_rank';
  const CUR_KEY = 'game2048.coopCur', SEEN_KEY = 'game2048.coopSeen';
  const CORNERS = ['왼쪽 위', '오른쪽 위', '왼쪽 아래', '오른쪽 아래'];
  const SAYS = { L: '◀ 이쪽!', U: '▲ 이쪽!', D: '▼ 이쪽!', R: '▶ 이쪽!', g: '잘했어!', s: '앗 미안' };
  const ARROW = { L: '◀', U: '▲', D: '▼', R: '▶' };
  const SWIPE_MIN = 24;

  const C = window.AppCloud, G = window.AppGold, SE = window.AppSeason;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const nf = (n) => Number(n || 0).toLocaleString('ko-KR');
  const sfx = (n, a) => { try { if (window.AppSound) window.AppSound.play(n, a); } catch (e) { /* 소리는 없어도 돼요 */ } };
  const db = () => firebase.firestore();
  const TS = () => firebase.firestore.FieldValue.serverTimestamp();
  const tms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);
  const on = () => !!(C && C.enabled && C.loaded && C.uid && window.firebase && firebase.firestore);
  const isOn = (name) => { const s = document.querySelector(`.screen[data-screen="${name}"]`); return !!s && s.classList.contains('active'); };
  const readJson = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
  const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 무시 */ } };
  const userErr = (m) => Object.assign(new Error(m), { user: true });
  const errText = (e) => (e && e.user ? e.message : /permission|insufficient/i.test(String(e && (e.code || e.message))) ? '저장이 막혔어요. 보안 규칙을 확인해 주세요.' : '하지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.');
  let toastT = 0;
  function toast(m) { const t = $('toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); }

  const RU = window.AppCoopRules;   // 판 계산·하트·돌덩이·미션·필살기 (coop-rules.js)
  const { enc, dec, spawn, ext, FULL } = RU;
  const canGo = (d) => RU.canMove(dec(d.g), ext(d).st);

  // ============ 목록 구독 ============
  let games = [], unsub = null, subUid = '', failed = false, ready = false;
  let users = [], avatar = null;
  const fire = () => window.dispatchEvent(new Event('coop:change'));
  const sideOf = (d) => (d.a === C.uid ? 'a' : 'b');
  const other = (sd) => (sd === 'a' ? 'b' : 'a');
  const mateOf = (d) => d[other(sideOf(d))];
  const userOf = (uid) => users.find((u) => u.uid === uid) || { uid, nickname: '친구', avatar: '', frame: '', photo: '' };
  const nameOf = (uid) => userOf(uid).nickname || '친구';
  const lastAt = (d) => tms(d.u) || Date.now();       // 방금 쓴 값은 서버 시각이 아직 비어 있어요
  const invAlive = (d) => d.st === 'p' && Date.now() - (tms(d.at) || Date.now()) < DEAD_MS;
  const isOpen = (d) => d.st === 'a' || invAlive(d);
  const incoming = () => games.filter((d) => invAlive(d) && d.b === C.uid);
  const outgoing = () => games.filter((d) => invAlive(d) && d.a === C.uid);
  const active = () => games.filter((d) => d.st === 'a').sort((x, y) => (y.t === sideOf(y)) - (x.t === sideOf(x)) || lastAt(y) - lastAt(x));
  const ended = () => games.filter((d) => d.st === 'e').sort((x, y) => lastAt(y) - lastAt(x));
  const todo = () => { const t = active().filter((d) => d.t === sideOf(d)).length, i = incoming().length, e = ended().filter((d) => Date.now() - lastAt(d) < DEAD_MS && !seen(d.id, 'e')).length; return { turn: t, invite: i, done: e, total: t + i + e }; };

  function listen() {
    if (!on()) { if (unsub) { unsub(); unsub = null; } subUid = ''; games = []; ready = false; return; }
    if (unsub && subUid === C.uid) return;
    if (unsub) unsub();
    subUid = C.uid; failed = false;
    C.loadAll().then((l) => { users = l; fire(); if (isOn('coop') && !making) drawLobby(); }).catch(() => {});   // 홈·게임 모드 줄에 친구 이름을 쓰려고
    unsub = db().collection(COL).where('pl', 'array-contains', C.uid).onSnapshot((qs) => {
      games = qs.docs.map((x) => Object.assign({ id: x.id }, x.data()));
      ready = true; failed = false;
      tidy(); claim(); fromServer(); fire();
      if (isOn('coop') && !making) drawLobby();
    }, (e) => { console.warn('둘이서 한 판 구독 실패', e); failed = true; unsub = null; subUid = ''; if (isOn('coop')) drawLobby(); });
  }
  window.addEventListener('cloud:ready', () => { listen(); crown().catch((e) => console.warn('짝꿍 1위 확인 실패', e)); });

  // 오래된 판 정리: 7일 동안 아무도 안 둔 판은 끝내고, 끝난 지 오래된 판·지난 초대는 지워요
  const tidied = new Set();
  function tidy() {
    games.forEach((d) => {
      if (tidied.has(d.id + d.st)) return;
      const ref = db().collection(COL).doc(d.id), quiet = (e) => console.warn('둘이서 한 판 정리 실패', e);
      const old = Date.now() - (d.st === 'p' ? tms(d.at) || Date.now() : lastAt(d));
      if (d.st === 'a' && old > DEAD_MS) { tidied.add(d.id + d.st); ref.update({ st: 'e' }).catch(quiet); }
      else if ((d.st === 'x' && (d.a === C.uid || old > KEEP_MS)) || (d.st === 'p' && old > DEAD_MS) || (d.st === 'e' && old > KEEP_MS)) {
        tidied.add(d.id + d.st);
        if (d.st === 'x' && d.a === C.uid) toast(`${nameOf(d.b)}님이 지금은 어렵대요`);   // 초대한 사람이 거절을 확인하고 지워요
        ref.delete().then(() => Promise.all(['a', 'b'].map((x) => liveRef(d.id, x).delete()))).catch(quiet);
      }
    });
  }

  // ============ 보상 ============
  // 그 숫자를 만든 날이 속한 주의 월요일 (weekly.js 처럼 월요일 오전 6시부터 한 주)
  function weekOf(ms) {
    const [y, m, d] = G.dayKey(new Date(ms)).split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d));
    t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7);
    return t.toISOString().slice(0, 10);
  }
  const shareOf = (d, sd) => (d.n ? (d['n' + sd] || 0) / d.n : 0);
  let claiming = false;
  async function claim() {
    if (claiming || !on()) return;
    const list = [];
    games.filter((d) => (d.st === 'a' || d.st === 'e') && shareOf(d, sideOf(d)) >= SHARE_MIN).forEach((d) => {
      Object.keys(REWARDS).forEach((v) => {
        const m = (d.mk || {})[v];
        if (m && m.at && Date.now() - m.at < CLAIM_MS) list.push({ who: mateOf(d), wk: weekOf(m.at), tile: +v, gold: REWARDS[v] });
      });
    });
    if (!list.some((x) => !G.coopHas(x))) return;
    claiming = true;
    try {
      const got = await G.coopClaim(list);
      if (got && got.gold) toast(`둘이서 한 판 보상! ${got.tiles.join('·')} 만들기 골드 ${nf(got.gold)}`);
    } catch (e) { console.warn('둘이서 한 판 보상 실패', e); }
    claiming = false;
  }

  // ============ 짝꿍 순위 ============
  let rank = { k: '', list: null, at: 0 };
  async function loadRank(force) {
    const k = SE.key();
    if (!force && rank.k === k && rank.list && Date.now() - rank.at < 60e3) return rank.list;
    const qs = await db().collection(RANK).where('k', '==', k).get();
    rank = { k, at: Date.now(), list: qs.docs.map((x) => Object.assign({ id: x.id }, x.data())).sort((x, y) => y.s - x.s) };
    return rank.list;
  }
  let rankAt = 0;
  async function putRank(d, now) {
    if (!d || !d.s || (!now && Date.now() - rankAt < 60e3)) return;
    rankAt = Date.now();
    const pl = [d.a, d.b].sort(), k = SE.key(), id = `${k}_${pl[0]}_${pl[1]}`, s = d.s, mt = d.mt;
    try {
      const ref = db().collection(RANK).doc(id), old = await ref.get();
      if (old.exists && old.data().s >= s) return;
      await ref.set({ k, pl, s, mt, by: C.uid, at: TS() });
      rank.at = 0;
    } catch (e) { console.warn('짝꿍 순위 저장 실패', e); }
  }
  // 지난달 1위 짝이면 골드와 칭호를 한 번 받아요 (공동 1위면 모두)
  async function crown() {
    if (!on()) return;
    const pk = SE.prevKey(SE.key()), chk = readJson('game2048.coopCrown', {});
    if (G.owns('cpw:' + pk) || (chk.k === pk && chk.u === C.uid)) return;
    const qs = await db().collection(RANK).where('k', '==', pk).get();
    const list = qs.docs.map((x) => x.data()), top = list.reduce((m, x) => Math.max(m, x.s), 0);
    if (top && list.some((x) => x.s === top && (x.pl || []).includes(C.uid))) {
      if (await G.coopCrown(pk, CROWN_GOLD)) toast(`💞 지난달 짝꿍 순위 1위! 골드 ${nf(CROWN_GOLD)}과 '환상의 짝꿍' 칭호를 받았어요`);
    }
    writeJson('game2048.coopCrown', { k: pk, u: C.uid });
  }

  // ============ 초대·수락 ============
  async function invite(uid, k, msg) {
    if (!on()) throw userErr('로그인 후에 쓸 수 있어요.');
    if (games.some((d) => isOpen(d) && mateOf(d) === uid)) throw userErr('이 친구와는 이미 하는 판이나 초대가 있어요.');
    if (active().length + outgoing().length >= MAX_OPEN) throw userErr(`동시에 ${MAX_OPEN}판까지만 할 수 있어요.`);
    let r = Math.floor(Math.random() * 4294967295), b = new Array(16).fill(0);
    for (let i = 0; i < 2; i++) { const x = spawn(b, r); b = x.b; r = x.r; }
    const x = String(msg || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    await db().collection(COL).add({
      a: C.uid, b: uid, pl: [C.uid, uid], st: 'p', k, at: TS(), g: enc(b), r, s: 0, mt: Math.max(...b), n: 0, na: 0, nb: 0,
      t: 'a', l: TURN, d: '', by: '', ua: 0, ub: 0, p: null, mk: {}, v: 0, u: TS(), mg: x ? { by: C.uid, x } : null, pk: null, pb: ''
    });
  }
  const accept = (d) => {
    if (active().length + outgoing().length >= MAX_OPEN) return Promise.reject(userErr(`동시에 ${MAX_OPEN}판까지만 할 수 있어요.`));
    return db().collection(COL).doc(d.id).update({ st: 'a', u: TS() });
  };
  const refuse = (d) => db().collection(COL).doc(d.id).update({ st: 'x' });
  const cancel = (d) => db().collection(COL).doc(d.id).delete();   // 내가 보낸 초대 거두기
  // 방금 찌른 때. 저장하는 동안에는 서버 시각(pk)이 비어 있어서, 이게 없으면 버튼이 다시 살아나 두 번 눌려요
  const poked = new Map();
  const canPoke = (d) => d.st === 'a' && d.t !== sideOf(d) && Date.now() - Math.max(tms(d.pk), poked.get(d.id) || 0) > POKE_MS;
  const canTake = (d) => d.st === 'a' && d.t !== sideOf(d) && Date.now() - lastAt(d) > TAKE_MS;
  async function poke(d) {
    const ref = db().collection(COL).doc(d.id);
    poked.set(d.id, Date.now());
    try { await ref.update({ pk: TS(), pb: C.uid }); } catch (e) {
      // 막혔으면 최신 판을 보고 이유를 가려요: 이미 찔러져 있으면 된 거예요 (연결이 끊겨 같은 저장이 두 번 간 때)
      const x = /permission|insufficient/i.test(String(e && (e.code || e.message))) ? await ref.get({ source: 'server' }).catch(() => null) : null, n = x && x.exists ? x.data() : null;
      if (n && n.pb === C.uid && Date.now() - tms(n.pk) < POKE_MS) return;
      poked.delete(d.id);
      if (n && (n.st !== 'a' || n.t === sideOf(n))) throw userErr(n.st === 'a' ? '벌써 내 차례가 됐어요!' : '이미 끝난 판이에요');
      throw e;
    }
  }

  // ============ 판 화면 ============
  let P = null;          // 지금 보는 판 { id, sd, d: 판 문서 내용(내가 방금 둔 것까지), dirty, sendT, mate: 친구 접속 신호 ... }
  let tiles = [], busy = false, pend = '';
  const mine = () => !!P && P.d.st === 'a' && P.d.t === P.sd;
  const mateHere = () => !!(P && P.mateAt && Date.now() - P.mateAt < HERE_MS);
  const used = () => TURN - P.d.l;

  function paint(t) {
    const T = window.AppThemes, v = t.v;
    t.el.dataset.v = v > 2048 ? 'big' : String(v);
    if (T && T.face) T.face(t.el.firstChild, v); else t.el.firstChild.textContent = v;
    t.el.classList.toggle('long', String(v).length >= 4);
    const img = T && T.imgOf ? T.imgOf(v) : '';
    t.el.classList.toggle('has-img', !!img);
    if (img) t.el.style.setProperty('--img', `url("${new URL(img, document.baseURI).href}")`); else t.el.style.removeProperty('--img');
  }
  const at = (e, i) => { e.style.setProperty('--r', i >> 2); e.style.setProperty('--c', i & 3); return e; };
  const place = (t) => { t.el.style.setProperty('--r', t.i >> 2); t.el.style.setProperty('--c', t.i & 3); };
  function addTile(v, i, cls) {
    const e = el('div', 'tile' + (cls ? ' ' + cls : '')); e.appendChild(el('span'));
    const t = { v, i, el: e }; paint(t); place(t); $('coTiles').appendChild(e); tiles.push(t);
  }
  function drawBoard() {
    busy = false; pend = '';
    $('coTiles').textContent = ''; tiles = [];
    dec(P.d.g).forEach((v, i) => { if (v) addTile(v, i); });
    drawExtra();
  }
  // 하트와 타르 방울(방해꾼, 규칙에서는 st). 하트는 타일에 붙어서 같이 움직이고, 타르 방울은 칸에 앉아 있어요
  function drawExtra() {
    const x = ext(P.d);
    tiles.forEach((t) => { const on = !!(x.h && x.h.includes(t.i)); t.el.classList.toggle('is-heart', on); t.el.classList.toggle('is-heart2', on && x.hs !== P.sd); });   // 친구 차례에 나온 하트는 파란색
    $('coTiles').querySelectorAll('.co-stone').forEach((e) => e.remove());
    Object.keys(x.st).forEach((i) => { const e = el('i', 'co-stone' + (x.st[i] < RU.STONE_HP ? ' co-stone--2' : '')); e.dataset.i = i; at(e, i); $('coTiles').appendChild(e); });
  }
  // 이 기기에서 처음 볼 때만 하는 설명
  function first(k, text) { const s = readJson('game2048.coopTips', {}); if (s[k]) return false; s[k] = 1; writeJson('game2048.coopTips', s); toast(text); return true; }
  function showEvents(ev, sd, was) {
    const x = ext(P.d);
    ev.hit.forEach((i) => { const e = $('coTiles').querySelector(`.co-stone[data-i="${i}"]`); if (e) e.classList.add('is-hit'); });
    // 실험실의 두 사람: 둔 사람이 붓고, 좋은 일이면 둘 다 만세, 타르 방울이 나오면 둔 사람이 그을려요
    const my = sd === P.sd;
    if (ev.heart || ev.done.length || Math.max(0, ...ev.made) >= 512) { pose(true, 'cheer', 1500); pose(false, 'cheer', 1500); } else if (ev.stone >= 0) pose(my, 'fail', 1700); else if (ev.made.length) pose(my, 'pour', 520);
    if (ev.heart) { burst(ev.at, was.hs !== P.sd ? 'heart2' : 'heart', `+${RU.P_HEART * ev.heart}`); news('heart', ev.heart === 2 ? '짝꿍 하트 콤보!' : '하트 콤보!', `+${RU.P_HEART * ev.heart}점`); }
    ev.broke.forEach((i) => burst(i, 'tar', `+${RU.P_STONE}`)); if (ev.broke.length) news('tar', '타르 방울이 도망갔어요!', `+${RU.P_STONE * ev.broke.length}점`);
    if (ev.done.length) { ev.done.forEach((m) => { P.hot[m.k] = Date.now(); }); drawInfo(); setTimeout(() => { if (P) drawInfo(); }, HOT_MS + 30); }
    if (ev.stone >= 0) { const e = $('coTiles').querySelector(`.co-stone[data-i="${ev.stone}"]`); if (e) e.classList.add('is-in'); news('tar', '타르 방울 등장!', '옆에서 두 번 합치면 도망가요'); }
    if (ev.heart || ev.broke.length || ev.done.length) sfx('bell');
    if (ev.newHeart) first('heart', '하트가 붙은 두 타일을 합치면 콤보예요. 친구 차례에 나온 파란 하트는 두 배!');
    if (was.e < FULL && x.e >= FULL) news('pow', '필살기 준비 끝!', '2와 4를 한 번에 치워요');
  }
  // 소식은 보드를 가리지 않게: 일이 난 칸에서 터지고(burst), 글은 점수 줄 자리에 잠깐 나와요(news). 여러 개면 차례로
  const HOT_MS = 1700, NEWS_MS = 1500;
  const pops = []; let popT = 0;
  function news(kind, text, sub) { pops.push([kind, text, sub]); if (!popT) nextNews(); }
  function nextNews() {
    const b = $('coNews'), q = pops.shift();
    if (!q || !P) { popT = 0; b.hidden = true; return; }
    b.dataset.k = q[0]; b.textContent = ''; b.append(el('i', 'co-ico co-ico--' + q[0]), el('b', '', q[1])); if (q[2]) b.append(el('small', '', q[2]));
    b.hidden = false; popT = setTimeout(nextNews, NEWS_MS);
  }
  const poseT = {};
  function pose(my, k, ms) {
    const e = $(my ? 'coMePl' : 'coMatePl'), id = e.id; e.dataset.pose = k; clearTimeout(poseT[id]);
    poseT[id] = setTimeout(() => { poseT[id] = 0; rest(); }, ms);
  }
  function rest() {   // 하던 동작이 끝나면 돌아갈 모습
    const k = !P ? '' : P.d.st === 'e' ? (P.d.mt >= 512 ? 'cheer' : 'fail') : $('coStuck').hidden ? '' : 'fail';
    ['coMePl', 'coMatePl'].forEach((id) => { if (!poseT[id]) $(id).dataset.pose = k; });
  }
  function burst(i, kind, text) {
    const b = at(el('div', 'co-burst co-burst--' + kind), i);
    for (let k = 0; k < 8; k++) { const e = el('i'), a = k * Math.PI / 4; e.style.setProperty('--x', `${Math.round(Math.cos(a) * 95)}%`); e.style.setProperty('--y', `${Math.round(Math.sin(a) * 95)}%`); b.append(e); }
    b.append(el('b', '', text)); $('coFx').append(b); setTimeout(() => b.remove(), 1000);
  }
  // 친구가 남긴 새 한마디: 처음 볼 때 프로필 줄 위에 크게 한 번 (보드는 안 가려요). 그다음에는 프로필 옆 말풍선으로 남아요
  function popMsg() {
    const g = P && P.d.mg;
    if (!g || !g.x || g.by === C.uid || P.d.st !== 'a') return;
    const s = readJson(SEEN_KEY, {}); if (s[P.id] && s[P.id].m === g.x) return;
    markSeen(P.id, 'm', g.x); bigMsg(g); sfx('bell');
  }
  function bigMsg(g) {
    const b = $('coSaid'), my = g.by === C.uid; b.textContent = ''; b.dataset.who = my ? 'me' : 'mate';
    const t = el('span', 'co-said__b'); t.append(el('small', '', my ? '내 한마디' : `${nameOf(g.by)}님의 한마디`), el('b', '', g.x)); b.append(t); b.hidden = false;
    clearTimeout(saidT); saidT = setTimeout(() => { b.hidden = true; }, 3600);
  }
  let saidT = 0;
  const animMs = () => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tms')) || 150) + 20;
  // 민 모습을 보여주고, 끝나면 새 타일. done 은 다 보여준 뒤에
  function animate(sl, sp, done) {
    const from = new Map(tiles.map((t) => [t.i, t])), dead = [], p = P;
    busy = true;
    sl.go.forEach((m) => { const t = from.get(m.from); if (!t) return; t.i = m.to; place(t); if (m.die) dead.push(t); });
    sfx('move');
    setTimeout(() => {
      if (P !== p) return;
      dead.forEach((t) => t.el.remove()); tiles = tiles.filter((t) => !dead.includes(t));
      const grown = tiles.filter((t) => sl.grown.includes(t.i));
      grown.forEach((t) => {
        t.v = sl.b[t.i]; paint(t);
        if (window.AppMotion && window.AppMotion.lite()) return;
        t.el.classList.add('is-pop'); setTimeout(() => t.el.classList.remove('is-pop'), 260);
        if (t.el.firstChild.animate) t.el.firstChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)', offset: 0.42 }, { transform: 'scale(1)' }], { duration: 200, easing: 'ease-out' });
      });
      if (grown.length) sfx('merge', grown.map((t) => t.v));
      if (sp.i >= 0) addTile(sp.b[sp.i], sp.i, 'is-new');
      busy = false;
      done();
    }, animMs());
  }

  // 한 수. 누가 다음에 둘지는 친구가 지금 같이 보고 있는지로 정해요
  function move(dir) {
    if (!P || $('coModal').classList.contains('show') || $('coSay').classList.contains('show')) return;
    if (P.d.st !== 'a') return;
    if (busy) { pend = dir; return; }
    if (!mine()) { toast(`지금은 ${nameOf(mateOf(P.d))}님 차례예요`); return; }
    const d = P.d, o = RU.step(d, dir, P.sd);
    if (!o) return;
    const top = Math.max(...o.ev.made, 0), made = [], mk = Object.assign({}, d.mk);
    for (let v = 512; v <= top; v *= 2) if (!mk[v]) { mk[v] = { by: P.sd, at: Date.now() }; made.push(v); }
    P.d = Object.assign({}, d, o.d, { l: Math.max(0, d.l - 1), mk });
    const stuck = !canGo(P.d);
    if (!stuck && (mateHere() || P.d.l <= 0)) flip();   // 같이 보고 있으면 한 수마다, 아니면 30수를 다 뒀을 때
    if (stuck && !undoLeft() && !RU.power(P.d)) P.d.st = 'e';
    changed(stuck || P.d.t !== P.sd || made.length > 0);
    animate(o.sl, o.sp, () => {
      drawExtra(); showEvents(o.ev, P.sd, ext(d));
      if (made.includes(2048)) result('win');
      else if (made.length) { toast(`${made[made.length - 1]} 완성! 둘이서 해냈어요`); sfx('bell'); }
      if (stuck) stuckNow();
      const q = pend; pend = '';
      if (q && mine() && !stuck) move(q);
    });
    drawInfo();
  }
  // 판은 그대로 두고 차례·끝만 바꿀 때: 번호를 올리고 덧붙임도 그 번호에 맞춰요
  const bump = (d, o) => Object.assign({}, d, { v: d.v + 1, x: Object.assign({}, ext(d), { v: d.v + 1 }) }, o);
  function flip() { P.d.t = other(P.d.t); P.d.l = TURN; }
  const undoLeft = () => UNDO_MAX - (P.d['u' + P.sd] || 0);
  const canUndo = () => mine() && !!P.d.p && P.d.by === P.sd && undoLeft() > 0;
  function undo() {
    if (!P || busy || !canUndo()) return;
    const d = P.d;
    const x = Object.assign({}, d.p.x || Object.assign({}, ext(d), { h: null, st: {} }), { v: d.v + 1 });   // 예전 앱이 둔 수면 자리가 있는 덧붙임은 비워요
    P.d = Object.assign({}, d, { g: d.p.g, r: d.p.r, s: d.p.s, mt: d.p.mt, x, p: null, n: d.n - 1, ['n' + P.sd]: d['n' + P.sd] - 1, l: Math.min(TURN, d.l + 1), ['u' + P.sd]: (d['u' + P.sd] || 0) + 1, d: '', v: d.v + 1 });
    sfx('undo'); $('coStuck').hidden = true;
    changed(true); drawBoard(); drawInfo();
  }
  function pass() {
    if (!mine() || busy || used() < PASS_MIN) return;
    P.d = bump(P.d); flip();
    changed(true); drawInfo();
    toast(`${nameOf(mateOf(P.d))}님에게 넘겼어요`);
  }
  async function take() {
    if (!P || !canTake(P.d)) return;
    P.d = bump(P.d, { t: P.sd, l: TURN });
    changed(true); drawInfo();
    if (!canGo(P.d)) stuckNow();
  }
  // 필살기 '작은 타일 정리': 2와 4를 모두 치워요. 수는 줄지 않고, 쓴 다음에는 그 앞으로 되돌릴 수 없어요
  function usePower() {
    if (!mine() || busy) return;
    const x = ext(P.d), o = RU.power(P.d);
    if (!o) { toast(x.e < FULL ? `합칠 때마다 게이지가 차요. 지금 ${Math.floor(x.e / FULL * 100)}%` : '지금은 치울 수 있는 2와 4가 없어요'); return; }
    P.d = Object.assign({}, P.d, o.d); $('coStuck').hidden = true;
    changed(true); drawInfo(); sweep(o.gone);
  }
  function sweep(gone) {   // 작은 타일이 반짝이며 사라져요
    const p = P; busy = true;
    tiles.filter((t) => gone.includes(t.i)).forEach((t) => { t.el.classList.add('is-gone'); burst(t.i, 'smoke', ''); });
    pose(true, 'pour', 420); pose(false, 'pour', 420);   // 둘이 같이 붓고 펑, 그리고 만세
    setTimeout(() => { if (P !== p) return; const b = $('coBoom'); b.hidden = false; pose(true, 'cheer', 1300); pose(false, 'cheer', 1300); setTimeout(() => { b.hidden = true; }, 800); }, 420);
    news('pow', '작은 타일 정리!'); sfx('win');
    setTimeout(() => { if (P === p) drawBoard(); }, 420);
  }
  // 더 못 움직여요: 되돌리기가 남았으면 쓸 기회를 주고, 아니면 결과
  function stuckNow() {
    setTimeout(rest, 0);
    if (P.d.st === 'e') { result('end'); return; }
    $('coUndo2').hidden = !canUndo(); $('coPow2').hidden = !RU.power(P.d);
    $('coStuck').hidden = false;
  }
  function finish() {
    if (!mine() || canGo(P.d)) return;
    P.d = bump(P.d, { st: 'e' });
    $('coStuck').hidden = true; changed(true); drawInfo(); result('end');
  }

  // ---------- 저장 ----------
  // 혼자 이어 둘 때는 0.7초에 한 번으로 묶고, 차례가 넘어가거나 끝나면 바로 보내요
  const FIELDS = ['g', 'r', 's', 'mt', 'n', 'na', 'nb', 't', 'l', 'd', 'by', 'ua', 'ub', 'p', 'mk', 'v', 'st', 'x'];
  function changed(now) {
    P.dirty = true;
    if (now) { clearTimeout(P.sendT); P.sendT = 0; send(); } else if (!P.sendT) P.sendT = setTimeout(() => { if (P) { P.sendT = 0; send(); } }, SEND_GAP);
  }
  function send() {
    if (!P || !P.dirty) return;
    const p = P, d = p.d, f = { u: TS() };
    FIELDS.forEach((k) => { f[k] = d[k]; });
    p.dirty = false;
    db().collection(COL).doc(p.id).update(f).then(() => putRank(d, d.st === 'e' || (d.t !== p.sd && !mateHere()))).catch(async (e) => {
      console.warn('둘이서 한 판 저장 실패', e);
      if (P !== p) return;
      if (/permission|insufficient/i.test(String(e && (e.code || e.message)))) {   // 다른 기기에서 먼저 뒀거나 친구가 이어 받았어요 → 최신 판으로
        try {
          const x = await db().collection(COL).doc(p.id).get();
          if (P !== p || !x.exists) return;
          p.d = Object.assign({ id: p.id }, x.data()); p.dirty = false; $('coStuck').hidden = true;
          drawBoard(); drawInfo(); toast('판이 다른 곳에서 바뀌어서 최신 판으로 맞췄어요');
        } catch (e2) { /* 다음 소식에 맞춰져요 */ }
      } else { p.dirty = true; toast('저장하지 못했어요. 인터넷 연결을 확인해 주세요'); }
    });
  }
  // 서버 소식: 더 새로운 판이면 받아들여요. 딱 한 수 차이면 그 수를 움직여서 보여줘요
  function fromServer() {
    if (!P) return;
    const d = games.find((x) => x.id === P.id);
    if (!d) { if (isOn('coopplay')) leaveTo('판이 사라졌어요'); return; }
    if (d.v <= P.d.v) {
      const keep = P.d;
      P.d = Object.assign({}, keep, { mg: d.mg, pk: d.pk, pb: d.pb, u: d.u }); popMsg();
      if (d.st === 'e' && keep.st === 'a' && !P.dirty) { P.d.st = 'e'; result('end'); }   // 7일이 지나 끝난 판
      drawInfo(); return;
    }
    const was = P.d; pops.length = 0; P.dirty = false; clearTimeout(P.sendT); P.sendT = 0; $('coStuck').hidden = true;
    P.d = d;
    const o = d.n === was.n + 1 && d.d && d.by !== P.sd && !busy ? RU.step(was, d.d, d.by) : null, swept = d.n === was.n && ext(d).pw > ext(was).pw ? RU.power(was) : null;
    const after = () => {
      if (d.mk && d.mk[2048] && !(was.mk || {})[2048]) result('win');
      else if (d.st === 'e' && was.st !== 'e') result('end');
    };
    if (o && o.d.g === d.g) { hint(`${nameOf(mateOf(d))} ${ARROW[d.d]}`, d.d); animate(o.sl, o.sp, () => { drawExtra(); showEvents(o.ev, d.by, ext(was)); after(); }); } else if (swept && swept.d.g === d.g && !busy) sweep(swept.gone); else { drawBoard(); after(); }
    drawInfo();
  }

  // ---------- 접속 신호 ----------
  const liveRef = (id, sd) => db().collection(LIVE).doc(id + '_' + sd);
  function enter() {
    const p = P, quiet = (e) => console.warn('접속 신호 실패', e);
    const beat = (first) => (first ? liveRef(p.id, p.sd).set({ g: p.id, sd: p.sd, u: C.uid, w: TS(), e: '', en: 0 }) : liveRef(p.id, p.sd).update({ w: TS() })).catch(quiet);
    beat(true);
    p.beat = setInterval(() => { if (!document.hidden) beat(); if (P === p) { drawInfo(); } }, BEAT_MS);
    p.bye = () => liveRef(p.id, p.sd).update({ w: null }).catch(quiet);
    let first = true, last = 0, en = -1;
    // 친구가 살아 있는지는 '신호가 바뀐 순간'을 내 시계로 재요 (두 폰 시계가 달라도 괜찮아요)
    p.off = liveRef(p.id, other(p.sd)).onSnapshot((x) => {
      if (P !== p) return;
      const o = x.exists ? x.data() : null, w = o ? tms(o.w) : 0, was = mateHere();
      if (!w) p.mateAt = 0;
      else if (w !== last) p.mateAt = first && Math.abs(Date.now() - w) > HERE_MS ? 0 : Date.now();
      last = w;
      if (o && en >= 0 && o.en > en && SAYS[o.e]) { hint(SAYS[o.e], ARROW[o.e] ? o.e : ''); sfx('click'); }
      en = o ? o.en || 0 : 0; first = false;
      if (!was && mateHere()) toast(`${nameOf(mateOf(p.d))}님이 들어왔어요! 한 수씩 번갈아 둬요`);
      drawInfo();
    }, quiet);
  }
  function say(sym) {
    if (!P || !mateHere() || Date.now() - (P.sayAt || 0) < 700) return;
    P.sayAt = Date.now(); P.says = (P.says || 0) + 1;
    liveRef(P.id, P.sd).update({ e: sym, en: P.says, w: TS() }).catch(() => {});
    sfx('click'); hint(SAYS[sym], ARROW[sym] ? sym : '', true);
  }
  function close() {
    if (!P) return;
    const p = P;
    clearTimeout(p.sendT); send(); if (p.d.by === p.sd) putRank(p.d, true);
    clearInterval(p.beat); if (p.off) p.off(); if (p.bye) p.bye();
    clearTimeout(hintT); $('coHint').hidden = true; $('coBoard').dataset.push = '';
    clearTimeout(popT); popT = 0; pops.length = 0; $('coNews').hidden = true; $('coBoom').hidden = true; ['coMePl', 'coMatePl'].forEach((id) => { clearTimeout(poseT[id]); poseT[id] = 0; $(id).dataset.pose = ''; }); $('coFx').textContent = ''; clearTimeout(saidT); $('coSaid').hidden = true;
    P = null; busy = false; $('coModal').classList.remove('show'); $('coSay').classList.remove('show');
  }
  document.addEventListener('visibilitychange', () => {
    if (!P || !P.bye) return;
    if (document.hidden) { clearTimeout(P.sendT); P.sendT = 0; send(); P.bye(); } else liveRef(P.id, P.sd).update({ w: TS() }).catch(() => {});
  });

  // ---------- 판 화면 그리기 ----------
  let hintT = 0;
  function hint(text, dir, me) {   // 보드 테두리에 걸치는 짧은 말풍선 (친구가 민 방향·이쪽!·잘했어)
    const h = $('coHint'); h.textContent = text; h.className = 'co-hint' + (me ? ' co-hint--me' : ''); h.dataset.d = dir || ''; $('coBoard').dataset.push = dir ? dir + (me ? '1' : '2') : ''; h.hidden = false;
    clearTimeout(hintT); hintT = setTimeout(() => { h.hidden = true; $('coBoard').dataset.push = ''; }, 1300);
  }
  function face(uid, cls) {
    const b = el('span', 'co-av ' + cls), u = userOf(uid);
    if (avatar) b.appendChild(avatar(u));
    return b;
  }
  const agoText = (ms) => { const m = Math.max(0, Math.floor(ms / 60e3)); return m < 1 ? '방금' : m < 60 ? `${m}분째` : m < 1440 ? `${Math.floor(m / 60)}시간째` : `${Math.floor(m / 1440)}일째`; };
  function drawInfo() {
    if (!P) return;
    const d = P.d, me = mine(), here = mateHere(), nm = nameOf(mateOf(d)), live = here && d.st === 'a';
    const sc = $('screen-coopplay'); sc.dataset.turn = d.st !== 'a' ? '' : me ? 'me' : 'mate'; sc.dataset.live = live ? '1' : '';
    $('coMeName').textContent = C.nickname || '나'; $('coMateName').textContent = nm;
    $('coMeSt').textContent = d.st !== 'a' ? '끝난 판' : me ? '내 차례' : live ? '기다리는 중' : '다음 차례';
    $('coMateSt').textContent = d.st !== 'a' ? '끝난 판' : me ? (live ? '접속 중' : '다음 차례') : live ? '두는 중…' : `차례 · ${agoText(Date.now() - lastAt(d))}`;
    $('coLeftR').textContent = d.st !== 'a' ? '끝난 판' : live ? '한 수씩' : me ? `${d.l} / ${TURN}` : '친구 차례';
    $('coLeftL').textContent = live ? '● 접속 중' : me ? '남은 수' : '';
    $('coBar').hidden = live || !me; $('coBarI').style.width = `${d.l / TURN * 100}%`;
    $('coScore').textContent = nf(d.s);
    const goal = Object.keys(REWARDS).map(Number).find((v) => !(d.mk || {})[v]) || Math.max(8192, d.mt * 2);
    $('coGoal').textContent = goal;
    $('coFlag').dataset.k = d.k; $('coFlag').textContent = '⚑ 약속 구석';
    // 아래 버튼
    $('coSolo').hidden = live || d.st !== 'a' || !me; $('coLive').hidden = !live; $('coWait').hidden = live || me || d.st !== 'a';
    $('coUndo').textContent = `되돌리기 ${undoLeft()}`; $('coUndo').disabled = !canUndo();
    $('coPass').disabled = used() < PASS_MIN;
    $('coTake').hidden = !canTake(d); $('coPoke').disabled = !canPoke(d); $('coPoke').textContent = canPoke(d) ? '콕 찌르기' : '오늘은 찔렀어요';
    const mg = d.mg && d.mg.x && d.st === 'a' ? d.mg : null, x = ext(d);
    [['coMePl', true], ['coMatePl', false]].forEach(([id, my]) => { const has = !!mg && (mg.by === C.uid) === my, q = $(id).querySelector('q'); $(id).classList.toggle('has-msg', has); q.hidden = !has; q.textContent = has ? mg.x : ''; });
    const box = $('coMis'); box.textContent = '';
    x.ms.forEach((m) => {
      const M = RU.MISSION[m.k], hot = Date.now() - (P.hot[m.k] || 0), b = el('button', (m.z ? 'is-done' : '') + (hot < HOT_MS ? ' is-hot' : '')); b.type = 'button';
      if (hot < HOT_MS) b.style.setProperty('--dl', `${-hot}ms`);   // 다시 그려도 반짝임이 처음부터 돌지 않게
      const i = el('i', 'co-mis__bar'), n = el('b', '', m.z ? (hot < HOT_MS ? `+${RU.P_MISSION}` : '성공!') : String(m.s)); i.style.width = `${m.s / m.c * 100}%`;
      if (!m.z) n.append(el('span', '', `/${m.c}`));
      b.append(el('i', 'co-mis__ic co-mis__ic--' + m.k), n, el('small', '', M.name(m)), i);
      b.addEventListener('click', () => toast(`${M.how(m)} (+${RU.P_MISSION}점)`)); box.append(b);
    });
    const pw = $('coPow'), pct = Math.floor(x.e / FULL * 100); pw.style.setProperty('--g', pct + '%'); pw.classList.toggle('is-full', x.e >= FULL); pw.hidden = d.st !== 'a';
    $('coPowT').textContent = x.e >= FULL ? '필살기!' : `필살기 ${pct}%`; pw.setAttribute('aria-label', x.e >= FULL ? '필살기 쓰기, 2와 4 정리' : `필살기 게이지 ${pct}%`);
    $('coTip').textContent = d.st !== 'a' ? '' : live ? '한 명이 나가면 저절로 30수씩 두는 방식으로 돌아가요.'
      : me ? (used() < PASS_MIN ? `${PASS_MIN}수부터 넘길 수 있어요. (앞으로 ${PASS_MIN - used()}수)` : `지금 넘기면 ${nm}님이 ${TURN}수를 둬요.`)
        : canTake(d) ? '하루가 지나서 내가 이어서 둘 수 있어요.' : '하루가 지나도 안 두면 내가 이어서 둘 수 있어요.';
    rest(); fit();
  }
  // 보드 말고 다른 것들의 높이를 재서, 한 화면에 다 들어가는 가장 큰 보드로 맞춰요 (게임 화면은 스크롤이 잠겨 있어요)
  function fit() {
    const app = $('coBoard').parentNode, b = $('coBoard');
    if (!isOn('coopplay')) return;
    const st = getComputedStyle(app), rest = app.getBoundingClientRect().height - b.getBoundingClientRect().height, top = app.getBoundingClientRect().top + window.scrollY;
    const room = document.documentElement.clientHeight - parseFloat(getComputedStyle(document.body).paddingBottom || 0) - top - rest, wide = app.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
    b.style.maxWidth = `${Math.max(200, Math.floor(Math.min(room, wide)))}px`;
  }
  window.addEventListener('resize', () => { if (P) fit(); });
  function seen(id, k) { const s = readJson(SEEN_KEY, {}); return !!(s[id] && s[id][k]); }
  function markSeen(id, k, val) {
    const s = readJson(SEEN_KEY, {}), live = new Set(games.map((d) => d.id));
    Object.keys(s).forEach((x) => { if (!live.has(x)) delete s[x]; });
    s[id] = Object.assign({}, s[id], { [k]: val || 1 }); writeJson(SEEN_KEY, s);
  }
  // 결과 창: 'win' 2048 달성 / 'end' 끝난 판
  function result(kind) {
    const d = P.d, nm = nameOf(mateOf(d)), sd = P.sd, os = other(sd), mk = d.mk || {}, win = kind === 'win';
    markSeen(P.id, win ? 'w' : 'e');
    const box = $('coResult'); box.textContent = '';
    const head = el('div', 'co-card co-end'), row = el('div', 'co-end__row');
    const who = (uid, my) => { const w = el('div', 'co-end__p ' + (my ? 'co-a1' : 'co-a2')); w.dataset.pose = win || d.mt >= 512 ? 'cheer' : 'fail'; w.append(el('i', 'co-man co-man--' + (my ? 'me' : 'mate')), face(uid, my ? 'co-a1' : 'co-a2')); return w; };
    row.append(who(C.uid, true), el('div', 'co-end__tile', win ? 2048 : d.mt), who(mateOf(d), false));
    const days = Math.max(1, Math.ceil((Date.now() - (tms(d.at) || Date.now())) / DAY));
    head.append(row, el('h2', '', win ? '둘이서 해냈다!' : '여기까지!'), el('p', '', `${days}일 동안 ${nf(d.n)}수를 함께 뒀어요 · ${nf(d.s)}점`));
    const c2 = el('div', 'co-card'); c2.append(el('h3', '', '누가 얼마나 뒀나'));
    const m = d['n' + sd] || 0, o = d['n' + os] || 0, bar = el('div', 'co-share'), pct = m + o ? m / (m + o) * 100 : 50;
    const i1 = el('i', 'co-b1', `나 ${nf(m)}수`), i2 = el('i', 'co-b2', `${nm} ${nf(o)}수`);
    i1.style.width = `${Math.max(24, Math.min(76, pct))}%`; bar.append(i1, i2); c2.append(bar);
    const line = (k, v) => { const r = el('div', 'co-line'); r.append(el('span', '', k), el('b', '', v)); return r; };
    Object.keys(mk).map(Number).sort((x, y) => y - x).slice(0, 3).forEach((v) => c2.append(line(`${v} 만든 사람`, mk[v].by === sd ? '나' : nm)));
    const x = ext(d), mis = x.ml * 3 + x.ms.filter((q) => q.z).length;
    [['하트 콤보', x.hc], ['끝낸 미션', mis], ['쓴 필살기', x.pw]].forEach(([k, v]) => { if (v) c2.append(line(k, `${v}번`)); });
    const c3 = el('div', 'co-card'); c3.append(el('h3', '', '둘 다 받는 보상'));
    const got = Object.keys(REWARDS).filter((v) => mk[v]);
    if (!got.length) c3.append(el('p', 'co-note', '512를 만들면 둘 다 골드를 받아요. 다음엔 꼭!'));
    got.forEach((v) => c3.append(line(`${v} 만들기`, `골드 ${nf(REWARDS[v])}`)));
    if (got.length && shareOf(d, sd) < SHARE_MIN) c3.append(el('p', 'co-note', `전체 수의 30%를 둬야 받아요. 지금은 ${Math.floor(shareOf(d, sd) * 100)}%예요.`));
    else if (got.length) c3.append(el('p', 'co-note', '같은 짝은 숫자마다 한 주에 한 번 받아요.'));
    const b = el('button', 'co-big', win && d.st === 'a' ? '계속해서 4096 도전' : '확인'); b.type = 'button';
    b.addEventListener('click', () => { $('coModal').classList.remove('show'); if (P && P.d.st === 'e') backBtn(); });
    box.append(head, c2, c3, b);
    $('coModal').classList.add('show'); $('coModal').scrollTop = 0;
    sfx(win ? 'win' : 'over'); claim();
  }
  const backBtn = () => { const b = document.querySelector('#screen-coopplay [data-back]'); if (b) b.click(); };
  function leaveTo(msg) { close(); toast(msg); backBtn(); }

  async function openPlay() {
    const id = readJson(CUR_KEY, '');
    listen();
    if (!P || P.id !== id) {
      close();
      const d = games.find((x) => x.id === id && (x.st === 'a' || x.st === 'e'));
      if (!d) { if (ready) location.replace('#coop'); else $('coLeftR').textContent = '불러오는 중…'; return; }   // 앱이 막 켜졌으면 목록이 온 뒤에 다시 와요 (아래 coop:change)
      P = { id, sd: sideOf(d), d, dirty: false, sendT: 0, mateAt: 0, hot: {} };
      $('coStuck').hidden = true;
      drawBoard(); if (d.st === 'a') enter();
      if (d.st === 'e') result('end');
      else if ((d.mk || {})[2048] && !seen(id, 'w')) result('win');
      else if (mine() && !canGo(d)) stuckNow();
    }
    [['coMeAv', C.uid], ['coMateAv', mateOf(P.d)]].forEach(([x, u]) => { $(x).textContent = ''; if (avatar) $(x).appendChild(avatar(userOf(u))); });
    drawInfo(); popMsg();
  }
  window.addEventListener('coop:change', () => { if (!P && isOn('coopplay')) openPlay(); });

  // ============ 첫 화면 ============
  let making = null;   // 새 판 만들기 { uid, k }
  const btn = (text, cls, fn) => { const b = el('button', 'co-btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; b.addEventListener('click', async () => { b.disabled = true; try { await fn(); } catch (e) { console.warn('둘이서 한 판', e); toast(errText(e)); b.disabled = false; } }); return b; };
  // 나는 늘 앞에 코랄, 친구는 하늘. 내가 없는 짝(순위)은 둘 다 같은 색
  function pair(a, b) { const p = el('span', 'co-pair'), my = a === C.uid; p.append(face(a, my ? 'co-a1' : 'co-a3'), face(b, my ? 'co-a2' : 'co-a3')); return p; }
  function rowOf(pic, title, sub, act) {
    const r = el('div', 'co-row'), t = el('p', '', title); t.append(el('small', '', sub));
    r.append(pic, t, ...[].concat(act || [])); return r;
  }
  function openGame(d) { writeJson(CUR_KEY, d.id); if (go) go('coopplay'); }
  let go = null;
  // 지금 보드를 그대로 줄인 그림. 하트와 타르 방울도 보여요
  function miniBoard(d) {
    const b = el('div', 'board co-mini'), n = el('div', 'board__inner'), cs = el('div', 'board__cells'), ts = el('div', 'board__tiles'), x = ext(d);
    for (let i = 0; i < 16; i++) cs.append(el('div', 'cell'));
    dec(d.g).forEach((v, i) => { if (!v) return; const t = { v, i, el: el('div', 'tile' + (x.h && x.h.includes(i) ? ' is-heart' : '')) }; t.el.append(el('span')); paint(t); place(t); ts.append(t.el); });
    Object.keys(x.st).forEach((i) => ts.append(at(el('i', 'co-stone'), i)));
    n.append(cs, ts); b.append(n); return b;
  }
  // 같이 하는 판 한 장. 내 차례면 크게 빛나요
  function gameCard(d) {
    const my = d.t === sideOf(d), nm = nameOf(mateOf(d)), c = el('div', 'co-game' + (my ? ' is-my' : '')), t = el('div', 'co-game__t');
    const nudged = my && d.pb && d.pb !== C.uid && tms(d.pk) > lastAt(d), take = !my && canTake(d);
    const h = el('div', 'co-game__h'), who = el('b', '', `${nm}님과`); h.append(pair(C.uid, mateOf(d)), who);
    t.append(h, el('p', 'co-game__s', my ? (nudged ? `콕! ${nm}님이 기다려요` : '내 차례예요!') : take ? '내가 이어서 둘 수 있어요' : `${nm} 차례 · ${agoText(Date.now() - lastAt(d))}`), el('p', 'co-game__n', `${d.mt}까지 만듦 · ${nf(d.s)}점`));
    if (d.mg && d.mg.x && d.mg.by !== C.uid) t.append(el('span', 'co-quote', d.mg.x));   // 친구가 남긴 한마디
    const bs = el('div', 'co-game__b');
    if (my || take) bs.append(btn(my ? '두러 가기' : '이어서 두기', '', () => openGame(d)));
    else { if (canPoke(d)) bs.append(btn('콕 찌르기', 'co-btn--sub', async () => { await poke(d); toast(`${nm}님을 콕 찔렀어요`); })); bs.append(btn('보기', 'co-btn--sub', () => openGame(d))); }
    const m = miniBoard(d); m.addEventListener('click', () => openGame(d)); c.append(m, t, bs); return c;
  }
  // 설명과 보상은 '?' 안에
  function openHow() {
    const s = readJson('game2048.coopTips', {}); s.how = 1; writeJson('game2048.coopTips', s);
    const box = $('coHowIn'); box.textContent = '';
    const q = el('div', 'co-card'); q.append(el('h3', '', '이렇게 해요'));
    [['pair', '한 보드를 같이', `따로 접속하면 ${TURN}수씩, 같이 보고 있으면 한 수씩 번갈아 둬요.`], ['heart', '하트 타일', '하트가 붙은 두 타일을 합치면 점수와 필살기 게이지를 받아요. 친구 차례에 나온 파란 하트는 두 배예요.'], ['mis', '둘만의 미션', '세 개씩 나와요. 다 하면 새 미션이 나와요. 미션 칸을 누르면 하는 법이 보여요.'],
      ['pow', '필살기', '합칠 때마다 게이지가 차고, 친구에 이어서 합치면 두 배로 차요. 다 차면 두 플라스크를 섞어서 펑! 2와 4를 한 번에 치워요.'], ['tar', '타르 방울', '256부터 새 숫자를 만들면 나타나 칸을 막아요. 바로 옆에서 두 번 합치면 도망가요.']].forEach(([k, t, x]) => q.append(rowOf(el('i', 'co-ico co-ico--' + k), t, x)));
    const w = el('div', 'co-card'); w.append(el('h3', '', '같이 만들면 둘 다 받아요'));
    Object.keys(REWARDS).forEach((v) => { const l = el('div', 'co-line'); l.append(el('span', '', `${v} 만들기`), el('b', '', `골드 ${nf(REWARDS[v])}`)); w.append(l); });
    w.append(el('p', 'co-note', '같은 짝은 숫자마다 한 주에 한 번, 전체 수의 30% 이상을 둔 사람만 받아요. 개인 최고 점수와 랭크에는 들어가지 않아요.'));
    const b = el('button', 'co-big', '알겠어요'); b.type = 'button'; b.addEventListener('click', () => { $('coHow').classList.remove('show'); drawLobby(); });
    box.append(q, w, b); $('coHow').classList.add('show'); $('coHow').scrollTop = 0;
  }
  function drawLobby() {
    const box = $('coLobby'); if (!box) return;
    if (making) { drawNew(box); return; }
    box.textContent = '';
    if (failed || !on()) { const c = el('div', 'co-card'); c.append(el('h3', '', '둘이서 한 판'), el('p', 'co-note', failed ? '판을 불러오지 못했어요. 보안 규칙이나 인터넷 연결을 확인해 주세요.' : '로그인 후에 쓸 수 있어요.')); box.append(c); return; }
    const act = active(), out = outgoing(), inc = incoming();
    const st = el('div', 'co-stage'); st.append(el('i', 'co-man co-man--me'), el('i', 'co-stage__mix'), el('i', 'co-man co-man--mate')); box.append(st);
    if (inc.length) {
      const c = el('div', 'co-card'); c.append(el('h3', 'co-box', '받은 초대'));
      inc.forEach((d) => c.append(rowOf(face(d.a, 'co-a2'), nameOf(d.a), d.mg && d.mg.x ? `"${d.mg.x}"` : `약속 구석 · ${CORNERS[d.k] || ''}`, [btn('거절', 'co-btn--sub', () => refuse(d)), btn('같이 하기', 'co-btn--c2', async () => { await accept(d); toast(`${nameOf(d.a)}님과 시작! ${nameOf(d.a)}님이 먼저 둬요`); })])));
      box.append(c);
    }
    const c = el('div', 'co-card'), h = el('h3', '', '같이 하는 판'), hb = el('button', 'co-q' + (readJson('game2048.coopTips', {}).how ? '' : ' is-new'), '? 하는 법'); hb.type = 'button'; hb.addEventListener('click', openHow);
    h.append(el('small', '', `${act.length + out.length} / ${MAX_OPEN}`), hb); c.append(h);
    act.slice().sort((x, y) => (y.t === sideOf(y)) - (x.t === sideOf(x))).forEach((d) => c.append(gameCard(d)));
    out.forEach((d) => c.append(rowOf(pair(C.uid, d.b), `${nameOf(d.b)}님과`, '초대를 받아 주길 기다려요', btn('취소', 'co-btn--sub', () => cancel(d)))));
    if (!act.length && !out.length) c.append(el('p', 'co-note', ready ? '친구와 한 보드를 번갈아 두며 같이 2048을 만들어요. 따로 접속하면 30수씩, 같이 접속하면 한 수씩 둬요.' : '불러오는 중…'));
    box.append(c);
    const nb = el('button', 'co-big', '+ 친구 불러서 새 판'); nb.type = 'button'; nb.disabled = act.length + out.length >= MAX_OPEN;
    nb.addEventListener('click', () => { making = { uid: '', k: 2, msg: '' }; drawLobby(); window.scrollTo(0, 0); }); box.append(nb);
    const r = el('div', 'co-card'), rh = el('h3', '', `${SE.monthNo(SE.key())}월 짝꿍 순위`); rh.append(el('small', '', SE.leftText())); r.append(rh);
    const list = rank.k === SE.key() ? rank.list : null;
    if (!list || !list.length) r.append(el('p', 'co-note', list ? '아직 기록이 없어요. 첫 짝꿍이 되어 보세요!' : '불러오는 중…'));
    (list || []).slice(0, 10).forEach((x, i) => {
      const [p1, p2] = x.pl[1] === C.uid ? [x.pl[1], x.pl[0]] : x.pl;   // 저장은 계정 번호 순서라서, 내가 있으면 나를 앞으로
      const q = rowOf(pair(p1, p2), `${nameOf(p1)} · ${nameOf(p2)}`, `${x.mt}까지 만듦`, el('b', 'co-row__s', nf(x.s)));
      q.prepend(el('b', 'co-row__n', i + 1)); if (x.pl.includes(C.uid)) q.classList.add('co-row--me'); r.append(q);
    });
    r.append(el('p', 'co-note', `한 달이 끝나면 1위 짝은 둘 다 골드 ${nf(CROWN_GOLD)}과 '환상의 짝꿍' 칭호를 받아요.`));
    box.append(r);
    const done = ended().slice(0, 3), fresh = done.some((d) => !seen(d.id, 'e'));
    if (done.length) {
      const e = el('div', 'co-card'); e.append(el('h3', '', '끝난 판'));
      done.forEach((d) => e.append(rowOf(pair(C.uid, mateOf(d)), `${nameOf(mateOf(d))}님과`, `${d.mt}까지 · ${nf(d.s)}점`, btn('결과', seen(d.id, 'e') ? 'co-btn--sub' : '', () => openGame(d)))));
      if (fresh) box.insertBefore(e, r); else box.append(e);   // 아직 안 본 결과가 있으면 순위보다 먼저
    }
  }
  function drawNew(box) {
    const old = $('coNewMsg'); if (old) making.msg = old.value;
    box.textContent = '';
    const c1 = el('div', 'co-card'); c1.append(el('h3', '', '1. 누구랑 할까요?'));
    const grid = el('div', 'co-pick'), busyWith = new Set(games.filter(isOpen).map(mateOf));
    users.filter((u) => u.uid !== C.uid && u.nickname).forEach((u) => {
      const b = el('button', making.uid === u.uid ? 'on' : ''); b.type = 'button'; b.disabled = busyWith.has(u.uid);
      b.append(face(u.uid, 'co-a0'), el('span', '', u.nickname)); if (b.disabled) b.append(el('small', '', '하는 중'));
      b.addEventListener('click', () => { making.uid = u.uid; sfx('click'); drawLobby(); }); grid.append(b);
    });
    c1.append(grid);
    const c2 = el('div', 'co-card'); c2.append(el('h3', '', '2. 큰 숫자를 모을 약속 구석'));
    const w = el('div', 'co-corner'), g = el('div', 'co-corner__g');
    for (let i = 0; i < 16; i++) {
      const k = [0, 3, 12, 15].indexOf(i);
      if (k < 0) { g.append(el('i')); continue; }
      const b = el('button', making.k === k ? 'on' : '', making.k === k ? '⚑' : ''); b.type = 'button'; b.setAttribute('aria-label', CORNERS[k]);
      b.addEventListener('click', () => { making.k = k; sfx('click'); drawLobby(); }); g.append(b);
    }
    w.append(g, el('p', '', `${CORNERS[making.k]}에 깃발을 꽂아요. 친구 판에도 똑같이 보여서, 서로 다른 쪽으로 밀다 망치는 일을 막아 줘요.`)); c2.append(w);
    const c3 = el('div', 'co-card'); c3.append(el('h3', '', '3. 한마디'));
    const inp = el('input', 'co-input'); inp.id = 'coNewMsg'; inp.maxLength = 30; inp.placeholder = '같이 2048 만들자!'; inp.value = making.msg; c3.append(inp);
    const b = el('button', 'co-big', '초대 보내기'); b.type = 'button'; b.disabled = !making.uid;
    b.addEventListener('click', async () => {
      b.disabled = true;
      try { const u = making.uid; await invite(u, making.k, inp.value); making = null; toast(`${nameOf(u)}님에게 초대를 보냈어요`); drawLobby(); }
      catch (e) { console.warn('초대 실패', e); toast(errText(e)); b.disabled = false; }
    });
    const no = el('button', 'co-btn co-btn--sub co-btn--wide', '그만두기'); no.type = 'button'; no.addEventListener('click', () => { making = null; drawLobby(); });
    box.append(c1, c2, c3, b, el('p', 'co-tip', `친구가 받으면 내가 먼저 ${TURN}수를 둬요.`), no);
  }

  // app.js 가 화면을 열 때 불러요. o = { avatar(u): 프로필 사진 요소, go(화면 이름) }
  async function open(name, o) {
    avatar = o.avatar; go = o.go;
    listen();
    if (name === 'coop') drawLobby(); else if (users.length) openPlay();
    try { users = await C.loadAll(); } catch (e) { /* 이름이 '친구'로 보일 뿐이에요 */ }
    if (name === 'coop' && isOn('coop')) { drawLobby(); try { await loadRank(true); } catch (e) { console.warn('짝꿍 순위 읽기 실패', e); rank = { k: SE.key(), at: 0, list: [] }; } if (isOn('coop')) drawLobby(); }
    if (name === 'coopplay' && isOn('coopplay')) openPlay();
  }
  window.addEventListener('screenchange', (e) => { if (e.detail !== 'coopplay') close(); if (e.detail !== 'coop') { making = null; $('coHow').classList.remove('show'); } });

  // ============ 손짓·버튼 ============
  (() => {
    for (let i = 0; i < 16; i++) $('coCells').appendChild(el('div', 'cell'));
    const board = $('coBoard'); let sx = 0, sy = 0, tr = false;
    board.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; tr = true; });
    board.addEventListener('pointercancel', () => { tr = false; });
    board.addEventListener('pointerup', (e) => {
      if (!tr) return; tr = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
      move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'));
    });
    window.addEventListener('keydown', (e) => {
      if (!isOn('coopplay') || $('coSay').classList.contains('show')) return;
      const d = { ArrowLeft: 'L', ArrowUp: 'U', ArrowRight: 'R', ArrowDown: 'D', a: 'L', w: 'U', d: 'R', s: 'D' }[e.key];
      if (d) { e.preventDefault(); move(d); }
    });
    document.addEventListener('touchmove', (e) => { if (isOn('coopplay') && e.cancelable && !(e.target.closest && e.target.closest('#coModal'))) e.preventDefault(); }, { passive: false });
    window.addEventListener('themechange', () => tiles.forEach(paint));
    $('coUndo').addEventListener('click', undo); $('coUndo2').addEventListener('click', undo);
    $('coPow').addEventListener('click', usePower); $('coPow2').addEventListener('click', usePower); $('coSaid').addEventListener('click', () => { $('coSaid').hidden = true; });
    ['coMePl', 'coMatePl'].forEach((id) => $(id).addEventListener('click', () => { if (P && P.d.mg && P.d.mg.x && $(id).classList.contains('has-msg')) bigMsg(P.d.mg); }));   // 말풍선이 길어 잘렸으면 눌러서 크게
    $('coHow').addEventListener('click', (e) => { if (e.target === $('coHow')) $('coHow').classList.remove('show'); });
    $('coPass').addEventListener('click', pass); $('coTake').addEventListener('click', take); $('coEnd').addEventListener('click', finish);
    $('coPoke').addEventListener('click', async () => { if (!P || !canPoke(P.d)) return; const d = P.d, go = poke(d); drawInfo(); try { await go; toast(`${nameOf(mateOf(d))}님을 콕 찔렀어요`); } catch (e) { console.warn('콕 찌르기 실패', e); toast(errText(e)); drawInfo(); } });
    document.querySelectorAll('#coLive [data-say]').forEach((b) => b.addEventListener('click', () => say(b.dataset.say)));
    document.querySelectorAll('[data-cosay]').forEach((b) => b.addEventListener('click', () => { $('coSayIn').value = ''; $('coSay').classList.add('show'); $('coSayIn').focus(); }));
    $('coSayNo').addEventListener('click', () => $('coSay').classList.remove('show'));
    $('coSayOk').addEventListener('click', async () => {
      const x = $('coSayIn').value.replace(/\s+/g, ' ').trim().slice(0, 30);
      $('coSay').classList.remove('show'); if (!P || !x) return;
      try { await db().collection(COL).doc(P.id).update({ mg: { by: C.uid, x } }); toast('한마디를 남겼어요'); } catch (e) { toast(errText(e)); }
    });
  })();

  window.AppCoop = {
    open, todo, listen,
    get active() { return active(); }, get best() { return active().reduce((m, d) => (d.s > (m ? m.s : -1) ? d : m), null); },
    nameOf, mateOf, isMine: (d) => d.t === sideOf(d),
    _t: { weekOf }   // 점검용
  };
})();
