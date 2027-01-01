// 닉네임과 기록을 Firebase(Firestore)에 저장하고, 서로의 기록을 불러와요
// - 저장 위치: game2048_users/{내 uid}  (커플 사이트 데이터와 컬렉션이 달라서 섞이지 않아요)
// - 로그인하면 이 기기 기록과 클라우드 기록 중 높은 쪽으로 맞춰요 (앱을 다시 깔아도 기록이 돌아와요)
// - 로그인이 꺼져 있으면(firebase-config.js 가 비어 있으면) 아무것도 하지 않아요
(() => {
  'use strict';

  const A = window.AppAuth, G = window.Game2048;
  const COL = 'game2048_users';
  const ALL_MS = 60e3, allCache = { t: 0, list: null, inflight: null };
  const NICK_MAX = 5;
  const BIO_MAX = 20;
  const PHOTO_MAX = 60000;   // 직접 올린 사진(작게 줄인 data URL) 글자 수 상한 — 규칙과 같아야 해요
  const PHOTO_RE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
  const idOk = (id) => id === '' || /^[A-Za-z0-9_-]{1,20}$/.test(String(id));   // 대문자가 든 물건 id 도 있어요 (칭호 x-oneMore)
  let db = null, me = {}, loaded = false, failed = false, timer = null;
  const readyListeners = [];

  const on = () => !!(A.enabled && A.user && window.firebase && firebase.firestore);
  function store() {
    if (!db) {
      db = firebase.firestore();
      try { db.settings({ experimentalAutoDetectLongPolling: true }); } catch (e) { /* 이미 설정됨 */ }
    }
    return db;
  }
  const mine = () => store().collection(COL).doc(A.user.uid);

  // 읽기: 내 저장이 아직 가는 중일 때 읽으면 Firestore 가 '방금 저장한 칸만 든' 반쪽 내 문서를 돌려줄 때가 있어요
  // (1/2, 만든 배경으로 바꾼 직후 랭킹의 내 줄이 '이름 없음'). 그럴 땐 저장이 끝나기를 기다렸다가 다시 읽어요
  async function readWhole(get, pending) {
    let r = await get();
    for (let i = 0; i < 3 && pending(r); i++) {
      await Promise.race([store().waitForPendingWrites().catch(() => {}), new Promise((ok) => setTimeout(ok, 4000))]);
      r = await get();
    }
    return r;
  }
  const isPending = (d) => !!(d.metadata && d.metadata.hasPendingWrites);

  async function push(extra) {
    const r = G.records();
    await mine().set(Object.assign(
      { best: r.best, bestTile: r.bestTile, plays: r.plays, bestJk: !!r.bestJk, season: { k: r.season || '', pk: r.pseason || '', ps: r.pbest || 0 }, updatedAt: firebase.firestore.FieldValue.serverTimestamp() },
      extra || {}
    ), { merge: true });
    seenAt = Date.now();
    if (extra) Object.assign(me, extra);
    allCache.t = 0;   // 내 기록이 바뀌었으니 다음에 모두를 읽을 때 새로 읽어요
  }

  // 로그인 직후: 클라우드 기록을 받아서 이 기기 기록과 합치고, 높은 쪽을 다시 올려요
  async function reconcile() {
    const snap = await readWhole(() => mine().get(), isPending);
    me = snap.exists ? snap.data() : {};
    const S = window.AppSeason, past = S.pastOf(me);
    // 클라우드 점수는 이번 시즌 것만 합쳐요 (지난 시즌 점수가 새 시즌으로 되돌아오지 않게)
    G.claim(A.user.uid);   // 다른 계정이 쓰던 기기면 그 점수는 버리고, 이 계정 기록만 받아요
    G.apply({ best: S.bestOf(me), bestTile: me.bestTile, plays: me.plays, bestJk: S.bestOf(me) ? me.bestJk : false, pseason: past ? past.k : '', pbest: past ? past.s : 0 });
    await push();
    loaded = true;
    readyListeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    window.dispatchEvent(new Event('cloud:ready'));
  }

  function start() {
    loaded = false; me = {};
    failed = false;
    if (on()) reconcile().catch((e) => { console.warn('기록 동기화 실패', e); failed = true; window.dispatchEvent(new Event('cloud:failed')); });
  }

  // 점수가 오를 때마다 올려요 (너무 자주 올리지 않게 잠깐 모아서)
  window.addEventListener('game2048:record', () => {
    if (!on()) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      (loaded ? push() : reconcile()).catch((e) => console.warn('기록 저장 실패', e));
    }, 1500);
  });

  // 마지막 접속 시각(updatedAt): 기록이 안 바뀌어도 앱을 쓰는 동안 찍어요 (결투장·탐험대·커피바·듀얼만 해도, 화면에 남아 있던 앱을 다시 열기만 해도)
  // - 화면을 만지면 5분에 한 번, 앱으로 돌아오거나 나갈 때는 1분에 한 번까지. 켜 두기만 하고 안 만지면 안 찍어요
  // - 앱을 켤 때 인터넷이 끊겨 기록을 못 맞췄으면, 여기서 다시 맞춰요
  const SEEN_MS = 5 * 60e3, SEEN_EDGE_MS = 60e3;
  let seenAt = 0;   // 마지막으로 올린(올리려고 한) 때
  function seen(gap) {
    if (!on() || Date.now() - seenAt < gap) return;
    if (!loaded && !failed) return;   // 켜자마자 맞추는 중이면 그때 같이 찍혀요
    seenAt = Date.now();
    if (failed) { start(); return; }
    mine().update({ updatedAt: firebase.firestore.FieldValue.serverTimestamp() }).catch((e) => console.warn('접속 시각 저장 실패', e));
  }
  ['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => seen(SEEN_MS), { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => seen(SEEN_EDGE_MS));

  A.onChange(start);
  if (A.ready && A.user) start();

  window.AppCloud = {
    get enabled() { return on(); },
    // 내 기록 초기화: 이번 시즌 최고 점수와 플레이 횟수를 0으로 되돌리고 계정에도 반영해요 (최고 타일은 그대로)
    async resetRecord() { G.resetRecord(); await push(); },
    get loaded() { return loaded; },
    get failed() { return failed; },
    get uid() { return A.user ? A.user.uid : null; },
    // 관리자가 내 문서(골드·꾸미기·이름)를 바꿨을 때 다시 받아서 맞춰요 (admin.js)
    resync() { return on() ? reconcile() : Promise.resolve(); },
    get nickname() { return me.nickname || ''; },
    get avatar() { return me.avatar || ''; },
    get photo() { return PHOTO_RE.test(me.photo || '') ? me.photo : ''; },
    get frame() { return me.frame || ''; },
    get title() { return me.title || ''; },
    get bio() { return me.bio || ''; },
    async saveFrame(id) { if (!idOk(id)) throw new Error('프레임을 고를 수 없어요.'); await push({ frame: id }); },
    get bg() { return me.bg || ''; },
    get nameFx() { return me.nameFx || ''; },
    async saveBg(id) { if (!idOk(id)) throw new Error('배경을 고를 수 없어요.'); await push({ bg: id }); },
    async saveNameFx(id) { if (!idOk(id)) throw new Error('이름 꾸미기를 고를 수 없어요.'); await push({ nameFx: id }); },
    // 꾸미기 세트 한 벌 입기: 프레임·배경·이름을 한 번에 저장해요 (js/sets.js)
    async saveSet(frame, bg, nameFx) { if (![frame, bg, nameFx].every(idOk)) throw new Error('세트를 입을 수 없어요.'); await push({ frame, bg, nameFx }); },
    // 응원: 하루에 한 사람에게 한 번 (이미 보냈으면 규칙이 막아서 오류가 나요)
    async sendCheer(toUid, msg, day) {
      await store().collection('game2048_cheers').doc(`${A.user.uid}_${toUid}_${day}`).set({
        from: A.user.uid, to: toUid, day, msg: String(msg).slice(0, 20), at: firebase.firestore.FieldValue.serverTimestamp()
      });
    },
    async loadCheers(day) {
      const qs = await store().collection('game2048_cheers').where('to', '==', A.user.uid).where('day', '==', day).get();
      return qs.docs.map((d) => Object.assign({ id: d.id }, d.data()));
    },
    async saveTitle(id) { if (!idOk(id)) throw new Error('칭호를 고를 수 없어요.'); await push({ title: id }); },
    async saveBio(text) {
      const n = String(text || '').trim();
      if ([...n].length > BIO_MAX) throw new Error(`상태 메시지는 ${BIO_MAX}글자까지 쓸 수 있어요.`);
      await push({ bio: n });
    },
    async saveAvatar(id) {
      if (!/^[a-z0-9_-]{1,20}$/.test(String(id))) throw new Error('사진을 고를 수 없어요.');
      await push({ avatar: id, photo: '' });   // 상점 사진을 고르면 직접 올린 사진은 내려가요
    },
    // 직접 올린 사진 (같은 자리에 덮어써요). dataUrl 이 '' 이면 지워요
    async savePhoto(dataUrl) {
      const d = String(dataUrl || '');
      if (d && (!PHOTO_RE.test(d) || d.length > PHOTO_MAX)) throw new Error('사진이 너무 크거나 형식이 달라요.');
      await push({ photo: d });
    },
    // 테마 아이디어(댓글): 하루 3개까지(문서 id 가 내uid_날짜_번호), 내 것만 지울 수 있어요
    async loadIdeas() {
      // 화면에는 최근 100개만 보이니까 최근 것만 읽어요 (전부 읽으면 쌓일수록 읽기가 계속 늘어요)
      const qs = await store().collection('game2048_ideas').orderBy('at', 'desc').limit(100).get();
      return qs.docs.map((d) => Object.assign({ id: d.id }, d.data()));
    },
    async addIdea(text, day, n) {
      await store().collection('game2048_ideas').doc(`${A.user.uid}_${day}_${n}`).set({ uid: A.user.uid, text: String(text).slice(0, 40), at: firebase.firestore.FieldValue.serverTimestamp() });
    },
    async removeIdea(id) { await store().collection('game2048_ideas').doc(id).delete(); },
    // 커피바: 지금 와 있는 사람(game2048_cafe/{uid}, 다녀간 시각만) + 방명록 칠판(game2048_cafe_board, 하루 3줄, 문서 id 가 내uid_날짜_번호)
    async cafeHere(on) {
      const ref = store().collection('game2048_cafe').doc(A.user.uid);
      if (on) await ref.set({ at: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }); else await ref.delete();   // merge: 보낸 인사(hi)는 그대로 둬요
    },
    // 새해 종 카운트다운 화면에서 함께 기다리는 표시 (newyear-bell.js). 커피바 자리 문서를 같이 써요. t: 0 이라 커피바에서는 인사로 안 보여요
    async bellHere() {
      await store().collection('game2048_cafe').doc(A.user.uid).set({ at: firebase.firestore.FieldValue.serverTimestamp(), hi: { to: 'nybell', t: 0, k: 0 } }, { merge: true });
    },
    watchCafe(cb, err) {
      return store().collection('game2048_cafe').onSnapshot((qs) => cb(qs.docs.map((d) => {
        const at = d.get('at', { serverTimestamps: 'estimate' });
        const hi = d.get('hi');
        return { uid: d.id, at: at && at.toMillis ? at.toMillis() : 0, hi: hi && typeof hi.to === 'string' ? hi : null };
      })), err || (() => {}));
    },
    // 커피바 인사: 내 자리 문서에 마지막 인사 하나만 남겨요 { to: 받는 사람, t: 보낸 시각(ms), k: 인사 종류 0~3 }
    async cafeHi(to, k) {
      await store().collection('game2048_cafe').doc(A.user.uid).set({ at: firebase.firestore.FieldValue.serverTimestamp(), hi: { to: String(to), t: Date.now(), k } }, { merge: true });
    },
    watchBoard(n, cb, err) {
      return store().collection('game2048_cafe_board').orderBy('at', 'desc').limit(n).onSnapshot((qs) => cb(qs.docs.map((d) => {
        const v = d.data({ serverTimestamps: 'estimate' });
        return { id: d.id, uid: v.uid, text: v.text, at: v.at && v.at.toMillis ? v.at.toMillis() : 0 };
      })), err || (() => {}));
    },
    async myBoardIds(day) {
      const qs = await store().collection('game2048_cafe_board').where('uid', '==', A.user.uid).get();
      return qs.docs.map((d) => d.id).filter((id) => id.startsWith(`${A.user.uid}_${day}_`));
    },
    async addBoard(text, day, n) {
      await store().collection('game2048_cafe_board').doc(`${A.user.uid}_${day}_${n}`).set({ uid: A.user.uid, text: String(text).slice(0, 30), at: firebase.firestore.FieldValue.serverTimestamp() });
    },
    async removeBoard(id) { await store().collection('game2048_cafe_board').doc(id).delete(); },
    // 배팅 이벤트 화면 '다음 대결 아이디어' 댓글 (game2048_ev_ideas): 하루 3개까지(문서 id 가 내uid_날짜_번호), 50자, 내 것만 지워요 (관리자는 다 지워요)
    async loadEvIdeas(n) {
      const qs = await store().collection('game2048_ev_ideas').orderBy('at', 'desc').limit(n || 30).get();
      return qs.docs.map((d) => { const v = d.data({ serverTimestamps: 'estimate' }); return { id: d.id, uid: v.uid, text: v.text, at: v.at }; });
    },
    async addEvIdea(text, day, n) {
      await store().collection('game2048_ev_ideas').doc(`${A.user.uid}_${day}_${n}`).set({ uid: A.user.uid, text: String(text).slice(0, 50), at: firebase.firestore.FieldValue.serverTimestamp() });
    },
    async removeEvIdea(id) { await store().collection('game2048_ev_ideas').doc(id).delete(); },
    // 내 문서를 읽고 고치는 트랜잭션 (골드 받기·구매처럼 한 번만 반영돼야 할 때 써요)
    async tx(fn) { const r = await store().runTransaction((t) => fn(t, mine())); allCache.t = 0; return r; },
    // 모두의 문서를 읽어요. 읽기 횟수를 아끼려고 60초 안에는 같은 결과를 같이 써요 (동시에 여러 곳에서 불러도 한 번만 읽어요).
    // 내 문서를 고치면 캐시를 버리고, 꼭 최신이 필요하면 loadAll(true) 로 불러요
    async loadAll(force) {
      if (!force && allCache.list && Date.now() - allCache.t < ALL_MS) return allCache.list.map((u) => Object.assign({}, u));
      if (!allCache.inflight || force) {
        const p = (async () => {
          const qs = await readWhole(() => store().collection(COL).get(), (q) => q.docs.some(isPending));
          allCache.list = qs.docs.map((d) => Object.assign({ uid: d.id }, d.data())); allCache.t = Date.now();
          return allCache.list;
        })();
        allCache.inflight = p;
        p.then(() => { if (allCache.inflight === p) allCache.inflight = null; }, () => { if (allCache.inflight === p) allCache.inflight = null; });
      }
      const list = await allCache.inflight;
      return list.map((u) => Object.assign({}, u));   // 받은 쪽이 정렬하거나 고쳐도 캐시는 그대로 두려고 복사해요
    },
    async saveNickname(name) {
      const n = String(name || '').trim();
      if (!n) throw new Error('닉네임을 입력해 주세요.');
      if ([...n].length > NICK_MAX) throw new Error(`닉네임은 ${NICK_MAX}글자까지 쓸 수 있어요.`);
      await push({ nickname: n });
    }
  };
})();
