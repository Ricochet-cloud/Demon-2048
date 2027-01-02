// 알림 내용을 만드는 순수 함수들 (서버 연결 없이 시험할 수 있게 따로 뒀어요)
'use strict';

const KIND = { ta: '타임어택', ml: '수 제한', nm: '일반' };
const kindOf = (d) => (d && d.rt ? '실시간 ' : '') + (KIND[d && d.m] || '듀얼');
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
  const tag = 'duel-' + id;   // 단계마다 꼬리를 달아요: 같은 태그면 앞 알림을 조용히 덮어써서 소리·배너 없이 지나가요
  const was = before || {};

  if (!before) {
    if (after.st === 'p') out.push({ to: b, title: '듀얼 신청이 왔어요', body: `${na}님이 ${kind} 듀얼을 신청했어요. 48시간 안에 답해 주세요!`, tag: tag + '-new', go: '#duel' });
    return out;
  }
  if (was.st === 'p' && after.st === 'a') {
    if (after.rt) out.push({ to: a, title: '⚡ 실시간 듀얼 대기 중', body: `${nb}님이 ${kind} 듀얼을 받고 대기실에서 기다려요. 5분 안에 들어오세요!`, tag: tag + '-ok', go: '#duel' });
    else out.push({ to: a, title: '듀얼이 시작됐어요', body: `${nb}님이 ${kind} 듀얼을 받아들였어요. 지금 도전해 보세요!`, tag: tag + '-ok', go: '#duel' });
  }
  if (was.st === 'p' && after.st === 'd') out.push({ to: a, title: '듀얼을 거절당했어요', body: `${nb}님이 ${kind} 듀얼을 받지 않았어요.`, tag: tag + '-no', go: '#duel' });

  if (after.st === 'a') {
    const aNew = after.fa === true && was.fa !== true, bNew = after.fb === true && was.fb !== true;
    const bothNow = after.fa === true && after.fb === true && !(was.fa === true && was.fb === true);
    if (bothNow) {
      // 먼저 끝낸 사람에게 결과를 알려요 (나중에 끝낸 사람은 앱에서 바로 봐요)
      const firstIsA = (after.ea || 0) <= (after.eb || 0);
      const first = firstIsA ? a : b, other = firstIsA ? nb : na;
      const mine = firstIsA ? after.sa : after.sb, theirs = firstIsA ? after.sb : after.sa;
      const res = mine > theirs ? '이겼어요! 🎉' : mine < theirs ? '졌어요…' : '비겼어요.';
      out.push({ to: first, title: '듀얼 결과가 나왔어요', body: `${other}님과의 ${kind} 듀얼에서 ${res} (${num(mine)} : ${num(theirs)})`, tag: tag + '-end', go: '#duel' });
    } else if (aNew && after.fb !== true) {
      out.push({ to: b, title: `${na}님이 먼저 끝냈어요`, body: `${kind} 듀얼 ${num(after.sa)}점! 이제 내 차례예요.`, tag: tag + '-first', go: '#duel' });
    } else if (bNew && after.fa !== true) {
      out.push({ to: a, title: `${nb}님이 먼저 끝냈어요`, body: `${kind} 듀얼 ${num(after.sb)}점! 이제 내 차례예요.`, tag: tag + '-first', go: '#duel' });
    }
  }

  // 이긴 사람이 한마디를 남겼으면 진 사람에게 알려요 (wm: 30자까지)
  const wm = typeof after.wm === 'string' ? Array.from(after.wm.replace(/\s+/g, ' ').trim()).slice(0, 30).join('') : '';
  if (wm && !was.wm) {
    const aWin = after.fa === true && (after.fb === true ? after.sa > after.sb : true);
    const bWin = after.fb === true && (after.fa === true ? after.sb > after.sa : true);
    if (aWin !== bWin) {
      const loser = aWin ? b : a, wn = aWin ? na : nb;
      out.push({ to: loser, title: `${wn}님의 한마디 💬`, body: `“${wm}” (${kind} 듀얼)`, tag: tag + '-wm', go: '#duel' });
    }
  }
  return out;
}

// 실시간 듀얼 대기실(12/21): 내 중계 문서(game2048_duel_live/{대결id}_{a|b})에 대기실 들어온 시각(ent)이 새로 찍히면 상대에게 '기다려요' 알림
// before·after: 중계 문서, duel: 대결 문서, opp: 상대 중계 문서(없으면 null), now: 서버 시각(ms), nameOf(uid). 보낼 게 없으면 null
// - 상대가 이미 대기실에 있으면(20초 안 신호) 안 보내요 · 방금(90초 안) 수락하면서 들어온 거면 수락 알림이 이미 갔어요 · 10분 안에 다시 들어와도 또 안 보내요
const LIVE_HERE_MS = 20e3, LIVE_AGAIN_MS = 10 * 60e3, OPEN_MS = 48 * 3600e3;
function duelLiveMessage(before, after, duel, opp, now, nameOf) {
  const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : typeof t === 'number' ? t : 0);
  if (!after || !duel || !duel.rt || duel.st !== 'a') return null;
  const ent = ms(after.ent), was = before ? ms(before.ent) : 0;
  if (!ent || ent === was) return null;
  if (was && ent - was < LIVE_AGAIN_MS) return null;
  const sd = after.sd, os = sd === 'a' ? 'b' : 'a', me = duel[sd], to = duel[os];
  if (!me || !to || after.u !== me) return null;
  if (duel['s' + sd] != null || duel['s' + os] != null) return null;   // 이미 시작한 대결
  if (opp && ms(opp.w) && now - ms(opp.w) < LIVE_HERE_MS) return null;   // 상대가 대기실에 있어요
  if (sd === 'b' && duel.dl && now - (duel.dl - OPEN_MS) < 90e3) return null;   // 수락 알림이 방금 갔어요
  return { to, title: '⚡ 실시간 듀얼 대기 중', body: `${nameOf(me)}님이 ${kindOf(duel)} 듀얼 대기실에서 기다려요. 5분 안에 들어오세요!`, tag: 'duel-' + after.d + '-live', go: '#duel' };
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


// ---------- 토너먼트 알림 ----------
// 앱(www/js/tourney.js)의 대진 계산과 같은 규칙이에요. 단, 서버는 '마감 시간이 지나서 정해지는 것'은 몰라요(문서가 안 바뀌니까요): 문서에 점수가 적혀서 정해지는 경우만 알려요
const BOT_SCORE = 10000;
const T_LABEL = { a: '1라운드 1경기', b: '1라운드 2경기', c: '1라운드 3경기', d: '1라운드 4경기', s1: '준결승 1', s2: '준결승 2', f: '결승' };
const isBot = (u) => /^bot\d$/.test(String(u || ''));
// 점수로 정해진 경기만 계산해서 경기마다 { pa, pb, state: 'wait'|'active'|'done', win } 를 돌려줘요 (8자리 대진만)
function tourneyState(t) {
  const out = {};
  if (!t || t.st !== 'run' || !Array.isArray(t.br) || t.br.length !== 8) return out;
  const br = t.br, m = t.m || {}, rt = t.rt || {};
  const def = { a: [br[0], br[1]], b: [br[2], br[3]], c: [br[4], br[6]], d: [br[5], br[7]], s1: [{ w: 'a' }, { w: 'c' }], s2: [{ w: 'b' }, { w: 'd' }], f: [{ w: 's1' }, { w: 's2' }] };
  const pl = (x) => (typeof x === 'string' ? x : (out[x.w] && out[x.w].win) || '');
  const tie = (pa, pb) => ((rt[pb] || 0) > (rt[pa] || 0) ? pb : pa);
  ['a', 'b', 'c', 'd', 's1', 's2', 'f'].forEach((k) => {
    const pa = pl(def[k][0]), pb = pl(def[k][1]), rec = m[k] || {};
    const r = { pa, pb, state: 'wait', win: '' };
    if (pa && pb) {
      const ba = isBot(pa), bb = isBot(pb);
      if (ba && bb) { r.state = 'done'; r.win = pa; }
      else if (ba || bb) {
        const hs = ba ? 'b' : 'a', human = ba ? pb : pa, bot = ba ? pa : pb;
        if (rec['f' + hs]) { r.state = 'done'; r.win = (rec['s' + hs] || 0) > BOT_SCORE ? human : bot; } else r.state = 'active';
      } else if (rec.fa && rec.fb) {
        r.state = 'done'; r.win = (rec.sa || 0) > (rec.sb || 0) ? pa : (rec.sb || 0) > (rec.sa || 0) ? pb : tie(pa, pb);
      } else r.state = 'active';
    }
    out[k] = r;
  });
  return out;
}
const botName = (u) => `토너먼트봇 ${String(u).replace(/\D/g, '')}`;
const whoName = (u, nameOf) => (isBot(u) ? botName(u) : `${nameOf(u)}님`);

// 토너먼트 문서가 바뀌었을 때 보낼 알림 목록
//  - { to: uid, ... }: 그 사람에게  - { to: '*', except: uid, ... }: 알림을 켠 모두에게 (그 사람은 빼고)
function tourneyMessages(before, after, id, nameOf) {
  const out = [];
  if (!after) return out;
  const tag = 'tn-' + id, go = '#tourney';
  if (!before) {
    if (after.st === 'reg') out.push({ to: '*', except: after.by, title: '토너먼트 모집이 시작됐어요', body: '6명이 모이면 바로 대진이 뽑혀요. 지금 들어가 보세요!', tag, go });
    return out;
  }
  if (before.st === 'reg' && after.st === 'run' && Array.isArray(after.br) && after.br.length === 8) {
    const ms = tourneyState(after);
    ['a', 'b', 'c', 'd'].forEach((k) => {
      const r = ms[k]; if (!r) return;
      [[r.pa, r.pb], [r.pb, r.pa]].forEach(([me, other]) => {
        if (isBot(me)) return;
        const body = isBot(other)
          ? `${botName(other)}에게 도전해요! ${num(BOT_SCORE)}점을 넘어야 올라가요. 24시간 안에 해 주세요.`
          : `${T_LABEL[k]} 상대는 ${nameOf(other)}님이에요. 24시간 안에 도전하세요!`;
        out.push({ to: me, title: '토너먼트 대진이 나왔어요', body, tag: tag + '-' + k, go });
      });
    });
    return out;
  }
  if (before.st === 'run' && after.st === 'run') {
    const was = tourneyState(before), now = tourneyState(after);
    Object.keys(now).forEach((k) => {
      const n = now[k], w = was[k];
      if (!n || n.state !== 'active' || (w && w.state !== 'wait')) return;   // 방금 상대가 정해진 경기만
      [[n.pa, n.pb], [n.pb, n.pa]].forEach(([me, other]) => {
        if (isBot(me)) return;
        const body = isBot(other)
          ? `${T_LABEL[k]}: ${botName(other)}가 기다려요. ${num(BOT_SCORE)}점을 넘어야 올라가요! 24시간 안에 해 주세요.`
          : `${T_LABEL[k]} 상대가 정해졌어요: ${nameOf(other)}님. 24시간 안에 도전하세요!`;
        out.push({ to: me, title: '내 차례예요!', body, tag: tag + '-' + k, go });
      });
    });
  }
  return out;
}

// 하루 현황 한 장 (관리자 화면 6단계): 그날이 끝나기 직전(아침 5시 55분)에 모든 사람의 판 수·골드를 적어 둬요
// - act: 그날 한 판이라도 끝낸 사람 수 (daily.day 가 그날이고 done 에 'play' 가 있음)
// - u: { uid: [판 수, 골드] } → 다음 날 지금 값과 빼서 '오늘 판 수·골드 흐름'을 계산해요
function statsSnapshot(users, day, now) {
  const u = {};
  let plays = 0, gold = 0, act = 0, seen = 0;
  (users || []).forEach((x) => {
    const d = x.data || {};
    const p = Number.isFinite(d.plays) ? Math.max(0, Math.floor(d.plays)) : 0;
    const g = Number.isFinite(d.gold) ? Math.max(0, Math.floor(d.gold)) : 0;
    u[x.id] = [p, g];
    plays += p; gold += g;
    const dl = d.daily && typeof d.daily === 'object' ? d.daily : null;
    if (dl && dl.day === day) { seen++; if (Array.isArray(dl.done) && dl.done.includes('play')) act++; }
  });
  return { day, at: (now || new Date()).getTime(), n: Object.keys(u).length, act, seen, plays, gold, u, src: 'fn' };
}

// 관리자 알림 (관리자 화면 '알림 보내기'): game2048_sends 문서 → 보낼 알림 한 개 (틀린 문서면 null)
// - to: ['*'] 이면 알림 켠 모두, 아니면 uid 목록 (100명까지). go: 누르면 열릴 화면 ('#shop' 처럼, 없으면 앱만 열어요)
const ANN_TITLE = 40, ANN_BODY = 120;
const cut = (s, n) => (typeof s === 'string' ? Array.from(s.replace(/\s+/g, ' ').trim()).slice(0, n).join('') : '');
function announceMessage(d, id) {
  if (!d || typeof d !== 'object') return null;
  const title = cut(d.title, ANN_TITLE), body = cut(d.body, ANN_BODY);
  if (!title || !Array.isArray(d.to)) return null;
  const go = typeof d.go === 'string' && /^#[a-z]{2,12}$/.test(d.go) ? d.go : '';
  const to = d.to.includes('*') ? '*'
    : [...new Set(d.to.filter((u) => typeof u === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(u)))].slice(0, 100);
  if (to !== '*' && !to.length) return null;
  return { title, body, go, to, tag: 'an-' + String(id || '').slice(0, 30), test: d.test === true };
}

// 라이벌 추월 알림: 친구(uid)의 이번 주 점수가 오를 때, 그 친구를 라이벌로 찍은 사람(picker)을 앞지르는 순간이면 picker 에게 알림
// - weekScore(before|after): 같은 주(k)의 점수만 비교해요. 주가 바뀌면 이전 점수는 0으로 봐요
// - 아직 0점인 사람은 '추월'로 치지 않아요 (먼저 한 판만 해도 알림이 가는 걸 막으려고요)
// - 쿨다운: 같은 picker 에게 하루 RIVAL_DAY_MAX 번, 같은 라이벌로는 RIVAL_GAP_MS 안에 한 번 (log: { d: 날짜, n: 오늘 보낸 수, t: { 라이벌uid: 보낸 시각 } })
const RIVAL_DAY_MAX = 3, RIVAL_GAP_MS = 3 * 3600e3;
function weekGain(before, after) {
  const aw = after && after.week, bw = before && before.week;
  if (!aw || typeof aw.k !== 'string' || !Number.isFinite(aw.s)) return null;
  const was = bw && bw.k === aw.k && Number.isFinite(bw.s) ? bw.s : 0;
  return aw.s > was ? { k: aw.k, was, now: aw.s } : null;
}
function rivalPassMessage(gain, picker, rivalName, log, now, day) {
  if (!gain || !picker) return null;
  const pw = picker.week || {};
  const ps = pw.k === gain.k && Number.isFinite(pw.s) ? pw.s : 0;
  if (ps <= 0 || !(gain.was <= ps && gain.now > ps)) return null;
  const L = log && log.d === day ? log : { d: day, n: 0, t: {} };
  if ((L.n || 0) >= RIVAL_DAY_MAX) return null;
  if (now - ((L.t || {})[gain.uid] || 0) < RIVAL_GAP_MS) return null;
  return {
    title: `🔥 라이벌 ${rivalName}님이 나를 앞질렀어요`,
    body: `이번 주 점수 ${num(gain.now)} : ${num(ps)} · 다시 따라잡아 볼까요?`,
    tag: 'rival-' + gain.uid, go: '#rival',
    log: { d: day, n: (L.n || 0) + 1, t: Object.assign({}, L.d === day ? L.t : {}, { [gain.uid]: now }) }
  };
}

// 라이벌 신청·수락 알림(12/7): game2048_rivals/{uid} 의 r 이 새로 정해졌을 때 상대(r)에게 보내요
// - 상대 문서(target)도 나를 가리키면 '수락' → 라이벌 성립, 아니면 '신청'
// - r 이 그대로(p 표시만 바뀜)거나 지워진 경우는 알림 없음
function rivalLinkMessage(uid, before, after, target, name) {
  const r = after && typeof after.r === 'string' ? after.r : '';
  if (!r || r === uid || (before && before.r === r)) return null;
  const who = name || '친구';
  const ok = !!(target && target.r === uid);
  return {
    to: r, accepted: ok,
    title: ok ? `🔥 ${who}님과 라이벌이 됐어요` : `📨 ${who}님이 라이벌 신청을 보냈어요`,
    body: ok ? '신청을 받아 줬어요 · 이번 주 점수로 겨뤄 봐요' : '라이벌 화면에서 받을지 골라 주세요',
    tag: 'rvlink-' + uid, go: '#rival'
  };
}

// ============ 몬스터 교환소 (12/23) ============
// 몬스터는 game2048_users/{uid}.owned 안의 글자 표시예요 (www/js/monster.js parse·pack):
//   mn:<몬스터>:<경험치> 가진 것 · mnc:<몬스터> 대표 · mnt:<칸>:<몬스터> 파티 · mnk:<칸>:<몬스터>:<시각> 키우미집
//   mns:<몬스터>:… 고른 기술 · mnb:<몬스터>:<기술> 끼운 비급서
//   mnd:<몬스터>:<경험치> 보낸 적 있는 몬스터(도감에 '만난 적 있음') · mnw:<몬스터>:<uid> 누구에게서 왔는지 · mnx:<날짜 8자리> 마지막으로 교환한 날
const TRADE_MS = 48 * 3600e3, TRADE_REQ_MS = 60e3, OWNED_MAX = 1000;
const monXp = (owned, id) => (owned || []).reduce((a, x) => { const r = /^mn:([a-z0-9]{1,12}):(\d{1,9})$/.exec(String(x)); return r && r[1] === id ? Math.max(a, +r[2]) : a; }, -1);
const monBusy = (owned, id) => (owned || []).some((x) => { const r = /^(?:mnc|mnt:[2-4]|mnk:[12]|mnh:[1-3]):([a-z0-9]{1,12})(?::\d+)?$/.exec(String(x)); return !!r && r[1] === id; });
const tradedOn = (owned, day) => (owned || []).includes('mnx:' + day.replace(/-/g, ''));
function swapMon(owned, give, giveXp, get, getXp, from, day) {
  const drop = (x) => { const r = /^(?:mn|mns|mnb|mnd|mnw):([a-z0-9]{1,12}):/.exec(String(x)); return /^mnx:/.test(String(x)) || (!!r && (r[1] === give || r[1] === get)); };
  return [...(owned || []).filter((x) => !drop(x)), `mn:${get}:${getXp}`, `mnd:${give}:${giveXp}`, `mnw:${get}:${from}`, 'mnx:' + day.replace(/-/g, '')];
}
// 교환 한 번을 계산해요 (읽고 쓰는 건 index.js 의 트랜잭션이). post = 교환 글 game2048_trades, req = 누른 사람의 요청 game2048_trade_reqs, ao = 글쓴이 owned, bo = 누른 사람 owned
//   post { k: 'b' 게시판 | 'd' 직접 신청, u, m 줄 몬스터, w ['<몬스터>:<최소 경험치>'], to, at(ms), st }  req { by, g 줄 몬스터, x 화면에서 본 글쓴이 몬스터 경험치, gx 내 몬스터 경험치, pat 본 글의 시각, at }
// 돌려주는 값: { err: 까닭 } 또는 { a, b, ax, bx } (새 owned 둘과 옮겨 간 경험치)
function tradeApply(post, req, ao, bo, now) {
  const day = dayKey(new Date(now));
  if (!(now - req.at < TRADE_REQ_MS)) return { err: 'late' };
  if (!post || post.st !== 'o' || post.at !== req.pat) return { err: 'gone' };
  if (now - post.at > TRADE_MS) return { err: 'old' };
  if (post.u === req.by || (post.k === 'd' && post.to !== req.by)) return { err: 'who' };
  const want = (post.w || []).map((s) => String(s).split(':')).find((r) => r[0] === req.g);
  if (!want || req.g === post.m) return { err: 'want' };
  const ax = monXp(ao, post.m), bx = monXp(bo, req.g);
  if (ax < 0 || monBusy(ao, post.m)) return { err: 'aBusy' };
  if (bx < 0 || monBusy(bo, req.g)) return { err: 'bBusy' };
  if (monXp(ao, req.g) >= 0) return { err: 'aHas' };
  if (monXp(bo, post.m) >= 0) return { err: 'bHas' };
  if (tradedOn(ao, day)) return { err: 'aDay' };
  if (tradedOn(bo, day)) return { err: 'bDay' };
  if (ax !== req.x || bx !== req.gx) return { err: 'diff' };
  if (bx < (+want[1] || 0)) return { err: 'low' };
  const a = swapMon(ao, post.m, ax, req.g, bx, req.by, day), b = swapMon(bo, req.g, bx, post.m, ax, post.u, day);
  if (a.length > OWNED_MAX || b.length > OWNED_MAX) return { err: 'full' };
  return { a, b, ax, bx };
}
// 교환 글이 바뀔 때 보낼 알림: 직접 신청이 오면 받는 사람에게, 교환이 되면 글쓴이에게
function tradeMessage(before, after, id, nameOf) {
  if (!after) return null;
  const at = (d) => (d && d.at && typeof d.at.toMillis === 'function' ? d.at.toMillis() : d && d.at);
  if (after.k === 'd' && after.st === 'o' && after.to && !(before && before.st === 'o' && at(before) === at(after))) return { to: after.to, title: '몬스터 교환 신청이 왔어요', body: `${nameOf(after.u)}님이 몬스터를 바꾸고 싶대요. 교환소에서 확인해 보세요`, tag: 'trade-' + id, go: '#trade' };
  if (after.st === 'y' && (!before || before.st !== 'y')) return { to: after.u, title: '몬스터 교환이 됐어요!', body: `${nameOf(after.by)}님과 몬스터를 바꿨어요. 새 친구를 만나러 오세요`, tag: 'trade-' + id, go: '#trade' };
  return null;
}

// 몬스터 파견(12/24): owned 의 'mnj:<칸>:<파견지>:<시간>:<떠난 분>:<대성공 %>' 가운데 (from, to] 사이에 돌아온 게 있으면 알림 (from·to 는 ms)
//   보낸 기록을 따로 적지 않아요. 10분마다 바로 앞 10분만 보기 때문에 한 번만 걸려요
function tripMessage(owned, from, to) {
  const n = (owned || []).filter((x) => { const r = /^mnj:[1-3]:[a-z0-9]{1,9}:(\d{1,2}):(\d{1,9}):\d{1,3}$/.exec(String(x)); const end = r && (+r[2] + r[1] * 60) * 60e3; return !!r && end > from && end <= to; }).length;
  return n ? { title: '몬스터가 파견에서 돌아왔어요', body: n > 1 ? `${n}팀이 돌아왔어요. 여행 이야기와 보상을 받아 보세요!` : '여행 이야기와 보상을 받아 보세요!', tag: 'trip', go: 'dispatch' } : null;
}

// 둘이서 한 판(game2048_coop): 초대가 오면 받은 사람에게, 콕 찌르면 차례인 사람에게. 차례가 바뀔 때는 보내지 않아요 (12/24 사용자 결정)
// 밤 11시~아침 8시(한국 시간)에는 보내지 않아요. 앱 안 '내 차례'·'초대' 표시로만 보여요
function coopMessage(before, after, id, nameOf, now) {
  if (!after) return null;
  const h = new Date(now + 9 * 3600e3).getUTCHours();
  if (h >= 23 || h < 8) return null;
  const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : t || 0);
  if (!before && after.st === 'p') return { to: after.b, from: after.a, title: '둘이서 한 판 초대가 왔어요', body: `${nameOf(after.a)}님이 같이 2048을 만들재요${after.mg && after.mg.x ? ` · "${after.mg.x}"` : ''}`, tag: 'coop-' + id, go: '#coop' };
  if (before && after.st === 'a' && after.pk && ms(after.pk) !== ms(before.pk)) return { to: after[after.t], from: after.pb, title: '콕! 내 차례예요', body: `${nameOf(after.pb)}님이 둘이서 한 판에서 기다리고 있어요`, tag: 'coop-' + id, go: '#coop' };
  return null;
}

// 폭주 몬스터 친구 부르기(game2048_arena_call/cur): 새로 부르면(at 이 바뀌면) 알림 켠 친구에게. 밤 11시~아침 8시(한국 시간)에는 보내지 않아요
// busy = 이미 폭주 몬스터 화면에 있는 사람들 [{ uid, at }] (1분 안 신호). 돌려주는 값의 skip 에 있는 사람에게는 안 보내요
function raidCallMessage(before, after, nameOf, busy, now) {
  if (!after || typeof after.u !== 'string') return null;
  const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : t || 0), at = ms(after.at);
  if (!at || (before && ms(before.at) === at) || now - at > 10 * 60e3) return null;
  const h = new Date(now + 9 * 3600e3).getUTCHours();
  if (h >= 23 || h < 8) return null;
  const skip = [after.u].concat((busy || []).filter((p) => typeof p.at === 'number' && now - p.at < 60e3).map((p) => p.uid));
  return { skip, title: `${nameOf(after.u)}님이 불러요! 같이 때려요`, body: `${String(after.n || '폭주 몬스터').slice(0, 24)}, 같이 잠재우러 가요`, tag: 'raid-call', go: '#raid', ttl: 1200 };
}

// 실시간 몬스터 배틀(game2048_arena_live): 신청이 오면 받은 사람에게만. 대기실이 5분이라 그 뒤의 늦은 알림은 버려요(ttl). 밤 11시~아침 8시(한국 시간)에는 보내지 않아요
function arenaLiveMessage(before, after, id, nameOf, now) {
  if (before || !after || after.st !== 'p' || typeof after.b !== 'string') return null;
  const h = new Date(now + 9 * 3600e3).getUTCHours();
  if (h >= 23 || h < 8) return null;
  return { to: after.b, from: after.a, title: '⚡ 실시간 몬스터 배틀 신청!', body: `${nameOf(after.a)}님이 대기실에서 기다려요. 지금 들어와요!`, tag: 'arlive-' + id, go: '#arlive', ttl: 300 };
}

// 창 던지기(game2048_spear): 신청이 오면 받은 사람에게만 (실시간 몬스터 배틀과 같은 규칙: 5분 뒤엔 버리고, 밤 11시~아침 8시에는 보내지 않아요)
function spearMessage(before, after, id, nameOf, now) {
  if (before || !after || after.st !== 'p' || typeof after.b !== 'string') return null;
  const h = new Date(now + 9 * 3600e3).getUTCHours();
  if (h >= 23 || h < 8) return null;
  return { to: after.b, from: after.a, title: '창 던지기 대결 신청!', body: `${nameOf(after.a)}님이 대기실에서 기다려요. 지금 들어와요!`, tag: 'spear-' + id, go: '#spear', ttl: 300 };
}

module.exports = { spearMessage, arenaLiveMessage, raidCallMessage, tripMessage, coopMessage, tradeApply, tradeMessage, weekGain, rivalPassMessage, rivalLinkMessage, RIVAL_DAY_MAX, duelMessages, duelLiveMessage, dailyMessage, dayKey, shiftDay, kindOf, tourneyMessages, tourneyState, statsSnapshot, announceMessage };
