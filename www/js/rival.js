// 라이벌 — 친구에게 라이벌 신청을 보내고, 상대가 수락하면 서로 라이벌이 돼요 (한 사람당 라이벌 1명)
// - 저장: game2048_rivals/{내 uid} = { r: 상대 uid, at: r 을 정한 서버 시각, p: 라이벌이 된 걸 확인했는지 }
//   · 신청 = 내 문서 r 을 상대로 적어요 · 수락 = 상대에게 온 신청을 보고 내 r 을 그 사람으로 적어요
//   · 서로 상대를 적고 있으면(A.r=B, B.r=A) 라이벌이에요. 한쪽만 적었으면 '신청 중'
//   · p: 라이벌이 된 걸 한 번 본 뒤 true 로 적어 둬요. 나중에 상대 문서가 나를 안 가리키면 '상대가 끝냈다'는 걸 알 수 있어요
//   · 로그인한 사람은 모든 라이벌 문서를 읽어요(친구 6~7명이라 실시간 구독해도 문서가 그만큼) — 받은 신청을 보려고요
//   · 내 기록 문서(game2048_users)에 넣지 않은 건, 규칙을 안 바꿨을 때 기록 저장 전체가 막히지 않게 하려는 거예요
// - 잠금: 라이벌이 된 뒤에는 다음 월요일 오전 6시 판정까지 끝낼 수 없어요. 판정 뒤 그 주 목요일 오전 6시까지만 끝낼 수 있고,
//   그대로 두면 계속이에요(둘 다 계속이면 유지, 한 명이라도 끝내면 해제). 신청 중일 때는 언제든 취소·다른 친구에게 신청할 수 있어요
// - 라이벌전: 지난주 점수로 나 vs 라이벌 승부를 앱이 판정해요(prevResult). 결과는 gold.js claimRival 이 owned 에 rvw/rvl/rvd:주 로 남기고,
//   이기면 조커 1장. 지난주 목요일 오전 6시 전에 라이벌이 된 경우만 판정해요 (주말에 이길 만한 친구와 붙는 걸 막으려고요)
// - 받은 신청 거절은 이 기기에만 숨겨 둬요(game2048.rivalNo) — 남의 문서는 못 고쳐서, 신청한 친구는 직접 취소해야 사라져요
// - 관리자는 관리자 화면에서 라이벌 문서를 지워 초기화할 수 있어요 (admin-system.js). 서버에 문서가 없으면 이 기기 기억도 지워요
// - 카드 그리기는 app.js 의 '라이벌' 부분(프로필 > 라이벌 탭, 예전 #rival 주소도 이 탭으로), 모양은 css/rival.css. 관리자 기능 스위치 'rival' 로 모두에게서 숨길 수 있어요
(() => {
  'use strict';

  const A = window.AppAuth;
  const COL = 'game2048_rivals', KEY = 'game2048.rival.v1', FKEY = 'game2048.rivalFans.v1', NOKEY = 'game2048.rivalNo';
  const DAY = 864e5;

  const on = () => !!(A && A.enabled && A.user && window.firebase && firebase.firestore);
  const me = () => (A && A.user ? A.user.uid : '');
  const readJ = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } };
  const writeJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 공간 없음 */ } };
  const fire = () => window.dispatchEvent(new Event('rival:change'));
  const tsMs = (v) => (v && typeof v.toMillis === 'function' ? v.toMillis() : Number.isFinite(v) ? v : 0);
  // 한 주의 시작(월요일 오전 6시, 한국)
  const weekStart = (k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d, 6 - 9); };

  let mine = { r: '', at: 0, p: false };   // 내 문서
  let docs = {};                           // 모두의 라이벌 문서 { uid: { r, at, p } } (구독)
  let live = false, unsub = null;

  function fromLocal() {
    const s = readJ(KEY);
    mine = s.owner && s.owner === me() && s.r ? { r: String(s.r), at: Number(s.at) || 0, p: !!s.p } : { r: '', at: 0, p: false };
  }
  const saveLocal = () => writeJ(KEY, { owner: me(), r: mine.r, at: mine.at, p: mine.p });
  const ref = () => firebase.firestore().collection(COL).doc(me());

  // 서버가 기준이에요: 서버에 문서가 없으면(관리자 초기화 포함) 이 기기 기억도 지워요. 서버를 못 읽으면(규칙 없음) 이 기기 값을 그대로 써요
  function applyMine(d) {
    mine = d && d.r ? { r: String(d.r), at: tsMs(d.at) || mine.at || Date.now(), p: d.p === true } : { r: '', at: 0, p: false };
    saveLocal();
  }

  // 받은 신청(나를 적은 사람) 중 새로 생긴 걸 한 번 알려요
  function noticeFans() {
    const uid = me(), fans = Object.keys(docs).filter((id) => id !== uid && docs[id].r === uid).sort();
    const seen = readJ(FKEY), old = seen.owner === uid && Array.isArray(seen.ids) ? seen.ids : [];
    const fresh = fans.filter((id) => !old.includes(id));
    writeJ(FKEY, { owner: uid, ids: fans });
    if (fresh.length) window.dispatchEvent(new CustomEvent('rival:fan', { detail: fresh }));
  }

  function stopWatch() { if (unsub) { try { unsub(); } catch (e) { /* 무시 */ } } unsub = null; docs = {}; live = false; }
  function watch() {
    stopWatch(); fromLocal();
    if (!on()) { fire(); return; }
    const uid = me();
    try {
      unsub = firebase.firestore().collection(COL).onSnapshot((qs) => {
        if (me() !== uid) return;
        const next = {};
        qs.docs.forEach((d) => { const x = d.data() || {}; next[d.id] = { r: String(x.r || ''), at: tsMs(x.at), p: x.p === true }; });
        docs = next; live = true;
        applyMine(next[uid] || null);
        // 서로 적고 있는데 아직 p 를 안 적었으면 적어 둬요 (상대가 끝냈는지 알아보려고요)
        if (api.partner && !mine.p) ref().set({ p: true }, { merge: true }).catch((e) => console.warn('라이벌 확인 표시 실패 (규칙 확인)', e));
        noticeFans();
        fire(); window.dispatchEvent(new Event('rival:fans'));
      }, (e) => { console.warn('라이벌 목록 구독 실패 (보안 규칙을 넣었는지 확인)', e); live = false; fire(); });
    } catch (e) { console.warn('라이벌 목록 구독 실패', e); }
  }

  async function write(r) {
    if (r && r === me()) throw Object.assign(new Error('나에게는 신청할 수 없어요.'), { user: true });
    if (!on()) throw Object.assign(new Error('로그인 후에 쓸 수 있어요.'), { user: true });
    if (r) await ref().set({ r, at: firebase.firestore.FieldValue.serverTimestamp() });
    else await ref().delete();
    mine = r ? { r, at: Date.now(), p: false } : { r: '', at: 0, p: false };
    saveLocal(); fire();
  }
  const userErr = (m) => Object.assign(new Error(m), { user: true });

  const api = {
    get live() { return live; },
    // 내가 적은 상대 (라이벌이든 신청 중이든)
    get target() { return mine.r; },
    // 지금 라이벌 (서로 적고 있을 때만)
    get partner() { const t = mine.r; return t && docs[t] && docs[t].r === me() ? t : ''; },
    // 보낸 신청 (상대가 아직 수락 안 함)
    get outgoing() { return mine.r && !this.partner ? mine.r : ''; },
    // 받은 신청 (나를 적었지만 내가 아직 안 적은 친구). 거절해서 숨긴 건 빼요
    get incoming() {
      const uid = me(), no = readJ(NOKEY), hide = no.owner === uid ? no.ids || {} : {};
      return Object.keys(docs).filter((id) => id !== uid && docs[id].r === uid && id !== mine.r && hide[id] !== docs[id].at);
    },
    // 이 친구가 이미 다른 친구와 라이벌인지 (그러면 신청을 못 보내요)
    isTaken(uid) { const d = docs[uid], t = d && d.r; return !!(t && t !== me() && docs[t] && docs[t].r === uid); },
    // 상대가 라이벌을 끝냈어요 (예전에 라이벌이었는데 상대가 이제 나를 안 적음)
    get ended() { return !!(live && mine.r && mine.p && !this.partner); },
    // 라이벌이 된 시각 = 두 사람 중 늦게 적은 시각(수락한 시각)
    get pairedAt() { const t = this.partner; return t ? Math.max(mine.at, docs[t].at || 0) : 0; },
    // 잠금 { locked, canEnd, until: 끝낼 수 있게 되는 시각, endBy: 끝낼 수 있는 마지막 시각 }
    lock() {
      const t = this.partner; if (!t) return { locked: false, canEnd: false };
      const ws = weekStart(window.AppWeekly.key()), at = this.pairedAt, now = Date.now();
      if (at < ws && now < ws + 3 * DAY) return { locked: false, canEnd: true, endBy: ws + 3 * DAY };
      return { locked: true, canEnd: false, until: ws + 7 * DAY };
    },
    // 하는 일 — 신청(다른 친구에게 보낸 신청은 바뀌어요) · 취소 · 수락 · 거절(이 기기에서 숨김) · 끝내기 · 상대가 끝냈을 때 정리
    async request(uid) {
      if (this.partner) throw userError('지금 라이벌이 있어요. 끝낸 뒤에 신청할 수 있어요.');
      if (docs[uid] && docs[uid].r === me()) return this.accept(uid);   // 상대가 이미 나에게 신청했으면 바로 수락
      if (this.isTaken(uid)) throw userError('이 친구는 이미 다른 친구와 라이벌이에요.');
      await write(uid);
    },
    async cancel() { if (this.partner) throw userError('라이벌이 된 뒤에는 취소할 수 없어요.'); await write(''); },
    async accept(uid) {
      if (this.partner) throw userError('지금 라이벌이 있어요. 끝낸 뒤에 받을 수 있어요.');
      if (!docs[uid] || docs[uid].r !== me()) throw userError('이 친구의 신청이 없어요. 신청을 취소했을 수 있어요.');
      await write(uid);
    },
    decline(uid) {
      const no = readJ(NOKEY), ids = no.owner === me() ? no.ids || {} : {};
      ids[uid] = docs[uid] ? docs[uid].at : 0;
      writeJ(NOKEY, { owner: me(), ids }); fire();
    },
    async end() {
      const L = this.lock();
      if (this.partner && !L.canEnd) throw userError('다음 월요일 판정 뒤에 끝낼 수 있어요.');
      await write('');
    },
    async leave() { await write(''); },   // 상대가 끝냈을 때 내 쪽도 정리
    // 지난주 라이벌전 { k, me, them, res: 'w'|'l'|'d', uid } — 판정할 수 없으면 null
    // (라이벌이 아님 · 지난주 목요일 6시 뒤에 라이벌이 됨 · 둘 다 0점)
    // 상대가 이번 주에 끝냈어도(ended) 지난주는 끝까지 라이벌이었으니 판정해요 (끝내기는 월~목 오전에만 돼요)
    prevResult(list) {
      const W = window.AppWeekly, pk = W.prevKey(), t = this.partner || (this.ended ? mine.r : '');
      if (!t || !list) return null;
      const at = this.partner ? this.pairedAt : mine.at;
      if (!at || at >= weekStart(pk) + 3 * DAY) return null;
      const a0 = list.find((u) => u.uid === me()), b0 = list.find((u) => u.uid === t);
      if (!a0 || !b0) return null;
      const a = W.scoreOf(a0, pk), b = W.scoreOf(b0, pk);
      if (!a && !b) return null;
      return { k: pk, uid: t, me: a, them: b, res: a > b ? 'w' : a < b ? 'l' : 'd' };
    },
    // 이번 주·지난주 점수 비교 (우리 기록 목록 list 에서 찾아요. 내 점수엔 아직 안 올린 점수도 더해요)
    week(list, uid) {
      const W = window.AppWeekly, k = W.key(), pk = W.prevKey();
      const a0 = list.find((u) => u.uid === me()) || {}, b0 = list.find((u) => u.uid === uid) || {};
      const a = Math.max(W.scoreOf(a0, k) + (W.pending ? W.pending() : 0), 0), b = W.scoreOf(b0, k);
      return { me: a, them: b, pme: W.scoreOf(a0, pk), pthem: W.scoreOf(b0, pk) };
    },
    // 관리자 화면용: 지금 문서 전체 (복사본)
    all() { return Object.keys(docs).map((id) => Object.assign({ uid: id }, docs[id])); },
    weekStart
  };

  // 로그인하면 구독을 시작하고, 로그아웃하면 끊어요
  window.addEventListener('cloud:ready', () => watch());
  if (A && A.onChange) A.onChange(() => { if (!A.user) stopWatch(); fromLocal(); fire(); });
  fromLocal();
  // 이 파일이 읽히기 전에 이미 기록 동기화가 끝났으면(cloud:ready 를 놓쳤으면) 바로 시작해요
  if (window.AppCloud && window.AppCloud.loaded) watch();

  window.AppRival = api;
})();
