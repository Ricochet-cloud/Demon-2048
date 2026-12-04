// 2048 앱 푸시 알림 서버 함수 (Cloud Functions 2세대)
// - 듀얼 문서가 만들어지거나 바뀔 때 상대에게 알림
// - 토너먼트 모집·대진·내 차례 알림
// - 매일 저녁 8시(한국)에 오늘 한 판도 안 한 사람에게 복귀 알림
// - 알림 문서가 바뀌면 같은 기기 주소가 다른 계정에 남아 있는 것을 정리
// - 매일 아침 5시 55분(한국)에 하루 현황 한 장을 game2048_stats/{날짜} 에 저장 (관리자 화면 현황 보기)
// 알림 주소(토큰)는 game2048_push/{uid}.tk, 알림 종류 스위치는 duel·daily (false 면 안 보내요)
'use strict';

const admin = require('firebase-admin');
const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { setGlobalOptions, logger } = require('firebase-functions/v2');
const { duelMessages, dailyMessage, tourneyMessages, statsSnapshot, dayKey } = require('./logic');

// 함수가 돌아가는 지역: Firestore 데이터베이스와 같은 지역이어야 해요 (콘솔 > Firestore > 데이터 화면 위쪽 '위치'). 서울이면 asia-northeast3
const REGION = 'asia-northeast3';
setGlobalOptions({ region: REGION, maxInstances: 5 });

admin.initializeApp();
const db = admin.firestore();

async function nickOf(uid) {
  try { const s = await db.collection('game2048_users').doc(uid).get(); return (s.exists && s.data().nickname) || '친구'; } catch (e) { return '친구'; }
}

// 한 사람에게 보내요. kind: 'duel' | 'daily' (그 사람이 끈 종류면 안 보내요). 만료된 주소는 문서에서 지워요
async function sendTo(uid, kind, msg, known) {
  const ref = db.collection('game2048_push').doc(uid);
  const snap = known || await ref.get();
  if (!snap.exists) return;
  const d = snap.data() || {};
  if (d[kind] === false) return;
  const tokens = Array.isArray(d.tk) ? d.tk.filter((t) => typeof t === 'string' && t) : [];
  if (!tokens.length) return;
  const res = await admin.messaging().sendEachForMulticast({
    tokens,
    data: { title: msg.title, body: msg.body, tag: msg.tag || '', go: msg.go || '' },   // 알림 표시는 앱의 서비스 워커가 해요
    webpush: { headers: { Urgency: 'high', TTL: '86400' } }
  });
  const dead = [];
  res.responses.forEach((r, i) => {
    const code = r.error && r.error.code;
    if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token' || code === 'messaging/invalid-argument') dead.push(tokens[i]);
  });
  if (dead.length) await ref.set({ tk: admin.firestore.FieldValue.arrayRemove(...dead) }, { merge: true });
  logger.info('푸시', { uid, kind, ok: res.successCount, fail: res.failureCount });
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

// 하루 현황: 하루가 바뀌기(오전 6시) 직전에 모든 사람의 판 수·골드를 적어 둬요 → 관리자 화면이 전날과 빼서 판 수·골드 흐름을 보여줘요
exports.g2048DailyStats = onSchedule({ schedule: '55 5 * * *', timeZone: 'Asia/Seoul' }, async () => {
  const now = new Date(), day = dayKey(now);   // 5시 55분이면 아직 끝나 가는 그날이에요
  const snap = await db.collection('game2048_users').get();
  const doc = statsSnapshot(snap.docs.map((d) => ({ id: d.id, data: d.data() })), day, now);
  await db.collection('game2048_stats').doc(day).set(doc);
  logger.info('하루 현황', { day, n: doc.n, act: doc.act, plays: doc.plays });
});
