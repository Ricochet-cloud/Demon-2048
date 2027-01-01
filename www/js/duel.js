// 듀얼 — 친구와 1:1로 같은 판(같은 시작 배치·같은 새 타일 순서)을 각자 한 번씩 하고 점수를 겨뤄요
// - 데이터: game2048_duels/{id} 문서 하나가 대결 하나예요 (a: 신청한 사람, b: 받은 사람, m: 'ta' 타임어택 | 'ml' 수 제한 | 'nm' 일반(끝까지), seed: 같은 판을 만드는 수)
// - 흐름: 신청(st 'p') → 상대가 수락(st 'a', 마감 dl 은 수락 뒤 48시간) 또는 거절('d') / 신청한 사람이 취소('c')
//   → 둘 다 한 번씩 도전(시작하면 sa/sb 가 0 이 되고, 끝나면 점수와 fa/fb 가 올라가요) → 점수가 높은 쪽 승
// - 레이팅은 문서에 따로 저장하지 않고, 이번 시즌의 끝난 대결을 시간순으로 다시 계산해요 (두 사람이 따로 고쳐서 어긋날 일이 없어요)
//   · 처음 1000점, 이기면 올라가고 지면 내려가는 Elo 방식(K=24) · 시즌(매달 1일 오전 6시)마다 1000점부터 다시 시작해요
// - 실시간 듀얼(rt: true, 12/21): 타임어택만. 수락하면 둘이 대기실에서 만나 같은 시각에 시작하고 서로 보드를 봐요 (duel-live.js). 점수·레이팅은 보통 듀얼과 같아요
// - 마감까지 한 사람만 끝냈으면 그 사람이 이겨요(기권승). 둘 다 안 했거나 수락을 안 한 신청(48시간)은 없던 일이에요
(() => {
  'use strict';

  const A = window.AppAuth, C = window.AppCloud, SE = window.AppSeason;
  const COL = 'game2048_duels';
  const START = 1000, K = 24, OPEN_MS = 48 * 3600e3, CACHE_MS = 45e3, MAX_OPEN = 3, SCORE_MAX = 9999999;
  const KINDS = { ta: { name: '타임어택', rule: '3분', mode: 'timeattack' }, ml: { name: '수 제한', rule: '100수', mode: 'limit' }, nm: { name: '일반', rule: '끝까지', mode: 'normal' } };
  const PEND_KEY = 'game2048.duelPending';
  // 듀얼 포인트: 끝난 대결마다 받아요 (같은 친구끼리 돌려 가며 쌓는 걸 막으려고 하루 한도가 있어요)
  const PTS = { win: 30, draw: 15, lose: 10 }, DAY_CAP = 5, OPP_CAP = 2;

  let cache = { t: 0, key: '', list: [], res: null, failed: false, prev: null, prevRes: null, awards: new Map() };
  let inflight = null;

  const on = () => !!(C.enabled && C.loaded && window.firebase && firebase.firestore);
  const col = () => firebase.firestore().collection(COL);
  const fire = () => window.dispatchEvent(new Event('duel:change'));
  const me = () => C.uid;

  // 대결 하나의 지금 상태 (읽을 때마다 시각으로 계산해요)
  function stateOf(d, now) {
    now = now || Date.now();
    if (d.st === 'd') return { k: 'declined' };
    if (d.st === 'c') return { k: 'cancelled' };
    if (d.st === 'p') return now > d.at + OPEN_MS ? { k: 'void' } : { k: 'pending', left: d.at + OPEN_MS - now };
    if (d.fa && d.fb) {
      const w = d.sa > d.sb ? 'a' : d.sb > d.sa ? 'b' : null;
      return { k: 'done', w, t: Math.max(d.ea || 0, d.eb || 0) || d.dl };
    }
    if (now > d.dl) {
      if (d.fa) return { k: 'forfeit', w: 'a', t: d.dl };
      if (d.fb) return { k: 'forfeit', w: 'b', t: d.dl };
      return { k: 'void' };
    }
    return { k: 'active', left: d.dl - now };
  }
  const finished = (s) => s.k === 'done' || s.k === 'forfeit';
  // 압살: 끝까지 둔 대결에서 점수 차가 이만큼 이상이면 결과 화면에 망치 깡! 대신 '두들겨 패다가 펑 → 압살!' 연출이 나와요 (기권승은 빼요)
  const CRUSH = { ta: 2500, ml: 200, nm: 10000 };
  const crushed = (x) => !!(x && x.s && x.s.k === 'done' && x.s.w && CRUSH[x.d.m] && Math.abs((x.d.sa || 0) - (x.d.sb || 0)) >= CRUSH[x.d.m]);

  // 이번 시즌의 끝난 대결을 시간순으로 훑어 레이팅 표를 만들어요
  // until: 이 시각 전에 끝난 대결만 셀 때 (지난 시즌 '시즌 끝 시각 기준' 순위를 관리자 화면에 보여줄 때 써요)
  function compute(list, now, until) {
    const players = new Map(), res = [];
    const P = (uid) => { if (!players.has(uid)) players.set(uid, { uid, r: START, w: 0, l: 0, d: 0, streak: 0 }); return players.get(uid); };
    list.map((d) => ({ d, s: stateOf(d, now) })).filter((x) => finished(x.s) && !(until && x.s.t >= until)).sort((x, y) => (x.s.t - y.s.t) || (x.d.id < y.d.id ? -1 : 1)).forEach((x) => {
      const { d, s } = x, pa = P(d.a), pb = P(d.b);
      const sa = s.w === 'a' ? 1 : s.w === 'b' ? 0 : 0.5;
      const ea = 1 / (1 + Math.pow(10, (pb.r - pa.r) / 400));
      let da = Math.round(K * (sa - ea));
      da = Math.max(-pa.r, Math.min(pb.r, da));   // 0점 밑으로 내려가지 않게
      pa.r += da; pb.r -= da;
      if (s.w === 'a') { pa.w++; pb.l++; pa.streak = Math.max(1, pa.streak + 1); pb.streak = 0; }
      else if (s.w === 'b') { pb.w++; pa.l++; pb.streak = Math.max(1, pb.streak + 1); pa.streak = 0; }
      else { pa.d++; pb.d++; pa.streak = 0; pb.streak = 0; }
      res.push({ d, s, da, db: -da, ra: pa.r, rb: pb.r });   // ra·rb: 이 대결이 끝난 뒤의 레이팅
    });
    return { players, res };
  }

  // 끝난 대결(시간순)에서 내가 받는 포인트: 승 30 · 무 15 · 패 10 · 기권승 30 · 기권패 0 — 하루 5판, 같은 친구와는 하루 2판까지만
  function awardsFor(uid, results) {
    const per = new Map(), dayN = {}, oppN = {};
    results.filter((x) => x.d.a === uid || x.d.b === uid).forEach((x) => {
      const mineA = x.d.a === uid, draw = x.s.w == null, win = x.s.w === (mineA ? 'a' : 'b');
      let pts = draw ? PTS.draw : win ? PTS.win : x.s.k === 'forfeit' ? 0 : PTS.lose;
      if (pts > 0) {
        const day = window.AppGold.dayKey(new Date(x.s.t)), ok = day + ':' + (mineA ? x.d.b : x.d.a);
        if ((dayN[day] || 0) >= DAY_CAP || (oppN[ok] || 0) >= OPP_CAP) pts = 0;
        else { dayN[day] = (dayN[day] || 0) + 1; oppN[ok] = (oppN[ok] || 0) + 1; }
      }
      per.set(x.d.id, pts);
    });
    return per;
  }

  function rebuild() {
    cache.res = compute(cache.list, Date.now());
    cache.awards = me() ? awardsFor(me(), cache.res.res) : new Map();
  }

  // 이번 시즌 대결을 실시간으로 받아요. 읽는 양을 줄이려고 둘로 나눠요
  // - 오래된 대결(만든 지 98시간 넘음): 더는 바뀔 수 없어요(수락 뒤 48시간 + 점수 올리는 여유까지 지남). 한 번 읽어서 이 기기에 저장해 두고 다시 읽지 않아요
  // - 최근 대결(98시간 안): 실시간으로 받아요 → 신청·점수가 바로 보여요
  // 저장해 둔 건 레이팅 계산에 그대로 쓰니까 순위·전적은 전과 똑같아요. 색인이 아직 없거나 구독이 안 되면 예전처럼 시즌 전체를 읽어요
  const HOLD_MS = 98 * 3600e3, STORE = 'game2048.duelStore', PSTORE = 'game2048.duelPrevStore';
  let incOK = true, frozen = [];
  function readJson(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function writeJson(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 공간 없음 — 다음에 다시 읽어요 */ } }
  function readStore(key) {
    const s = readJson(STORE);
    return s && s.key === key && Array.isArray(s.docs) && typeof s.covered === 'number' ? s : { key, covered: 0, docs: [] };
  }
  const toDoc = (x) => Object.assign({ id: x.id }, x.data());

  let unsub = null, subKey = '', live = false, firstSnap = null, polling = false;
  function stopListen() { if (unsub) { try { unsub(); } catch (e) { /* 무시 */ } } unsub = null; subKey = ''; live = false; firstSnap = null; frozen = []; }
  function apply(key, list) {
    const keep = cache.key === key;
    cache = { t: Date.now(), key, list, res: null, failed: false, prev: keep ? cache.prev : null, prevRes: keep ? cache.prevRes : null, awards: new Map() };
    rebuild(); live = true; polling = false; fire();
  }
  // 예전 방식: 시즌 전체를 구독해요 (색인이 없을 때 대신 써요)
  function listenFull(key, done) {
    try {
      unsub = col().where('season', '==', key).onSnapshot((qs) => {
        frozen = [];
        apply(key, qs.docs.map(toDoc)); done();
      }, (e) => {
        console.warn('듀얼 실시간 구독 실패, 직접 읽기로 바꿔요', e);
        stopListen(); polling = true; done();
      });
    } catch (e) { stopListen(); polling = true; done(); }
  }
  function listen(key) {
    if (unsub && subKey === key) return firstSnap;
    stopListen(); subKey = key;
    let done; firstSnap = new Promise((r) => { done = r; });
    if (!incOK) { listenFull(key, done); return firstSnap; }
    const fallback = (e) => {
      console.warn('듀얼 증분 읽기를 못 써서 시즌 전체를 읽어요 (Firestore 색인이 필요해요)', e);
      incOK = false;
      if (subKey !== key) { done(); return; }
      stopListen(); subKey = key; listenFull(key, done);
    };
    (async () => {
      const st = readStore(key), cutoff = Date.now() - HOLD_MS;
      if (cutoff > st.covered) {   // 새로 오래된 쪽으로 넘어간 대결을 한 번만 읽어서 저장해요
        let q = col().where('season', '==', key).where('at', '<=', cutoff);
        if (st.covered) q = q.where('at', '>', st.covered);
        const qs = await q.get(), have = new Set(st.docs.map((d) => d.id));
        qs.docs.forEach((x) => { if (!have.has(x.id)) st.docs.push(toDoc(x)); });
        st.covered = cutoff; writeJson(STORE, st);
      }
      if (subKey !== key) { done(); return; }
      const old = st.docs;
      unsub = col().where('season', '==', key).where('at', '>', st.covered).onSnapshot((qs) => {
        frozen = old;
        apply(key, old.concat(qs.docs.map(toDoc))); done();
      }, fallback);
    })().catch(fallback);
    return firstSnap;
  }
  async function load(force) {
    if (!on()) { if (unsub) stopListen(); return cache; }
    const key = SE.key();
    if (!polling) {
      await listen(key);
      if (live && subKey === key) return cache;   // 구독 중이면 이미 최신이에요 (읽기도 늘지 않아요)
    }
    if (!force && cache.key === key && Date.now() - cache.t < CACHE_MS && cache.res) return cache;
    if (inflight) return inflight;
    inflight = (async () => {
      try {
        const qs = await col().where('season', '==', key).get();
        cache = { t: Date.now(), key, list: qs.docs.map((x) => Object.assign({ id: x.id }, x.data())), res: null, failed: false, prev: cache.key === key ? cache.prev : null, prevRes: cache.key === key ? cache.prevRes : null, awards: new Map() };
        rebuild();
      } catch (e) {
        console.warn('듀얼 불러오기 실패', e);
        cache = { t: Date.now(), key, list: [], res: null, failed: true, prev: null, prevRes: null, awards: new Map() };
        rebuild();
      } finally { inflight = null; }
      fire();
      return cache;
    })();
    return inflight;
  }
  // 앱이 켜지면 바로 구독을 시작해서 홈 알림도 실시간으로 떠요. 로그아웃하면 끊어요
  // 지난 시즌 1위도 같이 확인해요 (챔피언 테두리를 1위 한 명에게만 보여주려고요. 확정된 지난 시즌은 이 기기에 저장해 둬서 한 번만 읽어요)
  window.addEventListener('cloud:ready', () => { if (on()) load().then(() => loadPrev()).catch(() => {}); else stopListen(); });

  // 지난 시즌 대결을 한 번만 읽어서 계산해 둬요 (1위 표시·챔피언 테두리·못 받은 포인트 정산에 같이 써요)
  async function prevData() {
    if (cache.prevRes && (cache.prevRes.fin || Date.now() < prevFinalAt())) return cache.prevRes;   // 확정 전에 계산해 둔 건 확정 뒤에 다시 계산해요
    const pk = SE.prevKey(SE.key());
    let list = null;
    const sv = readJson(PSTORE);
    if (sv && sv.key === pk && Array.isArray(sv.docs)) list = sv.docs;   // 지난 시즌은 이 기기에 저장해 둔 걸 써요
    if (!list) {
      const qs = await col().where('season', '==', pk).get();
      list = qs.docs.map(toDoc);
      const [y, m] = SE.key().split('-').map(Number);
      if (Date.now() > new Date(y, m - 1, 1, 6).getTime() + HOLD_MS) writeJson(PSTORE, { key: pk, docs: list });   // 새 시즌 4일이 지나 마지막 대결까지 확정된 뒤에만 저장해요
    }
    cache.prevRes = Object.assign(compute(list, Date.now()), { k: pk, fin: Date.now() >= prevFinalAt() });   // 지난 시즌은 마감이 다 지났으니 지금 시각으로 계산해도 돼요
    return cache.prevRes;
  }
  // 지난 시즌 1위가 확정되는 시각: 새 시즌 시작(1일 오전 6시) + 98시간
  // 지난달 마지막 날 신청한 대결은 수락(48시간)·마감(48시간)까지 새 달 4일째에야 끝나요. 그 전에는 1위가 바뀔 수 있어서 정하지 않아요
  // (예전에는 1일에 1위였던 사람이 챔피언 테두리를 받고, 남은 대결이 끝나 1위가 바뀐 뒤 새 1위도 받아서 챔피언이 둘이 됐어요)
  function prevFinalAt() {
    const [y, m] = SE.key().split('-').map(Number);
    return new Date(y, m - 1, 1, 6).getTime() + HOLD_MS;
  }
  // 지난 시즌 순위 (3판 이상 한 사람만 챔피언이 될 수 있어요)
  const rankOf = (players) => [...players.values()].filter((p) => p.w + p.l + p.d >= 3).sort((a, b) => b.r - a.r || b.w - a.w || (a.uid < b.uid ? -1 : 1));
  // 관리자가 정한 지난 시즌 1위: game2048_config/duelPrev { k: 시즌('2026-11'), uid, r, by, at } — k 가 지난 시즌과 같고 uid 가 있을 때만 써요
  // (계산은 시즌 끝난 뒤 4일 동안 끝난 대결까지 세서, 실제로 정한 1위와 다를 수 있어요. 그럴 때 관리자 화면 '지난 시즌 1위' 카드에서 정해요)
  async function prevFix(pk) {
    try {
      const snap = await firebase.firestore().collection('game2048_config').doc('duelPrev').get();
      const d = snap.exists ? snap.data() : null;
      return d && d.k === pk && typeof d.uid === 'string' && d.uid ? { uid: d.uid, r: Number(d.r) || 0 } : null;
    } catch (e) { return null; }
  }
  // 지난 시즌 1위. 확정 전이면 { wait: true, at: 확정 시각 }. 관리자가 정했으면 바로 그 사람 (fixed: true)
  async function loadPrev() {
    if (!on() || cache.failed) return null;
    if (cache.prev !== null && !(cache.prev.wait && Date.now() >= cache.prev.at)) return cache.prev;
    const pk = SE.prevKey(SE.key()), at = prevFinalAt();
    const fx = await prevFix(pk);
    if (fx) { cache.prev = { uid: fx.uid, r: fx.r, k: pk, final: true, fixed: true }; return cache.prev; }
    if (Date.now() < at) { cache.prev = { uid: '', r: 0, k: pk, wait: true, at }; return cache.prev; }
    try {
      const pr = await prevData();
      const top = rankOf(pr.players)[0];
      cache.prev = top ? { uid: top.uid, r: top.r, k: pr.k, final: true } : { uid: '', r: 0, k: pr.k, final: true };
    } catch (e) { cache.prev = { uid: '', r: 0, k: '' }; return cache.prev; }
    return cache.prev;
  }
  // 관리자 화면용: 지난 시즌 순위 두 가지 { k, fin: 남은 대결까지 다 센 순위(자동 1위 계산), cut: 시즌이 끝난 시각(1일 오전 6시)까지 끝난 대결만 센 순위, fix }
  async function prevBoards() {
    if (!on()) return null;
    const pr = await prevData(), [y, m] = SE.key().split('-').map(Number);
    const list = pr.res.map((x) => x.d), cut = compute(list, Date.now(), new Date(y, m - 1, 1, 6).getTime());
    return { k: pr.k, fin: rankOf(pr.players), cut: rankOf(cut.players), fix: await prevFix(pr.k) };
  }
  const forgetPrev = () => { cache.prev = null; };

  // 아직 안 받은 듀얼 포인트를 받아요 (듀얼 화면을 열 때). 지난달에 끝나서 못 받은 대결도 같이 챙겨요. 새로 받은 게 있으면 { add, bal }
  async function settle() {
    if (!on() || cache.failed || !cache.res || !me()) return null;
    const G = window.AppGold, u = me(), seen0 = G.dp().seen;
    const [y, m] = cache.key.split('-').map(Number);
    let res = cache.res.res;
    if (seen0 < new Date(y, m - 1, 1, 6).getTime()) { try { res = (await prevData()).res.concat(res); } catch (e) { /* 지난달을 못 읽어도 이번 달 것은 받아요 */ } }
    const per = awardsFor(u, res), mine = res.filter((x) => x.d.a === u || x.d.b === u);
    const latest = mine.reduce((mx, x) => Math.max(mx, x.s.t), 0);
    if (latest <= seen0) return null;
    return G.settleDp((seen) => ({ add: mine.filter((x) => x.s.t > seen).reduce((s, x) => s + (per.get(x.d.id) || 0), 0), seen: latest }));
  }

  // 한 사람의 이번 시즌 기록 { r, w, l, d, streak, played, rank } — 아직 안 했으면 played 0
  function stat(uid) {
    const t = cache.res ? cache.res.players : new Map();
    const p = t.get(uid);
    if (!p) return { r: START, w: 0, l: 0, d: 0, streak: 0, played: 0, rank: 0 };
    const order = [...t.values()].sort((a, b) => b.r - a.r || b.w - a.w || (a.uid < b.uid ? -1 : 1));
    return { r: p.r, w: p.w, l: p.l, d: p.d, streak: p.streak, played: p.w + p.l + p.d, rank: order.findIndex((x) => x.uid === uid) + 1 };
  }
  // 나와 이 사람의 이번 시즌 맞대결 전적 { w, l, d, n, last: 가장 최근 결과(내 쪽에서 'w'|'l'|'d') } — 라이벌 카드(app.js)에서 써요
  function vs(uid) {
    const u = me(), o = { w: 0, l: 0, d: 0, n: 0, last: '' };
    if (!cache.res || !u || !uid) return o;
    cache.res.res.filter((x) => (x.d.a === u && x.d.b === uid) || (x.d.a === uid && x.d.b === u)).forEach((x) => {
      const r = x.s.w == null ? 'd' : x.s.w === (x.d.a === u ? 'a' : 'b') ? 'w' : 'l';
      o[r]++; o.n++; o.last = r;
    });
    return o;
  }
  const table = () => (cache.res ? [...cache.res.players.values()].sort((a, b) => b.r - a.r || b.w - a.w || (a.uid < b.uid ? -1 : 1)) : []);

  // 나와 관련된 대결을 종류별로
  function mine() {
    const u = me(), now = Date.now();
    const out = { incoming: [], outgoing: [], active: [], recent: [] };
    if (!u) return out;
    cache.list.filter((d) => d.a === u || d.b === u).forEach((d) => {
      const s = stateOf(d, now);
      if (s.k === 'pending') (d.b === u ? out.incoming : out.outgoing).push({ d, s });
      else if (s.k === 'active') out.active.push({ d, s });
    });
    if (cache.res) out.recent = cache.res.res.filter((x) => x.d.a === u || x.d.b === u).slice(-6).reverse();
    return out;
  }
  // 나와 이 사람 사이에 아직 안 끝난 대결이 있는지
  function openWith(uid) {
    const u = me(), now = Date.now();
    return cache.list.some((d) => ((d.a === u && d.b === uid) || (d.a === uid && d.b === u)) && ['pending', 'active'].includes(stateOf(d, now).k));
  }
  // 할 일이 있는 수: 받은 신청 + 내가 아직 안 한 진행 중 대결
  function todo() {
    const m = mine(), u = me();
    const play = m.active.filter((x) => (x.d.a === u ? x.d.sa : x.d.sb) == null).length;   // 아직 시작 안 한 대결
    return { incoming: m.incoming.length, play, total: m.incoming.length + play };
  }
  const sideOf = (d) => (d.a === me() ? 'a' : 'b');
  // 다른 두 사람이 지금 하고 있을 수 있는 실시간 대결: 둘 다 시작했고 둘 다 끝나지는 않은 것 (진짜 하는 중인지는 duel-watch.js 가 시작 시각으로 가려요)
  const playing = () => cache.list.filter((d) => d.rt && d.st === 'a' && d.sa != null && d.sb != null && !(d.fa && d.fb) && d.a !== me() && d.b !== me());
  const byId = (id) => cache.list.find((d) => d.id === id) || null;

  function patch(id, f) {
    const d = cache.list.find((x) => x.id === id);
    if (d) Object.assign(d, f);
    rebuild(); fire();
  }

  // ---------- 하는 일 ----------
  const mission = () => { if (window.AppGold) window.AppGold.mission('duel'); };   // 오늘 미션: 듀얼 신청·수락·한 판
  const asking = new Set();   // 지금 신청을 올리는 중인 상대 (연타나 두 화면에서 동시에 눌러도 한 번만 올라가요)
  async function challenge(toUid, kind, rt) {
    if (rt && kind !== 'ta') throw new Error('실시간 듀얼은 타임어택만 돼요.');
    if (!on()) throw new Error('로그인 후에 쓸 수 있어요.');
    if (!KINDS[kind] || !toUid || toUid === me()) throw new Error('신청할 수 없어요.');
    if (asking.has(toUid)) throw new Error('신청을 올리는 중이에요.');
    asking.add(toUid);
    try {
      await load();
      if (cache.failed) throw new Error('듀얼을 쓰려면 보안 규칙을 먼저 넣어야 해요.');
      if (openWith(toUid)) throw new Error('이 친구와는 이미 진행 중인 대결이 있어요.');
      const out = mine();
      if (out.outgoing.length >= MAX_OPEN) throw new Error(`동시에 ${MAX_OPEN}명까지만 신청할 수 있어요.`);
      const d = { a: me(), b: toUid, m: kind, season: SE.key(), seed: Math.floor(Math.random() * 2147483647), st: 'p', at: Date.now(), dl: 0, sa: null, sb: null, fa: false, fb: false, ea: 0, eb: 0 };
      if (rt) d.rt = true;
      const ref = await col().add(d);
      if (!cache.list.some((x) => x.id === ref.id)) cache.list.push(Object.assign({ id: ref.id }, d));   // 실시간 구독이 먼저 이 문서를 보내왔으면 또 넣지 않아요 (같은 신청이 두 줄로 보이던 문제)
      rebuild(); fire();
      mission();
    } finally { asking.delete(toUid); }
  }
  async function accept(id) {
    const dl = Date.now() + OPEN_MS;
    await col().doc(id).update({ st: 'a', dl });
    patch(id, { st: 'a', dl });
    mission();
  }
  async function decline(id) { await col().doc(id).update({ st: 'd' }); patch(id, { st: 'd' }); }
  async function cancel(id) { await col().doc(id).update({ st: 'c' }); patch(id, { st: 'c' }); }
  // 도전을 시작해요: 시작하는 순간 0점으로 기록돼서, 중간에 나가면 0점 도전으로 끝나요 (다시 할 수 없어요)
  async function begin(id) {
    const f = sideOf(cache.list.find((x) => x.id === id) || {});
    await col().doc(id).update({ ['s' + f]: 0 });
    patch(id, { ['s' + f]: 0 });
  }
  // 끝난 점수를 올려요. 못 올렸으면 기기에 적어 두고 다음에 다시 올려요
  async function finish(id, score) {
    score = Math.max(0, Math.min(SCORE_MAX, Math.floor(Number(score) || 0)));
    try {
      if (!cache.list.find((x) => x.id === id)) await load(true);
      const d = cache.list.find((x) => x.id === id);
      if (!d) throw new Error('대결을 찾을 수 없어요');
      const g = sideOf(d);
      const fields = { ['s' + g]: score, ['f' + g]: true, ['e' + g]: Date.now() };
      await col().doc(id).update(fields);
      patch(id, fields);
      mission();
      localStorage.removeItem(PEND_KEY);
      try { localStorage.removeItem('game2048.duelLive'); } catch (e) { /* 무시 */ }
      return true;
    } catch (e) {
      try { localStorage.setItem(PEND_KEY, JSON.stringify({ id, score })); } catch (x) { /* 저장 공간 없음 */ }
      console.warn('듀얼 점수 저장 실패', e);
      return false;
    }
  }
  async function flush() {
    // 판 도중 앱이 꺼졌으면 마지막으로 저장해 둔 점수로 끝내요 (지금 하고 있는 판이 아닐 때만)
    try {
      const lv = JSON.parse(localStorage.getItem('game2048.duelLive') || 'null');
      const g = window.Game2048;
      if (lv && lv.id && !String(lv.id).startsWith('t:') && !(g && g.duel && g.duel.id === lv.id)) {
        localStorage.removeItem('game2048.duelLive');
        if (on()) {
          const d = cache.list.find((x) => x.id === lv.id);
          if (d && !(d.a === me() ? d.fa : d.fb)) await finish(lv.id, lv.score);
        }
      }
    } catch (e) { /* 무시 */ }
    let p = null;
    try { p = JSON.parse(localStorage.getItem(PEND_KEY) || 'null'); } catch (e) { p = null; }
    if (!p || !p.id || !on()) return;
    const d = cache.list.find((x) => x.id === p.id);
    if (d && (d.a === me() ? d.fa : d.fb)) { localStorage.removeItem(PEND_KEY); return; }
    await finish(p.id, p.score);
  }

  // ---------- 승자의 한마디 ----------
  // 이긴 사람이 진 사람에게 짧은 말을 한 번 남겨요 (대결 문서의 wm 필드, 30자까지). 화면에는 항상 글자로만 넣어요(textContent)
  const SAY_MAX = 30;
  const cleanSay = (t) => Array.from(String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, SAY_MAX).join('');
  const winnerOf = (x) => (x.s.w === 'a' ? x.d.a : x.s.w === 'b' ? x.d.b : '');
  // 아직 남길 수 있는지: 내가 이겼고, 아직 안 남겼고, 상대가 실시간으로 받을 수 있는 대결(만든 지 98시간 안)일 때만
  const canSay = (x) => !!(x && me() && winnerOf(x) === me() && !x.d.wm && x.d.at > Date.now() - HOLD_MS + 60e3);
  async function say(id, text) {
    const t = cleanSay(text);
    if (!t) throw new Error('한마디를 적어 주세요.');
    const x = cache.res && cache.res.res.find((r) => r.d.id === id);
    if (!x || winnerOf(x) !== me()) throw new Error('이긴 사람만 한마디를 남길 수 있어요.');
    if (x.d.wm) throw new Error('이미 한마디를 남겼어요.');
    if (!canSay(x)) throw new Error('너무 오래된 대결이라 남길 수 없어요.');
    await col().doc(id).update({ wm: t });
    patch(id, { wm: t });
    return t;
  }

  const leftText = (ms) => (ms >= 3600e3 ? `${Math.floor(ms / 3600e3)}시간 남음` : `${Math.max(1, Math.ceil(ms / 60e3))}분 남음`);

  window.AppDuel = {
    START, KINDS, OPEN_MS, MAX_OPEN,
    get failed() { return cache.failed; },
    get ready() { return !!cache.res; },
    PTS, DAY_CAP, OPP_CAP, awardOf: (id) => cache.awards.get(id) || 0,
    stateOf, load, loadPrev, prevBoards, forgetPrev, settle, stat, vs, table, mine, playing, byId, openWith, todo, sideOf, leftText, flush,
    challenge, accept, decline, cancel, begin, finish,
    SAY_MAX, cleanSay, winnerOf, canSay, say, CRUSH, crushed
  };
})();
