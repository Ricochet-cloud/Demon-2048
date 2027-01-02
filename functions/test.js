// 알림 내용 시험: node test.js
'use strict';
const assert = require('assert');
const { weekGain, rivalPassMessage, rivalLinkMessage, RIVAL_DAY_MAX, duelMessages, duelLiveMessage, dailyMessage, dayKey, tourneyMessages, statsSnapshot, announceMessage } = require('./logic');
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
// 승자의 한마디 → 진 사람에게 (한 번만)
const wFin = Object.assign({}, act, { fa: true, fb: true, sa: 500, sb: 100, ea: 1, eb: 2 });
r = duelMessages(wFin, Object.assign({}, wFin, { wm: '  GG!   다음에 또 ' }), 'd1', nm);
assert.strictEqual(r.length, 1); assert.strictEqual(r[0].to, 'b'); assert.ok(r[0].title.includes('켄시')); assert.ok(r[0].body.includes('“GG! 다음에 또”')); assert.strictEqual(r[0].tag, 'duel-d1-wm');
r = duelMessages(Object.assign({}, wFin, { wm: 'GG' }), Object.assign({}, wFin, { wm: 'GG' }), 'd1', nm);
assert.strictEqual(r.length, 0);
// 기권승(b 만 끝냄)에도 a 에게
const wFf = Object.assign({}, act, { fb: true, sb: 300, eb: 2 });
r = duelMessages(wFf, Object.assign({}, wFf, { wm: '깡!' }), 'd1', nm);
assert.strictEqual(r.length, 1); assert.strictEqual(r[0].to, 'a'); assert.ok(r[0].title.includes('대장'));
// 비긴 대결엔 안 보내요
const wTie = Object.assign({}, wFin, { sb: 500 });
assert.strictEqual(duelMessages(wTie, Object.assign({}, wTie, { wm: 'x' }), 'd1', nm).length, 0);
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

// ---------- 토너먼트 ----------
const tn = (u) => ({ p1: '하나', p2: '둘', p3: '셋', p4: '넷', p5: '다섯', p6: '여섯' }[u] || '?');
const fin = (sa, sb) => ({ sa, sb, fa: true, fb: true, ea: 5, eb: 6 });
const mk = (m) => ({ by: 'p1', st: 'run', pl: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'], br: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'bot1', 'bot2'], rt: {}, t0: 1000, m: Object.assign({}, m) });
// 모집이 열리면 모두에게 (만든 사람 빼고)
r = tourneyMessages(null, { by: 'p1', st: 'reg', pl: ['p1'] }, 't1', tn);
assert.strictEqual(r.length, 1); assert.strictEqual(r[0].to, '*'); assert.strictEqual(r[0].except, 'p1');
// 모집 중 참가자만 늘면 알림 없음
assert.strictEqual(tourneyMessages({ by: 'p1', st: 'reg', pl: ['p1'] }, { by: 'p1', st: 'reg', pl: ['p1', 'p2'] }, 't1', tn).length, 0);
// 시작: 사람 6명에게 각자 상대 (봇 상대는 봇 안내)
r = tourneyMessages({ by: 'p1', st: 'reg', pl: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'] }, mk({}), 't1', tn);
assert.strictEqual(r.length, 6);
const to = (u) => r.find((x) => x.to === u);
assert.ok(to('p1').body.includes('둘님') && to('p2').body.includes('하나님'));
assert.ok(to('p5').body.includes('토너먼트봇 1') && to('p5').body.includes('10,000'));
assert.ok(to('p6').body.includes('토너먼트봇 2'));
// 1라운드 1경기만 끝나도 준결승 상대는 아직 없음 (c 가 안 끝남)
const a1 = mk({ a: fin(900, 100) });
assert.strictEqual(tourneyMessages(mk({}), a1, 't1', tn).length, 0);
// 3경기(봇)까지 끝나면 준결승 1 상대가 정해져 두 사람에게 알림
const c1 = mk({ a: fin(900, 100), c: { sb: 0, fb: false, sa: 20000, fa: true, ea: 7, eb: 0 } });
r = tourneyMessages(a1, c1, 't1', tn);
assert.strictEqual(r.length, 2); assert.ok(r.every((x) => x.title.includes('내 차례')));
assert.ok(r.find((x) => x.to === 'p1').body.includes('준결승 1') && r.find((x) => x.to === 'p1').body.includes('다섯님'));
// 사람이 봇 점수를 못 넘기면 봇이 올라가서 준결승 상대가 봇
const c2 = mk({ a: fin(900, 100), c: { sa: 0, fa: false, sb: 0, fb: false } });
c2.m.c = { sa: 0, sb: 0, fa: false, fb: false };
const c3 = mk({ a: fin(900, 100), c: { sa: 5000, fa: true, ea: 7, fb: false } });   // p5 는 c 의 사람 쪽(br4=p5)
r = tourneyMessages(a1, c3, 't1', tn);
assert.strictEqual(r.length, 1); assert.strictEqual(r[0].to, 'p1'); assert.ok(r[0].body.includes('토너먼트봇 1'));
// 이미 정해진 경기는 다시 알리지 않고, 점수·댓글만 바뀌면 알림 없음
assert.strictEqual(tourneyMessages(c3, Object.assign({}, c3, { cm: [{ by: 'p1', msg: 'hi', at: 1 }] }), 't1', tn).length, 0);
assert.strictEqual(tourneyMessages(c1, c1, 't1', tn).length, 0);
// 취소·종료는 알림 없음
assert.strictEqual(tourneyMessages({ st: 'reg', by: 'p1', pl: ['p1'] }, { st: 'x', by: 'p1', pl: ['p1'] }, 't1', tn).length, 0);
// 하루 현황
const st = statsSnapshot([
  { id: 'a', data: { plays: 10, gold: 300, daily: { day: '2026-12-04', done: ['play', 'tile'] } } },
  { id: 'b', data: { plays: 3.7, gold: -5, daily: { day: '2026-12-03', done: ['play'] } } },
  { id: 'c', data: {} }
], '2026-12-04', new Date(0));
assert.deepStrictEqual(st.u, { a: [10, 300], b: [3, 0], c: [0, 0] });
assert.strictEqual(st.act, 1); assert.strictEqual(st.plays, 13); assert.strictEqual(st.gold, 300); assert.strictEqual(st.n, 3);
assert.strictEqual(dayKey(new Date('2026-12-04T20:55:00Z')), '2026-12-04');   // 한국 12월 5일 5시 55분 = 아직 4일
// 관리자 알림
let an = announceMessage({ title: '  새 꾸미기  ', body: '상점에\n들어왔어요', go: '#shop', to: ['*'] }, 'a1');
assert.deepStrictEqual(an, { title: '새 꾸미기', body: '상점에 들어왔어요', go: '#shop', to: '*', tag: 'an-a1', test: false });
an = announceMessage({ title: 'x'.repeat(60), body: '', go: 'javascript:alert(1)', to: ['u1', 'u1', 'bad uid', 3, 'u2'], test: true }, 'a2');
assert.strictEqual(an.title.length, 40); assert.strictEqual(an.go, ''); assert.deepStrictEqual(an.to, ['u1', 'u2']); assert.strictEqual(an.test, true);
assert.strictEqual(announceMessage({ title: '', to: ['*'] }, 'a3'), null);
assert.strictEqual(announceMessage({ title: 'hi', to: [] }, 'a3'), null);
assert.strictEqual(announceMessage({ title: 'hi', to: 'all' }, 'a3'), null);
assert.strictEqual(Array.from(announceMessage({ title: '🎉'.repeat(50), to: ['*'] }, 'a4').title).length, 40);
// 라이벌 추월 알림
assert.strictEqual(weekGain({ week: { k: 'w1', s: 100 } }, { week: { k: 'w1', s: 100 } }), null);   // 점수 그대로 → 읽기 없이 끝
assert.strictEqual(weekGain(null, { gold: 5 }), null);
assert.deepStrictEqual(weekGain({ week: { k: 'w0', s: 900 } }, { week: { k: 'w1', s: 50 } }), { k: 'w1', was: 0, now: 50 });   // 주가 바뀜
const g1 = Object.assign(weekGain({ week: { k: 'w1', s: 900 } }, { week: { k: 'w1', s: 1200 } }), { uid: 'r' });
const pk = (s, k) => ({ week: { k: k || 'w1', s } });
let rv = rivalPassMessage(g1, pk(1000), '대장', null, 1e9, 'd1');
assert.ok(rv && rv.title.includes('대장') && rv.body.includes('1,200') && rv.body.includes('1,000') && rv.go === '#rival');
assert.deepStrictEqual(rv.log, { d: 'd1', n: 1, t: { r: 1e9 } });
assert.strictEqual(rivalPassMessage(g1, pk(1300), '대장', null, 1e9, 'd1'), null);   // 아직 못 앞지름
assert.strictEqual(rivalPassMessage(g1, pk(800), '대장', null, 1e9, 'd1'), null);    // 이미 앞서 있었음
assert.strictEqual(rivalPassMessage(g1, pk(0), '대장', null, 1e9, 'd1'), null);      // 찍은 사람이 0점
assert.strictEqual(rivalPassMessage(g1, pk(1000, 'w0'), '대장', null, 1e9, 'd1'), null);   // 찍은 사람 점수가 지난주 것
assert.ok(rivalPassMessage(g1, pk(900), '대장', null, 1e9, 'd1'));                  // 동점에서 앞지름
assert.strictEqual(rivalPassMessage(g1, pk(1000), '대장', rv.log, 1e9 + 3600e3, 'd1'), null);   // 같은 라이벌 3시간 안
assert.ok(rivalPassMessage(g1, pk(1000), '대장', rv.log, 1e9 + 4 * 3600e3, 'd1'));
assert.strictEqual(rivalPassMessage(g1, pk(1000), '대장', { d: 'd1', n: RIVAL_DAY_MAX, t: {} }, 1e9, 'd1'), null);   // 하루 한도

// 라이벌 신청·수락 알림
let lk = rivalLinkMessage('A', null, { r: 'B' }, null, '대장');
assert.ok(lk && lk.to === 'B' && !lk.accepted && lk.title.includes('신청'));
lk = rivalLinkMessage('A', { r: 'C' }, { r: 'B' }, { r: 'A' }, '대장');
assert.ok(lk && lk.accepted && lk.title.includes('라이벌이 됐어요'));
assert.strictEqual(rivalLinkMessage('A', { r: 'B' }, { r: 'B', p: true }, { r: 'A' }, '대장'), null);   // p 표시만
assert.strictEqual(rivalLinkMessage('A', { r: 'B' }, null, null, '대장'), null);                        // 지움
assert.strictEqual(rivalLinkMessage('A', null, { r: 'A' }, null, '대장'), null);                        // 나 자신
assert.ok(rivalLinkMessage('A', null, { r: 'B' }, { r: 'C' }, '').title.includes('친구'));
assert.deepStrictEqual(rivalPassMessage(g1, pk(1000), '대장', { d: 'd0', n: RIVAL_DAY_MAX, t: { r: 1e9 } }, 1e9, 'd1').log, { d: 'd1', n: 1, t: { r: 1e9 } });   // 날이 바뀌면 다시

// 실시간 듀얼 (12/21): 수락 알림 문구 · 대기실 들어오면 상대에게 알림
{
  const nmx = (u) => ({ a: '켄시', b: '대장' })[u] || '친구';
  let x = duelMessages({ a: 'a', b: 'b', m: 'ta', st: 'p', rt: true }, { a: 'a', b: 'b', m: 'ta', st: 'a', rt: true }, 'd9', nmx);
  assert.strictEqual(x.length, 1); assert.ok(x[0].title.includes('실시간')); assert.ok(x[0].body.includes('실시간 타임어택'));
  const T = 1e12, duel = { a: 'a', b: 'b', m: 'ta', st: 'a', rt: true, dl: T - 3600e3 + 48 * 3600e3, sa: null, sb: null };
  const live = (sd, ent, w) => ({ d: 'd9', sd, u: sd, ent, w });
  let m = duelLiveMessage(null, live('a', T, T), duel, null, T, nmx);
  assert.strictEqual(m.to, 'b'); assert.ok(m.body.includes('켄시')); assert.strictEqual(m.tag, 'duel-d9-live');
  assert.strictEqual(duelLiveMessage(live('a', T, T), Object.assign(live('a', T, T + 8e3)), duel, null, T, nmx), null);   // 신호만 바뀜
  assert.strictEqual(duelLiveMessage(live('a', T - 60e3, null), live('a', T, T), duel, null, T, nmx), null);   // 10분 안에 다시 들어옴
  assert.ok(duelLiveMessage(live('a', T - 11 * 60e3, null), live('a', T, T), duel, null, T, nmx));             // 10분 지나 다시
  assert.strictEqual(duelLiveMessage(null, live('a', T, T), duel, live('b', T - 100, T - 5e3), T, nmx), null);  // 상대가 이미 대기실에
  assert.ok(duelLiveMessage(null, live('a', T, T), duel, live('b', T - 100, T - 60e3), T, nmx));               // 상대 신호가 오래됨
  assert.strictEqual(duelLiveMessage(null, live('b', T, T), Object.assign({}, duel, { dl: T - 30e3 + 48 * 3600e3 }), null, T, nmx), null);   // 방금 수락하며 들어옴
  assert.strictEqual(duelLiveMessage(null, live('a', T, T), Object.assign({}, duel, { sa: 0 }), null, T, nmx), null);   // 이미 시작
  assert.strictEqual(duelLiveMessage(null, live('a', T, T), Object.assign({}, duel, { rt: false }), null, T, nmx), null);
  assert.strictEqual(duelLiveMessage(null, Object.assign(live('a', T, T), { u: 'x' }), duel, null, T, nmx), null);   // 다른 사람
}
// 몬스터 교환소
{
  const { tradeApply, tradeMessage } = require('./logic');
  const now = Date.parse('2026-12-23T08:00:00Z');
  const A = ['t1', 'mn:fox:500', 'mn:puff:10', 'mnc:puff', 'mns:fox:1:2', 'mnb:fox:neu', 'mnq:neu', 'mnp:3:9'], B = ['mn:bee:77', 'mn:wolf:5', 'mnc:wolf', 'mnk:1:golem:99', 'mn:golem:1', 'mnd:fox:9'];
  const post = { k: 'b', u: 'ua', m: 'fox', w: ['bee:50', 'golem:0'], at: now - 1000, st: 'o' }, req = { by: 'ub', g: 'bee', x: 500, gx: 77, pat: now - 1000, at: now - 500 };
  const run = (p, q, a, b, n) => tradeApply(Object.assign({}, post, p), Object.assign({}, req, q), a || A, b || B, n || now);
  const ok = run();
  assert.deepStrictEqual(ok.a, ['t1', 'mn:puff:10', 'mnc:puff', 'mnq:neu', 'mnp:3:9', 'mn:bee:77', 'mnd:fox:500', 'mnw:bee:ub', 'mnx:20261223']);
  assert.deepStrictEqual(ok.b, ['mn:wolf:5', 'mnc:wolf', 'mnk:1:golem:99', 'mn:golem:1', 'mn:fox:500', 'mnd:bee:77', 'mnw:fox:ua', 'mnx:20261223']);
  const e = (want, ...a) => assert.strictEqual(run(...a).err, want);
  e('late', {}, { at: now - 61e3 }); e('gone', { st: 'y' }); e('gone', {}, { pat: 1 }); assert.strictEqual(tradeApply(null, req, A, B, now).err, 'gone');
  e('old', { at: now - 49 * 3600e3 }, { pat: now - 49 * 3600e3 }); e('who', {}, { by: 'ua' }); e('who', { k: 'd', to: 'uc' }); assert.ok(run({ k: 'd', to: 'ub' }).a);
  e('want', {}, { g: 'wolf' }); e('aBusy', { m: 'puff' }); e('aBusy', { m: 'zzz' }); e('bBusy', {}, { g: 'golem', gx: 1 });
  e('aHas', {}, {}, [...A, 'mn:bee:1']); e('bHas', {}, {}, A, [...B, 'mn:fox:1']);
  e('aDay', {}, {}, [...A, 'mnx:20261223']); e('bDay', {}, {}, A, [...B, 'mnx:20261223']); assert.ok(run({}, {}, [...A, 'mnx:20261222']).a);
  e('diff', {}, { x: 499 }); e('diff', {}, { gx: 76 }); e('low', { w: ['bee:78'] });
  e('full', {}, {}, [...A, ...Array.from({ length: 992 }, (_, i) => 'q' + i)]);
  let m = tradeMessage(null, { k: 'd', u: 'a', to: 'b', st: 'o', at: 1 }, 'a_d', nm);
  assert.strictEqual(m.to, 'b'); assert.ok(m.body.includes('켄시'));
  assert.strictEqual(tradeMessage({ k: 'd', u: 'a', to: 'b', st: 'o', at: 1 }, { k: 'd', u: 'a', to: 'b', st: 'n', at: 1 }, 'a_d', nm), null);
  assert.strictEqual(tradeMessage(null, { k: 'b', u: 'a', st: 'o', at: 1 }, 'a', nm), null);
  m = tradeMessage({ k: 'b', u: 'a', st: 'o' }, { k: 'b', u: 'a', st: 'y', by: 'b' }, 'a', nm);
  assert.strictEqual(m.to, 'a'); assert.ok(m.body.includes('대장'));
}
// 몬스터 파견
{
  const { tripMessage, tradeApply } = require('./logic');
  const S = 600e3, to = 29612400 * 60e3, own = (min, h) => ['mn:fox:1', `mnj:1:shrine:${h}:${min}:77`, 'mnh:1:fox'];
  assert.strictEqual(tripMessage(own(29612400 - 120, 2), to - S, to).go, 'dispatch');       // 딱 끝난 때
  assert.strictEqual(tripMessage(own(29612400 - 120, 2), to, to + S), null);                 // 다음 번엔 안 보내요
  assert.ok(tripMessage(own(29612391 - 480, 8), to - S, to));
  assert.strictEqual(tripMessage(own(29612390 - 480, 8), to - S, to), null);
  assert.strictEqual(tripMessage(own(29612400, 2), to - S, to), null);
  assert.strictEqual(tripMessage(undefined, to - S, to), null);
  const n = Date.parse('2026-12-24T03:00:00Z');
  assert.strictEqual(tradeApply({ k: 'b', u: 'a', m: 'fox', w: ['bee:0'], at: n, st: 'o' }, { by: 'b', g: 'bee', x: 1, gx: 1, pat: n, at: n }, own(1, 2), ['mn:bee:1'], n).err, 'aBusy');   // 파견 중이면 교환 안 돼요
}
// 둘이서 한 판
{
  const { coopMessage } = require('./logic');
  const day = Date.parse('2026-12-24T12:00:00+09:00'), g = { a: 'a', b: 'b', st: 'p', t: 'a', mg: { by: 'a', x: '가자' }, pk: null, pb: '' };
  const on = Object.assign({}, g, { st: 'a' });
  let m = coopMessage(null, g, 'g1', nm, day);
  assert.strictEqual(m.to, 'b'); assert.ok(m.body.includes('켄시') && m.body.includes('가자')); assert.strictEqual(m.go, '#coop');
  assert.strictEqual(coopMessage(g, on, 'g1', nm, day), null);                                       // 수락
  assert.strictEqual(coopMessage(on, Object.assign({}, on, { t: 'b' }), 'g1', nm, day), null);       // 차례 바뀜
  assert.strictEqual(coopMessage(Object.assign({}, on, { pk: 5 }), Object.assign({}, on, { pk: 5, n: 3 }), 'g1', nm, day), null);
  m = coopMessage(on, Object.assign({}, on, { pk: 5, pb: 'b' }), 'g1', nm, day);
  assert.strictEqual(m.to, 'a'); assert.ok(m.body.includes('대장'));
  assert.strictEqual(coopMessage(g, null, 'g1', nm, day), null);
  assert.strictEqual(coopMessage(null, g, 'g1', nm, Date.parse('2026-12-24T23:00:00+09:00')), null);
  assert.strictEqual(coopMessage(null, g, 'g1', nm, Date.parse('2026-12-24T07:59:00+09:00')), null);
  assert.ok(coopMessage(null, g, 'g1', nm, Date.parse('2026-12-24T08:00:00+09:00')));
}
// 폭주 몬스터 친구 부르기
{
  const { raidCallMessage } = require('./logic');
  const day = Date.parse('2026-12-24T12:00:00+09:00'), c = { u: 'a', at: day - 1000, i: 3, n: '폭주 꼬마 아수라' };
  const m = raidCallMessage(null, c, nm, [{ uid: 'b', at: day - 5000 }, { uid: 'c', at: day - 90e3 }], day);
  assert.deepStrictEqual(m.skip, ['a', 'b']); assert.ok(m.title.includes('켄시') && m.body.includes('아수라')); assert.strictEqual(m.go, '#raid');
  assert.strictEqual(raidCallMessage(c, c, nm, [], day), null);                                       // 같은 부름
  assert.ok(raidCallMessage(Object.assign({}, c, { at: day - 30 * 60e3 }), c, nm, [], day));          // 새로 부름
  assert.strictEqual(raidCallMessage(c, null, nm, [], day), null);
  assert.strictEqual(raidCallMessage(null, c, nm, [], day + 11 * 60e3), null);                        // 늦게 도착
  const night = Date.parse('2026-12-24T23:10:00+09:00');
  assert.strictEqual(raidCallMessage(null, Object.assign({}, c, { at: night }), nm, [], night), null);
}
// 실시간 몬스터 배틀 신청
{
  const { arenaLiveMessage } = require('./logic');
  const day = Date.parse('2026-12-28T12:00:00+09:00'), r = { a: 'a', b: 'b', st: 'p', w: '' };
  const m = arenaLiveMessage(null, r, 'x1-1', nm, day);
  assert.strictEqual(m.to, 'b'); assert.ok(m.body.includes('켄시')); assert.strictEqual(m.go, '#arlive'); assert.strictEqual(m.ttl, 300);
  assert.strictEqual(arenaLiveMessage(r, Object.assign({}, r, { st: 'e', w: 'a' }), 'x1-1', nm, day), null);   // 끝남
  assert.strictEqual(arenaLiveMessage(r, null, 'x1-1', nm, day), null);
  assert.strictEqual(arenaLiveMessage(null, r, 'x1-1', nm, Date.parse('2026-12-28T23:30:00+09:00')), null);   // 밤
}
// 창 던지기 신청
{
  const { spearMessage } = require('./logic');
  const day = Date.parse('2027-01-02T12:00:00+09:00'), r = { a: 'a', b: 'b', st: 'p', w: '' }, m = spearMessage(null, r, 'x1-1', nm, day);
  assert.strictEqual(m.to, 'b'); assert.ok(m.body.includes('켄시')); assert.strictEqual(m.go, '#spear'); assert.strictEqual(m.tag, 'spear-x1-1');
  assert.strictEqual(spearMessage(r, Object.assign({}, r, { st: 'e', w: 'a' }), 'x1-1', nm, day), null);   // 끝남
  assert.strictEqual(spearMessage(null, r, 'x1-1', nm, Date.parse('2027-01-02T23:30:00+09:00')), null);   // 밤
}
console.log('모두 통과');
