// 듀얼 — 친구와 1:1로 같은 판(같은 시작 배치·같은 새 타일 순서)을 각자 한 번씩 하고 점수를 겨뤄요
// - 데이터: game2048_duels/{id} 문서 하나가 대결 하나예요 (a: 신청한 사람, b: 받은 사람, m: 'ta' 타임어택 | 'ml' 수 제한 | 'nm' 일반(끝까지), seed: 같은 판을 만드는 수)
// - 흐름: 신청(st 'p') → 상대가 수락(st 'a', 마감 dl 은 수락 뒤 48시간) 또는 거절('d') / 신청한 사람이 취소('c')
//   → 둘 다 한 번씩 도전(시작하면 sa/sb 가 0 이 되고, 끝나면 점수와 fa/fb 가 올라가요) → 점수가 높은 쪽 승
// - 레이팅은 문서에 따로 저장하지 않고, 이번 시즌의 끝난 대결을 시간순으로 다시 계산해요 (두 사람이 따로 고쳐서 어긋날 일이 없어요)
//   · 처음 1000점, 이기면 올라가고 지면 내려가는 Elo 방식(K=24) · 시즌(매달 1일 오전 6시)마다 1000점부터 다시 시작해요
// - 마감까지 한 사람만 끝냈으면 그 사람이 이겨요(기권승). 둘 다 안 했거나 수락을 안 한 신청(48시간)은 없던 일이에요
(() => {
  'use strict';

  const A = window.AppAuth, C = window.AppCloud, SE = window.AppSeason;
  const COL = 'game2048_duels';
  const START = 1000, K = 24, OPEN_MS = 48 * 3600e3, CACHE_MS = 45e3, MAX_OPEN = 3, SCORE_MAX = 9999999;
  const KINDS = { ta: { name: '타임어택', rule: '3분', mode: 'timeattack' }, ml: { name: '수 제한', rule: '100수', mode: 'limit' }, nm: { name: '일반', rule: '끝까지', mode: 'normal' } };
  const PEND_KEY = 'game2048.duelPending';

  let cache = { t: 0, key: '', list: [], res: null, failed: false, prev: null };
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

  // 이번 시즌의 끝난 대결을 시간순으로 훑어 레이팅 표를 만들어요
  function compute(list, now) {
    const players = new Map(), res = [];
    const P = (uid) => { if (!players.has(uid)) players.set(uid, { uid, r: START, w: 0, l: 0, d: 0, streak: 0 }); return players.get(uid); };
    list.map((d) => ({ d, s: stateOf(d, now) })).filter((x) => finished(x.s)).sort((x, y) => (x.s.t - y.s.t) || (x.d.id < y.d.id ? -1 : 1)).forEach((x) => {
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

  function rebuild() {
    cache.res = compute(cache.list, Date.now());
  }

  // 이번 시즌 대결을 읽어요 (45초 안에는 다시 읽지 않아요). 규칙을 아직 안 넣었으면 failed 로 남고 아무 일도 없어요
  async function load(force) {
    if (!on()) return cache;
    const key = SE.key();
    if (!force && cache.key === key && Date.now() - cache.t < CACHE_MS && cache.res) return cache;
    if (inflight) return inflight;
    inflight = (async () => {
      try {
        const qs = await col().where('season', '==', key).get();
        cache = { t: Date.now(), key, list: qs.docs.map((x) => Object.assign({ id: x.id }, x.data())), res: null, failed: false, prev: cache.key === key ? cache.prev : null };
        rebuild();
      } catch (e) {
        console.warn('듀얼 불러오기 실패', e);
        cache = { t: Date.now(), key, list: [], res: null, failed: true, prev: null };
        rebuild();
      } finally { inflight = null; }
      fire();
      return cache;
    })();
    return inflight;
  }

  // 지난 시즌 1위 (듀얼 화면을 열 때 한 번만 읽어요)
  async function loadPrev() {
    if (!on() || cache.failed) return null;
    if (cache.prev !== null) return cache.prev;
    try {
      const pk = SE.prevKey(SE.key());
      const qs = await col().where('season', '==', pk).get();
      const list = qs.docs.map((x) => Object.assign({ id: x.id }, x.data()));
      // 지난 시즌은 이미 끝났으니 마감이 지난 대결까지 모두 끝난 걸로 계산해요
      const top = [...compute(list, Date.now() + OPEN_MS * 2).players.values()].sort((a, b) => b.r - a.r || b.w - a.w)[0];
      cache.prev = top ? { uid: top.uid, r: top.r, k: pk } : { uid: '', r: 0, k: pk };
    } catch (e) { cache.prev = { uid: '', r: 0, k: '' }; }
    return cache.prev;
  }

  // 한 사람의 이번 시즌 기록 { r, w, l, d, streak, played, rank } — 아직 안 했으면 played 0
  function stat(uid) {
    const t = cache.res ? cache.res.players : new Map();
    const p = t.get(uid);
    if (!p) return { r: START, w: 0, l: 0, d: 0, streak: 0, played: 0, rank: 0 };
    const order = [...t.values()].sort((a, b) => b.r - a.r || b.w - a.w || (a.uid < b.uid ? -1 : 1));
    return { r: p.r, w: p.w, l: p.l, d: p.d, streak: p.streak, played: p.w + p.l + p.d, rank: order.findIndex((x) => x.uid === uid) + 1 };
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

  function patch(id, f) {
    const d = cache.list.find((x) => x.id === id);
    if (d) Object.assign(d, f);
    rebuild(); fire();
  }

  // ---------- 하는 일 ----------
  async function challenge(toUid, kind) {
    if (!on()) throw new Error('로그인 후에 쓸 수 있어요.');
    if (!KINDS[kind] || !toUid || toUid === me()) throw new Error('신청할 수 없어요.');
    await load();
    if (cache.failed) throw new Error('듀얼을 쓰려면 보안 규칙을 먼저 넣어야 해요.');
    if (openWith(toUid)) throw new Error('이 친구와는 이미 진행 중인 대결이 있어요.');
    const out = mine();
    if (out.outgoing.length >= MAX_OPEN) throw new Error(`동시에 ${MAX_OPEN}명까지만 신청할 수 있어요.`);
    const d = { a: me(), b: toUid, m: kind, season: SE.key(), seed: Math.floor(Math.random() * 2147483647), st: 'p', at: Date.now(), dl: 0, sa: null, sb: null, fa: false, fb: false, ea: 0, eb: 0 };
    const ref = await col().add(d);
    cache.list.push(Object.assign({ id: ref.id }, d)); rebuild(); fire();
  }
  async function accept(id) {
    const dl = Date.now() + OPEN_MS;
    await col().doc(id).update({ st: 'a', dl });
    patch(id, { st: 'a', dl });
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
      localStorage.removeItem(PEND_KEY);
      return true;
    } catch (e) {
      try { localStorage.setItem(PEND_KEY, JSON.stringify({ id, score })); } catch (x) { /* 저장 공간 없음 */ }
      console.warn('듀얼 점수 저장 실패', e);
      return false;
    }
  }
  async function flush() {
    let p = null;
    try { p = JSON.parse(localStorage.getItem(PEND_KEY) || 'null'); } catch (e) { p = null; }
    if (!p || !p.id || !on()) return;
    const d = cache.list.find((x) => x.id === p.id);
    if (d && (d.a === me() ? d.fa : d.fb)) { localStorage.removeItem(PEND_KEY); return; }
    await finish(p.id, p.score);
  }

  const leftText = (ms) => (ms >= 3600e3 ? `${Math.floor(ms / 3600e3)}시간 남음` : `${Math.max(1, Math.ceil(ms / 60e3))}분 남음`);

  window.AppDuel = {
    START, KINDS, OPEN_MS, MAX_OPEN,
    get failed() { return cache.failed; },
    get ready() { return !!cache.res; },
    stateOf, load, loadPrev, stat, table, mine, openWith, todo, sideOf, leftText, flush,
    challenge, accept, decline, cancel, begin, finish
  };
})();
