// 몬스터 탐험대: 층마다 생기는 일 (12/30 사용자 "분량이 빈약" → 네 가지 모두 확정). 걷기·배틀은 dungeon.js, 그리기는 dungeon-map.js
// - 목표(QUEST): 1~4층은 목표를 이뤄야 계단이 열려요. 3층은 파수꾼(중간 보스). 위치는 작은 지도에 노란 점으로 늘 보여요
// - 사건: 보물상자(가끔 미믹)·가시 함정·잠긴 문과 열쇠(안에 강화 상자)·떠돌이 상인·몬스터 소굴(다가가면 야생이 우르르, 다 이기면 강화 상자)
// - 장마다 규칙: 버섯 숲 포자 버섯(시야가 좁아짐)·용암 동굴 차오르는 용암·달빛 유적 안 볼 때 다가오는 석상·레인보우 스페이스 순간이동 발판·하늘섬 용의 숨결(바람)·회색 요새 뒤집히는 낮밤·하늘 꼭대기 왕의 시선
// - 강화(BOON): 층을 내려갈 때마다 셋 중 하나. 이번 탐험 동안만. 코인도 이번 탐험에서만 써요
// - 모두 R(지금 탐험)에 적어서 껐다 켜도 이어져요: things·coin·boons·quest·fog·hot·key
window.DunThings = (A) => {
  'use strict';
  const { any, rnd, sfx } = A, R = () => A.R();
  const QUEST = { mushroom: ['scout', 'lever', 'mid', 'beacon'], lava: ['lever', 'bridge', 'mid', 'scout'], moon: ['beacon', 'scout', 'mid', 'lever'], rainbow: ['lever', 'beacon', 'mid', 'bridge'], sky: ['beacon', 'bridge', 'mid', 'lever'], fortress: ['chain', 'lever', 'mid', 'beacon'], summit: ['flame', 'bridge', 'mid', 'lever'] };
  const Q = { scout: { n: 1, t: '실종된 대원 찾기' }, lever: { n: 2, t: '레버 당기기' }, beacon: { n: 3, t: '봉화 켜기' }, chain: { n: 3, t: '용을 묶은 쇠사슬 끊기' }, flame: { n: 3, t: '검은 불꽃 끄기' }, bridge: { n: 2, t: '판자를 모아 다리 고치기' }, mid: { n: 1, t: '파수꾼 쓰러뜨리기' }, boss: { n: 1, t: '미로의 주인 쓰러뜨리기' } };
  // 3층 파수꾼 [몬스터, 이름, 단계(없으면 3)]: 그 장을 끝낼 때까지는 정해진 몬스터 (동료로는 다른 고급 몬스터가 와요)
  const MID = { mushroom: ['mossknight', '포자를 뒤집어쓴 정찰병'], lava: ['lavadino', '길드가 풀어 둔 사냥개'], moon: ['talmask', '죽은 부대의 목소리'], rainbow: ['maze', '눈을 뜬 미궁'], sky: ['hyena', '길드의 회수꾼', 2], fortress: ['deathknight', '요새 경비대장'], summit: ['hyena', '웃는 처형인'] };
  const BOON = [
    { k: 'atk', t: '타오르는 검', s: '내 공격 +20%' }, { k: 'blood', t: '붉은 심장', s: '배틀에서 이기면 체력 8% 회복' }, { k: 'def', t: '푸른 방패', s: '받는 피해 -15%' }, { k: 'gauge', t: '번개 각인', s: '배틀을 기술 게이지 50%로 시작' },
    { k: 'pals', t: '무리의 발톱', s: '동료 공격 2배' }, { k: 'chain', t: '황금 사슬', s: '배틀마다 콤보가 한 번 안 끊김' }, { k: 'slow', t: '깨진 모래시계', s: '상대 공격이 15% 느려짐' }, { k: 'leaf', t: '빛나는 잎', s: '퍼즐을 맞출 때마다 체력 2% 회복' },
    { k: 'boot', t: '바람 장화', s: '함정·용암·석상·바람·시선에 끄떡없음' }, { k: 'eye', t: '미궁의 눈', s: '층 지도가 처음부터 다 보임' }, { k: 'bag', t: '열매 주머니', s: '가방 +2칸, 열매 회복 1.5배' }, { k: 'king', t: '왕의 해골', s: '파수꾼과 주인에게 피해 +30%' }
  ];
  const has = (k) => !!R() && (R().boons || []).includes(k), SOLID = ['gate', 'shop', 'nest', 'spore'];   // SOLID = 야생이 못 올라가는 칸. 나를 막는 건 잠긴 문뿐이에요 (문 안은 막다른 방)
  const at = (x, y) => R().things.find((t) => t.x === x && t.y === y), near = (t, n) => Math.max(Math.abs(t.x - R().me[0]), Math.abs(t.y - R().me[1])) <= n;
  const log = (s) => { R().log = s; };
  // 가시: 걸음과 상관없이 시간에 맞춰 움직여요. 0 들어감 4초 → 1 곧 솟음(흔들림·붉은 빛) 0.7초 → 2 솟음 0.7초
  const TRAP = [4000, 4700, 5400], spike = (t) => { const v = (performance.now() + (t.o || 0) * 1800) % TRAP[2]; return v < TRAP[0] ? 0 : v < TRAP[1] ? 1 : 2; };
  let stab = 0;   // 한 번 솟을 때 한 번만 아파요
  function pierce(t) { const n = performance.now(); if (n - stab < 900) return false; stab = n; hurt(0.05, '가시가 솟았다!'); return true; }
  // 용암: 걸음과 상관없이 시간으로. 12초마다 근처 두 칸에 금이 가고(1.8초 경고) → 1.8초만 녹았다가 → 식어서 다시 지나가요
  const LAVA = [1800, 3600], heat = (h) => { const v = performance.now() - h.b; return v < 0 || v >= LAVA[1] ? 0 : v < LAVA[0] ? 1 : 2; };
  let flow = 0;
  function burn(h) { if (heat(h) !== 2 || h.hit) return false; h.hit = 1; hurt(0.05, '용암에 데었다!'); return true; }
  function lava() {
    const r = R(), n = performance.now(); if (r.hot.length) r.hot = r.hot.filter((h) => heat(h)); if (n < flow) return; flow = n + 12000;
    const d = A.dist(r.g, r.me[0], r.me[1], 5), l = []; d.forEach((q, y) => q.forEach((v, x) => { if (v > 1 && !at(x, y) && !(x === r.stairs[0] && y === r.stairs[1])) l.push([x, y]); }));
    for (let i = 0; i < 2 && l.length; i++) { const [c] = l.splice(rnd(l.length), 1); if (r.hot.some((h) => Math.abs(h.x - c[0]) + Math.abs(h.y - c[1]) < 4)) { i--; continue; } r.hot.push({ x: c[0], y: c[1], b: n }); }
  }
  // 용의 숨결(하늘섬): 11초쯤 잠잠하다가 → 2.3초 예고(방향이 보임) → 바람 부는 쪽으로 세 칸까지 밀려요. 안 다쳐요. 밀리는 쪽이 바로 낭떠러지면 가장자리를 붙잡고 버텨요
  // 배틀·대화·고르는 동안은 안 세고, 야생·물건이 있는 칸에서 멈춰요 (dungeon.js slide)
  const CALM = 11000, WARN = 2300, BLOW = 700; let W = null, wt = 0;
  const wind = () => (!W || R() && (R().maze !== 'sky' || R().f === A.last) ? null : W);
  function gale() {
    const r = R(), n = performance.now(), dt = Math.min(200, n - wt); wt = n; if (!r || r.maze !== 'sky' || r.f === A.last || !A.live()) return; if (!W || W.f !== r.rid + r.f) W = { f: r.rid + r.f, s: 0, t: -4000, d: 'r' }; W.t += dt;
    if (W.s === 0 && W.t > CALM) { W.s = 1; W.t = 0; W.d = any(['u', 'd', 'l', 'r']); log('용이 숨을 들이쉰다. 바람이 온다!'); A.lines(); sfx('gauge'); }
    else if (W.s === 1 && W.t > WARN && A.free()) { W.s = 2; W.t = 0; sfx('dmax'); if (has('boot')) { log('거센 바람이 분다. 바람 장화 덕분에 끄떡없다.'); A.lines(); } else A.slide(W.d, 3); }
    else if (W.s === 2 && W.t > BLOW) { W.s = 0; W.t = -rnd(3000); }
  }
  const due = () => !!wind() && W.s === 1 && W.t > WARN;   // 걷는 중이면 한 칸을 마치고 멈춰서 바람을 맞아요
  // 뒤집히는 낮밤(회색 요새): 16초 낮 → 용이 머리 위를 지나감(2.4초) → 7초 밤. 밤에는 앞이 좁아지지만 야생이 잠들어서 안 움직이고, 덮치면 게이지 절반으로 시작해요
  const DAY = [16000, 2400, 7000]; let N = null, nt = 0;
  const night = () => (!N || !R() || R().maze !== 'fortress' || R().f === A.last || N.f !== R().rid + R().f ? null : { s: N.s, p: N.t / DAY[N.s], v: N.s === 1 ? Math.max(0, N.t / DAY[1] * 2 - 1) : N.s === 2 ? Math.min(1, (DAY[2] - N.t) / 700) : 0 });
  const asleep = () => { const n = night(); return !!n && n.s === 2; };
  function turnSky() {
    const r = R(), n = performance.now(), dt = Math.min(200, n - nt); nt = n; if (!r || r.maze !== 'fortress' || r.f === A.last || !A.live()) return; if (!N || N.f !== r.rid + r.f) N = { f: r.rid + r.f, s: 0, t: 4000 }; N.t += dt; if (N.t < DAY[N.s]) return;
    N.s = (N.s + 1) % 3; N.t = 0; log(['다시 낮이다. 야생이 눈을 떴다.', '용이 머리 위를 지나간다. 낮이 밤으로 뒤집힌다!', '밤이다. 야생이 잠들었다. 지금 덮치면 기술 게이지가 절반 찬 채로 싸운다.'][N.s]); A.lines(); if (N.s === 1) sfx('dmax');
  }
  // 왕의 시선(하늘 꼭대기): 12초쯤 잠잠하다가 → 2초 예고(눈이 천천히 열림) → 2.2초 동안 노려봐요. 그동안 가만히 있으면 괜찮고, 걸으면 한 번 아파요. 야생도 엎드려서 안 움직여요
  const EYE = [12000, 2000, 2200]; let E = null, et = 0;
  const eye = () => (!E || !R() || R().maze !== 'summit' || R().f === A.last || E.f !== R().rid + R().f ? null : { s: E.s, p: E.t / EYE[E.s] }), gaze = () => { const e = eye(); return !!e && e.s === 2; };
  function glare() {
    const r = R(), n = performance.now(), dt = Math.min(200, n - et); et = n; if (!r || r.maze !== 'summit' || r.f === A.last || !A.live()) return; if (!E || E.f !== r.rid + r.f) E = { f: r.rid + r.f, s: 0, t: 3000 }; E.t += dt; if (E.t < EYE[E.s]) return;
    E.s = (E.s + 1) % 3; E.t = E.s ? 0 : -rnd(3000); E.hit = 0; log(['시선이 걷혔다. 지금이다, 움직이자.', '하늘의 눈이 열린다. 곧 멈춰야 한다!', '왕이 보고 있다. 움직이지 마라!'][E.s]); if (E.s === 2) A.halt(); A.lines(); if (E.s) sfx(E.s === 1 ? 'gauge' : 'gong');
  }
  setInterval(() => { gale(); turnSky(); glare(); if (!A.free()) return; const r = R(); if (r.maze === 'lava' && r.f < A.last) { lava(); const h = hot(...r.me); if (h && burn(h)) { A.save(); A.lines(); } } const t = at(...R().me); if (t && t.k === 'trap' && spike(t) === 2 && pierce(t)) { A.save(); A.lines(); } }, 90);   // 판 위에 서 있을 때
  const hot = (x, y) => (R().hot || []).find((h) => h.x === x && h.y === y);

  // ============ 층 채우기 ============
  // spot(최소 걸음) = 비어 있는 칸 하나를 골라서 써요 (dungeon.js floor)
  function fill(spot, used) {
    const r = R(), g = r.g, f = r.f, last = f === A.last, T = r.things = [], open = (x, y) => g[y] && g[y][x] === '.', put = (k, c, o) => { const t = Object.assign({ k, x: c[0], y: c[1] }, o); T.push(t); used.add(c.join()); return t; };
    const deg = (x, y) => [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([a, b]) => open(x + a, y + b)), free = []; r.hot = []; r.fog = 0; r.key = 0; g.forEach((q, y) => [...q].forEach((c, x) => { if (c === '.' && !used.has(x + ',' + y)) free.push([x, y]); }));
    const total = g.join('').split('.').length - 1, walls = new Set();   // walls = 막는 것들. 하나 더 막아도 길이 안 끊기는 칸만 써요
    const safe = ([x, y]) => { const w = new Set(walls); w.add(x + ',' + y); const s = [r.me], v = new Set([r.me.join()]); while (s.length) { const [a, b] = s.pop(); [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([p, q]) => { const k = (a + p) + ',' + (b + q); if (open(a + p, b + q) && !v.has(k) && !w.has(k)) { v.add(k); s.push([a + p, b + q]); } }); } return v.size === total - w.size; };
    const pick = (ok) => { const l = free.filter((c) => !used.has(c.join()) && A.far(c) >= 3 && ok(c)); return l.length ? any(l) : null; }, block = (k, ok, o) => { const c = pick((q) => ok(q) && safe(q) && !T.some((t) => t.k === 'gate' && Math.abs(t.x - q[0]) + Math.abs(t.y - q[1]) === 1)); if (!c) return null; walls.add(c.join()); return put(k, c, o); };
    // 목표
    const k = last ? 'boss' : QUEST[r.maze][f - 1]; r.quest = { k, got: 0, need: Q[k].n }; r.open = false;
    if (k === 'mid') { const c = spot(8), s = A.story() && MID[r.maze]; r.foes.push({ x: c[0], y: c[1], id: s ? s[0] : A.pickMon('a'), st: (s && s[2]) || 3, mid: 1, guest: s ? 1 : 0, title: s ? `3층 · ${s[1]}` : '3층의 파수꾼', skip: 0 }); }
    else if (k !== 'boss') for (let i = 0; i < Q[k].n; i++) put(k === 'bridge' ? 'plank' : k, spot(k === 'scout' ? 9 : 5), { q: 1 });
    // 잠긴 문: 막다른 길 앞을 막고 그 안에 강화 상자, 열쇠는 다른 곳에
    if (!last && (f % 2 === 0 || Math.random() < 0.5)) {
      const l = free.filter((c) => { if (used.has(c.join())) return false; const d = deg(...c); if (d.length !== 1) return false; const n = [c[0] + d[0][0], c[1] + d[0][1]]; return !used.has(n.join()) && deg(...n).length === 2 && n.join() !== r.me.join(); });
      if (l.length) { const c = any(l), d = deg(...c)[0], n = [c[0] + d[0], c[1] + d[1]]; put('chest', c, { rich: 1 }); put('gate', n); walls.add(n.join()); walls.add(c.join()); put('key', spot(4)); }
    }
    if (last || f === r.shopF) block('shop', (c) => deg(...c).length === 1, { s: stock() }) || block('shop', (c) => deg(...c).length < 4, { s: stock() });   // 되도록 막다른 곳에
    if (!last && f === r.nestF) block('nest', ([x, y]) => { let n = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (open(x + a, y + b)) n++; return n >= 6 && A.far([x, y]) > 5; });
    if (!last) { for (let i = 0; i < 1 + rnd(2); i++) put('chest', spot(5)); for (let i = 0; i < 1 + (f > 2 ? 1 : 0); i++) { const c = pick(([x, y]) => !T.some((t) => t.k === 'trap' && Math.abs(t.x - x) + Math.abs(t.y - y) < 5)); if (c) put('trap', c, { o: rnd(3) }); } }
    // 장마다 다른 규칙
    if (r.maze === 'mushroom') for (let i = 0; i < (f > 2 && !last ? 2 : 1); i++) block('spore', () => true, { s: 0 });
    if (r.maze === 'moon' && !last) for (let i = 0; i < (f > 2 ? 2 : 1); i++) put('statue', spot(6));
    if (r.maze === 'rainbow' && !last) {   // 밟으면 꼭 옮겨지니 다른 길로 돌아갈 수 있는 칸에만 놓아요
      const a = block('warp', () => true, {}), b = a && block('warp', (c) => A.far(c) >= 8 && Math.abs(c[0] - a.x) + Math.abs(c[1] - a.y) > 5, {}); if (b) { a.to = [b.x, b.y]; b.to = [a.x, a.y]; } else if (a) T.splice(T.indexOf(a), 1);
    }
    if (has('eye')) r.seen = g.map((q) => '1'.repeat(q.length));
  }
  const begin = () => Object.assign(R(), { things: [], coin: 0, boons: [], quest: null, hot: [], fog: 0, key: 0, shopF: 2 + rnd(2), nestF: 2 + rnd(3) });
  const stock = () => ['berry', any(['bolt', 'berry']), 'full', 'boon'].map((k) => ({ k, c: { berry: 12, bolt: 15, full: 25, boon: 45 }[k] }));

  // ============ 걸을 때 ============
  const solid = (x, y) => { const t = at(x, y); return !!t && SOLID.includes(t.k); };
  function touch(x, y) {   // 막는 것에 부딪쳤을 때. true 면 더 못 가요
    const t = at(x, y); if (!t || t.k !== 'gate') return false;
    if (!R().key) { log('굳게 잠긴 문이다. 열쇠가 필요하다.'); A.lines(); sfx('click'); return true; } R().key = 0; drop(t); log('철컥! 문이 열렸다.'); sfx('shatter'); A.save(); A.lines(); return true;
  }
  const drop = (t) => { R().things = R().things.filter((q) => q !== t); };
  function hurt(p, s) { if (has('boot')) { log(s + ' 바람 장화 덕분에 안 다쳤다.'); return; } R().hp = Math.max(0.02, R().hp - p); log(`${s} 체력 -${Math.round(p * 100)}%`); A.map().fx('hurt', ...R().me); sfx('hit'); A.hp(); }
  // 내가 한 칸 움직인 뒤 한 번 (야생이 움직인 다음)
  function turn() {
    const r = R(); if (gaze() && E.t > 300 && !E.hit) { E.hit = 1; hurt(0.05, '왕과 눈이 마주쳤다!'); } if (r.fog > 0) r.fog--; const bump = r.things.find((t) => t.k === 'statue' && t.x === r.me[0] && t.y === r.me[1]); if (bump) { drop(bump); A.map().fx('spore', bump.x, bump.y); log('굳어 있는 석상을 부수고 지나갔다.'); sfx('shatter'); }   // 보면서 부딪치면 안 다쳐요
    r.things.forEach((t) => {
      if (t.k === 'spore') { if (!t.s && near(t, 1)) { t.s = 1; log('버섯이 부풀어 오른다. 멀리 떨어지자!'); } else if (t.s && t.s < 3) { t.s++; if (t.s === 3) { A.map().fx('spore', t.x, t.y); if (near(t, 2)) { r.fog = 8; log('포자가 터졌다! 앞이 잘 안 보인다.'); sfx('gauge'); } } } }
      if (t.k === 'statue') {   // 내가 보는 쪽 앞에 있으면 멈추고, 안 보면 한 칸씩 다가와요
        t.p = [t.x, t.y]; const d = A.dist(r.g, r.me[0], r.me[1], 8), n = d[t.y][t.x], [a, b] = A.D4[r.dir], ax = (t.x - r.me[0]) * a + (t.y - r.me[1]) * b, side = Math.abs((t.x - r.me[0]) * b) + Math.abs((t.y - r.me[1]) * a);
        t.on = n > 0 && !(ax > 0 && side <= ax); if (!t.on) return; if (!t.told) { t.told = 1; log('등 뒤에서 돌 끄는 소리가 난다. 돌아보면 멈춘다.'); } if ((t.z = !t.z)) return;   // 두 걸음에 한 칸
        const c = Object.values(A.D4).map(([p, q]) => [t.x + p, t.y + q]).filter(([x, y]) => d[y] && d[y][x] >= 0 && d[y][x] < n && !A.foe(x, y) && !(at(x, y) && at(x, y) !== t)); if (c.length) [t.x, t.y] = c[0];
      }
    });
    const s = r.things.find((t) => t.k === 'statue' && t.x === r.me[0] && t.y === r.me[1]); if (s) { drop(s); A.map().fx('spore', s.x, s.y); hurt(0.1, '석상이 덮쳤다!'); }
  }
  // 밟은 칸. 'stop' 이면 dungeon.js 는 더 안 걸어요
  function arrive() {
    const r = R(), [x, y] = r.me, t = at(x, y), h = hot(x, y); if (h) burn(h);
    const nest = r.things.find((q) => q.k === 'nest' && !q.on && near(q, 1)); if (nest) return wake(nest);
    if (!t) return '';
    if (t.k === 'trap') { if (spike(t) === 2) pierce(t); return ''; }
    if (t.k === 'key') { drop(t); r.key = 1; A.map().fx('pick', x, y, 'key'); log('낡은 열쇠를 주웠다. 어딘가에 잠긴 문이 있다.'); sfx('pick'); return 'stop'; }
    if (t.k === 'plank') { drop(t); A.map().fx('pick', x, y, 'plank'); sfx('pick'); step(1, r.quest.got + 1 < r.quest.need ? '쓸 만한 판자다. 하나 더 필요하다.' : '판자를 다 모았다. 끊어진 다리로 가자!'); return 'stop'; }
    if (t.k === 'chain') { if (t.on) return ''; t.on = 1; A.map().fx('spore', x, y); sfx('shatter'); step(1, ['', '쇠사슬을 끊었다. 머리 위에서 낮은 울음이 들린다.', '두 번째 쇠사슬이 풀렸다. 용이 잠시 숨을 고른다.', '마지막 쇠사슬이 끊어졌다.'][r.quest.got + 1] || '쇠사슬을 끊었다.'); return 'stop'; }
    if (t.k === 'flame') { if (t.on) return ''; t.on = 1; A.map().fx('spore', x, y); sfx('shatter'); step(1, ['', '검은 불꽃을 껐다. 빛 한 줄기가 돌이 된 용에게 돌아간다.', '두 번째 불꽃이 꺼졌다. 엎드려 있던 몬스터가 고개를 든다.', '마지막 불꽃이 꺼졌다.'][r.quest.got + 1] || '검은 불꽃을 껐다.'); return 'stop'; }
    if (t.k === 'lever' || t.k === 'beacon') { if (t.on) return ''; t.on = 1; A.map().fx('heal', x, y); sfx(t.k === 'lever' ? 'swap' : 'gauge'); step(1, t.k === 'lever' ? '철컹. 어디선가 톱니가 돌아간다.' : '봉화에 푸른 불이 붙었다.'); return 'stop'; }
    if (t.k === 'scout') { if (t.on) return ''; t.on = 1; r.coin += 20; r.hp = Math.min(1, r.hp + 0.15); sfx('win'); step(1, '대원이 숨을 고른다. 코인 20개와 응급약을 건넸다.'); A.scene('scout'); return 'stop'; }
    if (t.k === 'warp') { const go = t.to; sfx('dmax'); r.me = [...go]; r.tail = r.tail.map(() => [...go]); A.map().flash(); A.map().fresh(); A.map().fx('heal', ...go); log('눈 깜짝할 사이에 다른 곳이다.'); A.look(); return 'stop'; }
    if (t.k === 'shop') { if (t.met && !t.s.some((q) => !q.x && r.coin >= q.c)) return ''; t.met = 1; r.ask = 'shop'; sfx('page'); return 'stop'; }   // 살 게 없으면 다시 지나갈 때 안 붙잡아요
    if (t.k === 'chest') return chest(t);
    return '';
  }
  function chest(t) {
    const r = R(); if (t.open) return ''; t.open = 1; sfx('hatch'); A.map().fx('pick', t.x, t.y, 'chest');
    if (t.rich) { r.coin += 15; log('강화의 빛이 새어 나온다! 코인 15개도 챙겼다.'); offer(''); return 'stop'; }
    const v = Math.random(); if (v < 0.14) { drop(t); r.foes.push({ x: t.x, y: t.y, id: 'mimic', st: 2, skip: 0, coin: 25 }); log('상자가 이빨을 드러냈다!'); A.lines(); return 'mimic'; }
    if (v < 0.42 && r.bag.length < A.bag()) { const k = Math.random() < 0.6 ? 'berry' : 'bolt'; r.bag.push(k); log(`상자에서 ${k === 'berry' ? '회복 열매가' : '번개병이'} 나왔다!`); } else { const n = 12 + rnd(12) + r.f * 2; r.coin += n; log(`상자에서 코인 ${n}개가 나왔다!`); }
    return 'stop';
  }
  function wake(t) {   // 소굴: 둘레에 야생 셋이 한꺼번에
    const r = R(), d = A.dist(r.g, t.x, t.y, 4), l = []; t.on = 1; d.forEach((q, y) => q.forEach((v, x) => { if (v > 1 && !A.foe(x, y) && !solid(x, y) && !(x === r.me[0] && y === r.me[1])) l.push([x, y]); }));
    for (let i = 0; i < 3 && l.length; i++) { const [c] = l.splice(rnd(l.length), 1), e = { x: c[0], y: c[1], id: A.pickMon(), st: 1 + rnd(2), skip: 1, nest: 1, on: 1 }; r.foes.push(e); A.map().alert(e); }
    sfx('gong'); A.map().flash(); log('몬스터 소굴이다! 야생이 한꺼번에 깨어났다!'); return 'stop';
  }
  // 목표가 하나 나아갔을 때
  function step(n, s) {
    const r = R(), q = r.quest; if (!q) return; q.got = Math.min(q.need, q.got + n); if (s) log(s);
    if (q.got >= q.need && q.k !== 'bridge' && !r.open) unlock(q.k === 'boss' ? '' : A.up() ? ' 올라가는 길이 열렸다!' : ' 계단이 열렸다!');
  }
  function unlock(s) { const r = R(), [x, y] = r.stairs; r.open = true; if (s) { r.log = (r.log || '') + s; sfx('pillar'); } r.seen = r.seen.map((q, j) => (j === y ? q.slice(0, x) + '1' + q.slice(x + 1) : q)); }
  // 닫힌 계단에 왔을 때
  function stairs() { const r = R(), q = r.quest; if (r.open || !q) return ''; if (q.k === 'bridge' && q.got >= q.need) { unlock(''); log('판자를 이어 다리를 고쳤다!'); sfx('hatch'); return 'open'; } log(q.k === 'bridge' ? '다리가 끊어져 있다. 판자를 모아 오자.' : `${A.up() ? '올라가는 길이' : '계단이'} 막혀 있다. 먼저 할 일: ${Q[q.k].t}`); return 'stop'; }
  // 배틀에서 이긴 뒤
  function won(e) {
    const r = R(), c = e.coin || (e.mid ? 30 : e.boss ? 0 : 4 + r.f * 2); r.coin += c; if (has('blood')) r.hp = Math.min(1, r.hp + 0.08);
    if (e.boss) step(1, ''); if (e.mid) { r.log = ''; step(1, '파수꾼이 쓰러졌다.'); }
    if (e.nest && !r.foes.some((q) => q.nest)) { const t = r.things.find((q) => q.k === 'nest'); if (t) Object.assign(t, { k: 'chest', rich: 1, on: 0 }); r.nestDone = 1; } return c;
  }
  // ============ 강화 ============
  function offer(next) { const r = R(), l = BOON.map((_, i) => i).filter((i) => !has(BOON[i].k)); r.offer = []; while (r.offer.length < 3 && l.length) r.offer.push(l.splice(rnd(l.length), 1)[0]); r.next = next; r.ask = 'boon'; }
  function take(i) { const r = R(), b = BOON[i]; r.boons.push(b.k); r.offer = null; r.ask = ''; log(`「${b.t}」 ${b.s}`); if (b.k === 'eye') r.seen = r.g.map((q) => '1'.repeat(q.length)); sfx('win'); return r.next; }
  // 배틀에 넘길 것 (arena.js wild)
  const battle = (e) => ({ atk: (has('atk') ? 1.2 : 1) * (has('king') && (e.boss || e.mid) ? 1.3 : 1), def: has('def') ? 0.85 : 1, half: has('gauge') || (asleep() && !e.boss && !e.mid), palx: has('pals') ? 2 : 1, guard: has('chain') ? 1 : 0, slow: has('slow') ? 1.15 : 1, leaf: has('leaf') ? 0.02 : 0 });
  const goal = () => { const q = R().quest; return !q ? '' : R().open ? (R().f === A.last ? '출구로 나가기' : A.up() ? '사다리로 올라가기' : '계단으로 내려가기') : Q[q.k].t + (q.need > 1 ? ` ${q.got}/${q.need}` : ''); };
  // 밀어서 쭉 걸을 때 바로 앞이 위험하면 멈춰요
  const danger = (x, y) => { if ((wind() && W.s === 1) || gaze()) return true; const t = at(x, y); const h = hot(x, y); return !!h && heat(h) === 2 || !!t && t.k !== 'warp' && !(t.k === 'chest' && t.open) && !t.on; };
  function buy(t, i) {
    const r = R(), s = t.s[i]; if (!s || s.x || r.coin < s.c) return ''; if ((s.k === 'berry' || s.k === 'bolt') && r.bag.length >= A.bag()) return '가방이 꽉 찼다.'; if (s.k === 'full' && r.hp > 0.99) return '체력이 이미 가득하다.';
    r.coin -= s.c; s.x = 1; sfx('pick'); if (s.k === 'full') r.hp = 1; else if (s.k === 'boon') offer(''); else r.bag.push(s.k); return '';
  }
  return { BOON, MID, Q, QUEST, begin, fill, has, at, hot, heat, spike, solid, touch, turn, arrive, stairs, won, offer, take, battle, goal, danger, buy, near, wind, due, night, asleep, eye, gaze };
};
