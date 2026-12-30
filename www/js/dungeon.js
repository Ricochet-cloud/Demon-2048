// 몬스터 탐험대 — 미로 탐험 (12/30 사용자 "포켓몬 구조대처럼": 화면 #dungeon, 모양 css/dungeon.css)
// - 내 몬스터 한 마리와 미로 5층을 직접 걸어요. 미로는 갈 때마다 새로 생기고, 내가 한 칸 움직이면 야생도 한 칸 움직여요
// - 몬스터 그림이 정면뿐이라 지도 위 말은 늘 한 가지(나 = 빨간 두건, 야생 = 타입 색 방울). 진짜 몬스터는 아래 칸과 배틀에서만 보여요
// - 부딪치면 결투장과 같은 타일 배틀 (arena.js AppArena.wild). 체력은 다음 배틀로 이어져요
// - 이기면 동료. 한 번에 한 마리만 데리고, 미로 밖까지 가면 내 몬스터 (한 주 WEEK_MAX 마리). 쓰러지면 동료는 떠나요
// - 5층 주인의 등급은 출발할 때 정해 둬요 (BOSS_W, 사용자가 정한 전설 2.5%). 껐다 켜도 안 바뀌어요
// - 탐험 도중 모습은 이 기기 localStorage 'game2048.dungeon', 받은 기록은 계정 owned
//   'mnm:<주 번호>:<이번 주 데려온 수>:<날 번호>:<오늘 받은 경험치 ÷ 100>:<마지막 탐험 표시>' 하나 (규칙 변경 없음)
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), M = () => window.AppMonster, AR = () => window.AppArena, G = () => window.AppGold;

  // ============ 설정 ============
  const WEEK_MAX = 3, XP_FLOOR = 3000, XP_DAY = 30000, BAG = 4, RESTS = 3;
  const BOSS_W = { r: 82.5, h: 15, l: 2.5 };
  const HEAL = { berry: 0.3, rest: 0.06, stairs: 0.1 }, RUN_COST = 0.12;   // 도망치면 최대 체력의 12%를 잃어요 (쓰러지지는 않아요)
  // 층마다: 크기 n(홀수), 야생 수, 등급 g, 단계 st, 세기 mul(내 전투력의 몇 배), 공격 간격 iv, 열매 수
  const FLOORS = [
    { n: 15, foes: 3, g: ['n'], st: [1], mul: 0.35, iv: 12500, berry: 1 },
    { n: 17, foes: 3, g: ['n'], st: [1, 2], mul: 0.45, iv: 12000, berry: 1 },
    { n: 19, foes: 4, g: ['a', 'a', 'n'], st: [1, 2], mul: 0.55, iv: 11000, berry: 2 },
    { n: 21, foes: 4, g: ['a'], st: [2], mul: 0.62, iv: 10500, berry: 2 },
    { n: 13, foes: 0, berry: 2 }
  ];
  const BOSS = { r: { mul: 0.8, iv: 9500 }, h: { mul: 0.86, iv: 9200 }, l: { mul: 0.94, iv: 8800 } };
  // 미로: t = 자주 나오는 타입, p = 그 타입일 확률(1 이면 그 타입만), bg = 배틀·아래 칸 그림, bye = 쓰러졌을 때 동료가 돌아가는 곳, amb = 걷다가 나오는 글. 바닥·벽 그림은 LOOK
  const MAZES = {
    mushroom: { name: '버섯 숲 미로', t: ['grass', 'water'], bg: './images/monsters/rooms/mushroom.webp', say: '풀·물 몬스터가 많아요', bye: '숲으로', amb: ['나뭇잎이 바스락거린다.', '어디선가 버섯 냄새가 난다.'] },
    lava: { name: '용암 동굴', t: ['fire', 'elec'], bg: './images/monsters/rooms/lava.webp', say: '불·번개 몬스터가 많아요', bye: '동굴로', amb: ['발밑이 뜨끈뜨끈하다.', '멀리서 용암이 부글거린다.'] },
    moon: { name: '달빛 유적', t: ['dark'], bg: './images/monsters/rooms/ruins.webp', say: '어둠 몬스터가 많아요', bye: '유적으로', amb: ['오래된 석판이 희미하게 빛난다.', '등 뒤에서 누가 쳐다보는 것 같다.'] },
    rainbow: { name: '레인보우 스페이스', t: ['light', 'cosmic'], p: 1, bg: './images/monsters/world/maze-rainbow.webp', say: '빛·코스믹 몬스터만 나와요', bye: '별나라로', amb: ['별똥별이 발밑으로 지나간다.', '한 발 디딜 때마다 길이 반짝인다.'] }
  };
  const HOME_P = 0.8;   // 야생이 그 미로의 타입일 확률
  const KEY = 'game2048.dungeon';

  // ============ 도우미 ============
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  const btn = (cls, text, sub, fn) => { const b = el('button', cls); b.type = 'button'; b.appendChild(el('b', '', text)); if (sub) b.appendChild(el('small', '', sub)); b.addEventListener('click', fn); return b; };
  const sfx = (n) => { try { if (window.AppSound) window.AppSound.play(n); } catch (e) { /* 소리는 없어도 돼요 */ } };
  const scene = (n) => window.dispatchEvent(new CustomEvent('game2048:scene', { detail: n }));
  const reduce = () => document.documentElement.dataset.rm === '1';
  const rnd = (n) => Math.floor(Math.random() * n), any = (a) => a[rnd(a.length)];
  const uid = () => (window.AppCloud && window.AppCloud.uid) || 'me';
  const err = (m) => Object.assign(new Error(m), { user: true });
  const nf = (n) => Number(n || 0).toLocaleString('ko-KR');
  let toastT = 0;
  function toast(msg) { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); }
  // 조사: 받침이 있으면 앞, 없으면 뒤
  const jo = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 ? a : b); };
  const nm = (id, st) => M().nameOf(M().monOf(id), st);

  // ============ 저장 ============
  // 하루는 오전 6시, 한 주는 월요일 오전 6시(한국 시간)에 바뀌어요
  const dayNo = () => Math.floor((Date.now() + 3 * 3600e3) / 864e5), weekNo = () => Math.floor((dayNo() + 3) / 7);
  const MNM = /^mnm:(\d{1,6}):(\d{1,3}):(\d{1,6}):(\d{1,4}):([a-z0-9]{1,6})$/;
  function mark(owned) {
    const r = (owned || []).map((x) => MNM.exec(String(x))).find(Boolean), o = { n: 0, xp: 0, rid: '' };
    if (r) { if (+r[1] === weekNo()) o.n = +r[2]; if (+r[3] === dayNo()) o.xp = +r[4] * 100; o.rid = r[5]; }
    return o;
  }
  const owned = () => (G() ? G().ownedList() : []);
  const left = () => Math.max(0, WEEK_MAX - mark(owned()).n);
  // 탐험 마치기: 동료·경험치를 한 번에 저장해요. 같은 탐험(rid)은 두 번 못 받아요
  async function claim(r) {
    let out = null;
    await G().monTx((cur) => {
      const st = M().parse(cur.owned), k = mark(cur.owned);
      if (k.rid === r.rid) { out = { again: true, xp: 0 }; return cur; }
      out = { xp: 0, buddy: null };
      const win = r.end === 'home', full = r.cleared * XP_FLOOR;
      if (r.mon in st.mons) {
        const m = M().monOf(r.mon), x0 = st.mons[r.mon], add = Math.min(Math.max(0, XP_DAY - k.xp), win ? full : Math.floor(full / 2));
        st.mons[r.mon] = Math.min(999999999, x0 + add); out.xp = add; k.xp += add;
        const a = M().stageOf(m, x0), b = M().stageOf(m, st.mons[r.mon]); if (b > a) out.evo = { id: r.mon, from: a, to: b };
      }
      if (win && r.buddy) {
        if (k.n >= WEEK_MAX) out.full = true;
        else {
          const g = M().monOf(r.buddy).g, has = r.buddy in st.mons; k.n++;
          if (has) st.frag[g] = (st.frag[g] || 0) + 1; else st.mons[r.buddy] = 0;
          out.buddy = { id: r.buddy, g, has };
        }
      }
      cur.owned = [...M().repack(cur.owned, st).filter((x) => !MNM.test(String(x))), `mnm:${weekNo()}:${k.n}:${dayNo()}:${Math.floor(k.xp / 100)}:${r.rid}`];
      return cur;
    });
    return out;
  }
  let R = null;   // 지금 탐험
  const save = () => { try { if (R) localStorage.setItem(KEY, JSON.stringify(R)); else localStorage.removeItem(KEY); } catch (e) { /* 저장소가 없으면 이번에만 */ } };
  function load() {
    try { const r = JSON.parse(localStorage.getItem(KEY) || 'null'); if (r && r.v === 1 && r.uid === uid() && MAZES[r.maze] && M().monOf(r.mon)) return r; } catch (e) { /* 깨진 저장은 버려요 */ }
    return null;
  }

  // ============ 미로 만들기 ============
  const D4 = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }, DIRS = Object.values(D4);
  const wall = (x, y) => !R || !R.g[y] || R.g[y][x] !== '.';
  // 한 칸부터 모든 길까지 걸음 수
  function dist(g, x0, y0, max) {
    const d = g.map((r) => Array(r.length).fill(-1)), q = [[x0, y0]]; d[y0][x0] = 0;
    for (let i = 0; i < q.length; i++) { const [x, y] = q[i]; if (max && d[y][x] >= max) continue; DIRS.forEach(([a, b]) => { if (g[y + b] && g[y + b][x + a] === '.' && d[y + b][x + a] < 0) { d[y + b][x + a] = d[y][x] + 1; q.push([x + a, y + b]); } }); }
    return d;
  }
  function carve(n) {
    const g = Array.from({ length: n }, () => Array(n).fill('#')), st = [[1, 1]]; g[1][1] = '.';
    while (st.length) {
      const [x, y] = st[st.length - 1], o = DIRS.filter(([a, b]) => x + a * 2 > 0 && y + b * 2 > 0 && x + a * 2 < n - 1 && y + b * 2 < n - 1 && g[y + b * 2][x + a * 2] === '#');
      if (!o.length) { st.pop(); continue; }
      const [a, b] = any(o); g[y + b][x + a] = '.'; g[y + b * 2][x + a * 2] = '.'; st.push([x + a * 2, y + b * 2]);
    }
    // 막다른 길만 있으면 답답하니까 벽을 조금 터서 돌아가는 길을, 작은 방도 몇 개
    for (let k = 0; k < n * 1.4; k++) { const x = 1 + rnd(n - 2), y = 1 + rnd(n - 2); if ((x % 2) !== (y % 2)) g[y][x] = '.'; }
    for (let k = 0; k < Math.floor(n / 6); k++) { const x = 1 + 2 * rnd((n - 3) / 2), y = 1 + 2 * rnd((n - 3) / 2); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) g[y + j][x + i] = '.'; }
    return g.map((r) => r.join(''));
  }
  // 그 미로의 타입 가운데 하나를 먼저 고르고(타입마다 같은 확률), 그 타입에서 한 마리. home 이 아니면 다른 타입에서
  function pickMon(g, maze, boss) {
    const Z = MAZES[maze], home = boss || Math.random() < (Z.p || HOME_P), t = any(Z.t), all = M().MONS.filter((m) => m.art && m.g === g), ty = (m) => AR().typeOf(m.id), l = all.filter((m) => (home ? ty(m) === t : !Z.t.includes(ty(m))));
    return any(l.length ? l : all).id;
  }
  function floor(f) {
    const F = FLOORS[f - 1], n = F.n, boss = f === FLOORS.length;
    R.f = f; R.g = carve(n); R.seen = R.g.map(() => '0'.repeat(n)); R.items = []; R.foes = []; R.rests = RESTS; R.open = !boss; R.fight = -1; R.ask = '';
    const cells = []; R.g.forEach((r, y) => [...r].forEach((c, x) => { if (c === '.') cells.push([x, y]); }));
    R.me = any(cells.filter(([x, y]) => x < n / 2 && y > n / 2)); R.dir = 'd';
    const d = dist(R.g, R.me[0], R.me[1]), far = cells.filter(([x, y]) => d[y][x] > 0).sort((a, b) => d[b[1]][b[0]] - d[a[1]][a[0]]);
    R.stairs = far[rnd(Math.max(1, Math.floor(far.length * 0.06)))];
    const used = new Set([R.me.join(), R.stairs.join()]);
    const spot = (min) => { let l = far.filter((c) => !used.has(c.join()) && d[c[1]][c[0]] >= min); if (!l.length) l = far.filter((c) => !used.has(c.join())); const c = any(l); used.add(c.join()); return c; };
    if (boss) { const [x, y] = R.stairs; R.foes.push({ x, y, id: R.boss.id, st: 3, boss: 1, skip: 0 }); }
    for (let i = 0; i < F.foes; i++) { const [x, y] = spot(6); R.foes.push({ x, y, id: pickMon(any(F.g), R.maze), st: any(F.st), skip: 0 }); }
    for (let i = 0; i < F.berry; i++) { const [x, y] = spot(4); R.items.push({ x, y, k: 'berry' }); }
    if (Math.random() < 0.6 || boss) { const [x, y] = spot(4), sk = AR().wild.fighter(R.mon); R.items.push({ x, y, k: sk && sk.skill ? 'bolt' : 'berry' }); }
    look(); R.log = boss ? '공기가 무겁다. 이 층 어딘가에 미로의 주인이 있다.' : f === 1 ? '미로에 들어왔다. 계단을 찾자!' : `${f}층에 내려왔다.`;
  }
  // 둘레 4걸음까지 가 본 길로 적어요
  function look() {
    const d = dist(R.g, R.me[0], R.me[1], 4);
    R.seen = R.seen.map((r, y) => [...r].map((c, x) => (d[y][x] >= 0 ? '1' : c)).join(''));
  }
  function begin(mon, maze) {
    let r = Math.random() * 100, g = 'r'; for (const k in BOSS_W) { if (r < BOSS_W[k]) { g = k; break; } r -= BOSS_W[k]; }
    R = { v: 1, uid: uid(), rid: Math.random().toString(36).slice(2, 8) || 'a', mon, maze, hp: 1, charge: false, buddy: '', bag: ['berry'], steps: 0, cleared: 0, end: '' };
    R.boss = { g, id: pickMon(g, maze, true) };
    floor(1); save(); draw();
  }

  // ============ 지도 그리기 ============
  const T = 16;
  // 미로마다 다른 색: dark 바깥, fl 바닥 [두 칸 번갈아, 얼룩], top 벽 윗면 [바탕, 밝은 무늬, 어두운 무늬], face 벽 앞면
  const LOOK = {
    mushroom: { dark: '#132a1a', fl: ['#c9a66b', '#bf9a5e', '#d6b57c'], top: ['#2f7a3d', '#3f9950', '#235e30'], face: ['#5b3d24', '#472e1a'],
      deco: [[['.g.g.g', 'gggggg', '.gGg..'], { g: '#6fae4a', G: '#4c8a38' }, 0.13], [['.rrr.', 'rwrrr', '.fff.', '.fff.'], { r: '#d8483a', w: '#fff', f: '#ffe8cc' }, 0.05]] },
    lava: { dark: '#1c0d10', fl: ['#6d5358', '#64494f', '#7f6367'], top: ['#3a2029', '#54303a', '#28141c'], face: ['#e2571f', '#ffb13d'],
      deco: [[['o...o.', '.oyo..', '..oyoo', '...o..'], { o: '#e2571f', y: '#ffc24a' }, 0.13], [['..p..', '.pPp.', '.pPd.', 'pPpd.'], { p: '#9a5bd0', P: '#d9a6ff', d: '#5e3490' }, 0.05]] },
    moon: { dark: '#14132b', fl: ['#a99fc0', '#9d92b6', '#bbb2d0'], top: ['#4a4478', '#625b98', '#36315c'], face: ['#2f2a52', '#6f64ad'],
      deco: [[['.cc.', 'c..c', 'c..c', '.cc.'], { c: '#7fd6e8' }, 0.07], [['..y..', '..o..', '.www.', '.www.'], { y: '#fff2ae', o: '#ffae3d', w: '#efe6d8' }, 0.05]] },
    rainbow: { dark: '#0f0a26', stars: true, bow: ['#ff7f94', '#ffb066', '#ffe57a', '#7fe6a0', '#76c4ff', '#9d97ff', '#e08dff'], face: ['#8f6be0', '#c9b0ff'],
      deco: [[['..w..', '.www.', 'wwwww', '.www.', '..w..'], { w: 'rgba(255,255,255,.8)' }, 0.1]] }
  };
  const TC = { grass: ['#58b84d', '#9be27c', '#2f7a36'], fire: ['#ee6a3a', '#ffb169', '#a83a1c'], water: ['#4b9be8', '#9fd4ff', '#2a5fa8'], elec: ['#f0a92e', '#ffe07a', '#a8651a'], dark: ['#7a55b8', '#b391e8', '#4a3080'], light: ['#f3e08a', '#fffbd8', '#b59a3c'], cosmic: ['#d765c4', '#ffb3ee', '#86307c'] };
  const ME = {   // 내 말 (늘 이 모양 하나): 앞 · 뒤 · 옆(오른쪽)
    d: ['.....kkkkkk.....', '...kkrrrrrrkk...', '..krrRRRRrrrrk..', '..krRRRrrrrrrk..', '.krrrrrrrrrrrdk.', '.krrkkkkkkkkrdk.', '.krkffffffffkdk.', '.krkfkffffkfkdk.', '.krkfkffffkfkdk.', '..kkffffffffkk..', '..kyyyyyyyyyyk..', '.kbkrrrrrrddkbk.', '.kbkrrryyrddkbk.', '..kkrrrrrrddkk..', '...kbbkkkkbbk...', '....kk....kk....'],
    u: ['.....kkkkkk.....', '...kkrrrrrrkk...', '..krrRRRRrrrrk..', '..krRRRrrrrrrk..', '.krrRrrrrrrrrdk.', '.krrrrrrrrrrrdk.', '.krrrrrrrrrrddk.', '.krrrrrrrrrrddk.', '.kdrrrrrrrrrddk.', '..kddddddddddk..', '..kyyyyyyyyyyk..', '.kbkbbbbbbbbkbk.', '.kbkbByyyybbkbk.', '..kkbbbbbbbbkk..', '...kbbkkkkbbk...', '....kk....kk....'],
    r: ['.....kkkkkk.....', '...kkrrrrrrkk...', '..krrRRRRrrrrk..', '..krRRRrrrrrrk..', '.krrrrrrrrrrrrk.', '.krrrrrkkkkkkkk.', '.krrrrkfffffffk.', '.kdrrrkffffkffk.', '.kdrrrkffffkffk.', '..kddrkfffffkk..', '..kyyyyyyyyyk...', '.kbbkrrrrrddk...', '.kbbkrrbbrddk...', '..kkkrrrrrddk...', '....kbbkkbbk....', '.....kk..kk.....']
  };
  ME.l = ME.r.map((r) => [...r].reverse().join(''));
  const MP = { k: '#2a1720', r: '#d8483a', R: '#f27a63', d: '#a52f2b', f: '#ffe0b8', y: '#f7c948', b: '#7b4a2a', B: '#9a6238' };
  const WI = ['................', '................', '.....kkkkkk.....', '...kkccccCCkk...', '..kcccccccCCck..', '..kccccccccCck..', '.kcccccccccccck.', '.kccwwccccwwcck.', '.kccwkccccwkcck.', '.kccwkccccwkcck.', '.kcccccccccccck.', '.kdccccccccccdk.', '.kddccccccccddk.', '..kddddddddddk..', '...kkkkkkkkkk...', '................'];
  const CROWN = ['y..yy..y', 'yy.yy.yy', 'yyyyyyyy', 'oooooooo'];
  const ICON = {
    berry: [['...gg...', '..g.....', '.pppppp.', 'pPpppppp', 'pPpppppd', 'pppppppd', '.pppppd.', '..dddd..'], { g: '#4c8a38', p: '#e0559a', P: '#ffb3d9', d: '#a02f68' }],
    bolt: [['...bb...', '...ww...', '..wwww..', '.wyyyyw.', '.wyYyyw.', '.wyyyyw.', '.wyyyyw.', '..wwww..'], { b: '#7b4a2a', w: '#cfe6ff', y: '#f7c948', Y: '#fff2ae' }]
  };
  const ITEM = { berry: { name: '회복 열매', use: '체력 30% 회복' }, bolt: { name: '번개병', use: '다음 배틀을 기술 게이지 가득으로' } };
  function px(g, x, y, rows, pal) { for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) { const c = pal[rows[j][i]]; if (c) { g.fillStyle = c; g.fillRect(x + i, y + j, 1, 1); } } }
  const hash = (x, y, k) => { let n = (x * 374761393 + y * 668265263 + k * 982451653 + R.f * 7919) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  // 바닥·벽은 층마다 한 번만 그려 두고 옮겨 그려요
  let base = null, baseKey = '';
  function ground() {
    const n = R.g.length, P = 6, key = R.rid + R.f, L = LOOK[R.maze]; if (base && baseKey === key) return base;
    baseKey = key; base = document.createElement('canvas'); base.width = base.height = (n + P * 2) * T; base._p = P;
    const g = base.getContext('2d'), h = hash; g.fillStyle = L.dark; g.fillRect(0, 0, base.width, base.height);
    for (let y = -P; y < n + P; y++) for (let x = -P; x < n + P; x++) {
      const X = (x + P) * T, Y = (y + P) * T;
      if (!wall(x, y)) {
        if (L.bow) {   // 무지개 길: 비스듬한 색 띠 + 유리 타일 테두리
          for (let j = 0; j < T; j += 2) for (let i = 0; i < T; i += 2) { g.fillStyle = L.bow[Math.floor(((x * T + i) + (y * T + j)) / 10 + 700) % 7]; g.fillRect(X + i, Y + j, 2, 2); }
          g.fillStyle = 'rgba(255,255,255,.38)'; g.fillRect(X, Y, T, 1); g.fillRect(X, Y, 1, T); g.fillStyle = 'rgba(60,20,110,.2)'; g.fillRect(X, Y + T - 1, T, 1); g.fillRect(X + T - 1, Y, 1, T);
        } else {
          g.fillStyle = L.fl[(x + y) % 2]; g.fillRect(X, Y, T, T);
          for (let k = 0; k < 7; k++) { g.fillStyle = k % 2 ? L.fl[2] : 'rgba(0,0,0,.11)'; g.fillRect(X + (h(x, y, k) * 14 | 0), Y + (h(x, y, k + 20) * 15 | 0), 2, 1); }
          if (wall(x, y - 1)) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(X, Y, T, 4); }
        }
        let u = h(x, y, 5); for (const [art, pal, q] of L.deco) { if (u < q) { px(g, X + 3 + (h(x, y, 7) * 5 | 0), Y + 5 + (h(x, y, 8) * 4 | 0), art, pal); break; } u -= q; }
        continue;
      }
      if (L.stars) {   // 벽 대신 우주: 별, 가끔 작은 행성. 길 아래쪽은 유리 두께
        for (let k = 0; k < 4; k++) { const v = h(x, y, k), a = h(x, y, k + 9) * 15 | 0, b = h(x, y, k + 15) * 15 | 0; g.fillStyle = v < 0.3 ? '#fff' : v < 0.6 ? '#8f7ad8' : '#3a2a78'; g.fillRect(X + a, Y + b, 1, 1); if (v < 0.07) { g.fillRect(X + a - 1, Y + b, 3, 1); g.fillRect(X + a, Y + b - 1, 1, 3); } }
        if (h(x, y, 30) < 0.05 && wall(x, y - 1)) { const c = L.bow[h(x, y, 31) * 7 | 0]; px(g, X + 5, Y + 6, ['.ccc.', 'cwccc', 'rrrrr', 'ccccd', '.cdd.'], { c, w: '#fff', r: '#ffe9c4', d: '#4a2f86' }); }
        if (!wall(x, y - 1)) { g.fillStyle = L.face[1]; g.fillRect(X, Y, T, 1); g.fillStyle = L.face[0]; g.fillRect(X, Y + 1, T, 3); g.fillStyle = 'rgba(143,107,224,.35)'; g.fillRect(X, Y + 4, T, 2); }
        continue;
      }
      g.fillStyle = L.top[0]; g.fillRect(X, Y, T, T);
      for (let k = 0; k < 5; k++) { const a = h(x, y, k) * 11 | 0, b = h(x, y, k + 9) * 11 | 0; g.fillStyle = L.top[2]; g.fillRect(X + a, Y + b + 3, 5, 1); g.fillStyle = L.top[1]; g.fillRect(X + a, Y + b, 4, 2); g.fillRect(X + a + 1, Y + Math.max(0, b - 1), 2, 1); }
      if (!wall(x, y + 1)) { g.fillStyle = L.face[0]; g.fillRect(X, Y + 9, T, 7); g.fillStyle = L.face[1]; for (let k = 0; k < 4; k++) g.fillRect(X + k * 4 + 1, Y + 10, 2, 6); g.fillStyle = L.top[2]; for (let k = 0; k < 4; k++) g.fillRect(X + k * 4, Y + 8 + (k % 2), 4, 2); }
    }
    return base;
  }
  // t = 걷는 중 0~1. 움직이는 것들은 (px,py) → (x,y) 로 미끄러져요
  let from = null;   // { me: [x, y], foes: [[x, y]] }
  function paint(t) {
    const cv = $('dunMap'); if (!cv || !R) return;
    const W = cv.width, H = cv.height, g = cv.getContext('2d'), n = R.g.length, mix = (a, b) => (from && t < 1 ? a + (b - a) * t : b);
    const mx = mix(from ? from.me[0] : 0, R.me[0]), my = mix(from ? from.me[1] : 0, R.me[1]);
    const ox = Math.round(mx * T + 8 - W / 2), oy = Math.round(my * T + 8 - H / 2);
    const b = ground(), P = b._p * T; g.fillStyle = LOOK[R.maze].dark; g.fillRect(0, 0, W, H); g.drawImage(b, -ox - P, -oy - P);
    const at = (x, y) => [Math.round(x * T - ox), Math.round(y * T - oy)], near = (x, y) => Math.hypot(x - mx, y - my) < 5.3;
    if (R.open) { const [X, Y] = at(...R.stairs); g.fillStyle = '#1a1018'; g.fillRect(X + 1, Y + 1, 14, 14); (R.f === FLOORS.length ? ['#fff6c8', '#ffe27a', '#f0b95a', '#c8862a'] : ['#e9dcc4', '#b9a88c', '#8a7a64', '#5a4c40']).forEach((c, k) => { g.fillStyle = c; g.fillRect(X + 2 + k, Y + 2 + k * 3, 12 - k * 2, 2); }); }
    R.items.forEach((i) => { const [X, Y] = at(i.x, i.y); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(X + 4, Y + 12, 8, 2); px(g, X + 4, Y + 4, ...ICON[i.k]); });
    R.foes.forEach((e, k) => {
      const o = from && from.foes[k] || [e.x, e.y], x = mix(o[0], e.x), y = mix(o[1], e.y); if (!near(x, y)) return;
      const [X, Y] = at(x, y), c = TC[AR().typeOf(e.id)] || TC.cosmic, hop = t < 1 && (o[0] !== e.x || o[1] !== e.y) && !reduce() ? -Math.round(Math.sin(t * Math.PI) * 2) : 0;
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(X + 3, Y + 14, 10, 2); g.globalAlpha = e.skip ? 0.6 : 1; px(g, X, Y - 1 + hop, WI, { k: '#1c1326', c: c[0], C: c[1], d: c[2], w: '#fff' });
      if (e.boss) px(g, X + 4, Y - 3 + hop, CROWN, { y: '#ffd95a', o: '#c8862a' }); g.globalAlpha = 1;
    });
    { const [X, Y] = at(mx, my), hop = t < 1 && !reduce() ? -Math.round(Math.sin(t * Math.PI) * 1.4) : 0; g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(X + 3, Y + 14, 10, 2); px(g, X, Y - 3 + hop, ME[R.dir], MP); }
    // 멀수록 어둡게, 안 가 본 길은 더 어둡게
    for (let y = Math.floor(oy / T); y * T < oy + H; y++) for (let x = Math.floor(ox / T); x * T < ox + W; x++) {
      const d = Math.hypot(x - mx, y - my), a = d < 3.4 ? 0 : d < 4.3 ? 0.24 : d < 5.3 ? 0.52 : R.seen[y] && R.seen[y][x] === '1' ? 0.68 : 0.88;
      if (a) { g.fillStyle = `rgba(12,7,20,${a})`; g.fillRect(x * T - ox, y * T - oy, T, T); }
    }
    mini(n);
  }
  function mini(n) {
    const c = $('dunMini'); if (!c) return; if (c.width !== n) { c.width = c.height = n; }
    const g = c.getContext('2d'); g.clearRect(0, 0, n, n); const dot = (x, y, k) => { g.fillStyle = k; g.fillRect(x, y, 1, 1); }, seen = (x, y) => R.seen[y][x] === '1';
    R.g.forEach((r, y) => [...r].forEach((q, x) => { if (q === '.' && seen(x, y)) dot(x, y, '#a894c8'); }));
    R.items.forEach((i) => { if (seen(i.x, i.y)) dot(i.x, i.y, '#ff9ad0'); });
    if (R.open && seen(...R.stairs)) dot(...R.stairs, '#5fd4ff');
    R.foes.forEach((e) => { if (Math.hypot(e.x - R.me[0], e.y - R.me[1]) < 5.3) dot(e.x, e.y, '#ff5a4a'); });
    dot(...R.me, '#ffe14a');
  }
  function size() {
    const cv = $('dunMap'); if (!cv || !R) return;
    const w = cv.parentNode.clientWidth, h = cv.parentNode.clientHeight, dpr = window.devicePixelRatio || 1; if (!w || !h) return;
    const s = Math.max(1, Math.round(2.5 * dpr)) / dpr;   // 도트가 고르게 보이도록 화면 점의 정수배로
    cv.width = Math.ceil(w / s); cv.height = Math.ceil(h / s); cv.style.width = cv.width * s + 'px'; cv.style.height = cv.height * s + 'px'; paint(1);
  }

  // ============ 걷기 ============
  let moving = false, held = '', glide = false, fighting = false, busy = false;
  const locked = () => !R || R.end || R.ask || moving || fighting || busy;
  const foeAt = (x, y) => R.foes.findIndex((e) => e.x === x && e.y === y);
  function step(k) {
    if (locked()) return;
    const [a, b] = D4[k], x = R.me[0] + a, y = R.me[1] + b; R.dir = k;
    if (wall(x, y)) { glide = false; paint(1); return; }
    const f = foeAt(x, y); if (f >= 0) { held = ''; glide = false; paint(1); meet(f); return; }
    from = { me: [...R.me], foes: R.foes.map((e) => [e.x, e.y]) };
    R.me = [x, y]; R.steps++; R.log = ''; const hit = foes(); look();
    walk(() => { arrive(hit, k); });
  }
  function walk(done) {
    moving = true; const t0 = performance.now(), ms = 125, my = R;
    (function f(now) {
      if (R !== my) { moving = false; return; }
      const t = reduce() ? 1 : Math.min(1, (now - t0) / ms); paint(t);
      if (t < 1) requestAnimationFrame(f); else { moving = false; from = null; done(); }
    })(t0);
  }
  // 야생이 한 칸씩 움직여요. 나에게 부딪치면 그 번호
  function foes() {
    const d = dist(R.g, R.me[0], R.me[1]); let hit = -1;
    R.foes.forEach((e, i) => {
      if (e.boss) return; if (e.skip > 0) { e.skip--; return; }
      const n = DIRS.map(([a, b]) => [e.x + a, e.y + b]).filter(([x, y]) => !wall(x, y) && foeAt(x, y) < 0 && !(x === R.stairs[0] && y === R.stairs[1]));
      if (!n.length) return;
      const here = d[e.y][e.x], see = here > 0 && here <= 5;
      if (see && Math.random() < 0.62) {
        const c = n.sort((p, q) => d[p[1]][p[0]] - d[q[1]][q[0]])[0];
        if (c[0] === R.me[0] && c[1] === R.me[1]) { if (hit < 0) hit = i; return; }
        [e.x, e.y] = c;
      } else if (!see && Math.random() < 0.7) {
        const go = n.filter((c) => c.join() !== e.p), c = any(go.length ? go : n); e.p = [e.x, e.y].join(); if (c[0] === R.me[0] && c[1] === R.me[1]) return; [e.x, e.y] = c;
      }
    });
    return hit;
  }
  function arrive(hit, k) {
    const i = R.items.findIndex((q) => q.x === R.me[0] && q.y === R.me[1]);
    if (i >= 0) {
      const it = R.items[i], I = ITEM[it.k];
      if (R.bag.length < BAG) { R.items.splice(i, 1); R.bag.push(it.k); R.log = `${jo(I.name, '을', '를')} 주웠다!`; sfx('select'); } else R.log = `가방이 꽉 차서 ${jo(I.name, '을', '를')} 못 넣었다.`;
      glide = false;
    }
    if (hit >= 0) { glide = false; held = ''; meet(hit); return; }
    if (R.open && R.me[0] === R.stairs[0] && R.me[1] === R.stairs[1]) { glide = false; held = ''; R.ask = 'stairs'; save(); panel(); sfx('page'); return; }
    if (!R.log) R.log = nearTxt();
    save(); lines();
    if (held) { step(held); return; }
    if (glide) {   // 화면을 밀면 갈림길이나 무언가 보일 때까지 쭉 걸어요
      const [a, b] = D4[k], [x, y] = R.me, side = DIRS.filter(([p, q]) => (p !== -a || q !== -b) && !wall(x + p, y + q));
      const see = R.foes.some((e) => Math.hypot(e.x - x, e.y - y) < 4.3);
      if (side.length !== 1 || see) { glide = false; return; }
      const nx = Object.keys(D4).find((q) => D4[q][0] === side[0][0] && D4[q][1] === side[0][1]); step(nx);
    }
  }
  // 가까운 야생이 누구인지 미리 알려 줘요 (피할지 싸울지 고르게)
  function nearTxt() {
    const d = dist(R.g, R.me[0], R.me[1], 3), e = R.foes.filter((q) => d[q.y][q.x] > 0).sort((p, q) => d[p.y][p.x] - d[q.y][q.x])[0];
    if (!e) return any(['', '', '', ...MAZES[R.maze].amb]);
    const m = M().monOf(e.id), g = M().gradeOf(m.g).name;
    return e.boss ? `미로의 주인! ${nm(e.id, e.st)} (${g})` : `가까이에 ${nm(e.id, e.st)} (${g})${e.id in M().parse(owned()).mons ? '' : ' · 도감에 없음!'}`;
  }
  function use(i) {
    if (locked()) return; const k = R.bag[i]; if (!k) return;
    if (k === 'berry') { if (R.hp >= 0.999) { R.log = '체력이 가득해서 아직 안 먹어도 된다.'; lines(); return; } R.hp = Math.min(1, R.hp + HEAL.berry); R.log = '열매를 먹었다. 체력이 돌아왔다!'; sfx('gauge'); }
    else { if (R.charge) { R.log = '이미 번개가 가득하다.'; lines(); return; } R.charge = true; R.log = '찌릿! 다음 배틀은 기술부터 쓸 수 있다.'; sfx('gauge'); }
    R.bag.splice(i, 1); save(); panel();
  }
  function rest() {
    if (locked()) return; if (!R.rests || R.hp >= 0.999) { R.log = R.rests ? '체력이 가득하다.' : '이 층에서는 더 쉴 수 없다.'; lines(); return; }
    R.rests--; R.hp = Math.min(1, R.hp + HEAL.rest); R.log = '잠깐 앉아서 숨을 돌렸다.';
    from = { me: [...R.me], foes: R.foes.map((e) => [e.x, e.y]) }; const hit = foes();
    walk(() => { save(); panel(); if (hit >= 0) meet(hit); });
  }

  // ============ 배틀 ============
  const floorOf = () => FLOORS[R.f - 1];
  function meet(i) {
    const e = R.foes[i]; if (!e || fighting) return;
    const me = AR().wild.fighter(R.mon); if (!me) { lost(); return; }
    fighting = true; R.fight = i; save(); sfx('swap');
    const cv = $('dunWipe'); if (cv) { cv.hidden = false; cv.classList.remove('go'); void cv.offsetWidth; cv.classList.add('go'); }
    const my = R;
    setTimeout(() => {
      if (R !== my || !fighting || !on()) return;
      const m = M().monOf(e.id), F = floorOf(), P = e.boss ? BOSS[R.boss.g] : F;
      const box = $('arBattle'); $('dunFight').appendChild(box); scene('arena');
      const charge = R.charge; R.charge = false;
      AR().wild.start({ me, m, stage: e.st, pow: Math.max(20, Math.round(me.pow * P.mul)), iv: P.iv, hp: R.hp, gauge: charge, bg: new URL(MAZES[R.maze].bg, location.href).href, onEnd: (r) => { if (R === my) after(i, r); } });
      if (cv) cv.hidden = true;
    }, reduce() ? 60 : 520);
  }
  function giveBack() { const box = $('arBattle'), sc = document.querySelector('.screen--arena'); if (box && sc && box.parentNode !== sc) sc.insertBefore(box, $('arTut')); scene(''); }
  function after(i, r) {
    fighting = false; giveBack(); const e = R.foes[i]; R.fight = -1; R.hp = r.hp;
    if (r.win) {
      R.foes.splice(i, 1);
      if (e.boss) { R.open = true; R.cleared = FLOORS.length; }
      R.log = `이겼다! ${jo(nm(e.id, 1), '이', '가')} 동료가 되고 싶어 한다.`; R.cand = { id: e.id, st: e.st, boss: e.boss || 0 }; R.ask = 'buddy';
    } else if (r.quit) flee(e);
    else { R.hp = 0; finish('down'); return; }
    save(); panel(); paint(1);
  }
  function flee(e) { R.hp = Math.max(0.02, R.hp - RUN_COST); if (e) e.skip = 5; R.log = '간신히 도망쳤다! 야생은 잠깐 숨을 고르고 있다.'; }
  function lost() { R = null; save(); toast('같이 가던 몬스터가 이제 없어서 탐험을 마쳤어요'); draw(); }

  // ============ 끝내기 ============
  async function finish(how) { R.end = how; R.ask = ''; save(); draw(); }
  function down() {   // 다음 층으로
    R.cleared = Math.max(R.cleared, R.f); R.hp = Math.min(1, R.hp + HEAL.stairs); floor(R.f + 1); save(); sfx('page'); panel(); size();
  }

  // ============ 화면 ============
  const on = () => !!document.querySelector('.screen--dungeon.active');
  let nav = null, pick = '', pickMz = 'mushroom';
  const icon = (k) => { const c = el('canvas', 'dun-ic'); c.width = c.height = 8; px(c.getContext('2d'), 0, 0, ...ICON[k]); return c; };
  function draw() {
    const box = $('dunBox'); if (!box) return; box.textContent = '';
    document.documentElement.classList.toggle('dun-lock', on() && !!R && !R.end);
    $('dunTitle').textContent = R && !R.end ? MAZES[R.maze].name : '몬스터 탐험대';
    if (!R) drawPrep(box); else if (R.end) drawEnd(box); else drawPlay(box);
  }
  function drawPrep(box) {
    const w = el('div', 'wrap'); box.appendChild(w); const st = M().parse(owned()), n = left();
    const how = el('div', 'dun-how'); [['걷기', '방향키나 화면을 밀어서 미로를 직접 걸어요'], ['배틀', '야생과 부딪치면 결투장과 같은 타일 배틀!'], ['동료', '이기면 동료가 돼요. 미로 밖까지 데려가면 내 몬스터']].forEach(([a, b]) => { const p = el('p'); p.appendChild(el('b', '', a)); p.appendChild(document.createTextNode(b)); how.appendChild(p); }); if (!mark(owned()).rid) w.appendChild(how);   // 한 번 다녀오면 설명은 접어요
    const mz = MAZES[pickMz], h0 = el('h3', 'dun-h', '어디로 갈까요?'), ms = el('div', 'dun-mzs'); w.appendChild(h0); w.appendChild(ms);
    Object.keys(MAZES).forEach((k) => {
      const q = MAZES[k], c = el('button', 'dun-mz' + (k === pickMz ? ' on' : '')); c.type = 'button'; c.setAttribute('aria-pressed', k === pickMz); c.style.backgroundImage = `url(${q.bg})`;
      const ct = el('div'), nb = el('b'); q.t.forEach((t) => nb.appendChild(typeIc(t))); nb.appendChild(document.createTextNode(q.name)); ct.appendChild(nb); ct.appendChild(el('small', '', q.say)); c.appendChild(ct);
      c.addEventListener('click', () => { if (k === pickMz) return; pickMz = k; sfx('click'); const y = window.scrollY; draw(); window.scrollTo(0, y); }); ms.appendChild(c);
    });
    const od = el('p', 'dun-odds'); od.appendChild(el('span', '', '1~2층 일반')); od.appendChild(el('span', '', '3~4층 고급')); od.appendChild(el('span', 'hot', `5층 주인 희귀 ${BOSS_W.r}% · 영웅 ${BOSS_W.h}% · 전설 ${BOSS_W.l}%`)); w.appendChild(od);
    w.appendChild(el('p', 'dun-left' + (n ? '' : ' none'), n ? `이번 주에 ${n}마리 더 데려올 수 있어요` : '이번 주는 다 데려왔어요. 월요일 오전 6시까지는 경험치만 얻어요'));
    const free = Object.keys(st.mons).filter((id) => M().monOf(id) && !(id in st.away) && !Object.values(st.care).some((q) => q.id === id)).map((id) => ({ id, f: AR().wild.fighter(id) }));
    free.sort((a, b) => (b.id === st.comp) - (a.id === st.comp) || b.f.pow - a.f.pow);
    if (!free.length) { w.appendChild(el('p', 'dun-none', '같이 갈 몬스터가 없어요. 알 둥지에서 먼저 만나고 와 주세요!')); w.appendChild(btn('btn', '알 둥지로', '', () => nav('mon'))); return; }
    if (!free.some((q) => q.id === pick)) pick = free[0].id;
    const h = el('h3', 'dun-h', '누구와 갈까요?'); h.appendChild(el('small', '', '야생의 세기는 이 몬스터에 맞춰져요')); w.appendChild(h);
    const gr = el('div', 'dun-gr'), go = el('div', 'dun-go');
    const good = (t) => { const v = mz.t.map((q) => AR().mult(t, q)); return Math.max(...v) > 1 && Math.min(...mz.t.map((q) => 1 / AR().mult(q, t))) >= 1 ? 1 : 0; };
    free.forEach(({ id, f }) => {
      const m = M().monOf(id), b = el('button', 'dun-c mg-' + m.g + (id === pick ? ' on' : '')); b.type = 'button'; b.appendChild(M().gradeBar(m)); b.appendChild(M().sprite(m, f.stage, 0.72, 'idle', true));
      const ti = el('img', 'dun-c__t'); ti.src = `./images/arena/type-${f.type}.webp`; ti.alt = AR().TYPES[f.type].name; b.appendChild(ti); if (good(f.type)) b.appendChild(el('i', 'dun-c__up', '유리'));
      b.appendChild(el('span', '', f.name)); b.addEventListener('click', () => { pick = id; gr.querySelectorAll('.on').forEach((q) => q.classList.remove('on')); b.classList.add('on'); label(); sfx('click'); }); gr.appendChild(b);
    });
    w.appendChild(gr); const g = btn('btn dun-start', '', '', () => { begin(pick, pickMz); }); const label = () => { g.firstChild.textContent = `${jo(AR().wild.fighter(pick).name, '과', '와')} 탐험 떠나기`; }; label(); go.appendChild(g); w.appendChild(go);
  }
  function drawPlay(box) {
    const p = el('div', 'dun-play'), mp = el('div', 'dun-map'), cv = el('canvas'); cv.id = 'dunMap'; mp.appendChild(cv);
    const mi = el('canvas', 'dun-mini'); mi.id = 'dunMini'; mp.appendChild(mi); const fl = el('div', 'dun-fl'); fl.id = 'dunFl'; mp.appendChild(fl); const wp = el('div', 'dun-wipe'); wp.id = 'dunWipe'; wp.hidden = true; mp.appendChild(wp);
    const ui = el('div', 'dun-ui'); ui.id = 'dunUi'; p.appendChild(mp); p.appendChild(ui); box.appendChild(p); swipe(mp); panel(); size();
    if (R.fight >= 0) { const e = R.foes[R.fight]; R.fight = -1; flee(e); save(); panel(); }   // 배틀 도중 앱이 꺼졌으면 도망친 걸로
  }
  function lines() { const l = $('dunLog'); if (l) l.textContent = R.log || '\u00a0'; const f = $('dunFl'); if (f) f.textContent = `${R.f}층 / ${FLOORS.length}층`; }
  const typeIc = (t) => { const i = el('img'); i.src = `./images/arena/type-${t}.webp`; i.alt = AR().TYPES[t].name; return i; };
  function stageBox(tall) { const s = el('div', 'dun-st' + (tall ? ' dun-st--tall' : '')); s.style.backgroundImage = `url(${MAZES[R.maze].bg})`; return s; }
  const mon = (id, st, act, k) => { const d = el('div', 'dun-mon ' + (k || '')); d.appendChild(M().sprite(M().monOf(id), st, 1.15, act || 'idle')); return d; };
  function panel() {
    const ui = $('dunUi'); if (!ui || !R) return; ui.textContent = ''; const f = AR().wild.fighter(R.mon); if (!f) { lost(); return; }
    if (R.ask === 'buddy') { askBuddy(ui, f); return; }
    const s = stageBox(), bx = el('div', 'dun-bx');
    const h = el('b'); h.appendChild(typeIc(f.type)); h.appendChild(document.createTextNode(f.name)); bx.appendChild(h);
    const bar = el('div', 'dun-bar' + (R.hp < 0.25 ? ' lo' : R.hp < 0.5 ? ' mid' : '')), i = el('i'); i.style.width = R.hp * 100 + '%'; bar.appendChild(i); bx.appendChild(bar);
    const row = (a, b) => { const q = el('p'); q.appendChild(el('span', '', a)); q.appendChild(el('span', '', b)); bx.appendChild(q); return q; };
    row('체력', `${Math.max(1, Math.round(R.hp * 100))}%`); const bd = row('동료', R.buddy ? nm(R.buddy, 1) : '아직 없음'); if (R.buddy) bd.classList.add('has'); if (R.charge) row('번개', '가득!').classList.add('has');
    s.appendChild(bx); if (R.buddy) s.appendChild(mon(R.buddy, 1, 'idle', 'dun-mon--bd')); s.appendChild(mon(R.mon, f.stage, 'idle')); ui.appendChild(s);
    const lg = el('p', 'dun-log'); lg.id = 'dunLog'; lg.setAttribute('aria-live', 'polite'); ui.appendChild(lg); lines();
    if (R.ask === 'stairs') { askStairs(ui); return; }
    const c = el('div', 'dun-ct'), dp = el('div', 'dun-dp');
    [['u', '위로'], ['r', '오른쪽으로'], ['d', '아래로'], ['l', '왼쪽으로']].forEach(([k, t]) => {
      const b = el('button', 'dun-k dun-k--' + k); b.type = 'button'; b.setAttribute('aria-label', t);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* 무시 */ } glide = false; held = k; step(k); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => b.addEventListener(n, () => { held = ''; })); b.addEventListener('contextmenu', (e) => e.preventDefault()); dp.appendChild(b);
    });
    const rt = el('div', 'dun-rt'); rt.appendChild(btn('dun-b', '쉬기', `체력 조금 회복 · ${R.rests}번 남음`, rest));
    const bg = el('div', 'dun-bag'); for (let k = 0; k < BAG; k++) { const it = R.bag[k], b = el('button', 'dun-s'); b.type = 'button'; b.disabled = !it; if (it) { b.appendChild(icon(it)); b.setAttribute('aria-label', `${ITEM[it].name}: ${ITEM[it].use}`); b.addEventListener('click', () => use(k)); } bg.appendChild(b); }
    rt.appendChild(el('small', 'dun-bagt', R.bag.length ? '가방 (눌러서 쓰기)' : '가방이 비었어요')); rt.appendChild(bg); c.appendChild(dp); c.appendChild(rt); ui.appendChild(c);
  }
  function askStairs(ui) {
    const c = el('div', 'dun-ask'), last = R.f === FLOORS.length, r = el('div', 'dun-2'); $('dunLog').textContent = last ? '밖으로 나가는 빛이 보인다!' : '아래로 내려가는 계단이다.';
    if (last) r.appendChild(btn('dun-b hot', '미로 나가기', '얻은 것 모두 챙기기', () => finish('home')));
    else {
      r.appendChild(btn('dun-b hot', `${R.f + 1}층으로 내려가기`, R.f + 1 === FLOORS.length ? '미로의 주인이 기다려요' : '체력이 조금 회복돼요', () => { R.ask = ''; down(); }));
      r.appendChild(btn('dun-b', '여기서 돌아가기', R.buddy ? '동료를 데리고 집으로' : '얻은 경험치 챙기기', () => { R.cleared = Math.max(R.cleared, R.f); finish('home'); }));
    }
    c.appendChild(r); if (!last) c.appendChild(btn('dun-tx', '이 층을 더 둘러볼래요', '', () => { R.ask = ''; R.log = '계단은 여기 있으니 다시 오면 된다.'; save(); panel(); }));
    c.appendChild(el('p', '', last ? '수고했어요!' : '쓰러지면 동료를 놓치고 경험치는 절반만 받아요.')); ui.appendChild(c);
  }
  function askBuddy(ui) {
    const e = R.cand, m = M().monOf(e.id), st = M().parse(owned()), n = left(), done = (take) => { if (take) { R.buddy = e.id; sfx('hatch'); } R.log = take ? `${jo(nm(e.id, 1), '이', '가')} 뒤를 졸졸 따라온다.` : '손을 흔들며 헤어졌다.'; R.ask = ''; R.cand = null; if (e.boss) R.log += ' 빛나는 출구가 열렸다!'; save(); panel(); paint(1); if (e.boss && R.me[0] === R.stairs[0] && R.me[1] === R.stairs[1]) { R.ask = 'stairs'; panel(); } };
    const has = (id) => (id in st.mons ? '이미 있음 · 조각 1개' : '도감에 없음!');
    const card = (id, t) => { const q = M().monOf(id), c = el('div', 'dun-p mg-' + q.g + (t === '새 친구' ? ' on' : '')); c.appendChild(M().gradeBar(q)); c.appendChild(M().sprite(q, 1, 1, t === '새 친구' ? 'happy' : 'idle')); c.appendChild(el('b', '', nm(id, 1))); c.appendChild(el('small', id in st.mons ? '' : 'new', `${t} · ${has(id)}`)); return c; };
    ui.appendChild(el('p', 'dun-log dun-log--big', n ? R.buddy ? '이겼다! 누구를 데리고 갈까?' : `이겼다! ${jo(nm(e.id, 1), '이', '가')} 동료가 되고 싶어 해요` : '이겼다! 이번 주는 다 데려와서 인사만 했어요'));
    const r = el('div', 'dun-2 dun-ps'); if (R.buddy) r.appendChild(card(R.buddy, '지금 동료')); r.appendChild(card(e.id, '새 친구')); ui.appendChild(r);
    const c = el('div', 'dun-ask'), q = el('div', 'dun-2');
    if (!n) q.appendChild(btn('dun-b hot', '계속 걷기', '', () => done(false)));
    else { q.appendChild(btn('dun-b hot', R.buddy ? '바꿔서 데려가기' : '데리고 가기', R.buddy ? `${jo(nm(R.buddy, 1), '은', '는')} 여기서 안녕` : '미로 밖까지 가면 내 몬스터', () => done(true))); q.appendChild(btn('dun-b', R.buddy ? '그대로 가기' : '보내 주기', R.buddy ? '지금 동료를 지켜요' : '더 좋은 친구를 찾기', () => done(false))); }
    c.appendChild(q); c.appendChild(el('p', '', e.st > 1 ? '집에 오면 1단부터 다시 키워요. 한 번에 한 마리만 데려갈 수 있어요.' : '한 번에 한 마리만 데려갈 수 있어요.')); ui.appendChild(c);
  }
  async function drawEnd(box) {
    const my = R, w = el('div', 'wrap dun-end'), win = R.end === 'home'; box.appendChild(w);
    w.appendChild(el('h2', '', win ? (R.cleared >= FLOORS.length ? '미로를 끝까지 탐험했어요!' : '무사히 돌아왔어요!') : '쓰러지고 말았어요…'));
    const s = stageBox(true); w.appendChild(s); const f = AR().wild.fighter(R.mon); if (f) s.appendChild(mon(R.mon, f.stage, win ? 'happy' : 'sleep', R.buddy && win ? 'dun-mon--l' : 'dun-mon--c'));
    if (win && R.buddy) s.appendChild(mon(R.buddy, 1, 'happy', 'dun-mon--r'));
    const inf = el('div', 'dun-res'); inf.textContent = '저장하는 중…'; w.appendChild(inf); busy = true; let out;
    try { out = await claim(my); } catch (e) { busy = false; if (R !== my) return; inf.textContent = e && e.user ? e.message : '저장하지 못했어요. 인터넷 연결을 확인해 주세요.'; w.appendChild(btn('btn', '다시 저장하기', '', draw)); return; }
    busy = false; if (R !== my) return; R = null; save(); inf.textContent = '';
    const row = (a, b, c) => { const p = el('p', c || ''); p.appendChild(el('span', '', a)); p.appendChild(el('b', '', b)); inf.appendChild(p); };
    if (out.buddy) { const g = M().gradeOf(out.buddy.g).name; row(out.buddy.has ? '이미 있는 친구' : '새 몬스터', out.buddy.has ? `${g} 조각 1개` : `${nm(out.buddy.id, 1)} (${g})`, 'new'); sfx('win'); }
    else if (my.buddy && !win) row('동료', `${jo(nm(my.buddy, 1), '은', '는')} ${MAZES[my.maze].bye} 돌아갔어요`);
    else if (out.full) row('동료', '이번 주는 이미 다 데려왔어요');
    if (!out.again) row(`${nm(my.mon, f ? f.stage : 1)} 경험치`, `+${nf(out.xp)}`); if (!out.again && !out.xp && my.cleared) inf.appendChild(el('small', '', '오늘 탐험 경험치를 다 받았어요. 오전 6시에 다시 채워져요.'));
    row('걸음', `${nf(my.steps)}걸음 · ${Math.min(my.f, FLOORS.length)}층까지`); if (out.again) inf.appendChild(el('small', '', '이 탐험은 이미 저장돼 있어요.'));
    row('이번 주 남은 수', `${left()}마리`);
    w.appendChild(btn('btn', '또 탐험하기', '', () => { draw(); window.scrollTo(0, 0); })); if (out.buddy) w.appendChild(btn('btn btn--sub', '내 몬스터 보러 가기', '', () => nav('mon')));
    if (out.evo) M().evolve([out.evo]);
  }
  // 지도를 밀면 그쪽으로 쭉
  function swipe(box) {
    let sx = 0, sy = 0, dn = false;
    box.addEventListener('pointerdown', (e) => { dn = true; sx = e.clientX; sy = e.clientY; glide = false; });
    box.addEventListener('pointermove', (e) => { if (!dn) return; const x = e.clientX - sx, y = e.clientY - sy; if (Math.max(Math.abs(x), Math.abs(y)) < 22) return; dn = false; if (locked()) return; glide = true; step(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'r' : 'l') : y > 0 ? 'd' : 'u'); });
    ['pointerup', 'pointercancel'].forEach((n) => box.addEventListener(n, () => { dn = false; }));
  }
  document.addEventListener('keydown', (e) => { const k = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r' }[e.key]; if (!k || !on() || !R || R.end || fighting) return; e.preventDefault(); glide = false; step(k); });
  document.addEventListener('touchmove', (e) => { if (document.documentElement.classList.contains('dun-lock') && e.cancelable) e.preventDefault(); }, { passive: false });
  window.addEventListener('resize', () => { if (on()) size(); });
  window.addEventListener('blur', () => { held = ''; });
  window.addEventListener('screenchange', (e) => {
    if (e.detail === 'dungeon') return; held = ''; glide = false; document.documentElement.classList.remove('dun-lock');
    if (fighting) { fighting = false; AR().wild.stop(); giveBack(); }   // R.fight 가 남아 있어서 다시 오면 도망친 걸로 해요
  });
  let waitT = 0;
  function open(o) { nav = o.go; if (busy || fighting) return;
    clearTimeout(waitT); R = load();
    // 앱을 막 켜서 내 몬스터를 아직 못 불러왔으면 기다려요 (이때 '몬스터가 없다'고 보고 탐험을 지우면 안 돼요)
    if (R && !Object.keys(M().parse(owned()).mons).length) { R = null; $('dunBox').textContent = ''; $('dunBox').appendChild(el('p', 'dun-none', '탐험하던 곳을 찾는 중…')); waitT = setTimeout(() => { if (on()) open(o); }, 500); return; }
    if (R && !R.end && !AR().wild.fighter(R.mon)) { lost(); return; } draw(); }

  window.AppDungeon = { open, fighting: () => fighting, _debug: { R: () => R, set: (r) => { R = r; save(); draw(); }, begin, floor, carve, dist, step, meet, claim, mark, FLOORS, BOSS, BOSS_W, weekNo, dayNo } };
})();
