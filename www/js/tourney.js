// 토너먼트 — 6명이 모이면 대진을 랜덤으로 뽑고, 단판 승부로 올라가 우승을 가려요
// - 데이터: game2048_tourney/{id} 문서 하나가 대회 하나예요
//   st: 'reg'(모집 중) | 'run'(진행 중) | 'x'(모집 취소) · pl: 참가자 uid · br: 뽑힌 순서(6명) · rt: 시작 때 듀얼 레이팅(동점 가르기용)
//   sd: 같은 판을 만드는 수 · t0: 시작한 시각 · m: 경기별 기록 { sa, sb, fa, fb, ea, eb } (점수·끝남·끝난 시각)
//   cm: 응원 한마디 목록 [{ by, msg, at }]
// - 대진(새 방식, br 가 8칸): 사람 6명 + 토너먼트봇 2명(br[6], br[7]). 봇은 점수가 항상 BOT_SCORE 라서 사람이 넘어야 올라가요(같으면 봇)
//     1라운드 a: br0 vs br1 · b: br2 vs br3 · c: br4 vs 봇1 · d: br5 vs 봇2 → 준결승 s1: a승자 vs c승자 · s2: b승자 vs d승자 → 결승 f
//   (예전 방식, br 가 6칸: br[0]·br[1] 은 부전승 · a: br2 vs br3 · b: br4 vs br5 · s1: br0 vs a승자 · s2: br1 vs b승자 · f. 이미 시작한 대회는 이대로 끝까지 가요)
// - 이긴 사람을 문서에 따로 적지 않아요. 점수와 시각만 적어 두고, 승자·마감·다음 상대는 읽을 때마다 계산해요
//   (두 사람이 동시에 올려도 어긋날 일이 없고, 서버 함수도 필요 없어요)
// - 한 경기는 24시간 안에 각자 한 번씩 해요. 마감까지 한 사람만 끝냈으면 그 사람이 이기고, 둘 다 안 했으면 시작 때 레이팅이 높은 쪽이 올라가요
(() => {
  'use strict';

  const C = window.AppCloud, D = window.AppDuel;
  const COL = 'game2048_tourney';
  const SIZE = 6, DAY = 24 * 3600e3, REG_MS = 48 * 3600e3, SHOW_MS = 3 * 24 * 3600e3, LOCK_MS = 24 * 3600e3, MAX_SEED = 2147483647;
  const KEYS6 = ['a', 'b', 's1', 's2', 'f'], KEYS8 = ['a', 'b', 'c', 'd', 's1', 's2', 'f'], KEYS = KEYS8;
  const LABEL = { a: '1라운드 1경기', b: '1라운드 2경기', c: '1라운드 3경기', d: '1라운드 4경기', s1: '준결승 1', s2: '준결승 2', f: '결승' };
  // 토너먼트봇: 이름·사진은 여기서 바꿔요 (사진은 images/ 안의 파일 경로)
  const BOT_SCORE = 10000;
  const BOTS = { bot1: { uid: 'bot1', nickname: '토너먼트봇 1', photo: 'images/tn-bot.svg' }, bot2: { uid: 'bot2', nickname: '토너먼트봇 2', photo: 'images/tn-bot.svg' } };
  const isBot = (u) => typeof u === 'string' && Object.prototype.hasOwnProperty.call(BOTS, u);
  const botOf = (u) => (isBot(u) ? BOTS[u] : null);
  const fmt8 = (t) => !!t && Array.isArray(t.br) && t.br.length === 8;
  const keysOf = (t) => (fmt8(t) ? KEYS8 : KEYS6);
  const PEND_KEY = 'game2048.tnPending';
  const ID_RE = /^t:([A-Za-z0-9]{1,30}):(a|b|c|d|s1|s2|f)$/;
  const TROPHY = 'trophy';

  const on = () => !!(C.enabled && C.loaded && window.firebase && firebase.firestore);
  const db = () => firebase.firestore();
  const col = () => db().collection(COL);
  const me = () => C.uid;
  const fire = () => window.dispatchEvent(new Event('tourney:change'));
  const userError = (msg) => Object.assign(new Error(msg), { user: true });

  // ---------- 대진 계산 (서버와 상관없이 문서 내용만으로 정해져요) ----------
  const slotsOf = (t) => {
    const br = t.br || [];
    if (fmt8(t)) return { a: [br[0], br[1]], b: [br[2], br[3]], c: [br[4], br[6]], d: [br[5], br[7]], s1: [{ w: 'a' }, { w: 'c' }], s2: [{ w: 'b' }, { w: 'd' }], f: [{ w: 's1' }, { w: 's2' }] };
    return { a: [br[2], br[3]], b: [br[4], br[5]], s1: [br[0], { w: 'a' }], s2: [br[1], { w: 'b' }], f: [{ w: 's1' }, { w: 's2' }] };
  };

  // 지금 시각 기준으로 경기별 상태를 계산해요: { a: { pa, pb, state, win, end, dl, rec }, ... }
  //   state: 'wait'(앞 경기가 안 끝나 상대가 없음) | 'active'(진행 중) | 'done'(둘 다 끝냄) | 'forfeit'(마감이 지나 정해짐)
  function resolve(t, now) {
    now = now || Date.now();
    const out = {};
    if (!t || t.st !== 'run' || !Array.isArray(t.br) || (t.br.length !== SIZE && t.br.length !== 8)) return out;
    const def = slotsOf(t), m = t.m || {}, rt = t.rt || {};
    const player = (s) => (typeof s === 'string' ? s : (out[s.w] && out[s.w].win) || '');
    const readyAt = (s) => (typeof s === 'string' ? t.t0 : (out[s.w] && out[s.w].end) || 0);
    const tie = (pa, pb) => ((rt[pb] || 0) > (rt[pa] || 0) ? pb : pa);
    keysOf(t).forEach((k) => {
      const [x, y] = def[k], pa = player(x), pb = player(y), rec = m[k] || {};
      const r = { k, pa, pb, rec, state: 'wait', win: '', end: 0, dl: 0, bot: (isBot(pa) ? 'a' : '') + (isBot(pb) ? 'b' : '') };
      if (pa && pb) {
        r.dl = Math.max(readyAt(x), readyAt(y)) + DAY;
        const fa = !!rec.fa, fb = !!rec.fb;
        if (r.bot === 'ab') { r.state = 'done'; r.end = r.dl - DAY; r.win = pa; }   // 봇끼리는 사람이 할 게 없어요: 앞 봇이 올라가요
        else if (r.bot) {   // 봇과의 경기: 사람이 BOT_SCORE 를 넘어야 이겨요 (못 넘기거나 마감까지 안 하면 봇이 올라가요)
          const hs = r.bot === 'a' ? 'b' : 'a', human = hs === 'a' ? pa : pb, bot = hs === 'a' ? pb : pa;
          if (rec['f' + hs]) { r.state = 'done'; r.end = rec['e' + hs] || r.dl; r.win = (rec['s' + hs] || 0) > BOT_SCORE ? human : bot; }
          else if (now > r.dl) { r.state = 'forfeit'; r.end = r.dl; r.win = bot; }
          else r.state = 'active';
        } else if (fa && fb) {
          r.state = 'done'; r.end = Math.max(rec.ea || 0, rec.eb || 0) || r.dl;
          r.win = (rec.sa || 0) > (rec.sb || 0) ? pa : (rec.sb || 0) > (rec.sa || 0) ? pb : tie(pa, pb);
        } else if (now > r.dl) {
          r.state = 'forfeit'; r.end = r.dl; r.win = fa ? pa : fb ? pb : tie(pa, pb);
        } else r.state = 'active';
      }
      out[k] = r;
    });
    return out;
  }
  const champOf = (ms) => (ms.f && (ms.f.state === 'done' || ms.f.state === 'forfeit') ? ms.f.win : '');

  // 화면에 보여줄 대회: 모집 중이거나 진행 중이거나, 끝난 지 3일이 안 된 것
  function viewOf(t, now) {
    now = now || Date.now();
    if (!t || !t.st || t.st === 'x') return null;
    if (t.st === 'reg') return now > (t.at || 0) + REG_MS ? null : { t, phase: 'reg', ms: {}, champ: '' };
    const ms = resolve(t, now), champ = champOf(ms);
    if (champ && now > ms.f.end + SHOW_MS) return null;
    return { t, phase: champ ? 'done' : 'run', ms, champ };
  }

  // ---------- 실시간 구독 ----------
  let cache = { t: null, loaded: false, failed: false };
  let unsub = null, startTry = '';
  const view = () => viewOf(cache.t);
  function listen() {
    if (unsub || !on()) return;
    try {
      unsub = col().orderBy('at', 'desc').limit(1).onSnapshot((qs) => {
        const x = qs.docs[0];
        cache = { t: x ? Object.assign({ id: x.id }, x.data()) : null, loaded: true, failed: false };
        fire(); maybeStart(); maybeClaim();
      }, (e) => {
        console.warn('토너먼트를 못 불러왔어요', e);
        if (unsub) { try { unsub(); } catch (x) { /* 무시 */ } } unsub = null;
        cache = { t: null, loaded: true, failed: true }; fire();
      });
    } catch (e) { unsub = null; cache = { t: null, loaded: true, failed: true }; }
  }
  window.addEventListener('cloud:ready', () => { if (on()) listen(); else if (unsub) { try { unsub(); } catch (e) { /* 무시 */ } unsub = null; cache = { t: null, loaded: false, failed: false }; fire(); } });

  const mineIn = (t) => !!t && !!me() && (t.pl || []).includes(me());
  function patch(f) {   // 서버 응답을 기다리지 않고 바로 화면에 반영해요
    if (!cache.t) return;
    cache = Object.assign({}, cache, { t: f(cache.t) }); fire();
  }

  // ---------- 하는 일 ----------
  // 끝난 토너먼트의 다음 토너먼트는 우승한 사람이 먼저 열 수 있어요 (끝난 뒤 24시간). 봇이 우승했거나 24시간이 지나면 누구나 열 수 있어요
  function openWait(v) {
    v = v || view();
    if (!v || v.phase !== 'done' || !v.champ || isBot(v.champ) || v.champ === me()) return 0;
    const end = (v.ms && v.ms.f && v.ms.f.end) || 0;
    return Math.max(0, end + LOCK_MS - Date.now());
  }
  const mission = () => { if (window.AppGold) window.AppGold.mission('tn'); };   // 오늘 미션(보너스): 토너먼트 참가·경기
  async function create() {
    if (!on()) throw userError('로그인 후에 쓸 수 있어요.');
    if (cache.failed) throw userError('토너먼트를 쓰려면 보안 규칙을 먼저 넣어야 해요.');
    const v = view();
    if (v && v.phase !== 'done') throw userError('이미 열려 있는 토너먼트가 있어요.');
    if (openWait(v) > 0) throw userError('우승자가 먼저 다음 토너먼트를 열 수 있어요.');
    await col().add({ by: me(), at: Date.now(), st: 'reg', pl: [me()] });
    mission();
  }
  async function join() {
    const t = cache.t, v = view();
    if (!on() || !t || !v || v.phase !== 'reg') throw userError('지금 모집 중인 토너먼트가 없어요.');
    if (mineIn(t)) return;
    const ref = col().doc(t.id);
    await db().runTransaction(async (tx) => {
      const s = await tx.get(ref), d = s.data();
      if (!d || d.st !== 'reg') throw userError('모집이 끝났어요.');
      const pl = d.pl || [];
      if (pl.includes(me())) return;
      if (pl.length >= SIZE) throw userError('자리가 다 찼어요.');
      tx.update(ref, { pl: [...pl, me()] });
    });
    mission();
    patch((x) => Object.assign({}, x, { pl: [...(x.pl || []), me()] }));
  }
  async function cancel() {
    const t = cache.t;
    if (!on() || !t || t.st !== 'reg' || t.by !== me()) throw userError('모집을 만든 사람만 취소할 수 있어요.');
    await col().doc(t.id).update({ st: 'x' });
    patch((x) => Object.assign({}, x, { st: 'x' }));
  }
  const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  // 6명이 모였으면 대진을 뽑아 시작해요 (여러 사람이 동시에 시도해도 트랜잭션이라 한 번만 시작돼요)
  async function start(id) {
    const ref = col().doc(id);
    await db().runTransaction(async (tx) => {
      const s = await tx.get(ref), d = s.data();
      if (!d || d.st !== 'reg' || (d.pl || []).length !== SIZE) return;
      const rt = {}; d.pl.forEach((u) => { rt[u] = D && D.stat ? D.stat(u).r : 1000; });
      const m = {}; KEYS8.forEach((k) => { m[k] = { sa: null, sb: null, fa: false, fb: false, ea: 0, eb: 0 }; });
      tx.update(ref, { st: 'run', br: [...shuffle(d.pl), 'bot1', 'bot2'], rt, sd: 1 + Math.floor(Math.random() * (MAX_SEED - 1)), t0: Date.now(), m });
    });
  }
  function maybeStart() {
    const t = cache.t;
    if (!t || t.st !== 'reg' || (t.pl || []).length !== SIZE || !mineIn(t) || startTry === t.id) return;
    startTry = t.id;
    start(t.id).catch((e) => { console.warn('토너먼트 시작 실패', e); startTry = ''; });
  }

  // 내가 지금 할 수 있는 경기 { k, r, side } — 상대가 정해졌고 아직 마감 전이고 내가 아직 안 끝낸 경기
  function myMatch() {
    const v = view();
    if (!v || v.phase !== 'run' || !me()) return null;
    for (const k of keysOf(v.t)) {
      const r = v.ms[k];
      if (!r || r.state !== 'active' || (r.pa !== me() && r.pb !== me())) continue;
      const side = r.pa === me() ? 'a' : 'b';
      if (!r.rec['f' + side]) return { k, r, side, started: r.rec['s' + side] != null };
    }
    return null;
  }
  const matchId = (k) => `t:${cache.t ? cache.t.id : ''}:${k}`;
  const seedOf = (k) => { const t = cache.t; return (((t && t.sd) || 1) + keysOf(t).indexOf(k) * 7919) % MAX_SEED || 1; };

  // 도전을 시작해요: 시작하는 순간 0점으로 기록돼서, 중간에 나가면 그 점수로 끝나요 (다시 할 수 없어요)
  async function begin(k) {
    const my = myMatch();
    if (!on() || !my || my.k !== k) throw userError('지금 할 수 있는 경기가 아니에요.');
    if (my.started) throw userError('이미 시작한 경기예요. 점수만 올리면 돼요.');
    await col().doc(cache.t.id).update({ [`m.${k}.s${my.side}`]: 0 });
    patch((t) => { const m = JSON.parse(JSON.stringify(t.m || {})); m[k] = Object.assign({}, m[k], { ['s' + my.side]: 0 }); return Object.assign({}, t, { m }); });
  }
  // 끝난 점수를 올려요. 못 올렸으면 기기에 적어 두고 다음에 다시 올려요
  async function finish(id, score) {
    const mm = ID_RE.exec(String(id));
    score = Math.max(0, Math.min(9999999, Math.floor(Number(score) || 0)));
    try {
      if (!mm || !cache.t || cache.t.id !== mm[1]) throw new Error('대회를 찾을 수 없어요');
      const k = mm[2], r = resolve(cache.t, Date.now())[k];
      if (!r || (r.pa !== me() && r.pb !== me())) throw new Error('이 경기의 선수가 아니에요');
      const side = r.pa === me() ? 'a' : 'b';
      if (r.rec['f' + side]) { try { localStorage.removeItem(PEND_KEY); } catch (e) { /* 무시 */ } return true; }
      const now = Date.now();
      await col().doc(cache.t.id).update({ [`m.${k}.s${side}`]: score, [`m.${k}.f${side}`]: true, [`m.${k}.e${side}`]: now });
      patch((t) => { const m = JSON.parse(JSON.stringify(t.m || {})); m[k] = Object.assign({}, m[k], { ['s' + side]: score, ['f' + side]: true, ['e' + side]: now }); return Object.assign({}, t, { m }); });
      try { localStorage.removeItem(PEND_KEY); localStorage.removeItem('game2048.duelLive'); } catch (e) { /* 무시 */ }
      mission();
      return true;
    } catch (e) {
      try { localStorage.setItem(PEND_KEY, JSON.stringify({ id, score })); } catch (x) { /* 저장 공간 없음 */ }
      console.warn('토너먼트 점수 저장 실패', e);
      return false;
    }
  }
  async function flush() {
    // 판 도중 앱이 꺼졌으면 마지막으로 저장해 둔 점수로 끝내요 (지금 하고 있는 판이 아닐 때만)
    try {
      const lv = JSON.parse(localStorage.getItem('game2048.duelLive') || 'null');
      const g = window.Game2048;
      if (lv && lv.id && String(lv.id).startsWith('t:') && !(g && g.duel && g.duel.id === lv.id)) {
        localStorage.removeItem('game2048.duelLive');
        if (on()) await finish(lv.id, lv.score);
      }
    } catch (e) { /* 무시 */ }
    let p = null;
    try { p = JSON.parse(localStorage.getItem(PEND_KEY) || 'null'); } catch (e) { p = null; }
    if (!p || !p.id || !on()) return;
    await finish(p.id, p.score);
  }

  // 지금까지 우승 횟수 (최근 대회 40개까지만 봐요. 10분 동안은 다시 읽지 않아요)
  let winsC = null;
  async function loadWins() {
    if (!on()) return {};
    if (winsC && Date.now() - winsC.at < 600000) return winsC.map;
    const qs = await col().orderBy('at', 'desc').limit(40).get(), map = {}, now = Date.now();
    qs.docs.forEach((x) => {
      const t = Object.assign({ id: x.id }, x.data()); if (t.st !== 'run') return;
      let c = ''; try { c = champOf(resolve(t, now)); } catch (e) { c = ''; }
      if (c && !isBot(c)) map[c] = (map[c] || 0) + 1;
    });
    winsC = { at: Date.now(), map }; return map;
  }

  // 내 토너먼트 우승 횟수 (광란 테두리 5·10·15회). 따로 저장하지 않고 내가 참가한 대회 기록 전부에서 매번 세요
  //   (loadWins 는 최근 40개 대회만 보지만, 이건 내가 참가한 대회를 모두 봐요). 10분 동안은 다시 읽지 않아요 (force 면 다시 읽어요)
  let myWC = null;
  async function myWins(force) {
    if (!on() || !me()) return 0;
    if (!force && myWC && myWC.uid === me() && Date.now() - myWC.at < 600000) return myWC.n;
    const qs = await col().where('pl', 'array-contains', me()).get(), now = Date.now();
    let n = 0;
    qs.docs.forEach((x) => {
      const t = Object.assign({ id: x.id }, x.data()); if (t.st !== 'run') return;
      let c = ''; try { c = champOf(resolve(t, now)); } catch (e) { c = ''; }
      if (c === me()) n++;
    });
    myWC = { uid: me(), at: Date.now(), n }; return n;
  }
  const myWinsNow = () => (myWC && myWC.uid === me() ? myWC.n : null);

  // 우승하면 전용 테두리를 받아요
  let claiming = false;
  function maybeClaim() {
    const v = view(), G = window.AppGold, E = window.AppEdges;
    if (!v || v.phase !== 'done' || v.champ !== me() || claiming || !G || !E || !G.claimEdge) return;
    if (E.owns(G.ownedList(), TROPHY)) return;
    claiming = true;
    G.claimEdge(TROPHY).then(() => window.dispatchEvent(new CustomEvent('tourney:champ'))).catch(() => {}).finally(() => { claiming = false; });
  }

  // 응원 한마디: 대회 문서의 cm 목록 끝에 한 줄씩 붙여요 (참가자가 아니어도 남길 수 있어요). 한 줄 60자, 대회당 100개까지
  const CM_LEN = 60, CM_MAX = 100;
  const comments = () => (cache.t && Array.isArray(cache.t.cm) ? cache.t.cm : []);
  async function comment(text) {
    const t = cache.t, msg = String(text || '').replace(/\s+/g, ' ').trim().slice(0, CM_LEN);
    if (!on() || !t || !view()) throw userError('댓글을 남길 대회가 없어요.');
    if (!msg) throw userError('내용을 적어 주세요.');
    const item = { by: me(), msg, at: Date.now() }, ref = col().doc(t.id);
    await db().runTransaction(async (tx) => {
      const s = await tx.get(ref), d = s.data();
      if (!d) throw userError('대회를 찾을 수 없어요.');
      const cm = Array.isArray(d.cm) ? d.cm : [];
      if (cm.length >= CM_MAX) throw userError('이 대회의 댓글이 가득 찼어요.');
      tx.update(ref, { cm: [...cm, item] });
    });
    patch((x) => Object.assign({}, x, { cm: [...(Array.isArray(x.cm) ? x.cm : []), item] }));
  }

  const leftText = (ms) => (ms >= 3600e3 ? `${Math.floor(ms / 3600e3)}시간 남음` : `${Math.max(1, Math.ceil(ms / 60e3))}분 남음`);

  window.AppTourney = {
    SIZE, KEYS, LABEL, TROPHY, BOT_SCORE, BOTS, isBot, botOf, fmt8, keysOf,
    get failed() { return cache.failed; },
    get loaded() { return cache.loaded; },
    view, myMatch, openWait, matchId, seedOf, mineIn, leftText, resolve, viewOf, champOf,
    CM_LEN, CM_MAX, comments, comment,
    create, join, cancel, begin, finish, flush, listen, maybeClaim, loadWins, myWins, myWinsNow
  };
})();
