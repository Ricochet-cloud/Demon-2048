// 2048 앱 푸시 알림 서버 함수 (Cloud Functions 2세대)
// - 듀얼 문서가 만들어지거나 바뀔 때 상대에게 알림
// - 토너먼트 모집·대진·내 차례 알림
// - 매일 저녁 8시(한국)에 오늘 한 판도 안 한 사람에게 복귀 알림
// - 알림 문서가 바뀌면 같은 기기 주소가 다른 계정에 남아 있는 것을 정리
// - 관리자 화면 '알림 보내기'가 game2048_sends 문서를 만들면 알림 켠 친구(전원 또는 고른 사람)에게 보내고 결과를 그 문서에 적어요
// - 친구의 이번 주 점수가 올라 그 친구를 라이벌로 찍은 사람을 앞지르면, 찍은 사람에게 추월 알림 (rv)
// - 매일 아침 5시 55분(한국)에 하루 현황 한 장을 game2048_stats/{날짜} 에 저장 (관리자 화면 현황 보기)
// - 몬스터 교환소: 교환 요청(game2048_trade_reqs)이 오면 두 사람의 몬스터를 한 번에 바꿔요
// - 10분마다: 파견 간 몬스터가 돌아온 사람에게 알림 (tr)
// - 폭주 몬스터에서 친구 부르기를 누르면 알림 켠 친구에게 (rd)
// 알림 주소(토큰)는 game2048_push/{uid}.tk, 알림 종류 스위치는 duel·daily·tn·an·rv·tr·rd (false 면 안 보내요)
'use strict';

const admin = require('firebase-admin');
const { onDocumentWritten, onDocumentCreated } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { setGlobalOptions, logger } = require('firebase-functions/v2');
const { weekGain, rivalPassMessage, rivalLinkMessage, duelMessages, duelLiveMessage, dailyMessage, tourneyMessages, statsSnapshot, dayKey, announceMessage, tradeApply, tradeMessage, tripMessage, coopMessage, arenaLiveMessage, spearMessage, raidCallMessage } = require('./logic');

// 함수가 돌아가는 지역: Firestore 데이터베이스와 같은 지역이어야 해요 (콘솔 > Firestore > 데이터 화면 위쪽 '위치'). 서울이면 asia-northeast3
const REGION = 'asia-northeast3';
setGlobalOptions({ region: REGION, maxInstances: 5 });

// 관리자 uid: Firestore 규칙의 isAdmin(), 앱의 js/admin.js ADMINS 와 같아야 해요
const ADMINS = ['DCRHAeMPIXUYoZBuJHuGqUUTn0b2'];

admin.initializeApp();
const db = admin.firestore();

async function nickOf(uid) {
  try { const s = await db.collection('game2048_users').doc(uid).get(); return (s.exists && s.data().nickname) || '친구'; } catch (e) { return '친구'; }
}

// 한 사람에게 보내요. kind: 'duel' | 'daily' | 'tn' | 'an' | 'rv' | 'tr' | 'rd' (그 사람이 끈 종류면 안 보내요, null 이면 스위치와 상관없이). 만료된 주소는 문서에서 지워요
// 보냈으면 { ok, fail } (기기 수), 안 보냈으면 null
async function sendTo(uid, kind, msg, known) {
  const ref = db.collection('game2048_push').doc(uid);
  const snap = known || await ref.get();
  if (!snap.exists) return null;
  const d = snap.data() || {};
  if (kind && d[kind] === false) return null;
  const tokens = Array.isArray(d.tk) ? d.tk.filter((t) => typeof t === 'string' && t) : [];
  if (!tokens.length) return null;
  const res = await admin.messaging().sendEachForMulticast({
    tokens,
    data: { title: msg.title, body: msg.body, tag: msg.tag || '', go: msg.go || '' },   // 알림 표시는 앱의 서비스 워커가 해요
    webpush: { headers: { Urgency: 'high', TTL: String(msg.ttl || 86400) } }
  });
  const dead = [];
  res.responses.forEach((r, i) => {
    const code = r.error && r.error.code;
    if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token' || code === 'messaging/invalid-argument') dead.push(tokens[i]);
  });
  if (dead.length) await ref.set({ tk: admin.firestore.FieldValue.arrayRemove(...dead) }, { merge: true });
  logger.info('푸시', { uid, kind, ok: res.successCount, fail: res.failureCount });
  return { ok: res.successCount, fail: res.failureCount };
}

exports.g2048DuelPush = onDocumentWritten('game2048_duels/{id}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  if (!after) return;
  const names = {};
  for (const u of [after.a, after.b]) if (typeof u === 'string') names[u] = await nickOf(u);
  const list = duelMessages(before, after, event.params.id, (u) => names[u] || '친구');
  for (const m of list) {
    try { await sendTo(m.to, 'duel', m); } catch (e) { logger.error('듀얼 푸시 실패', e); }
  }
});

// 실시간 듀얼 대기실(12/21): 대기실에 들어오면 상대에게 '기다려요' 알림. 보드 중계 쓰기(대부분)는 ent 가 그대로라 읽기 없이 바로 끝나요
exports.g2048DuelLivePush = onDocumentWritten('game2048_duel_live/{id}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  if (!after || !after.ent || !after.d || (before && before.ent && before.ent.isEqual && before.ent.isEqual(after.ent))) return;
  try {
    const ds = await db.collection('game2048_duels').doc(after.d).get();
    if (!ds.exists) return;
    const duel = ds.data(), os = after.sd === 'a' ? 'b' : 'a';
    const op = await db.collection('game2048_duel_live').doc(after.d + '_' + os).get();
    const name = await nickOf(after.u);
    const m = duelLiveMessage(before, after, duel, op.exists ? op.data() : null, Date.now(), () => name);
    if (m) await sendTo(m.to, 'duel', m);
  } catch (e) { logger.error('실시간 듀얼 대기 푸시 실패', e); }
});

// 라이벌 추월: game2048_users 문서가 바뀔 때 이번 주 점수(week.s)가 올랐으면, 이 사람을 라이벌로 찍은 친구를 앞질렀는지 봐요
// 점수가 안 오른 쓰기(골드·꾸미기 등 대부분)는 읽기 없이 바로 끝나요. 보낸 기록은 game2048_rival_push/{받는 uid} (앱은 못 읽고 못 써요)
exports.g2048RivalPush = onDocumentWritten('game2048_users/{uid}', async (event) => {
  const uid = event.params.uid;
  const after = event.data.after.exists ? event.data.after.data() : null;
  const gain = weekGain(event.data.before.exists ? event.data.before.data() : null, after);
  if (!gain) return;
  gain.uid = uid;
  const qs = await db.collection('game2048_rivals').where('r', '==', uid).get();
  // 신청·수락(12/7): 서로 가리키는 사이(라이벌)일 때만 추월 알림 — 신청만 보낸 사람에겐 안 가요
  const pickers = qs.docs.map((d) => d.id).filter((p) => p !== uid);
  if (!pickers.length) return;
  const mine = await db.collection('game2048_rivals').doc(uid).get();
  const mate = mine.exists ? mine.data().r : '';
  if (!mate || !pickers.includes(mate)) return;
  pickers.length = 0; pickers.push(mate);
  const name = (after && after.nickname) || '친구', now = Date.now(), day = dayKey(new Date(now));
  for (const p of pickers) {
    try {
      const [ps, ls] = await Promise.all([db.collection('game2048_users').doc(p).get(), db.collection('game2048_rival_push').doc(p).get()]);
      if (!ps.exists) continue;
      const m = rivalPassMessage(gain, ps.data(), name, ls.exists ? ls.data() : null, now, day);
      if (!m) continue;
      await db.collection('game2048_rival_push').doc(p).set(m.log);   // 먼저 적어 둬요 (점수가 연달아 올라도 두 번 안 가게)
      await sendTo(p, 'rv', m);
    } catch (e) { logger.error('라이벌 푸시 실패', e); }
  }
});

// 라이벌 신청·수락(12/7): 내 라이벌 문서의 r 이 새로 정해지면 상대에게 '신청 왔어요' 또는 '라이벌이 됐어요'. 알림 종류 스위치는 rv
exports.g2048RivalLinkPush = onDocumentWritten('game2048_rivals/{uid}', async (event) => {
  const uid = event.params.uid;
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  if (!after || !after.r || (before && before.r === after.r)) return;   // p 표시·삭제는 읽기 없이 끝
  try {
    const [ts, us] = await Promise.all([db.collection('game2048_rivals').doc(after.r).get(), db.collection('game2048_users').doc(uid).get()]);
    const m = rivalLinkMessage(uid, before, after, ts.exists ? ts.data() : null, us.exists ? us.data().nickname : '');
    if (m) await sendTo(m.to, 'rv', m);
  } catch (e) { logger.error('라이벌 신청 푸시 실패', e); }
});

// 토너먼트: 모집이 열릴 때(모두에게) · 대진이 뽑힐 때 · 내 경기 상대가 정해질 때(내 차례). 알림 종류 스위치는 tn
// 점수·댓글만 바뀌는 대부분의 쓰기는 읽기 없이 바로 끝나요
exports.g2048TourneyPush = onDocumentWritten('game2048_tourney/{id}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  if (!after) return;
  const id = event.params.id;
  if (!tourneyMessages(before, after, id, (u) => u).length) return;   // 보낼 게 없으면 여기서 끝 (닉네임도 안 읽어요)
  const names = {};
  for (const u of new Set([...(after.pl || []), ...(after.br || [])])) if (typeof u === 'string' && !/^bot\d$/.test(u)) names[u] = await nickOf(u);
  const list = tourneyMessages(before, after, id, (u) => names[u] || '친구');
  let all = null;
  for (const m of list) {
    try {
      if (m.to === '*') {
        if (!all) all = (await db.collection('game2048_push').get()).docs;
        for (const d of all) { if (d.id !== m.except) await sendTo(d.id, 'tn', m, d); }
      } else await sendTo(m.to, 'tn', m);
    } catch (e) { logger.error('토너먼트 푸시 실패', e); }
  }
});

exports.g2048DailyPush = onSchedule({ schedule: '0 20 * * *', timeZone: 'Asia/Seoul' }, async () => {
  const snap = await db.collection('game2048_push').get();
  const now = new Date();
  for (const doc of snap.docs) {
    const d = doc.data() || {};
    if (d.daily === false || !Array.isArray(d.tk) || !d.tk.length) continue;
    try {
      const u = await db.collection('game2048_users').doc(doc.id).get();
      const m = dailyMessage(u.exists ? u.data() : null, now);
      if (m) await sendTo(doc.id, 'daily', m);
    } catch (e) { logger.error('복귀 푸시 실패', e); }
  }
});

// 몬스터 파견(12/24): 10분마다 바로 앞 10분 사이에 돌아온 파견을 찾아 알려요. 알림 켠 사람 문서만 읽어요
exports.g2048TripPush = onSchedule({ schedule: '*/10 * * * *', timeZone: 'Asia/Seoul' }, async (event) => {
  const step = 600e3, at = Date.parse(event.scheduleTime) || Date.now(), to = Math.floor(at / step) * step;
  const snap = await db.collection('game2048_push').get();
  for (const doc of snap.docs) {
    const d = doc.data() || {};
    if (d.tr === false || !Array.isArray(d.tk) || !d.tk.length) continue;
    try {
      const u = await db.collection('game2048_users').doc(doc.id).get();
      const m = u.exists ? tripMessage(u.data().owned, to - step, to) : null;
      if (m) await sendTo(doc.id, 'tr', m, doc);
    } catch (e) { logger.error('파견 푸시 실패', e); }
  }
});

// 같은 기기 주소가 두 계정에 남아 있으면 (로그아웃 없이 계정을 바꾼 경우) 예전 계정 쪽을 지워요
exports.g2048PushDedupe = onDocumentWritten('game2048_push/{uid}', async (event) => {
  const after = event.data.after.exists ? event.data.after.data() : null;
  if (!after || !Array.isArray(after.tk)) return;
  const uid = event.params.uid;
  for (const t of after.tk.slice(0, 10)) {
    const q = await db.collection('game2048_push').where('tk', 'array-contains', t).get();
    for (const o of q.docs) {
      if (o.id !== uid) await o.ref.set({ tk: admin.firestore.FieldValue.arrayRemove(t) }, { merge: true });
    }
  }
});

// 관리자 알림: 관리자 화면이 game2048_sends/{id} 를 만들면 보내고, 결과를 같은 문서에 적어요
//   { st: 'ok' | 'x', n: 받은 사람 수, ok·fail: 기기 수, got: 받은 uid, err, done }
//   규칙이 관리자만 만들게 막지만, 여기서도 by 를 한 번 더 확인해요. 10분 넘게 늦게 온 요청은 보내지 않아요
exports.g2048AdminPush = onDocumentCreated('game2048_sends/{id}', async (event) => {
  const snap = event.data;
  if (!snap) return;
  const d = snap.data() || {};
  if (d.st) return;   // 이미 처리했어요
  const stop = (err) => snap.ref.set({ st: 'x', err, done: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  if (!ADMINS.includes(d.by)) return stop('관리자가 보낸 게 아니에요');
  const at = d.at && typeof d.at.toMillis === 'function' ? d.at.toMillis() : 0;
  if (!at || Date.now() - at > 10 * 60e3) return stop('너무 늦게 도착한 요청이라 보내지 않았어요');
  const m = announceMessage(d, event.params.id);
  if (!m) return stop('제목이나 받는 사람이 비어 있어요');
  const col = db.collection('game2048_push');
  const docs = m.to === '*' ? (await col.get()).docs : await Promise.all(m.to.map((u) => col.doc(u).get()));
  let ok = 0, fail = 0;
  const got = [];
  for (const s of docs) {
    try {
      const r = await sendTo(s.id, m.test ? null : 'an', m, s);   // 나에게 시험은 '소식 알림' 스위치와 상관없이 보내요
      if (!r) continue;
      ok += r.ok; fail += r.fail;
      if (r.ok) got.push(s.id);
    } catch (e) { fail++; logger.error('관리자 알림 실패', { uid: s.id, e: String(e) }); }
  }
  await snap.ref.set({ st: 'ok', n: got.length, ok, fail, got: got.slice(0, 200), done: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  logger.info('관리자 알림', { id: event.params.id, n: got.length, ok, fail });
});

// 하루 현황: 하루가 바뀌기(오전 6시) 직전에 모든 사람의 판 수·골드를 적어 둬요 → 관리자 화면이 전날과 빼서 판 수·골드 흐름을 보여줘요
exports.g2048DailyStats = onSchedule({ schedule: '55 5 * * *', timeZone: 'Asia/Seoul' }, async () => {
  const now = new Date(), day = dayKey(now);   // 5시 55분이면 아직 끝나 가는 그날이에요
  const snap = await db.collection('game2048_users').get();
  const doc = statsSnapshot(snap.docs.map((d) => ({ id: d.id, data: d.data() })), day, now);
  await db.collection('game2048_stats').doc(day).set(doc);
  logger.info('하루 현황', { day, n: doc.n, act: doc.act, plays: doc.plays });
});

// 몬스터 교환소 (12/23): 앱이 요청 문서 game2048_trade_reqs/{id} 를 만들면 두 사람 문서와 교환 글을 한 트랜잭션으로 바꿔요
//   결과는 요청 문서의 st ('ok' | 'x') 와 err 에. 두 사람이 동시에 눌러도 먼저 끝난 쪽만 되고, 도중에 끊겨도 한쪽만 바뀌는 일은 없어요
//   앱이 기다리다 요청 문서를 지우면(취소) 아무것도 하지 않아요
exports.g2048Trade = onDocumentCreated('game2048_trade_reqs/{id}', async (event) => {
  if (!event.data) return;
  const ref = event.data.ref, users = db.collection('game2048_users');
  const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : 0);
  try {
    const err = await db.runTransaction(async (t) => {
      const rs = await t.get(ref);
      if (!rs.exists || rs.data().st) return 'skip';
      const rq = rs.data(), pref = db.collection('game2048_trades').doc(rq.t), ps = await t.get(pref);
      const post = ps.exists ? Object.assign(ps.data(), { at: ms(ps.data().at) }) : null;
      const [as, bs] = post ? await Promise.all([t.get(users.doc(post.u)), t.get(users.doc(rq.by))]) : [null, null];
      const list = (s) => (s && s.exists && Array.isArray(s.data().owned) ? s.data().owned : []);
      const r = tradeApply(post, Object.assign(rq, { at: ms(rs.data().at) }), list(as), list(bs), Date.now());
      if (r.err) { t.update(ref, { st: 'x', err: r.err }); return r.err; }
      t.update(as.ref, { owned: r.a });
      t.update(bs.ref, { owned: r.b });
      t.update(pref, { st: 'y', by: rq.by, g: rq.g, x: r.ax, gx: r.bx, done: Date.now() });
      t.update(ref, { st: 'ok' });
      return '';
    });
    logger.info('몬스터 교환', { id: event.params.id, err });
  } catch (e) {
    logger.error('몬스터 교환 실패', e);
    try { await ref.update({ st: 'x', err: 'server' }); } catch (e2) { /* 요청이 지워졌어요 */ }
  }
});

exports.g2048TradePush = onDocumentWritten('game2048_trades/{id}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  if (!tradeMessage(before, after, event.params.id, (u) => u)) return;
  try {
    const name = await nickOf(after.st === 'y' ? after.by : after.u);
    const m = tradeMessage(before, after, event.params.id, () => name);
    await sendTo(m.to, 'tr', m);
  } catch (e) { logger.error('교환 푸시 실패', e); }
});

// 둘이서 한 판(game2048_coop): 초대·콕 찌르기만 알려요 (듀얼 알림 스위치를 같이 써요). 한 수 둘 때마다 불리지만 그때는 아무것도 읽지 않고 끝나요
exports.g2048CoopPush = onDocumentWritten('game2048_coop/{id}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  const now = Date.now(), who = coopMessage(before, after, event.params.id, (u) => u, now);
  if (!who) return;
  try {
    const name = await nickOf(who.from), m = coopMessage(before, after, event.params.id, () => name, now);
    await sendTo(m.to, 'duel', m);
  } catch (e) { logger.error('둘이서 한 판 푸시 실패', e); }
});

// 폭주 몬스터 친구 부르기(12/24): 부른 사람과 이미 같이 때리는 사람은 빼고 모두에게. 20분이 지나면 늦은 알림은 버려요 (ttl)
exports.g2048RaidCallPush = onDocumentWritten('game2048_arena_call/{id}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  const now = Date.now();
  if (!raidCallMessage(before, after, (u) => u, [], now)) return;
  try {
    const [name, ps, all] = await Promise.all([nickOf(after.u), db.collection('game2048_arena_raidp').get(), db.collection('game2048_push').get()]);
    const m = raidCallMessage(before, after, () => name, ps.docs.map((d) => Object.assign({ uid: d.id }, d.data())), now);
    for (const d of all.docs) {
      if (m.skip.includes(d.id)) continue;
      try { await sendTo(d.id, 'rd', m, d); } catch (e) { logger.error('레이드 부르기 푸시 실패', { uid: d.id, e: String(e) }); }
    }
  } catch (e) { logger.error('레이드 부르기 푸시 실패', e); }
});

// 실시간 몬스터 배틀(12/28): 신청받은 사람에게 '기다려요' 알림 (듀얼 알림 스위치를 같이 써요). 끝났다는 쓰기는 아무것도 읽지 않고 끝나요
exports.g2048ArenaLivePush = onDocumentWritten('game2048_arena_live/{id}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  const now = Date.now(), who = arenaLiveMessage(before, after, event.params.id, (u) => u, now);
  if (!who) return;
  try {
    const name = await nickOf(who.from), m = arenaLiveMessage(before, after, event.params.id, () => name, now);
    await sendTo(m.to, 'duel', m);
  } catch (e) { logger.error('실시간 배틀 푸시 실패', e); }
});

// 창 던지기(1/2): 신청받은 사람에게 '기다려요' 알림 (듀얼 알림 스위치를 같이 써요). 끝났다는 쓰기는 아무것도 읽지 않고 끝나요
exports.g2048SpearPush = onDocumentWritten('game2048_spear/{id}', async (event) => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  const now = Date.now(), who = spearMessage(before, after, event.params.id, (u) => u, now);
  if (!who) return;
  try {
    const name = await nickOf(who.from), m = spearMessage(before, after, event.params.id, () => name, now);
    await sendTo(m.to, 'duel', m);
  } catch (e) { logger.error('창 던지기 푸시 실패', e); }
});
