// 알림 내용 시험: node test.js
'use strict';
const assert = require('assert');
const { duelMessages, dailyMessage, dayKey } = require('./logic');
const nm = (u) => ({ a: '켄시', b: '대장' }[u] || '?');

// 새 신청
let r = duelMessages(null, { a: 'a', b: 'b', m: 'ta', st: 'p' }, 'd1', nm);
assert.strictEqual(r.length, 1); assert.strictEqual(r[0].to, 'b'); assert.ok(r[0].body.includes('켄시') && r[0].body.includes('타임어택'));
// 수락 / 거절
r = duelMessages({ a: 'a', b: 'b', m: 'nm', st: 'p' }, { a: 'a', b: 'b', m: 'nm', st: 'a' }, 'd1', nm);
assert.strictEqual(r.length, 1); assert.strictEqual(r[0].to, 'a'); assert.ok(r[0].title.includes('시작'));
r = duelMessages({ a: 'a', b: 'b', m: 'nm', st: 'p' }, { a: 'a', b: 'b', m: 'nm', st: 'd' }, 'd1', nm);
assert.strictEqual(r[0].to, 'a'); assert.ok(r[0].title.includes('거절'));
// 한쪽이 먼저 끝냄 → 상대에게
const act = { a: 'a', b: 'b', m: 'ml', st: 'a', sa: 0, sb: 0, fa: false, fb: false };
r = duelMessages(act, Object.assign({}, act, { fa: true, sa: 1234, ea: 10 }), 'd1', nm);
assert.strictEqual(r.length, 1); assert.strictEqual(r[0].to, 'b'); assert.ok(r[0].body.includes('1,234'));
r = duelMessages(act, Object.assign({}, act, { fb: true, sb: 99, eb: 10 }), 'd1', nm);
assert.strictEqual(r[0].to, 'a');
// 둘 다 끝남 → 먼저 끝낸 사람에게 결과 (a 가 먼저, a 가 이김)
const mid = Object.assign({}, act, { fa: true, sa: 500, ea: 10 });
r = duelMessages(mid, Object.assign({}, mid, { fb: true, sb: 100, eb: 20 }), 'd1', nm);
assert.strictEqual(r.length, 1); assert.strictEqual(r[0].to, 'a'); assert.ok(r[0].body.includes('이겼어요'));
// b 가 먼저 끝내고 a 가 마지막에 끝냄 → b 에게 결과
const mid2 = Object.assign({}, act, { fb: true, sb: 700, eb: 10 });
r = duelMessages(mid2, Object.assign({}, mid2, { fa: true, sa: 100, ea: 20 }), 'd1', nm);
assert.strictEqual(r[0].to, 'b'); assert.ok(r[0].body.includes('이겼어요'));
// 점수만 바뀐 경우(이미 끝난 뒤 변경)에는 알림 없음
const done = Object.assign({}, act, { fa: true, fb: true, sa: 5, sb: 4, ea: 1, eb: 2 });
assert.strictEqual(duelMessages(done, Object.assign({}, done, { sa: 6 }), 'd1', nm).length, 0);
// 취소 등은 알림 없음
assert.strictEqual(duelMessages({ a: 'a', b: 'b', st: 'p' }, { a: 'a', b: 'b', st: 'c' }, 'd1', nm).length, 0);

// 하루 기준: 새벽 6시 전은 어제
assert.strictEqual(dayKey(new Date('2026-11-30T05:00:00+09:00')), '2026-11-29');
assert.strictEqual(dayKey(new Date('2026-11-30T06:00:00+09:00')), '2026-11-30');
assert.strictEqual(dayKey(new Date('2026-11-30T20:00:00+09:00')), '2026-11-30');
// 복귀 알림
const now = new Date('2026-11-30T20:00:00+09:00');
assert.strictEqual(dailyMessage({ streak: { last: '2026-11-30', n: 3 } }, now), null);
assert.ok(dailyMessage({ streak: { last: '2026-11-29', n: 3 } }, now).title.includes('3일'));
assert.ok(dailyMessage({ streak: { last: '2026-11-20', n: 9 } }, now).title.includes('한 판'));
assert.ok(dailyMessage(null, now));
console.log('모두 통과');
