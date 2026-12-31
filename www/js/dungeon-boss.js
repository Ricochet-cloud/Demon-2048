// 몬스터 탐험대 5층 주인의 보스전 (12/30 사용자 "보스전 느낌 나게", 표 그대로 확정). 배틀 엔진은 arena.js 이고, 여기는 예고 → 필살기 → 막기만 맡아요
// - 등장(arena.js aceShow) → 필살기 → 체력 절반에서 대사 + 폭주(끝까지 안 풀림) → 필살기가 더 자주
// - 모든 필살기: 3초 예고(WARN). 그 안에 퍼즐을 맞추면 한결 약해지고, 막는 법대로 하면 빈틈이 생겨서 그 공격이 1.5배(bless)
//   spore 포자 폭풍: 타일을 가려요 → 합치면 벗겨짐. 끝날 때 남은 포자만큼 피해 · fist 두 배의 주먹: ×1 2 4 8 → 맞추면 ×1 로
//   leash 왕의 명령(2부): 밀면 안 되는 방향이 4초마다 바뀜 → 두 번 맞추면 끊어짐 · steal 전부 회수(2부 파수꾼): 기술 게이지를 훔쳐 감 → 두 번 맞추면 되찾음
//   scan 제거 절차(6장 파수꾼): 붉은 줄에 남은 타일만큼 피해 → 타일을 빼거나 두 번 맞춤 · seven 일곱 숨결(6장 용): 숨결 일곱 번 → 맞출 때마다 두 번씩 꺼짐. 6장에서는 체력이 1/7 줄 때마다 용의 속성도 바뀜(gems)
//   doom 처형 선고: 13초 셈 → 두 번 때리면 취소 · core 전부, 내 것: 타일을 삼키며 256 → 2048 → 때리면 한 단계 내려감 · orb: 나머지 주인, 타입별 폭주 기술 → 한 번 맞추면 절반, 두 번이면 막음
// - 피해는 내 최대 체력의 비율(hurt). 시각은 모두 B.bs 에 두고 loop 가 tick 으로 움직여요 (배틀이 멈추면 shift 로 같이 밀려요)
window.DunBoss = (A) => {
  'use strict';
  const { el, $ } = A, WARN = 3000, GAP = [11500, 7500], FIRST = 5000;
  const SPEC = {
    jewelqueen: { k: 'spore', name: '포자 폭풍', how: '포자 덮인 타일을 합치면 벗겨져요', c: '#8fe05a', t: 'grass', title: '1장 · 코어를 삼킨 숙주', line: '하나만 더… 하나만 더 삼키면.', p2: '부족해… 아직 부족해!' },
    firemonkey: { k: 'fist', name: '두 배의 주먹', how: '퍼즐을 맞추면 배수가 처음으로', c: '#ff7a2a', t: 'fire', title: '2장 · 돌아오지 못한 형', line: '도망쳐, 꼬마. …아니, 이리 와.', p2: '멈추는 법을… 잊었어!' },
    dullahan: { k: 'doom', name: '처형 선고', how: '숫자가 0이 되기 전에 두 번 때려요', c: '#3ff0c8', t: 'dark', title: '3장 · 목 없는 부관', line: '명령을… 수행합니다.', p2: '쉬라는 명령은… 없었습니다.' },
    absorber: { k: 'core', name: '전부, 내 것', how: '때릴 때마다 숫자가 한 단계 내려가요', c: '#ffcf4a', t: 'cosmic', title: '4장 · 최종 보스', line: '배고파. 전부, 내 것.', p2: '2048… 조금만 더.' },
    // 2부. at = 이 미로에서만 title 을 써요 (다른 미로에 5층 주인으로 나오면 보통 이름표)
    blacklion: { k: 'leash', at: '하늘섬', name: '왕의 명령', how: '사슬이 걸린 쪽으로 밀지 말고 두 번 맞춰요', c: '#b06cff', t: 'dark', title: '5장 · 죽은 줄 알았던 길드장', line: '무릎 꿇어라. 부탁이 아니다.', p2: '좋다. 명령을 바꾸지. 죽어라.' },
    hyena: { k: 'steal', at: '하늘섬', name: '전부 회수', how: '두 번 맞추면 훔쳐 간 게이지를 되찾아요', c: '#ff9a3c', t: 'fire', title: '3층 · 길드의 회수꾼', line: '크하하! 월급만큼만 싸워 볼까.', p2: '이건 추가 수당인데!' },
    deathknight: { k: 'scan', at: '회색 요새', name: '제거 절차', how: '붉은 줄에서 타일을 빼요. 두 번 맞추면 멈춰요', c: '#ff5a3c', t: 'elec', title: '3층 · 요새 경비대장', line: '침입자 확인. 제거 절차 개시.', p2: '전원 재기동. 나는 아직 고철이 아니다.' },
    gemdragon: { k: 'seven', at: '회색 요새', name: '일곱 숨결', how: '맞출 때마다 숨결이 두 줄기씩 꺼져요', c: '#9fd8ff', t: 'light', title: '6장 · 지배당한 하늘의 주인', line: '…명령. 대로. 전부, 삼킨다.', p2: '이 허기는… 내 것이… 아니다!' }
  };
  // 같은 몬스터가 다른 장에서 다시 나올 때
  const TOP = '하늘 꼭대기', AGAIN = { [TOP]: {
    hyena: { k: 'shear', name: '웃는 가위', how: '가장 큰 타일을 반으로 잘라요. 두 번 맞추면 멈춰요', c: '#ff9a3c', t: 'fire', title: '3층 · 웃는 처형인', line: '크하하. 여기서 너희 막으면 승진이래.', p2: '웃음이 안 멈추네. 왜 이러지?' },
    blacklion: { k: 'leash', name: '왕의 명령', how: '사슬이 걸린 쪽으로 밀지 말고 두 번 맞춰요', c: '#b06cff', t: 'dark', title: '최종 보스 · 일곱 빛깔의 패왕', line: '세상을 갖기 전에, 고장 난 도구부터 정리하지.', p2: '물도, 불도, 별도 내 명령을 듣는다.' }
  } };
  const DOOM7 = { k: 'seven', name: '검은 일곱 불꽃', how: '맞출 때마다 불꽃이 두 개씩 꺼져요', c: '#e07aff', t: 'dark' };   // 패왕의 2페이즈
  const spot = (id, place) => (AGAIN[place] || {})[id] || SPEC[id];
  const info = (id, place) => { const w = B() && B().wild, s = spot(id, place || (w && w.place)), o = () => (w && w.title) || (place || '미궁') + ' 5층의 주인'; return !s ? { k: 'orb', title: o(), p2: '이 층은… 못 지나간다.' } : s.at && s.at !== (place || (w && w.place)) ? Object.assign({}, s, { title: o(), p2: '이 층은… 못 지나간다.' }) : s; };
  const say = (id, place) => { const q = spot(id, place), s = q && q.at && q.at !== place ? null : q, x = window.AppMonText && window.AppMonText.of(id); return s ? s.line : (x && x.say) || '…….'; };
  const B = () => A.B(), S = () => B().bs, foe = () => B().foe, me = () => B().me, spec = () => { const i = S().king && S().p2 ? DOOM7 : info(foe().m.id), r = A.rage(foe().type); return i.k === 'orb' ? Object.assign({}, i, { name: r.name, how: '한 번 맞추면 절반, 두 번이면 막아요', c: A.TYPES[foe().type].c, t: foe().type }) : i; };

  // ============ 보이는 것 ============
  function meter(c) {   // 무대 위쪽 줄: 필살기 이름·막는 법·남은 시간
    const st = $('arbStage'); if (!st) return; let m = st.querySelector('.dbs'); if (!c) { if (m) m.remove(); big(null); return; }
    if (!m) { m = el('div', 'dbs'); m.appendChild(el('b')); m.appendChild(el('small')); m.appendChild(el('i')); st.appendChild(m); }
    m.style.setProperty('--tc', c.s.c); m.firstChild.textContent = c.s.name; m.children[1].textContent = c.warn ? '온다! 지금 맞추면 약해져요' : c.s.how; m.classList.toggle('warn', !!c.warn);
    m.lastChild.style.setProperty('--p', Math.max(0, Math.min(1, (c.to - Date.now()) / c.ms)).toFixed(3));
  }
  function big(side, t, cls) {   // 머리 위 큰 숫자
    const st = $('arbStage'); if (!st) return; let b = st.querySelector('.dbs-n'); if (!side) { if (b) b.remove(); return; }
    if (!b) { b = el('b', 'dbs-n'); st.appendChild(b); } b.className = 'dbs-n dbs-n--' + side + ' ' + (cls || ''); if (b.textContent !== t) { b.textContent = t; if (!A.reduce()) { b.classList.remove('pop'); void b.offsetWidth; } b.classList.add('pop'); }
  }
  function banner(s, small, name, em, who) {
    const box = $('arBattle'); if (!box) return; const rm = A.reduce(), b = el('div', 'arhid dbs-band' + (rm ? ' arhid--rm' : '')); b.style.setProperty('--tc', s.c || A.TYPES[foe().type].c);
    const ic = el('div', 'dbs-band__m'); ic.appendChild(who ? A.M().sprite(A.M().monOf(who[0]), who[1], 0.8, 'idle') : A.M().sprite(foe().m, foe().stage, 0.8, 'idle')); b.appendChild(ic);
    const t = el('div', 'arhid__t'); t.appendChild(el('small', '', small)); t.appendChild(el('b', '', name)); if (em) t.appendChild(el('em', '', em)); b.appendChild(t); if (!rm) b.appendChild(el('i', 'arhid__shine')); box.appendChild(b); setTimeout(() => b.remove(), 2300); quake();
  }
  const quake = (hard) => { const st = $('arbStage'); if (!st || A.reduce()) return; st.classList.remove('shake', 'shake--big'); void st.offsetWidth; st.classList.add(hard ? 'shake--big' : 'shake'); };
  function sheet(cls, ms, kids, c) {   // 배틀 화면 전체 위 효과 한 장
    const box = $('arBattle'); if (!box) return null; const o = el('div', 'dbs-fx ' + cls + (A.reduce() ? ' rm' : '')); if (c) o.style.setProperty('--tc', c);
    for (let k = 0; k < (A.reduce() ? 0 : kids || 0); k++) { const i = el('i'); i.style.setProperty('--x', Math.round(Math.random() * 100) + '%'); i.style.setProperty('--d', Math.round(Math.random() * 700) + 'ms'); i.style.setProperty('--z', (0.5 + Math.random()).toFixed(2)); o.appendChild(i); }
    box.appendChild(o); if (ms) setTimeout(() => o.remove(), ms); return o;
  }
  const mood = (on, c) => { const box = $('arBattle'); if (!box) return; const o = box.querySelector('.dbs-mood'); if (!on) { if (o) o.remove(); return; } if (!o) sheet('dbs-mood', 0, 0, c); };
  function hurt(r, t, lab) {
    const b = B(), n = Math.max(1, Math.round(b.me.max * r * (S().p2 ? 1.15 : 1) * (b.wild.hurt || 1))); b.me.hp = Math.max(0, b.me.hp - n); A.anim('foe', 'me', t, n, lab || '', true); A.hitMe(); A.drawBars(); A.checkEnd();
  }
  // 화면을 덮는 폭주 기술 그림 → 맞는 순간 fn
  function blast(sk, fn) { const my = B(), f = foe(), at = A.rageFx(f, sk); A.hold(at + 300); setTimeout(() => { if (B() === my && !my.over && my.foe === f && f.hp > 0) { quake(true); fn(); } }, at); }

  // ============ 흐름 ============
  function end(ok, txt) {
    const b = B(), s = S(), c = s.cur, now = Date.now(); s.cur = null; s.next = now + GAP[s.p2 ? 1 : 0]; meter(null); mood(false); rein(null); beam(null); b.hidBusy = now + 400; if (c && c.ids) A.drawBoard(false);
    { const f = $('arbFoe'); if (f) f.style.removeProperty('--grow'); }
    if (ok) {
      b.foe.nextAt = Math.max(b.foe.nextAt, now + 3500); b.me.fx.bless = true; A.floatTxt('foe', txt || '막아 냈다!', '#fff36b', true); A.floatTxt('me', '빈틈이다! 공격 1.5배', '#ffe27a'); A.bsfx('shatter', 'foe', null, 0.4); A.rally();   // 빈틈: 동료 모두 총공격
      const f = $('arbFoe'); if (f) { f.classList.add('dbs-stun'); setTimeout(() => f.classList.remove('dbs-stun'), 1500); }
    } else b.foe.nextAt = Math.max(b.foe.nextAt, now + 2200);
  }
  const span = (c, ms, now) => { c.ms = ms; c.to = now + ms; };
  const GO = {
    spore(c, now) {
      c.n = (c.pre ? 2 : 4) + (S().p2 ? 1 : 0); c.ids = new Set(); span(c, 13000, now); sheet('dbs-spore', 1900, 26, c.s.c); A.boardFx('arhx--ink dbs-puff', 1100, 7); cover(c); A.drawBoard(false); A.shakeBoard(); A.bsfx('skill', 'foe', 'grass', 0.5); A.floatTxt('me', '타일이 포자에 덮였다!', '#c8ff9a', true);
    },
    fist(c, now) { c.x = 1; c.left = c.pre ? 3 : 4; c.at = now + 300; span(c, c.left * 2600, now); mood(true, c.s.c); big('me', '×1', 'fire'); },
    doom(c, now) { c.need = c.pre ? 1 : 2; span(c, S().p2 ? 11000 : 13000, now); mood(true, c.s.c); A.bsfx('gong', '', null, 0.5); },
    core(c, now) { c.v = S().p2 ? 512 : 256; c.step = S().p2 ? 4600 : 5200; span(c, c.step + (c.pre ? 4000 : 0), now); mood(true, c.s.c); core(c); },
    leash(c, now) { c.need = c.pre ? 1 : 2; c.gap = S().p2 ? 3200 : 4000; span(c, S().p2 ? 12000 : 14000, now); mood(true, c.s.c); turn(c, now); A.bsfx('gong', '', null, 0.5); },
    steal(c, now) { c.need = c.pre ? 1 : 2; c.got = 0; c.at = now + 700; span(c, S().p2 ? 9000 : 10500, now); mood(true, c.s.c); },
    shear(c, now) { c.need = c.pre ? 1 : 2; c.at = now + 700; span(c, S().p2 ? 9000 : 10500, now); mood(true, c.s.c); },
    scan(c, now) { c.need = c.pre ? 1 : 2; c.shots = S().p2 ? 4 : 3; span(c, c.shots * 3400 + 200, now); mood(true, c.s.c); aim(c, now); },
    seven(c, now) { c.left = c.pre ? 5 : 7; c.at = now + 700; span(c, c.left * 1900 + 700, now); mood(true, c.s.c); big('me', '×' + c.left, 'fire'); },
    orb(c, now) { c.hit = c.pre ? 1 : 0; span(c, 4500, now); orb(c); }
  };
  const TICK = {
    spore(c, now) {
      if (now < c.to) return; const n = c.ids ? B().board.filter((t) => t && c.ids.has(t.id)).length : 0; if (!n) { end(true, '포자를 다 털었다!'); return; }
      A.fxPlay('boom', 'me', 'foe', c.s.c); sheet('dbs-flash', 500, 0, c.s.c); hurt(0.05 * n, 'grass', `포자 ${n}개 폭발!`); if (!B().over) end(false);
    },
    fist(c, now) {
      B().foe.nextAt = Math.max(B().foe.nextAt, now + 1500); if (now < c.at) return; const x = c.x; c.at = now + 2600; c.left--; c.x = Math.min(8, x * 2);
      A.fxPlay('boom', 'me', 'foe', c.s.c); if (x > 2) sheet('dbs-flash', 420, 0, c.s.c); if (x === 8) { quake(true); A.bsfx('boom', 'me', null, 0.6); }
      hurt(0.02 * x, 'fire', `×${x}!`); if (B().over) return; if (!c.left) { end(false); return; } big('me', '×' + c.x, 'fire' + (c.x > 2 ? ' hot' : ''));
    },
    doom(c, now) {   // 세는 동안에도 보통 공격은 계속해요 (전부, 내 것도)
      const n = Math.max(0, Math.ceil((c.to - now) / 1000)); if (n !== c.sec) { c.sec = n; if (n <= 5 && n) A.sfx('heart'); } big('me', String(n), 'doom' + (n <= 5 ? ' hot' : ''));
      if (now < c.to) return; big(null); sheet('dbs-slash', 900, 0, c.s.c); A.bsfx('crit', 'me', null, 0.6); quake(true); A.fxPlay('slash', 'me', 'foe', c.s.c); hurt(0.28, 'dark', '처형!'); if (!B().over) end(false);
    },
    leash(c, now) {
      if (now >= c.at) turn(c, now); if (now < c.to) return; S().cur = null; meter(null); mood(false); rein(null); S().next = Infinity;
      blast(A.RAGE_SK.dark, () => { hurt(c.need > 1 ? 0.24 : 0.1, 'dark', c.need > 1 ? '무릎 꿇어라!' : '반은 막았다!'); if (!B().over) end(false); });
    },
    steal(c, now) {
      if (now >= c.at && now < c.to - 600) { c.at = now + 2400; const m = me(), n = Math.min(15, Math.floor(m.gauge)); if (n > 0) { m.gauge -= n; c.got += n; A.floatTxt('me', `게이지 -${n}`, '#ffb45a', true); A.fxPlay('slash', 'me', 'foe', c.s.c); A.sfx('swap'); A.drawBars(); } else A.floatTxt('foe', '털 게 없네?', '#ffcf8a'); }
      if (now < c.to) return; A.fxPlay('boom', 'me', 'foe', c.s.c); sheet('dbs-flash', 420, 0, c.s.c); quake(true); hurt(c.need > 1 ? 0.14 : 0.07, 'fire', '보따리 후려치기!'); if (!B().over) end(false);
    },
    shear(c, now) {
      if (now >= c.at && now < c.to - 600) { c.at = now + 2500; if (!snip()) A.floatTxt('foe', '자를 게 없네?', '#ffcf8a'); }
      if (now < c.to) return; A.fxPlay('slash', 'me', 'foe', c.s.c); sheet('dbs-slash', 900, 0, c.s.c); quake(true); hurt(c.need > 1 ? 0.15 : 0.08, 'fire', '싹둑!'); if (!B().over) end(false);
    },
    scan(c, now) {
      if (now < c.at) return; const l = c.line, n = B().board.filter((t, i) => t && (l.r ? Math.floor(i / 4) : i % 4) === l.i).length; c.shots--; beam(l, 1); A.bsfx('crit', 'me', null, 0.4);
      if (n) { A.fxPlay('boom', 'me', 'foe', c.s.c); hurt(0.045 * n, 'elec', `타일 ${n}개 명중!`); } else A.floatTxt('me', '빗나갔다!', '#b8ffc8', true); if (B().over) return; if (!c.shots) { end(false); return; } aim(c, now);
    },
    seven(c, now) {
      B().foe.nextAt = Math.max(B().foe.nextAt, now + 1500); if (now < c.at) return; const t = GEM[7 - c.left] || 'cosmic'; c.left--; c.at = now + 1900;
      A.fxPlay('boom', 'me', 'foe', A.TYPES[t].c); sheet('dbs-flash', 380, 0, A.TYPES[t].c); hurt(0.032, t, A.TYPES[t].name + '의 숨결'); if (B().over) return; if (c.left <= 0) { end(false); return; } big('me', '×' + c.left, 'fire');
    },
    core(c, now) {
      if (now < c.to) return;
      swallow(); c.v *= 2; core(c); A.bsfx('pillar', 'foe', null, 0.4); if (c.v < 2048) { span(c, c.step, now); return; }
      S().cur = null; meter(null); mood(false); S().next = Infinity; A.drawBars(); big('foe', '2048', 'core c2048'); blast(A.RAGE_SK.cosmic, () => { hurt(0.38, 'cosmic', '2048!'); if (!B().over) end(false); });
    },
    orb(c, now) {
      B().foe.nextAt = Math.max(B().foe.nextAt, now + 1500); if (now < c.to) return; const h = c.hit; S().cur = null; meter(null); S().next = Infinity; const o = $('arbStage') && $('arbStage').querySelector('.dbs-orb'); if (o) o.remove();
      blast(A.rage(B().foe.type), () => { hurt(h ? 0.12 : 0.24, B().foe.type, h ? '반은 막았다!' : c.s.name + '!'); if (!B().over) end(false); });
    }
  };
  const HIT = {   // 퍼즐을 맞춘 순간
    spore() { end(true, '포자를 털어 냈다!'); },
    fist(c, now) { c.x = 1; c.at = Math.max(c.at, now + 1400); big('me', '×1', 'fire'); A.floatTxt('me', '배수가 끊겼다!', '#ffe27a', true); B().me.fx.bless = true; },
    doom(c) { if (--c.need > 0) { A.floatTxt('foe', '한 번 더!', '#a8fff0', true); return; } big(null); end(true, '처형이 취소됐다!'); },
    leash(c) { if (--c.need > 0) { A.floatTxt('foe', '사슬에 금이 갔다! 한 번 더!', '#e2c4ff', true); rein(c.dir, 1); return; } rein(null); end(true, '목줄을 끊었다!'); },
    steal(c) { if (--c.need > 0) { A.floatTxt('foe', '한 번 더!', '#ffd9a0', true); return; } if (c.got) { me().gauge = Math.min(100, me().gauge + c.got); A.floatTxt('me', `게이지 +${c.got}`, '#fff36b', true); A.drawBars(); } end(true, '보따리를 되찾았다!'); },
    shear(c) { if (--c.need > 0) { A.floatTxt('foe', '한 번 더!', '#ffd9a0', true); return; } end(true, '가위를 튕겨 냈다!'); },
    scan(c) { if (--c.need > 0) { A.floatTxt('foe', '조준이 흔들린다! 한 번 더!', '#ffc0b0', true); return; } end(true, '제거 절차가 멈췄다!'); },
    seven(c) { c.left -= 2; c.to -= 3800; if (c.left <= 0) { end(true, '숨결을 끊었다!'); return; } big('me', '×' + c.left, 'fire'); A.floatTxt('foe', '숨결이 두 줄기 꺼졌다!', '#cfeaff', true); },
    core(c, now) { c.v /= 2; if (c.v < 256) { end(true, '코어가 깨졌다!'); return; } core(c); span(c, c.step, now); A.floatTxt('foe', c.v + '로 떨어졌다!', '#ffe27a', true); },
    orb(c) { if (++c.hit < 2) { A.floatTxt('foe', '힘이 흩어진다!', '#fff36b', true); orb(c); return; } const o = $('arbStage').querySelector('.dbs-orb'); if (o) o.remove(); end(true, '기술을 막아 냈다!'); }
  };
  // 왕의 명령: 막힌 방향(0 왼 1 오른 2 위 3 아래)에 사슬을 걸어요
  function rein(d, crack) { const bd = $('arbBoard'); if (!bd) return; let r = bd.querySelector('.dbs-rein'); if (d == null) { if (r) r.remove(); return; } if (!r) { r = el('div'); r.appendChild(el('b', '', '금지')); bd.appendChild(r); } r.className = `dbs-rein d${d}` + (crack || r.dataset.c ? ' crack' : ''); if (crack) r.dataset.c = 1; }
  function turn(c, now) { const l = [0, 1, 2, 3].filter((d) => d !== c.dir); c.dir = l[Math.floor(Math.random() * l.length)]; c.at = now + c.gap; rein(c.dir); A.sfx('click'); }
  // 제거 절차: 타일이 가장 많은 줄(가로 r 또는 세로)을 겨눠요
  function aim(c, now) { const b = B().board, l = []; for (let i = 0; i < 4; i++) [1, 0].forEach((r) => l.push({ r, i, n: b.filter((t, k) => t && (r ? Math.floor(k / 4) : k % 4) === i).length + Math.random() })); c.line = l.sort((p, q) => q.n - p.n)[0]; c.at = now + 3400; beam(c.line); A.sfx('click'); }
  function beam(l, fire) { const bd = $('arbBoard'); if (!bd) return; let e = bd.querySelector('.dbs-beam:not(.fire)'); if (e) e.remove(); if (!l) return; e = el('div', `dbs-beam ${l.r ? 'r' : 'c'}` + (fire ? ' fire' : '')); e.style.setProperty('--i', l.i); bd.appendChild(e); if (fire) setTimeout(() => e.remove(), 420); }
  // 6장의 용: 체력이 1/7 줄 때마다 보석이 꺼지고 속성이 바뀌어요 (물 → 불 → 풀 → 번개 → 빛 → 어둠 → 코스믹)
  const GEM = ['water', 'fire', 'grass', 'elec', 'light', 'dark', 'cosmic'];
  function gems() {
    const b = B(), s = b.bs, f = b.foe; if (!s.gem) return; const n = Math.max(1, Math.min(7, Math.floor((1 - f.hp / f.max) * 7) + 1)), st = $('arbStage'); if (!st) return;
    let g = st.querySelector('.dbs-gems'); if (g && n <= s.gem) return; if (!g) { g = el('div', 'dbs-gems'); GEM.forEach((t) => { const i = el('i'); i.style.setProperty('--tc', A.TYPES[t].c); g.appendChild(i); }); st.appendChild(g); const e = $('arbFoe'); if (e) e.classList.add('dbs-ctl'); }
    if (n > s.gem) { s.gem = n; f.type = GEM[n - 1]; A.floatTxt('foe', `보석이 꺼졌다! 이제 ${A.TYPES[f.type].name}`, A.TYPES[f.type].c, true); A.bsfx('shatter', 'foe', null, 0.35); } else f.type = GEM[s.gem - 1];
    A.typeIc('foe'); [...g.children].forEach((i, k) => { i.className = k < s.gem - 1 ? 'off' : k === s.gem - 1 ? 'now' : ''; });
  }
  // 웃는 가위: 가장 큰 타일을 반으로. 남은 수 안에 못 푸는 판이 되면 그다음 타일로
  function snip() {
    const b = B(), left = b.pz.limit - b.moves, v = b.board.map((t) => (t && !t.rock ? t.v : 0)); if (left <= 0) return false;
    const i = v.map((x, k) => k).filter((k) => v[k] >= 4 && v[k] < b.pz.T).sort((p, q) => v[q] - v[p]).find((k) => { const w = v.slice(); w[k] /= 2; return A.minMoves(w, b.pz.T, left) > 0; }); if (i == null) return false;
    const t = b.board[i], n = t.v; t.v = n / 2; t.merged = true; A.drawBoard(false); t.merged = false; A.sfx('swap'); A.shakeBoard(); A.floatTxt('me', `${n}이 ${n / 2}로 잘렸다!`, '#ffb45a', true); return true;
  }
  // 7장 패왕: 갈기의 불꽃 일곱. 절반까지는 속성만 번갈아 바뀌고, 목줄이 끊긴 뒤에는 때릴 때마다 하나씩 꺼져요
  const LINES = { 5: ['길드장', '왜 꺼지지.', '전부 내 것인데!'], 3: ['하이에나', '뺏은 거니까 그렇죠, 대장.', '불도 주인을 알아보나 봐. 크하하하!', ['hyena', 3]] };
  function flames() {
    const b = B(), s = b.bs, f = b.foe, st = $('arbStage'); if (!s.king || !st) return; const r = f.hp / f.max, out = s.broke || (s.p2 && !b.wild.saga), left = out ? Math.max(1, Math.min(7, Math.ceil(r / 0.5 * 7 - 0.001))) : 7;
    let g = st.querySelector('.dbs-gems'); if (!g) { g = el('div', 'dbs-gems'); GEM.forEach((t) => { const i = el('i'); i.style.setProperty('--tc', A.TYPES[t].c); g.appendChild(i); }); st.appendChild(g); }
    const n = out ? 7 - left : Math.max(0, Math.min(3, Math.floor((1 - r) * 8))); if (out && !s.out) { s.out = 1; s.fl = -1; } const old = s.fl == null ? -1 : s.fl; if (n <= old) { f.type = GEM[old]; return; } s.fl = n; f.type = GEM[n]; A.typeIc('foe');
    [...g.children].forEach((i, k) => { i.className = out && k < n ? 'off' : k === n ? 'now' : ''; }); if (old < 0) return;
    A.floatTxt('foe', out ? `불꽃이 꺼졌다! 이제 ${A.TYPES[f.type].name}` : `갈기가 타오른다! ${A.TYPES[f.type].name}`, A.TYPES[f.type].c, true); A.bsfx('shatter', 'foe', null, 0.35);
    if (b.wild.saga) [5, 3].forEach((k) => { if (left <= k && 7 - old > k && !s['l' + k] && left > k - 2) { s['l' + k] = 1; const q = LINES[k]; banner({ c: '#b06cff' }, q[0], q[1], q[2], q[3]); } });
  }
  // 이야기 장면: 배틀을 멈추고 보여 준 뒤 이어서 싸워요
  function scene(k, fn) { const b = B(), s = b.bs; s.scene = 1; s.cur = null; meter(null); mood(false); rein(null); beam(null); A.hold(1500); b.wild.saga(k, (pick) => { if (B() !== b || b.over) return; s.scene = 0; s.next = Date.now() + 5000; fn(pick); }); }
  function evolve() { const b = B(); s3(b); b.foe.hp = Math.max(b.foe.hp, Math.round(b.foe.max * 0.5)); b.me.hp = b.me.max; b.me.gauge = 100; A.hold(900); A.drawBars(); quake(true); sheet('dbs-flash', 700, 0, '#ffffff'); A.floatTxt('me', '3단 각성! 공격 1.5배', '#fff36b', true); A.bsfx('pillar', 'me', null, 0.5); flames(); }
  const s3 = (b) => { A.grow(3); b.me.atk *= 1.5; };
  const WHO = { s: ['sunlion', '11번 부대, 임무 완료. …전원 귀환.'], m: ['firemonkey', '이건 그냥 내가 때리고 싶었던 거야.'], f: ['droplet', '지금도 무서워. 그래도 친다!'], c: ['absorber', '나를 버려 줘서 고마워. 잘 가.'] };
  function finale(p) {   // 고른 몬스터의 마지막 일격
    const b = B(), w = WHO[p] || WHO.s, t = A.typeOf(w[0]); b.bs.next = Infinity; A.hold(4200); banner({ c: A.TYPES[t].c }, '마지막 일격', A.M().nameOf(A.M().monOf(w[0]), 3), w[1], [w[0], 3]); A.sfx('dmax');
    setTimeout(() => { if (B() !== b || b.over) return; const at = A.rageFx(b.me, A.rage(t)); setTimeout(() => { if (B() !== b || b.over) return; quake(true); sheet('dbs-flash', 700, 0, '#ffffff'); b.bs.fin = 1; b.foe.hp = 0; A.floatTxt('foe', '마지막 불꽃이 꺼졌다!', '#fff36b', true); A.drawBars(); A.checkEnd(); }, at); }, 1900);
  }
  function cover(c) { const b = B(), l = b.board.filter((t) => t && !t.rock && t.v !== b.pz.T).sort(() => Math.random() - 0.5).slice(0, c.n); c.ids = new Set(l.map((t) => t.id)); }
  function core(c) { big('foe', String(c.v), 'core c' + c.v); const f = $('arbFoe'); if (f) f.style.setProperty('--grow', { 256: 1, 512: 1.06, 1024: 1.13, 2048: 1.22 }[c.v] || 1); }
  function orb(c) { const st = $('arbStage'); if (!st) return; let o = st.querySelector('.dbs-orb'); if (!o) { o = el('div', 'dbs-orb'); st.appendChild(o); } o.style.setProperty('--tc', c.s.c); o.classList.toggle('weak', c.hit > 0); }
  function swallow() {   // 타일 하나를 삼켜요. 남은 수 안에 풀 수 있는 판이 되는 타일만
    const b = B(), left = b.pz.limit - b.moves, v = b.board.map((t) => (t ? t.v : 0)); if (left <= 0) return;
    const i = b.board.map((t, k) => (t ? k : -1)).filter((k) => k >= 0).sort(() => Math.random() - 0.5).find((k) => { const w = v.slice(); w[k] = 0; return w.some(Boolean) && A.minMoves(w, b.pz.T, left) > 0; }); if (i == null) return;
    const t = b.board[i], e = document.querySelector(`#arbBoard .arpz__t[data-id="${t.id}"]`), f = $('arbFoe'), box = $('arBattle');
    if (e && f && box && !A.reduce()) { const r = e.getBoundingClientRect(), q = f.getBoundingClientRect(), o = box.getBoundingClientRect(), d = el('div', 'dbs-eat', String(t.v)); d.style.cssText = `left:${r.left - o.left}px;top:${r.top - o.top}px;width:${r.width}px;height:${r.height}px;--dx:${q.left + q.width / 2 - r.left - r.width / 2}px;--dy:${q.top + q.height / 2 - r.top - r.height / 2}px`; box.appendChild(d); setTimeout(() => d.remove(), 650); }
    b.board[i] = null; A.drawBoard(false); A.floatTxt('me', t.v + '을 삼켰다!', '#ffcf4a');
  }
  return {
    info, say,
    init() { const b = B(); b.bs = { next: b.goAt + FIRST, cur: null, p2: false, gem: b.foe.m.id === 'gemdragon' && b.wild.place === SPEC.gemdragon.at ? 1 : 0, king: b.foe.m.id === 'blacklion' && b.wild.place === TOP }; },
    // 승부를 미룰 때 true (arena.js checkEnd): 장면이 나오는 동안, 그리고 패왕은 마지막 일격 전에 안 쓰러져요
    stay() {
      const b = B(), s = b.bs; if (!s.king || !b.wild.saga || s.fin) return false; if (s.scene || s.last) { b.foe.hp = Math.max(1, b.foe.hp); b.me.hp = Math.max(1, b.me.hp); return true; }
      if (b.foe.hp > 0) { if (!s.broke || b.foe.hp / b.foe.max > 0.07) return false; } else if (!s.broke) { b.foe.hp = Math.round(b.foe.max * 0.45); A.drawBars(); A.botDmax(); return true; }
      if (b.me.hp <= 0) return false; s.last = 1; b.foe.hp = Math.max(1, b.foe.hp); A.drawBars(); scene('wake', finale); return true;
    },
    tick(now) {
      const b = B(), s = b.bs; if (!s || b.foe.hp <= 0 || b.me.hp <= 0) return; if (s.scene) { A.hold(700); return; } if (s.last) return; gems(); flames(); if (s.broke === 0 && now >= b.goAt) { s.broke = 1; scene('break', evolve); return; } let c = s.cur;
      if (!c) {
        if (b.dmaxPend || now < s.next) return; const q = spec(); c = s.cur = { s: q, warn: true, pre: 0 }; span(c, WARN, now); b.foe.nextAt = Math.max(b.foe.nextAt, now + WARN + 900); banner(q, b.foe.name + '의 필살기', q.name + '!', q.how); A.sfx('gauge', null, { pan: 0.45, wet: 0.3, duck: 0.3 });
      }
      b.hidBusy = now + 500;   // 필살기 도중에는 폭주(2페이즈)가 기다려요
      if (c.warn) { if (now >= c.to) { c.warn = false; GO[c.s.k](c, now); } } else TICK[c.s.k](c, now);
      if (B() === b && !b.over && s.cur) meter(s.cur);
    },
    move(dir) { const s = B() && B().bs, c = s && s.cur; if (!c || c.warn || c.s.k !== 'leash' || c.dir !== dir) return; hurt(0.04, 'dark', '명령 위반!'); A.shakeBoard(); },
    busy: () => !!(B() && B().bs && B().bs.cur),
    solved() { const s = B() && B().bs, c = s && s.cur; if (!c || s.scene) return; if (c.warn) { if (!c.pre) { c.pre = 1; A.floatTxt('foe', '자세가 흐트러졌다!', '#fff36b', true); } return; } HIT[c.s.k](c, Date.now()); if (s.cur) meter(s.cur); },
    shift(d) { const s = B().bs, now = Date.now(); if (!s) return; s.next += d; if (s.cur) { s.cur.to += d; if (s.cur.at) s.cur.at += d; } return now; },
    // 2페이즈: 폭주 변신이 시작될 때 대사, 포효한 뒤부터 필살기가 잦아져요
    rage() { banner({}, B().foe.name, info(B().foe.m.id).p2, '진짜 싸움은 지금부터예요'); }, roared() { const s = S(); s.p2 = true; s.next = Date.now() + 3000; if (s.king && B().wild.saga && s.broke == null) s.broke = 0; },
    // 판 그리기: 덮인 타일인지, 합쳐진 타일은 벗기기, 새 판이면 다시 덮기
    spore(t) { const s = B().bs, c = s && s.cur; if (!c || !c.ids) return false; if (t.merged) c.ids.delete(t.id); return c.ids.has(t.id); },
    fresh() { const s = B().bs, c = s && s.cur; if (c && c.ids && !B().board.some((t) => t && c.ids.has(t.id))) cover(c); },
    off() { meter(null); mood(false); rein(null); beam(null); const g = document.querySelector('#arbStage .dbs-gems'); if (g) g.remove(); const e = $('arbFoe'); if (e) e.classList.remove('dbs-ctl'); const o = document.querySelector('#arbStage .dbs-orb'); if (o) o.remove(); }
  };
};
