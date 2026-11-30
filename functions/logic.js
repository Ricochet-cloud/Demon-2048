// 알림 내용을 만드는 순수 함수들 (서버 연결 없이 시험할 수 있게 따로 뒀어요)
'use strict';

const KIND = { ta: '타임어택', ml: '수 제한', nm: '일반' };
const kindOf = (d) => KIND[d && d.m] || '듀얼';
const num = (n) => Number(n || 0).toLocaleString('ko-KR');

// 앱의 하루 기준과 같아요: 새벽 6시에 하루가 바뀌어요 (한국 시간)
const DAY_START_HOUR = 6;
function dayKey(date) {
  const k = new Date((date || new Date()).getTime() + 9 * 3600e3 - DAY_START_HOUR * 3600e3);   // 한국 시간으로 옮긴 뒤 6시간 빼요
  const p = (n) => String(n).padStart(2, '0');
  return `${k.getUTCFullYear()}-${p(k.getUTCMonth() + 1)}-${p(k.getUTCDate())}`;
}
function shiftDay(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  const p = (x) => String(x).padStart(2, '0');
  return `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}`;
}

// 듀얼 문서가 바뀌었을 때 보낼 알림 목록: [{ to: uid, title, body, tag, go }]
// before 가 없으면 새로 만들어진 거예요. nameOf(uid) 는 닉네임
function duelMessages(before, after, id, nameOf) {
  const out = [];
  if (!after) return out;
  const a = after.a, b = after.b, kind = kindOf(after);
  const na = nameOf(a), nb = nameOf(b);
  const tag = 'duel-' + id;
  const was = before || {};

  if (!before) {
    if (after.st === 'p') out.push({ to: b, title: '듀얼 신청이 왔어요', body: `${na}님이 ${kind} 듀얼을 신청했어요. 48시간 안에 답해 주세요!`, tag, go: '#duel' });
    return out;
  }
  if (was.st === 'p' && after.st === 'a') out.push({ to: a, title: '듀얼이 시작됐어요', body: `${nb}님이 ${kind} 듀얼을 받아들였어요. 지금 도전해 보세요!`, tag, go: '#duel' });
  if (was.st === 'p' && after.st === 'd') out.push({ to: a, title: '듀얼을 거절당했어요', body: `${nb}님이 ${kind} 듀얼을 받지 않았어요.`, tag, go: '#duel' });

  if (after.st === 'a') {
    const aNew = after.fa === true && was.fa !== true, bNew = after.fb === true && was.fb !== true;
    const bothNow = after.fa === true && after.fb === true && !(was.fa === true && was.fb === true);
    if (bothNow) {
      // 먼저 끝낸 사람에게 결과를 알려요 (나중에 끝낸 사람은 앱에서 바로 봐요)
      const firstIsA = (after.ea || 0) <= (after.eb || 0);
      const first = firstIsA ? a : b, other = firstIsA ? nb : na;
      const mine = firstIsA ? after.sa : after.sb, theirs = firstIsA ? after.sb : after.sa;
      const res = mine > theirs ? '이겼어요! 🎉' : mine < theirs ? '졌어요…' : '비겼어요.';
      out.push({ to: first, title: '듀얼 결과가 나왔어요', body: `${other}님과의 ${kind} 듀얼에서 ${res} (${num(mine)} : ${num(theirs)})`, tag, go: '#duel' });
    } else if (aNew && after.fb !== true) {
      out.push({ to: b, title: `${na}님이 먼저 끝냈어요`, body: `${kind} 듀얼 ${num(after.sa)}점! 이제 내 차례예요.`, tag, go: '#duel' });
    } else if (bNew && after.fa !== true) {
      out.push({ to: a, title: `${nb}님이 먼저 끝냈어요`, body: `${kind} 듀얼 ${num(after.sb)}점! 이제 내 차례예요.`, tag, go: '#duel' });
    }
  }
  return out;
}

// 저녁 복귀 알림: 오늘 한 판도 안 했으면 보내요. user = game2048_users 문서, now = 지금 시각
function dailyMessage(user, now) {
  const today = dayKey(now), yest = shiftDay(today, -1);
  const st = (user && user.streak) || null;
  if (st && st.last === today) return null;   // 오늘 이미 했어요
  if (st && st.last === yest && Number(st.n) >= 2) {
    return { title: `${st.n}일 연속 출석 중이에요`, body: '오늘 한 판만 하면 연속 출석이 이어져요!', tag: 'daily', go: '#home' };
  }
  return { title: '오늘 한 판 어때요?', body: '오늘의 도전과 미션이 기다리고 있어요.', tag: 'daily', go: '#home' };
}

module.exports = { duelMessages, dailyMessage, dayKey, shiftDay, kindOf };
