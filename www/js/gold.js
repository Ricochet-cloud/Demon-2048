// 골드와 일일 미션
// - 미션은 매일 오전 6시에 새로 바뀌고, 달성하면 상점의 미션 탭에서 "받기"를 눌러 골드를 받아요
// - 로그인했을 땐 골드·미션 상태·산 물건(owned)이 내 문서(game2048_users/{uid})에 저장돼서 기기를 바꿔도 같아요
//   받기/구매는 트랜잭션으로 처리해서 두 기기에서 동시에 눌러도 한 번만 지급돼요
// - 로그인 없이 쓰는 경우(firebase-config.js 가 비어 있을 때)는 이 기기 안에만 저장해요
// - 미션 내용이나 금액은 아래 설정에서만 바꾸면 돼요
(() => {
  'use strict';

  // ============ 설정 ============
  const DAY_START_HOUR = 6;               // 하루가 바뀌는 시각
  // 오늘 미션 = 기본(한 판) + 게임 목표 1 + 친구와 1 + 놀거리 1 (+ 이벤트·토너먼트가 열려 있으면 보너스) → 기본~놀거리 네 개를 다 하면 "전부 달성"
  // 날짜로 정해서 모두에게 같은 미션이 나와요. 순서는 날마다 한 칸씩 돌아요 (목표 3 · 친구 4 · 놀거리 5 → 60일마다 같은 조합)
  const GOALS = [
    { id: 'tile', tile: 256, reward: 20 },
    { id: 'score', score: 2500, reward: 20 },
    { id: 'tile', tile: 512, reward: 25 }
  ];
  // go: 누르면 가는 화면 (app.js 가 씀), need: 관리자 기능 스위치가 꺼져 있으면 그날은 대신 다른 걸로
  const M = {
    play:      { name: '게임 1판 끝내기', reward: 10, go: 'modes' },
    board:     { name: '커피바 방명록(칠판)에 한 줄 남기기', reward: 20, go: 'cafe', need: 'cafe', hint: '커피바 칠판에 적으면 돼요' },
    cheer:     { name: '친구에게 응원 보내기', reward: 20, go: 'board', hint: '우리 기록에서 친구 줄 밑 응원 보내기' },
    duel:      { name: '듀얼 신청·수락하거나 듀얼 한 판 끝내기', reward: 20, go: 'duel', need: 'duel' },
    challenge: { name: '오늘의 도전 한 판 하기', reward: 15, go: 'modes' },
    run:       { name: '타임어택이나 수 제한 한 판 하기', reward: 15, go: 'duel', need: 'duel', hint: '듀얼·토너먼트에서 그 규칙으로 끝까지 두면 돼요' },   // 두 규칙은 이제 듀얼에서만 있어요
    lp:        { name: '커피바에서 LP 골라 음악 틀기', reward: 15, go: 'cafe', need: 'cafe', hint: '선반의 판을 누르거나 ◀ ▶' },
    try:       { name: '상점에서 꾸미기 입혀 보기', reward: 15, go: 'shop:deco', hint: '꾸미기 탭에서 아무 칸이나 눌러 봐요' },
    joker:     { name: '조커카드 1장 쓰기', reward: 15, go: 'modes', hint: '없으면 조커카드 탭에서 살 수 있어요' },
    ev:        { name: '보너스: 배팅 이벤트 참가해서 점수 올리기', reward: 30, go: 'event', bonus: true },
    tn:        { name: '보너스: 토너먼트 참가하거나 경기 하기', reward: 30, go: 'tourney', need: 'tourney', bonus: true }
  };
  const SOCIAL = ['board', 'cheer', 'board', 'duel'];          // 방명록은 이틀에 한 번
  const PLAY = ['challenge', 'run', 'lp', 'try', 'joker'];
  const FALLBACK = { board: 'cheer', duel: 'cheer', lp: 'run', run: 'challenge' };   // 기능이 꺼진 날 대신할 미션
  const REWARD_ALL = 20;
  const STREAK_REWARDS = { 3: 30, 7: 100, 14: 200, 30: 500 };   // 연속 출석 N일째에 받는 골드 (하루 한 판 이상 해야 출석)
  const JOKER_PRICE = { undo: 30, erase: 40, shuffle: 50, upgrade: 80 };   // 조커카드 가격
  const JOKER_HOLD = 99;                                                    // 종류별로 가질 수 있는 최대 개수
  const KEY = 'game2048.gold.v1';

  const C = window.AppCloud;
  const pad = (n) => String(n).padStart(2, '0');
  const shiftDay = (key, days) => { const [y, m, d] = key.split('-').map(Number); const x = new Date(Date.UTC(y, m - 1, d + days)); return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}`; };
  const normJk = (j) => { const o = {}; Object.keys(JOKER_PRICE).forEach((k) => { const n = j && Number.isInteger(j[k]) ? j[k] : 0; o[k] = Math.max(0, Math.min(JOKER_HOLD, n)); }); return o; };
  const union = (a, b) => [...new Set([...(a || []), ...(b || [])])];

  function dayKey(date) {
    const x = new Date((date || new Date()).getTime() - DAY_START_HOUR * 3600e3);
    return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
  }
  const dayNo = (day) => { const [y, m, d] = day.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 86400000); };
  const flagOn = (k) => { try { return !k || !window.AppAdmin || !window.AppAdmin.flag || window.AppAdmin.flag(k) !== false; } catch (e) { return true; } };
  const goalOf = (day) => GOALS[dayNo(day) % GOALS.length];
  const pickOn = (id) => (flagOn(M[id].need) || !FALLBACK[id] ? id : pickOn(FALLBACK[id]));   // 대신할 것도 꺼졌으면 한 번 더 (lp → run → challenge)
  // 보너스가 지금 열려 있는지 (이벤트 진행 중 / 토너먼트 모집 중이거나 내 경기가 있음)
  function bonusOpen(id) {
    try {
      if (!C.enabled || !flagOn(M[id].need)) return false;
      if (id === 'ev') { const B = window.AppBetting, ev = B && B.current(); return !!ev && B.phase(ev) === 'live'; }
      if (id === 'tn') { const T = window.AppTourney, v = T && T.view(); return !!v && (v.phase === 'reg' || (v.phase === 'run' && T.mineIn(v.t))); }
    } catch (e) { /* 아직 못 읽었어요 */ }
    return false;
  }
  // 그날의 기본 미션 id 네 개 (전부 달성 판단에 써요)
  function baseIds(day) {
    const n = dayNo(day), soc = pickOn(SOCIAL[n % SOCIAL.length]);
    let ply = pickOn(PLAY[n % PLAY.length]);
    if (M[soc].go === M[ply].go) ply = pickOn(PLAY[(n + 1) % PLAY.length]);   // 같은 화면(커피바 둘)이 겹치면 다음 놀거리로
    return ['play', goalOf(day).id, soc, ply];
  }
  const nameOfGoal = (g) => (g.tile ? `${g.tile} 타일 만들기` : `한 판에서 ${g.score}점 넘기기`);
  // done: 오늘 이미 한 것 (한 보너스는 이벤트가 끝나도 받을 수 있게 남겨요)
  function missionList(day, done) {
    const g = goalOf(day);
    const out = baseIds(day).map((id) => (id === g.id
      ? { id, name: nameOfGoal(g), reward: g.reward, go: 'modes', kind: 'goal' }
      : Object.assign({ id, kind: id === 'play' ? 'base' : 'sys' }, M[id])));
    ['ev', 'tn'].forEach((id) => { if (bonusOpen(id) || (done || []).includes(id)) out.push(Object.assign({ id, kind: 'bonus' }, M[id])); });
    out.push({ id: 'all', name: '오늘 미션 전부 달성', reward: REWARD_ALL, kind: 'all', hint: '보너스는 빼고 위 네 개' });
    return out;
  }

  // ============ 이 기기에 저장된 상태 ============
  // owner: 이 상태가 어느 계정 것인지 (null 이면 로그인 없이 모은 것)
  let S = { gold: 0, day: '', done: [], claimed: [], owned: [], owner: null, streak: null, weekClaim: '', chDone: '', chClaim: '', evClaim: '', jokers: {} };
  try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 저장소를 못 써도 돼요 */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 무시 */ } };
  const changed = () => { save(); window.dispatchEvent(new Event('gold:change')); };

  function ensureToday() {
    const day = dayKey();
    if (S.day !== day) { S.day = day; S.done = []; S.claimed = []; save(); }
    return day;
  }

  // 달성한 미션 목록에 id 를 넣고, 그날 기본 미션 네 개를 다 하면 "전부 달성" 도 넣어요
  function addDone(list, id, day) {
    const out = union(list, id ? [id] : []);
    return baseIds(day || ensureToday()).every((k) => out.includes(k)) ? union(out, ['all']) : out;
  }

  // 연속 출석: 오늘 한 판을 끝냈을 때 하루에 한 번 올려요 (어제도 했으면 +1, 아니면 1부터 다시)
  const newStreak = () => ({ last: '', n: 0, claimed: 0 });
  function bump(st, day) {
    st = st || newStreak();
    if (st.last === day) return st;
    const cont = st.last === shiftDay(day, -1);
    return { last: day, n: cont ? st.n + 1 : 1, claimed: cont ? st.claimed : 0 };
  }
  const streakAlive = (st, day) => !!st && (st.last === day || st.last === shiftDay(day, -1));
  const nextMilestone = (st) => Object.keys(STREAK_REWARDS).map(Number).find((m) => m > ((st && st.claimed) || 0));

  // ============ 클라우드 (트랜잭션) ============
  // mutate(cur) 가 새 상태를 돌려주면 한 번에 저장해요. 던지면 아무것도 바뀌지 않아요.
  async function cloudUpdate(mutate) {
    const day = ensureToday();
    const next = await C.tx(async (t, ref) => {
      const snap = await t.get(ref);
      const d = snap.exists ? snap.data() : {};
      const same = d.daily && d.daily.day === day;
      const guest = S.owner == null;
      const cur = {
        gold: typeof d.gold === 'number' ? d.gold : (guest ? S.gold : 0),                 // 처음 로그인할 때만 로그인 없이 모은 골드를 가져와요
        owned: Array.isArray(d.owned) ? d.owned : (guest ? S.owned : []),
        day,
        done: union(same ? d.daily.done : [], S.day === day ? S.done : []),
        jokers: normJk(d.jokers && typeof d.jokers === 'object' ? d.jokers : (guest ? S.jokers : null)),
        weekClaim: typeof d.weekClaim === 'string' ? d.weekClaim : '',
        chDone: typeof d.chDone === 'string' ? d.chDone : '',
        chClaim: typeof d.chClaim === 'string' ? d.chClaim : '',
        evClaim: typeof d.evClaim === 'string' ? d.evClaim : '',
        evDoc: d.ev && typeof d.ev === 'object' ? d.ev : null,   // 지금 참가 중인 이벤트 기록 (골드 걸기에서 확인용)
        streak: (d.streak && typeof d.streak.n === 'number') ? d.streak : (guest ? S.streak : null),
        claimed: same ? [...(d.daily.claimed || [])] : (guest && typeof d.gold !== 'number' && S.day === day ? S.claimed : [])
      };
      if (cur.done.includes('play')) cur.streak = bump(cur.streak, day);   // 오늘 한 판을 끝냈으면 출석
      const nx = mutate(cur);
      const out = { gold: nx.gold, owned: nx.owned, jokers: normJk(nx.jokers), weekClaim: nx.weekClaim || '', chDone: nx.chDone || '', chClaim: nx.chClaim || '', evClaim: nx.evClaim || '', streak: nx.streak || newStreak(), daily: { day, done: nx.done, claimed: nx.claimed } };
      if (nx.evNew) {   // 골드를 걸고 편을 고를 때: 골드 빼기와 참가 기록을 한 번에 저장해요
        out.ev = nx.evNew;
        if (cur.evDoc && cur.evDoc.id && cur.evDoc.id !== nx.evNew.id) out.evp = cur.evDoc;   // 앞 이벤트 기록은 evp 로 남겨요 (betting.js 집계용)
      }
      t.set(ref, out, { merge: true });
      const keep = Object.assign({}, nx); delete keep.evNew; delete keep.evDoc;
      return keep;
    });
    S = Object.assign(S, next, { owner: C.uid });
    changed();
    return next;
  }

  const userError = (msg) => Object.assign(new Error(msg), { user: true });
  const needNet = () => userError('인터넷 연결이 필요해요. 잠시 뒤에 다시 눌러 주세요.');

  // 로그인 상태면 클라우드로, 아니면 이 기기 안에서 바꿔요
  async function update(mutate) {
    if (C.enabled) {
      if (!C.loaded) throw needNet();
      try { return await cloudUpdate(mutate); }
      catch (e) { if (e.user) throw e; console.warn('골드 저장 실패', e); throw needNet(); }
    }
    const day = ensureToday();
    const nx = mutate({ gold: S.gold, owned: [...S.owned], jokers: normJk(S.jokers), day, done: [...S.done], claimed: [...S.claimed], weekClaim: S.weekClaim || '', chDone: S.chDone || '', chClaim: S.chClaim || '', evClaim: S.evClaim || '', streak: S.done.includes('play') ? bump(S.streak, day) : S.streak });
    S = Object.assign(S, nx); changed();
    return nx;
  }

  // ============ 미션 진행 ============
  let toastTimer = null;
  function toast(msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // 오늘 미션에 있는 것만 적어요 (보너스는 열려 있을 때만)
  function mark(id) {
    const day = ensureToday();
    if (S.done.includes(id)) return;
    if (id !== 'play' && !baseIds(day).includes(id) && !(M[id] && M[id].bonus && bonusOpen(id))) return;
    const hadAll = S.done.includes('all');
    S.done = addDone(S.done, id, day);
    if (id === 'play') S.streak = bump(S.streak, S.day);
    changed();
    const nm = id === 'play' ? '' : (M[id] ? M[id].name.replace(/^보너스: /, '') : '');
    toast(!hadAll && S.done.includes('all') ? '오늘 미션을 모두 달성했어요! 상점에서 보상을 받아요' : `미션 달성${nm && M[id] ? ' (' + nm + ')' : ''}! 상점에서 보상을 받아요`);
    if (C.enabled && C.loaded) cloudUpdate((cur) => Object.assign(cur, { done: addDone(cur.done, id, cur.day) })).catch((e) => console.warn('미션 저장 실패', e));
  }

  window.addEventListener('game2048:over', () => mark('play'));
  window.addEventListener('game2048:win', () => mark('play'));
  window.addEventListener('game2048:merge', (e) => {
    const g = goalOf(ensureToday());
    if (!g.tile) return;
    const top = Math.max(...((e.detail && e.detail.values) || [0]));
    if (top >= g.tile) mark('tile');
  });
  window.addEventListener('game2048:score', (e) => { const g = goalOf(ensureToday()); if (g.score && e.detail && e.detail.score >= g.score) mark('score'); });
  window.addEventListener('game2048:challenge', () => mark('challenge'));
  window.addEventListener('game2048:run', () => mark('run'));   // 타임어택·수 제한 규칙 듀얼·토너먼트를 끝까지 둔 판 (game.js endRun)

  // 로그인 직후 / 클라우드를 다 받은 뒤: 계정 기준으로 맞춰요
  const onCloud = () => {
    if (S.owner && S.owner !== C.uid) S = { gold: 0, day: '', done: [], claimed: [], owned: [], owner: null, other: true, jokers: {} };   // 다른 계정 상태는 버려요
    ensureToday();
    cloudUpdate((cur) => withTt(cur)).catch((e) => console.warn('골드 동기화 실패', e));
  };
  window.addEventListener('cloud:ready', onCloud);
  if (C.loaded) window.addEventListener('DOMContentLoaded', onCloud, { once: true });   // 이 파일보다 로그인이 먼저 끝났으면 신호를 놓쳤으니 직접 받아요

  // 지금 쓰는 타일 테마: 테마는 이 기기에 저장되지만, 친구 방에서 보이도록 계정 owned 에 'tt:<테마 id>' 표시 하나로 남겨요 (규칙 변경 없음)
  const TT_RE = /^tt:/;
  const ttOf = (owned) => { const x = (owned || []).find((k) => TT_RE.test(String(k))); return x ? String(x).slice(3) : ''; };
  const myTt = () => (window.AppThemes ? window.AppThemes.get().id : '');
  function withTt(cur) {
    const id = myTt();
    if (!id || ttOf(cur.owned) === id) return cur;
    return Object.assign(cur, { owned: [...cur.owned.filter((x) => !TT_RE.test(String(x))), 'tt:' + id] });
  }
  let ttTimer = 0;
  window.addEventListener('themechange', () => {   // 프로필에서 여러 개를 눌러 볼 수 있어서 잠깐 기다렸다가 한 번만 저장해요
    clearTimeout(ttTimer);
    ttTimer = setTimeout(() => {
      if (!C.enabled || !C.loaded || ttOf(S.owned) === myTt()) return;
      cloudUpdate((cur) => withTt(cur)).catch((e) => console.warn('타일 테마 저장 실패', e));
    }, 1500);
  });

  // ============ 밖으로 열어 두는 것 ============
  // 타임어택('ta')·수 제한('ml') 주간 최고 기록: 산 물건 목록에 'ta:주시작일:점수' 표시 하나로 남겨요 (규칙을 안 바꿔도 돼요. 지난주 표시는 새로 올릴 때 지워져요)
  const RUN_KINDS = ['ta', 'ml'];
  function runOf(owned, kind, week) {
    let best = 0;
    (owned || []).forEach((x) => {
      const m = /^(ta|ml):(\d{4}-\d{2}-\d{2}):(\d{1,7})$/.exec(String(x));
      if (m && m[1] === kind && m[2] === week) best = Math.max(best, +m[3]);
    });
    return best;
  }

  // 듀얼 포인트: 산 물건 목록에 'dp:<포인트>:<정산한 마지막 대결 시각>' 표시 하나로 남겨요 (바뀔 때마다 이 표시만 새로 써요)
  const DP_RE = /^dp:(\d{1,7}):(\d{1,14})$/;
  function dpOf(owned) {
    let bal = 0, seen = 0;
    (owned || []).forEach((x) => { const m = DP_RE.exec(String(x)); if (m) { bal = +m[1]; seen = +m[2]; } });
    return { bal, seen };
  }
  const withDp = (owned, bal, seen) => [...owned.filter((x) => !DP_RE.test(String(x))), `dp:${bal}:${seen}`];

  // 커피바 단골 도장: 산 물건 목록에 'cf:<모은 도장>:<마지막으로 찍은 날>:<그날 찍은 것>' 표시 하나로 남겨요 (규칙을 안 바꿔도 돼요)
  // 그날 찍은 것은 비트로 1 = 들르기, 2 = 보너스(방명록·인사). 하루에 최대 2개예요
  const CF_RE = /^cf:(\d{1,6}):(\d{4}-\d{2}-\d{2}):([0-3])$/;
  const CF_BIT = { visit: 1, bonus: 2 };
  const CF_CARD = 10;                       // 도장 카드 한 장 칸 수. 한 장을 다 채울 때마다 조커 1장 (고양이 모카의 '한 잔 서비스')
  const CFK_RE = /^cfk:(\d{1,6})$/;         // 'cfk:<조커를 받은 카드 수>'
  const cfkOf = (owned) => { let k = 0; (owned || []).forEach((x) => { const r = CFK_RE.exec(String(x)); if (r) k = Math.max(k, +r[1]); }); return k; };
  function cfOf(owned, day) {
    let n = 0, d = '', m = 0;
    (owned || []).forEach((x) => { const r = CF_RE.exec(String(x)); if (r && +r[1] >= n) { n = +r[1]; d = r[2]; m = +r[3]; } });
    return { n, day: d, today: d === day ? m : 0 };
  }

  // 무한의 피라미드: 산 물건 목록에 'pt:<깬 가장 높은 층>' 표시 하나 + 받은 보물 'pyr:<보물>' 로 남겨요 (규칙을 안 바꿔도 돼요. 친구 층 순위도 이걸 읽어요)
  const PT_RE = /^pt:(\d{1,4})$/;
  // 잊혀진 파라오가 열어 준(건너뛴) 층: 'pys:<층.층.층>' 표시 하나. 그 층은 첫 골드를 반만 받고, 나중에 직접 깨면 나머지를 받아요
  const PYS_RE = /^pys:([\d.]{0,300})$/;
  const PST_RE = /^pst:([0-3]{1,50})$/;
  const pstOf = (owned) => { const a = new Array(50).fill(0); (owned || []).forEach((x) => { const r = PST_RE.exec(String(x)); if (r) [...r[1]].forEach((c, i) => { a[i] = Math.max(a[i], +c); }); }); return a; };
  const pysOf = (owned) => { let out = []; (owned || []).forEach((x) => { const r = PYS_RE.exec(String(x)); if (r) out = r[1].split('.').filter(Boolean).map(Number); }); return out; };
  const withPys = (owned, list) => [...owned.filter((x) => !PYS_RE.test(String(x))), ...(list.length ? ['pys:' + [...new Set(list)].sort((a, b) => a - b).join('.')] : [])];
  // 관리자 초기화 표시 'pyrs:<시각>': 이보다 먼저 저장된 기기 기록은 버려요 (pyramid.js)
  const PYRS_RE = /^pyrs:(\d{1,15})$/;
  const pyrsOf = (owned) => { let k = 0; (owned || []).forEach((x) => { const r = PYRS_RE.exec(String(x)); if (r) k = Math.max(k, +r[1]); }); return k; };
  const ptOf = (owned) => { let k = 0; (owned || []).forEach((x) => { const r = PT_RE.exec(String(x)); if (r) k = Math.max(k, +r[1]); }); return k; };

  // 끝까지 한 판 수 (게임 오버로 끝난 판). 서버 기록과 합친 값이라 기기를 바꿔도 이어져요
  const playsNow = () => { try { return (window.Game2048 && window.Game2048.records().plays) || 0; } catch (e) { return 0; } };
  // 몬스터 뽑기권 (12/23, 관리자가 줘요): owned 에 종류마다 표시 하나 'mne:<종류>:<장수>'. e = 확률 그대로 알 뽑기, n·a·r·h·l = 그 등급에서 무작위 1마리 (쓰기는 monster.js eggTkTx)
  const EGG_TK = { e: '몬스터 알 뽑기권', n: '일반 뽑기권', a: '고급 뽑기권', r: '희귀 뽑기권', h: '영웅 뽑기권', l: '전설 뽑기권' };
  const MNE_RE = /^mne:([enarhl]):(\d{1,3})$/, EGG_ITEM_RE = /^egg:([enarhl]):([1-9]\d?)$/;   // 선물 물건 'egg:<종류>:<장수>'
  const EGG_TK_MAX = 999;
  function eggTkOf(owned) {
    const out = { e: 0, n: 0, a: 0, r: 0, h: 0, l: 0 };
    (owned || []).forEach((x) => { const r = MNE_RE.exec(String(x)); if (r) out[r[1]] += +r[2]; });
    return out;
  }
  // 장수를 add 만큼 더한(빼면 음수) 새 owned. 0장이면 표시를 지워요
  function withEggTk(owned, kind, add) {
    const n = Math.max(0, Math.min(EGG_TK_MAX, eggTkOf(owned)[kind] + add));
    const rest = (owned || []).filter((x) => { const r = MNE_RE.exec(String(x)); return !(r && r[1] === kind); });
    return n ? [...rest, `mne:${kind}:${n}`] : rest;
  }
  const eggItem = (v) => { const r = EGG_ITEM_RE.exec(String(v || '')); return r ? { kind: r[1], n: +r[2], name: `${EGG_TK[r[1]]} ${+r[2]}장` } : null; };
  const GIFT_ITEM_RE = /^(title:[A-Za-z0-9_-]{1,40}|mon:[a-z0-9]{1,12}|egg:[enarhl]:[1-9]\d?)$/;   // 선물로 줄 수 있는 물건: 칭호 · 전설 몬스터 선택권(mon:l → owned 'mnv:l:<선물id>', monster.js 에서 골라 써요) · 몬스터 뽑기권(egg:<종류>:<장수>) · 한정 몬스터(mon:<몬스터 id>, 1/2)

  const CP_BIT = { 512: 1, 1024: 2, 2048: 4, 4096: 8 };
  const cpKey = (x) => `cp:${x.wk}:${String(x.who).slice(0, 10)}:`;
  const cpOf = (owned, x) => { const pre = cpKey(x), m = owned.find((o) => String(o).startsWith(pre)); return m ? Number(String(m).slice(pre.length)) || 0 : 0; };

  window.AppGold = {
    EGG_TK, EGG_TK_MAX, eggTkOf, withEggTk, eggItem,   // 몬스터 뽑기권 (monster.js · gift.js · admin-users.js · admin-system.js)
    dayKey,
    runOf,
    async saveRun(kind, week, score) {
      if (!RUN_KINDS.includes(kind) || !/^\d{4}-\d{2}-\d{2}$/.test(String(week)) || !Number.isInteger(score) || score < 1 || score > 9999999) return false;
      if (score <= runOf(S.owned, kind, week)) return false;   // 이번 주 최고가 아니면 쓰지 않아요
      await update((cur) => {
        const owned = cur.owned.filter((x) => !String(x).startsWith(kind + ':'));
        owned.push(`${kind}:${week}:${score}`);
        return Object.assign(cur, { owned });
      });
      return true;
    },
    // 커피바 단골 도장 { n: 모은 도장, today: 오늘 찍은 것(비트 1 들르기 · 2 보너스) }
    cafeStamps() { return cfOf(S.owned, ensureToday()); },
    cafeStampsOf(owned) { return cfOf(owned, '').n; },   // 친구 문서의 owned 로 그 친구의 도장 수 (등급 배지·칠판 글씨 색)
    // 도장 찍기 (kind: 'visit' 들르기 | 'bonus' 방명록·인사). 오늘 이미 찍었으면 null, 찍었으면 { n: 찍은 뒤 도장 수, kind }
    // 두 기기에서 동시에 해도 트랜잭션 안에서 다시 봐서 한 번만 찍혀요
    async cafeStamp(kind) {
      const bit = CF_BIT[kind];
      if (!bit) return null;
      if (cfOf(S.owned, ensureToday()).today & bit) return null;   // 이 기기에서 이미 찍은 날이면 서버에 묻지 않아요
      let out = null;
      await update((cur) => {
        const c = cfOf(cur.owned, cur.day);
        if (c.today & bit) return cur;
        const n = Math.min(999999, c.n + 1);
        out = { n, kind };
        return Object.assign(cur, { owned: [...cur.owned.filter((x) => !CF_RE.test(String(x))), `cf:${n}:${cur.day}:${c.today | bit}`] });
      });
      return out;
    },
    // 다 채운 도장 카드 몫의 조커를 받아요 (못 받은 카드가 여러 장이면 한꺼번에). 받은 조커 종류 목록을 돌려줘요
    cafeCardsDue() { return Math.max(0, Math.floor(cfOf(S.owned, '').n / CF_CARD) - cfkOf(S.owned)); },
    async cafeCardJoker() {
      if (!this.cafeCardsDue()) return [];
      const got = [];
      await update((cur) => {
        const full = Math.floor(cfOf(cur.owned, cur.day).n / CF_CARD), done = cfkOf(cur.owned);
        if (full <= done) return cur;
        const jk = normJk(cur.jokers);
        for (let k = done; k < full; k++) {
          const can = Object.keys(JOKER_PRICE).filter((x) => jk[x] < JOKER_HOLD);
          if (!can.length) break;   // 조커가 다 꽉 찼으면 그 카드 몫은 넘어가요
          const p = can[Math.floor(Math.random() * can.length)]; jk[p]++; got.push(p);
        }
        return Object.assign(cur, { jokers: jk, owned: [...cur.owned.filter((x) => !CFK_RE.test(String(x))), 'cfk:' + full] });
      });
      return got;
    },
    // 피라미드: 깬 가장 높은 층 (owned 를 주면 그 친구 것)
    pyramidTop(owned) { return ptOf(owned || S.owned); },
    tileThemeOf(owned) { return ttOf(owned || S.owned); },   // 친구 문서의 owned 로 그 친구가 쓰는 타일 테마 id ('' = 아직 모름)
    pyramidResetAt(owned) { return pyrsOf(owned || S.owned); },
    // 내 피라미드 기록 지우기 (관리자 화면용): 층·보물·파라오 표시를 지우고 초기화 시각을 남겨요. 받은 골드·칭호·꾸미기는 그대로
    async pyramidReset() {
      const at = Date.now();
      await update((cur) => Object.assign(cur, { owned: [...cur.owned.filter((x) => !PT_RE.test(String(x)) && !PYS_RE.test(String(x)) && !PST_RE.test(String(x)) && !/^psr:/.test(String(x)) && !PYRS_RE.test(String(x)) && !/^pyr:/.test(String(x))), 'pyrs:' + at] }));
      return at;
    },
    // 피라미드 n층까지 깼다고 남기고, 새로 깬 층마다 보상을 한 번씩 줘요 (기기에서 먼저 여러 층을 깼으면 한꺼번에).
    // rewardOf(층) → { gold, jokers(true 면 종류마다 1장), item·items(owned 에 넣을 보물·칭호 표시) }. 돌려주는 값: { from, to, gold, jokers: [종류], items } 또는 이미 남겨 뒀으면 null
    pyramidSkips(owned) { return pysOf(owned || S.owned); },
    // skipped: 파라오가 열어 준 층 번호들 (그 층은 골드 반만)
    async pyramidClear(n, rewardOf, skipped) {
      let got = null;
      await update((cur) => {
        got = null;
        const from = ptOf(cur.owned);
        if (!(n > from)) return cur;
        const jk = normJk(cur.jokers), jks = [], items = [], sk = pysOf(cur.owned);
        let gold = 0;
        for (let k = from + 1; k <= n; k++) {
          const r = rewardOf(k) || {};
          const g = Math.max(0, r.gold | 0), skip = (skipped || []).includes(k);
          gold += skip ? Math.floor(g / 2) : g;
          if (skip) sk.push(k);
          if (r.jokers) Object.keys(JOKER_PRICE).forEach((p) => { if (jk[p] < JOKER_HOLD) { jk[p]++; jks.push(p); } });
          [].concat(r.item || [], r.items || []).forEach((it) => { if (it && !cur.owned.includes(it) && !items.includes(it)) items.push(it); });
        }
        got = { from, to: n, gold, jokers: jks, items };
        return Object.assign(cur, { gold: (cur.gold || 0) + gold, jokers: jk, owned: withPys([...cur.owned.filter((x) => !PT_RE.test(String(x))), ...items, 'pt:' + n], sk) });
      });
      return got;
    },
    // 파라오가 열어 준 층을 직접 깼을 때: 표시를 지우고 못 받은 골드를 줘요. 받은 골드(이미 지웠으면 0)를 돌려줘요
    async pyramidRedeem(k, gold) {
      let got = 0;
      await update((cur) => {
        got = 0;
        const sk = pysOf(cur.owned);
        if (!sk.includes(k)) return cur;
        got = Math.max(0, gold | 0);
        return Object.assign(cur, { gold: (cur.gold || 0) + got, owned: withPys(cur.owned, sk.filter((x) => x !== k)) });
      });
      return got;
    },
    // 피라미드 층 별점: owned 'pst:<50자리 0~3>' (n층 = n번째 자리). 별 보상은 'psr:<개수>' 로 한 번만
    pyramidStars(owned) { return pstOf(owned || S.owned); },
    // list: 이 기기의 층별 별(0~3, 50개). 계정보다 높은 칸만 올리고, 새로 넘은 보상(tiers [{at, gold, item}])을 줘요. 돌려주는 값 { total, gold, items } 또는 바뀐 게 없으면 null
    async pyramidStarsPut(list, tiers) {
      let got = null;
      await update((cur) => {
        got = null;
        const a = pstOf(cur.owned); let up = false;
        for (let i = 0; i < 50; i++) { const v = Math.max(0, Math.min(3, list[i] | 0)); if (v > a[i]) { a[i] = v; up = true; } }
        const total = a.reduce((x, y) => x + y, 0), add = [];
        let gold = 0;
        (tiers || []).forEach((t) => { if (total >= t.at && !cur.owned.includes('psr:' + t.at)) { gold += Math.max(0, t.gold | 0); add.push('psr:' + t.at); if (t.item && !cur.owned.includes(t.item)) add.push(t.item); } });
        if (!up && !add.length) return cur;
        got = { total, gold, items: add.filter((x) => !/^psr:/.test(x)) };
        return Object.assign(cur, { gold: (cur.gold || 0) + gold, owned: [...cur.owned.filter((x) => !PST_RE.test(String(x))), 'pst:' + a.join(''), ...add] });
      });
      return got;
    },
    // 피라미드 주민 표시 하나 남기기 (예: 'mummy' → 'pyr:mummy' = 아무무 붕대 다 모음). 이미 있으면 그대로
    async pyramidMark(id) {
      if (!/^[a-z0-9-]{1,20}$/.test(String(id))) return;
      await update((cur) => (cur.owned.includes('pyr:' + id) ? cur : Object.assign(cur, { owned: [...cur.owned, 'pyr:' + id] })));
    },
    // 내 몬스터 타일 배치 저장 (montile.js): fn(owned) → 새 owned
    async saveMonTile(fn) { await update((cur) => Object.assign(cur, { owned: fn([...cur.owned]) })); },
    // 몬스터 키우기 (monster.js): fn(cur) 가 cur.gold·cur.owned 를 바꿔서 돌려줘요. 골드 빼기와 몬스터 표시를 한 번에 저장해요 (트랜잭션이 다시 돌면 fn 도 다시 불려요)
    async monTx(fn) {
      await update((cur) => {
        const before = cur.owned;
        const nx = fn(Object.assign({}, cur, { owned: [...before] }));
        if (!Number.isInteger(nx.gold) || nx.gold < 0) throw userError('골드가 모자라요.');
        if (nx.owned.some((x) => !before.includes(x) && !/^m(n[a-z]?|r[bs]|a[bcdw]):[a-z0-9:]{1,30}$/.test(String(x)))) throw userError('저장할 수 없어요.');   // 몬스터 표시만 바꿀 수 있어요 (ma[bcdw]: 결투장 진행·챔피언별 첫 격파·오늘의 도전자, arena.js)
        return Object.assign(cur, { gold: nx.gold, owned: nx.owned });
      });
    },
    dp() { return dpOf(S.owned); },
    // 듀얼 포인트 정산: fn(이미 정산한 시각) → { add: 더할 포인트, seen: 이번에 정산한 마지막 시각 }. 두 기기에서 동시에 해도 한 번만 들어가요 (트랜잭션 안에서 다시 계산해요)
    async settleDp(fn) {
      let out = null;
      await update((cur) => {
        const { bal, seen } = dpOf(cur.owned);
        const r = fn(seen) || {};
        const add = Math.max(0, Math.floor(r.add) || 0), ns = Math.max(seen, Math.floor(r.seen) || 0);
        if (!add && ns <= seen) return cur;
        const nb = Math.min(9999999, bal + add);
        out = { add, bal: nb };
        return Object.assign(cur, { owned: withDp(cur.owned, nb, ns) });
      });
      return out;
    },
    // 카드 테두리: 사기(포인트) / 챔피언 전용 받기(무료) / 쓰기·벗기
    async buyEdge(id) {
      const e = window.AppEdges && window.AppEdges.byId(id);
      if (!e || e.champ || e.tourney || e.plays || e.tnw || e.rvw || e.gift) throw userError('살 수 없는 테두리예요.');
      await update((cur) => {
        if (cur.owned.includes('ed:' + id)) throw userError('이미 가지고 있어요.');
        const { bal, seen } = dpOf(cur.owned);
        if (bal < e.price) throw userError('듀얼 포인트가 모자라요.');
        return Object.assign(cur, { owned: [...withDp(cur.owned, bal - e.price, seen), 'ed:' + id] });
      });
    },
    async claimEdge(id) {
      const e = window.AppEdges && window.AppEdges.byId(id);
      if (!e || !(e.champ || e.tourney || e.plays || e.tnw || e.rvw || e.cafe)) throw userError('받을 수 없는 테두리예요.');
      if (e.cafe && cfOf(S.owned, '').n < e.cafe) throw userError(`커피바 단골 도장 ${e.cafe}개를 모으면 받을 수 있어요.`);
      if (e.rvw && this.rivalRecord().w < e.rvw) throw userError(`라이벌전 ${e.rvw}승을 채우면 받을 수 있어요.`);
      if (e.plays && playsNow() < e.plays) throw userError(`${e.plays}판을 채우면 받을 수 있어요.`);
      if (e.tnw) {   // 토너먼트 우승 횟수 테두리: 받기 직전에 대회 기록을 다시 세어 확인해요
        const T = window.AppTourney, n = T && T.myWins ? await T.myWins(true) : 0;
        if (n < e.tnw) throw userError(`토너먼트 우승 ${e.tnw}회를 채우면 받을 수 있어요. (지금 ${n}회)`);
      }
      await update((cur) => (cur.owned.includes('ed:' + id) ? cur : Object.assign(cur, { owned: [...cur.owned, 'ed:' + id] })));
    },
    // 판수 칭호 받기: 끝까지 한 판 수(plays)를 채운 칭호를 owned 에 넣어요. 그 판수로 받을 수 있는 테두리(진흙탕)도 같이 넣어요
    // 돌려주는 값: 새로 들어온 것 목록 (예: ['title:pl-1000', 'ed:mud'])
    async claimPlays(titleId) {
      const t = (window.SHOP.titles || []).find((x) => x.id === titleId && x.plays > 0 && !x.off);
      if (!t) throw userError('받을 수 없는 칭호예요.');
      const n = playsNow();
      if (n < t.plays) throw userError(`${t.plays}판을 채우면 받을 수 있어요. (지금 ${n}판)`);
      const keys = ['title:' + t.id].concat((window.AppEdges ? window.AppEdges.LIST : []).filter((e) => e.plays && e.plays <= t.plays).map((e) => 'ed:' + e.id));
      let added = [];
      await update((cur) => {
        added = keys.filter((k) => !cur.owned.includes(k));
        return added.length ? Object.assign(cur, { owned: [...cur.owned, ...added] }) : cur;
      });
      return added;
    },
    playsNow: () => playsNow(),
    // 라이벌전(주간): 지난주 결과를 산 물건 목록에 'rvw:주'(이김)·'rvl:주'(짐)·'rvd:주'(비김) 로 남겨요 (주마다 한 번)
    // 이기면 조커카드 1장(가득 찬 종류는 빼고 아무거나). 돌려주는 값: { res, joker: 받은 조커 종류 또는 '' }
    async claimRival(weekKey, res) {
      const k = String(weekKey || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !['w', 'l', 'd'].includes(res)) throw userError('기록할 수 없는 라이벌전이에요.');
      let joker = '';
      await update((cur) => {
        if (['rvw:', 'rvl:', 'rvd:'].some((p) => cur.owned.includes(p + k))) throw userError('이미 기록했어요.');
        const out = { owned: [...cur.owned, `rv${res}:${k}`] };
        if (res === 'w') {
          const jk = normJk(cur.jokers), can = Object.keys(JOKER_PRICE).filter((x) => jk[x] < JOKER_HOLD);
          if (can.length) { joker = can[Math.floor(Math.random() * can.length)]; jk[joker]++; out.jokers = jk; }
        }
        return Object.assign(cur, out);
      });
      return { res, joker };
    },
    // 라이벌전 전적 { w, l, d, last: { k, res } | null } (산 물건 목록의 표시를 세요)
    rivalRecord(owned) {
      const o = { w: 0, l: 0, d: 0, last: null };
      (owned || S.owned).forEach((x) => {
        const m = /^rv([wld]):(\d{4}-\d{2}-\d{2})$/.exec(String(x));
        if (!m) return;
        o[m[1]]++;
        if (!o.last || m[2] > o.last.k) o.last = { k: m[2], res: m[1] };
      });
      return o;
    },
    // 라이벌전 승리 칭호 받기 (shopdata titles 의 rvw: 이긴 주 수). 그 승수로 받을 수 있는 테두리(edges.js rvw)도 같이 넣어요
    async claimRivalTitle(titleId) {
      const t = (window.SHOP.titles || []).find((x) => x.id === titleId && x.rvw > 0 && !x.off);
      if (!t) throw userError('받을 수 없는 칭호예요.');
      const n = this.rivalRecord().w;
      if (n < t.rvw) throw userError(`라이벌전 ${t.rvw}승을 채우면 받을 수 있어요. (지금 ${n}승)`);
      const keys = ['title:' + t.id].concat((window.AppEdges ? window.AppEdges.LIST : []).filter((e) => e.rvw && e.rvw <= t.rvw).map((e) => 'ed:' + e.id));
      let added = [];
      await update((cur) => {
        added = keys.filter((k) => !cur.owned.includes(k));
        return added.length ? Object.assign(cur, { owned: [...cur.owned, ...added] }) : cur;
      });
      return added;
    },
    // 테두리를 빼요. 쓰고 있었으면 벗겨요
    async dropEdge(id) {
      await update((cur) => (cur.owned.some((x) => x === 'ed:' + id || x === 'eq:' + id) ? Object.assign(cur, { owned: cur.owned.filter((x) => x !== 'ed:' + id && x !== 'eq:' + id) }) : cur));
    },
    async setEdge(id) {
      await update((cur) => {
        if (id && !cur.owned.includes('ed:' + id)) throw userError('가지고 있지 않아요.');
        const owned = cur.owned.filter((x) => !/^eq:/.test(String(x)));
        if (id) owned.push('eq:' + id);
        return Object.assign(cur, { owned });
      });
    },
    // 상태 메시지 말풍선 색 (bubble.js): 색 6자리, 빈 값이면 기본 색으로
    async setBubble(hex) {
      if (hex && !/^[0-9a-f]{6}$/.test(hex)) throw userError('쓸 수 없는 색이에요.');
      await update((cur) => Object.assign(cur, { owned: [...cur.owned.filter((x) => !/^bub:/.test(String(x))), ...(hex ? ['bub:' + hex] : [])] }));
    },
    // 듀얼 승리 모션 (winfx.js): 골드로 사기 / 쓰기 (빈 값이면 기본 망치로)
    async buyWinFx(id) {
      const e = window.WinFx && window.WinFx.byId(id);
      if (!e) throw userError('살 수 없는 승리 모션이에요.');
      await update((cur) => {
        if (cur.owned.includes('wf:' + id)) throw userError('이미 가지고 있어요.');
        if ((cur.gold || 0) < e.price) throw userError('골드가 모자라요.');
        return Object.assign(cur, { gold: cur.gold - e.price, owned: [...cur.owned.filter((x) => !/^wq:/.test(String(x))), 'wf:' + id, 'wq:' + id] });   // 사면 바로 써요
      });
    },
    async setWinFx(id) {
      await update((cur) => {
        if (id && !cur.owned.includes('wf:' + id)) throw userError('가지고 있지 않아요.');
        const owned = cur.owned.filter((x) => !/^wq:/.test(String(x)));
        if (id) owned.push('wq:' + id);
        return Object.assign(cur, { owned });
      });
    },
    get gold() { return S.gold || 0; },
    owns(id) { return S.owned.includes(id); },
    ownedList() { return [...S.owned]; },
    // 조커카드: 가진 개수 { undo, erase, shuffle, upgrade } / 가격표 / 사기 / 쓰기 (쓰면 개수가 하나 줄어요)
    jokers() { return normJk(S.jokers); },
    JOKER_PRICE,
    async buyJoker(kind) {
      const price = JOKER_PRICE[kind];
      if (!price) throw userError('살 수 없는 물건이에요.');
      await update((cur) => {
        const jk = normJk(cur.jokers);
        if (jk[kind] >= JOKER_HOLD) throw userError(`더 가질 수 없어요. (최대 ${JOKER_HOLD}장)`);
        if ((cur.gold || 0) < price) throw userError('골드가 모자라요.');
        jk[kind]++;
        return Object.assign(cur, { gold: cur.gold - price, jokers: jk });
      });
    },
    async useJoker(kind) {
      if (!JOKER_PRICE[kind]) throw userError('쓸 수 없는 조커예요.');
      await update((cur) => {
        const jk = normJk(cur.jokers);
        if (jk[kind] <= 0) throw userError('조커카드가 없어요. 상점에서 살 수 있어요.');
        jk[kind]--;
        return Object.assign(cur, { jokers: jk });
      });
      mark('joker');
    },
    // 오늘 미션 [{ id, name, reward, state: 'doing' | 'ready' | 'claimed' }]
    missions() {
      const day = ensureToday();
      return missionList(day, S.done).map((m) => Object.assign({}, m, { state: S.claimed.includes(m.id) ? 'claimed' : S.done.includes(m.id) ? 'ready' : 'doing' }));
    },
    // 다른 곳(커피바·듀얼·응원 등)에서 미션을 했을 때 불러요 — 오늘 미션에 없으면 아무 일도 없어요
    mission(id) { try { mark(id); } catch (e) { console.warn('미션 표시 실패', e); } },
    claimable() { return this.missions().filter((m) => m.state === 'ready').length + (this.streak().ready ? 1 : 0); },
    // 연속 출석 { n: 연속 일수, today: 오늘 출석했는지, next: 다음 보상 일수, ready: 지금 받을 수 있는지, rewards }
    streak() {
      const day = ensureToday(), st = S.streak;
      const alive = streakAlive(st, day), n = alive ? st.n : 0, claimed = alive ? st.claimed : 0;
      const next = nextMilestone({ claimed });
      return { n, today: !!st && st.last === day, claimed, next, ready: !!next && n >= next, rewards: STREAK_REWARDS };
    },
    async claimStreak() {
      let got = 0;
      await update((cur) => {
        const alive = streakAlive(cur.streak, cur.day);
        const next = alive ? nextMilestone(cur.streak) : null;
        if (!next || cur.streak.n < next) throw userError('아직 받을 수 있는 보상이 없어요.');
        got = STREAK_REWARDS[next];
        return Object.assign(cur, { gold: (cur.gold || 0) + got, streak: Object.assign({}, cur.streak, { claimed: next }) });
      });
      return got;
    },
    async claim(id) {
      const m = missionList(ensureToday(), S.done).find((x) => x.id === id);
      if (!m) throw userError('없는 미션이에요.');
      await update((cur) => {
        if (!cur.done.includes(id)) throw userError('아직 달성하지 못했어요.');
        if (cur.claimed.includes(id)) throw userError('이미 받았어요.');
        const owned = id === 'all' && !cur.owned.includes('title:diligent') ? [...cur.owned, 'title:diligent'] : cur.owned;   // 업적 칭호
        return Object.assign(cur, { gold: (cur.gold || 0) + m.reward, claimed: [...cur.claimed, id], owned });
      });
      return m.reward;
    },
    // 주간 1등 보상 (같은 주는 한 번만)
    // field 에 key 를 적어 두고 골드를 줘요 (같은 key 로는 한 번만) — 주간 1등(weekClaim), 오늘의 도전 완료(chDone)/전날 1등(chClaim)
    async claimOnce(field, key, reward) {
      if (!['weekClaim', 'chDone', 'chClaim'].includes(field)) throw userError('받을 수 없는 보상이에요.');
      if (!Number.isInteger(reward) || reward < 0 || reward > 1000000) throw userError('받을 수 없는 보상이에요.');
      await update((cur) => {
        if (cur[field] === key) throw userError('이미 받았어요.');
        return Object.assign(cur, { gold: (cur.gold || 0) + reward, [field]: key });
      });
      return reward;
    },
    claimWeekly(weekKey, reward) { return this.claimOnce('weekClaim', weekKey, reward); },
    // 시즌 보상 (시즌마다 한 번): 받았다는 표시를 산 물건 목록에 'sr:시즌' 으로 남겨요
    async claimSeason(seasonKey, reward) {
      const mark = 'sr:' + seasonKey;
      if (!/^sr:\d{4}-\d{2}$/.test(mark) || !Number.isInteger(reward) || reward < 0 || reward > 100000) throw userError('받을 수 없는 보상이에요.');
      await update((cur) => {
        if (cur.owned.includes(mark)) throw userError('이미 받았어요.');
        return Object.assign(cur, { gold: (cur.gold || 0) + reward, owned: [...cur.owned, mark] });
      });
      return reward;
    },
    // 둘이서 한 판 (coop.js): 같은 짝은 숫자마다 한 주에 한 번. 받은 표시는 'cp:주(월요일):친구 uid 앞 10글자:비트' (512=1 · 1024=2 · 2048=4 · 4096=8)
    // x = { who: 친구 uid, wk: 주, tile, gold }
    coopHas(x) { return !!(cpOf(S.owned, x) & CP_BIT[x.tile]); },
    async coopClaim(list) {
      const ok = list.filter((x) => CP_BIT[x.tile] && /^\d{4}-\d{2}-\d{2}$/.test(x.wk) && /^[A-Za-z0-9]{10,60}$/.test(x.who) && Number.isInteger(x.gold) && x.gold > 0 && x.gold <= 1000);
      let out = null;
      await update((cur) => {
        out = { gold: 0, tiles: [] };
        const old = new Date(Date.now() - 42 * 864e5).toISOString().slice(0, 10);
        let owned = cur.owned.filter((x) => !(String(x).startsWith('cp:') && String(x).slice(3, 13) < old));   // 다시 받을 수 없을 만큼 지난 표시는 정리해요
        ok.forEach((x) => {
          const had = cpOf(owned, x), pre = cpKey(x);
          if (had & CP_BIT[x.tile]) return;
          owned = [...owned.filter((o) => !String(o).startsWith(pre)), pre + (had | CP_BIT[x.tile])];
          out.gold += x.gold; out.tiles.push(x.tile);
        });
        return out.gold ? Object.assign(cur, { gold: (cur.gold || 0) + out.gold, owned }) : cur;
      });
      return out;
    },
    // 둘이서 한 판 월간 짝꿍 1위: 골드 + 칭호 '환상의 짝꿍' (달마다 한 번, 표시 'cpw:달')
    async coopCrown(month, amount) {
      const mark = 'cpw:' + month;
      if (!/^cpw:\d{4}-\d{2}$/.test(mark) || !Number.isInteger(amount) || amount < 1 || amount > 1000) throw userError('받을 수 없는 보상이에요.');
      let ok = false;
      await update((cur) => {
        ok = !cur.owned.includes(mark);
        if (!ok) return cur;
        return Object.assign(cur, { gold: (cur.gold || 0) + amount, owned: [...cur.owned, mark, ...(cur.owned.includes('title:coop-best') ? [] : ['title:coop-best'])] });
      });
      return ok;
    },
    // 프로필 투표: 오늘 한 표 (이미 고른 게 있으면 바꿔요). 지난 투표 표시는 같이 정리해요
    async castProfileVote(day, targetUid, keep) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day)) || !/^[A-Za-z0-9]{10,60}$/.test(String(targetUid)) || !Array.isArray(keep)) throw userError('투표할 수 없어요.');
      if (targetUid === C.uid) throw userError('나에게는 투표할 수 없어요.');
      await update((cur) => {
        const owned = cur.owned.filter((x) => !String(x).startsWith('pv:') || (keep.includes(String(x).split(':')[1]) && !String(x).startsWith(`pv:${day}:`)));
        owned.push(`pv:${day}:${targetUid}`);
        return Object.assign(cur, { owned });
      });
    },
    // 프로필 투표 1등 보상 (날짜마다 한 번): 받은 표시를 'pw:날짜' 로 남겨요. 칭호 '베스트 프로필'은 이 표시가 하나라도 있으면 열려요
    async claimBest(day, amount) {
      const mark = 'pw:' + day;
      if (!/^pw:\d{4}-\d{2}-\d{2}$/.test(mark) || !Number.isInteger(amount) || amount < 1 || amount > 1000) throw userError('받을 수 없는 보상이에요.');
      await update((cur) => {
        if (cur.owned.includes(mark)) throw userError('이미 받았어요.');
        return Object.assign(cur, { gold: (cur.gold || 0) + amount, owned: [...cur.owned, mark] });
      });
      return amount;
    },
    // 관리자가 보낸 골드 선물 (선물마다 한 번): 받았다는 표시를 산 물건 목록에 'gf:선물id' 로 남겨요
    // item: 함께 주는 물건 (예: 'title:sp-patron' 후원자 칭호). 물건 선물은 골드가 0 이어도 돼요
    async claimGift(giftId, amount, item) {
      const id = String(giftId || ''), mark = 'gf:' + id, it = item ? String(item) : '';
      if (it && !GIFT_ITEM_RE.test(it)) throw userError('받을 수 없는 선물이에요.');
      if (!/^[a-z0-9_-]{1,20}$/.test(id) || !Number.isInteger(amount) || amount < (it ? 0 : 1) || amount > 100000) throw userError('받을 수 없는 선물이에요.');
      await update((cur) => {
        if (cur.owned.includes(mark)) throw userError('이미 받았어요.');
        if ((cur.gold || 0) + amount > 1000000) throw userError('골드가 너무 많아서 더 받을 수 없어요.');
        let owned = [...cur.owned, mark];
        const egg = eggItem(it);
        if (egg) owned = withEggTk(owned, egg.kind, egg.n);
        const mon = it !== 'mon:l' && /^mon:/.test(it);
        if (mon) owned = window.AppMonster.giftMon(owned, it.slice(4));   // 한정 몬스터는 바로 몬스터 목록으로
        const key = egg || mon ? '' : it === 'mon:l' ? 'mnv:l:' + (id.replace(/[^a-z0-9]/g, '').slice(0, 20) || 'gift') : it;   // 선택권은 선물마다 한 장씩
        if (key && !owned.includes(key)) owned.push(key);
        return Object.assign(cur, { gold: (cur.gold || 0) + amount, owned });
      });
      return amount;
    },
    // 새해 룰렛 (roulette.js): 아직 안 돌린 가장 앞 날에 표시 'nyr:<날 번호>:<보상 id>' 를 남기고 보상을 줘요. total 번을 다 채우면 칭호도 줘요
    // p = { id, gold, tk: 뽑기권 종류, n: 장수 }, days = 지금 돌릴 수 있는 날 번호들. 돌려주는 값: { day, title: 이번에 칭호를 받았는지 }
    async spinRoulette(p, days, total, titleId) {
      if (!/^[a-z0-9]{1,10}$/.test(String(p.id)) || !Number.isInteger(p.gold) || p.gold < 0 || p.gold > 5000 || (p.tk ? !EGG_TK[p.tk] || !(p.n >= 1 && p.n <= 10) : !p.gold)) throw userError('받을 수 없는 보상이에요.');
      let out = null;
      await update((cur) => {
        const has = (n) => cur.owned.some((x) => String(x).startsWith(`nyr:${n}:`)), day = days.find((n) => !has(n));
        if (!day) throw userError('이미 돌렸어요. 다음 날 또 돌릴 수 있어요.');
        let owned = [...cur.owned, `nyr:${day}:${p.id}`];
        if (p.tk) owned = withEggTk(owned, p.tk, p.n);
        const key = 'title:' + titleId, full = owned.filter((x) => String(x).startsWith('nyr:')).length >= total && !owned.includes(key);
        if (full) owned.push(key);
        out = { day, title: full };
        return Object.assign(cur, { gold: Math.min(1000000, (cur.gold || 0) + p.gold), owned });
      });
      return out;
    },
    // 새해 종 만들기 (newyear-bell.js): 내가 보탠 점수를 'nyb:<점수>' 한 칸에 더해요 (되돌리기면 음수)
    async addBell(d) {
      d = Math.round(d); if (!d) return;
      await update((cur) => {
        const re = /^nyb:(\d{1,8})$/, was = cur.owned.reduce((m, x) => { const r = re.exec(String(x)); return r ? Math.max(m, +r[1]) : m; }, 0);
        return Object.assign(cur, { owned: [...cur.owned.filter((x) => !re.test(String(x))), `nyb:${Math.max(0, Math.min(99999999, was + d))}`] });
      });
    },
    // 새해 선물 받기: gifts = [{ id, gold } 또는 { id, tk, n }], titleId 가 있으면 칭호도. 받은 것은 'nyc:<id>' 로 남겨서 두 번 못 받아요. 돌려주는 값: { ids: 이번에 받은 것, title }
    async claimBell(gifts, titleId) {
      if (!gifts.every((g) => /^[a-z0-9]{1,10}$/.test(g.id) && (g.tk ? EGG_TK[g.tk] && g.n >= 1 && g.n <= 10 : g.gold > 0 && g.gold <= 5000))) throw userError('받을 수 없는 선물이에요.');
      let out = null;
      await update((cur) => {
        const todo = gifts.filter((g) => !cur.owned.includes('nyc:' + g.id)), key = 'title:' + titleId, title = !!titleId && !cur.owned.includes(key);
        if (!todo.length && !title) throw userError('이미 받은 선물이에요.');
        let owned = [...cur.owned, ...todo.map((g) => 'nyc:' + g.id)], gold = cur.gold || 0;
        todo.forEach((g) => { if (g.tk) owned = withEggTk(owned, g.tk, g.n); else gold += g.gold; });
        if (title) owned.push(key);
        out = { ids: todo.map((g) => g.id), title };
        return Object.assign(cur, { gold: Math.min(1000000, gold), owned });
      });
      return out;
    },
    // 이벤트 결과 기록 (골드는 없어요): 산 물건 목록에 'ew:이벤트'(이김) 또는 'el:이벤트'(짐) 표시를 남겨요. 전적과 칭호에 써요
    async recordEvent(eventId, win) {
      const id = String(eventId || '');
      if (!/^[a-z0-9_-]{1,20}$/.test(id)) throw userError('기록할 수 없는 이벤트예요.');
      const mark = (win ? 'ew:' : 'el:') + id;
      await update((cur) => {
        if (cur.owned.includes('ew:' + id) || cur.owned.includes('el:' + id)) throw userError('이미 기록했어요.');
        return Object.assign(cur, { owned: [...cur.owned, mark] });
      });
    },
    // 결과를 고정한 이벤트(events.json win)의 승/패 기록을 바로잡아요: ew/el 중 맞는 것 하나만 남겨요 (골드는 그대로)
    async fixEvent(eventId, win) {
      const id = String(eventId || '');
      if (!/^[a-z0-9_-]{1,20}$/.test(id)) throw userError('기록할 수 없는 이벤트예요.');
      await update((cur) => Object.assign(cur, { owned: [...cur.owned.filter((k) => k !== 'ew:' + id && k !== 'el:' + id), (win ? 'ew:' : 'el:') + id] }));
    },
    // 골드를 걸고 편 고르기: 골드를 빼는 것과 참가 기록(ev.g = 건 골드)을 한 번에 저장해요. 규칙은 betting.js 에서 확인해서 min/max 를 넘겨요
    async joinStake(eventId, sideId, stake, min, max) {
      if (!/^[a-z0-9_-]{1,20}$/.test(String(eventId)) || !/^[a-z0-9_-]{1,20}$/.test(String(sideId))) throw userError('참가할 수 없는 이벤트예요.');
      if (!Number.isInteger(stake) || stake < min || stake > max) throw userError(`골드는 ${min}~${max} 사이로 걸 수 있어요.`);
      await update((cur) => {
        if (cur.evDoc && cur.evDoc.id === eventId) throw userError('이미 편을 골랐어요. 바꿀 수 없어요.');
        if ((cur.gold || 0) < stake) throw userError('골드가 모자라요.');
        return Object.assign(cur, { gold: cur.gold - stake, evNew: { id: eventId, side: sideId, s: 0, g: stake } });
      });
    },
    // 배팅 이벤트 보상·정산: 받은 이벤트마다 산 물건 목록에 'ec:이벤트' 표시를 남겨서 한 번만 줘요
    // (evClaim 은 마지막에 받은 이벤트 하나만 기억해서, 끝난 이벤트가 둘이면 번갈아 가며 계속 받아졌어요. 12/28)
    async claimEvent(eventId, reward) {
      const id = String(eventId || '');
      if (!/^[a-z0-9_-]{1,20}$/.test(id) || !Number.isInteger(reward) || reward < 0 || reward > 1000000) throw userError('받을 수 없는 보상이에요.');
      await update((cur) => {
        if (cur.evClaim === id || cur.owned.includes('ec:' + id)) throw Object.assign(userError('이미 받았어요.'), { claimed: true });
        const marks = [cur.evClaim, id].filter(Boolean).map((k) => 'ec:' + k);   // 표시가 없던 때 받은 마지막 이벤트도 같이 옮겨 적어요
        return Object.assign(cur, { gold: (cur.gold || 0) + reward, evClaim: id, owned: union(cur.owned, marks) });
      });
      return reward;
    },
    // 커피바 음료처럼 골드만 내고 남는 건 없는 주문 (두 기기에서 동시에 눌러도 골드가 모자라면 막혀요)
    async pay(price) {
      if (!Number.isInteger(price) || price < 1 || price > 1000) throw userError('주문할 수 없어요.');
      await update((cur) => {
        if ((cur.gold || 0) < price) throw userError('골드가 모자라요.');
        return Object.assign(cur, { gold: cur.gold - price });
      });
    },
    // 상점에서 쓸 구매 (골드를 내고 itemId 를 가져요) — 아직 파는 물건은 없지만 구조만 만들어 둬요
    async spend(price, itemId) {
      if (!Number.isInteger(price) || price < 0 || !/^[A-Za-z0-9:_-]{1,40}$/.test(String(itemId))) throw userError('살 수 없는 물건이에요.');
      await update((cur) => {
        if (cur.owned.includes(itemId)) throw userError('이미 가지고 있어요.');
        if ((cur.gold || 0) < price) throw userError('골드가 모자라요.');
        return Object.assign(cur, { gold: cur.gold - price, owned: [...cur.owned, itemId] });
      });
    },
    // 여러 개를 한 번에 사기 (꾸미기 세트에서 없는 것만): 골드가 모자라면 하나도 안 사요
    async spendMany(list) {
      if (!Array.isArray(list) || !list.length || list.length > 5) throw userError('살 수 없는 물건이에요.');
      list.forEach((x) => { if (!Number.isInteger(x.price) || x.price < 0 || !/^[A-Za-z0-9:_-]{1,40}$/.test(String(x.itemId))) throw userError('살 수 없는 물건이에요.'); });
      await update((cur) => {
        const need = list.filter((x) => !cur.owned.includes(x.itemId));
        const total = need.reduce((a, x) => a + x.price, 0);
        if (!need.length) throw userError('이미 가지고 있어요.');
        if ((cur.gold || 0) < total) throw userError('골드가 모자라요.');
        return Object.assign(cur, { gold: cur.gold - total, owned: [...cur.owned, ...need.map((x) => x.itemId)] });
      });
    }
  };
})();
