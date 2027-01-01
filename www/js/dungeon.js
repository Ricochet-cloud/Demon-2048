// 몬스터 탐험대 — 미로 탐험 (12/30 사용자 "포켓몬 구조대처럼": 화면 #dungeon, 모양 css/dungeon.css)
// - 탐험 몬스터 셋(START) 중 한 마리와 미로 5층을 직접 걸어요. 미로는 갈 때마다 새로 생기고, 내가 한 칸 움직이면 야생도 한 칸 움직여요
// - 몬스터 그림이 정면뿐이라 지도 위 말은 늘 한 가지(나 = 빨간 두건, 야생 = 타입 색 방울). 진짜 몬스터는 아래 칸과 배틀에서만 보여요
// - 부딪치면 결투장과 같은 타일 배틀 (arena.js AppArena.wild). 체력은 다음 배틀로 이어져요
// - 이기면 동료(R.pals). 나 포함 네 마리까지 같이 다니며 배틀에서 한 대씩 도와요(dungeon-pals.js). 오늘 이미 데려왔어도 같이 다닐 수는 있어요
// - 미로를 나갈 때 한 마리를 골라 내 몬스터로 (R.buddy, 하루 DAY_MAX 마리). 쓰러지면 동료는 모두 떠나요
// - 5층 주인의 등급은 출발할 때 정해 둬요 (BOSS_W, 사용자가 정한 전설 2.5%). 껐다 켜도 안 바뀌어요
// - 탐험 도중 모습은 이 기기 localStorage 'game2048.dungeon', 받은 기록은 계정 owned
//   'mnm:<날 번호>:<그날 데려온 수>:<날 번호>:<오늘 받은 경험치 ÷ 100>:<마지막 탐험 표시>' 하나 (규칙 변경 없음. 12/31 까지는 첫 칸이 주 번호였고, 날 번호와 안 겹쳐서 저절로 0마리로 읽혀요)
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), M = () => window.AppMonster, AR = () => window.AppArena, G = () => window.AppGold;

  // ============ 설정 ============
  const DAY_MAX = 1, XP_FLOOR = 3000, XP_DAY = 30000, BAG = 4, RESTS = 3, PALS = 3;   // PALS = 나 말고 같이 다니는 동료 수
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
  const ARENA = { mushroom: './images/monsters/dungeon/scene-camp.webp', lava: './images/monsters/dungeon/scene-lava.webp', moon: './images/monsters/dungeon/scene-graves.webp', rainbow: './images/monsters/dungeon/scene-gate.webp', summit: './images/monsters/dungeon/scene-throne.webp' };   // 5층 주인과 싸우는 무대
  const BOSS = { r: { mul: 1, iv: 8400 }, h: { mul: 1.08, iv: 8000 }, l: { mul: 1.18, iv: 7600 } };
  const MID = { mul: 0.72, iv: 9200 };   // 3층 파수꾼
  const BOSS_HP = [1.15, 0.11], BOSS_HURT = 1.2;   // 주인 체력 = 기본 배수 + 동료 한 마리마다, 필살기 피해 배수
  // 미로: t = 자주 나오는 타입, p = 그 타입일 확률(1 이면 그 타입만), bg = 배틀·아래 칸 그림, bye = 쓰러졌을 때 동료가 돌아가는 곳, amb = 걷다가 나오는 글. 바닥·벽 그림은 LOOK
  const MAZES = {
    mushroom: { name: '버섯 숲 미로', t: ['grass', 'water'], bg: './images/monsters/rooms/mushroom.webp', say: '풀·물 몬스터가 많아요', bye: '숲으로', amb: ['나뭇잎이 바스락거린다.', '어디선가 버섯 냄새가 난다.'] },
    lava: { name: '용암 동굴', t: ['fire', 'elec'], bg: './images/monsters/rooms/lava.webp', say: '불·번개 몬스터가 많아요', bye: '동굴로', amb: ['발밑이 뜨끈뜨끈하다.', '멀리서 용암이 부글거린다.'] },
    moon: { name: '달빛 유적', t: ['dark'], bg: './images/monsters/world/maze-moon.webp', say: '어둠 몬스터가 많아요', bye: '유적으로', amb: ['오래된 석판이 희미하게 빛난다.', '등 뒤에서 누가 쳐다보는 것 같다.'] },
    rainbow: { name: '레인보우 스페이스', t: ['light', 'cosmic'], p: 1, bg: './images/monsters/world/maze-space.webp', say: '빛·코스믹 몬스터만 나와요', bye: '별나라로', amb: ['별똥별이 발밑으로 지나간다.', '한 발 디딜 때마다 길이 반짝인다.'] },
    // 2부. up = 아래가 아니라 위로 올라가요
    sky: { name: '하늘섬', t: ['water', 'elec'], up: 1, bg: './images/monsters/dungeon/bg-sky.webp', say: '물·번개 몬스터가 많아요', bye: '구름 속으로', amb: ['발밑으로 구름이 흘러간다.', '멀리서 낮은 숨소리가 들린다.', '바위에 거대한 발톱 자국이 있다.'] },
    fortress: { name: '회색 요새', t: ['elec', 'dark'], up: 1, bg: './images/monsters/dungeon/bg-fortress.webp', say: '번개·어둠 몬스터가 많아요', bye: '요새 틈으로', amb: ['빗방울이 바닥에서 하늘로 올라간다.', '철벽 너머에서 쇠사슬 끄는 소리가 난다.', '여기서는 그림자에도 색이 없다.'] },
    summit: { name: '하늘 꼭대기', t: ['fire', 'water', 'grass', 'elec', 'light', 'dark', 'cosmic'], up: 1, bg: './images/monsters/dungeon/bg-summit.webp', say: '모든 타입의 몬스터가 나와요', bye: '섬으로', amb: ['몬스터들이 한 방향으로 엎드려 있다.', '깨진 하늘 틈으로 다른 계절이 보인다.', '발밑의 돌이 낮게 떨린다.'] }
  };
  // 1부·2부는 화면(#dungeon·#dungeon2)만 다르고 나머지는 같이 써요. 2부에는 텅 빈 소년도 같이 가요
  const PARTS = { 1: ['mushroom', 'lava', 'moon', 'rainbow'], 2: ['sky', 'fortress', 'summit'] }, partOf = (mz) => (PARTS[2].includes(mz) ? 2 : 1), PICK = { 1: 'mushroom', 2: 'sky' }, LAST2 = 7;
  const up = () => !!R && !!MAZES[R.maze].up, heroes = () => (part === 2 ? [...START, BOY] : START), BOY = 'absorber';
  const START = ['sunlion', 'firemonkey', 'droplet'];   // 탐험 몬스터 셋 (12/30 사용자 "스타팅 포켓몬 3명처럼"): 이 셋만 미로에 가요. 가진 것과 상관없이 누구나, 늘 2단
  const hero = (id) => { const f = AR().wild.fighter(id, START.includes(id) || id === BOY ? 2 : 0); return f && id === BOY ? Object.assign(f, { stage: 1, name: nm(id, 1) }) : f; };   // 소년은 힘을 빼앗긴 뒤라 세기만 2단, 모습은 1단
  // 층마다 생기는 일 (dungeon-things.js)
  let farAt = null, pend = null;
  const TH = window.DunThings({ any: (a) => any(a), rnd: (n) => rnd(n), sfx: (n) => sfx(n), R: () => R, last: FLOORS.length, D4: { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }, far: ([x, y]) => farAt[y][x], dist: (...a) => dist(...a), foe: (x, y) => foeAt(x, y) >= 0, map: () => MAP(), look: () => look(),
    free: () => !locked() && on(), live: () => !!R && !R.end && !R.ask && !fighting && !busy && !ST().on() && on() && !document.hidden, up: () => up(), slide: (k, n) => slide(k, n, 0), halt: () => { held = ''; next = ''; glide = false; }, hp: () => hpUi(), save: () => save(), lines: () => lines(), panel: () => { save(); panel(); MAP().size(); }, bag: () => bagMax(), story: () => R.story, scene: (k) => { const id = `${R.maze}.${k}`; if (tale(id, 1)) pend = () => tell(id, () => {}); }, pickMon: (g) => pickMon(g || any(floorOf().g), R.maze) });
  const bagMax = () => BAG + (TH.has('bag') ? 2 : 0);
  const HOME_P = 0.8;   // 야생이 그 미로의 타입일 확률
  const KEY = 'game2048.dungeon';

  // ============ 도우미 ============
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  const btn = (cls, text, sub, fn) => { const b = el('button', cls); b.type = 'button'; b.appendChild(el('b', '', text)); if (sub) b.appendChild(el('small', '', sub)); b.addEventListener('click', fn); return b; };
  const sfx = (n) => { try { if (window.AppSound) window.AppSound.play(n); } catch (e) { /* 소리는 없어도 돼요 */ } };
  const scene = (n) => window.dispatchEvent(new CustomEvent('game2048:scene', { detail: n }));
  // 지금 어울리는 곡: 첫 화면·결과는 탐험대 곡, 미로는 미로마다 다른 곡(야생과 싸울 때도 이어져요), 5층 주인과 싸울 때만 주인 곡
  const song = () => (!R || R.end ? 'dun-title' : fighting && R.foes[R.fight] && (R.foes[R.fight].boss || R.foes[R.fight].mid) ? (R.maze === 'summit' && R.foes[R.fight].boss ? 'dun-king' : 'dun-boss') : 'dun-' + R.maze), bgm = () => { if (on()) scene(song()); };
  // 스토리 탐험에서 이 장면을 지금 보여 줄까요? 처음이면 안 본 것만, 다시 즐기는 중이면 탐험마다 한 번씩. small = 기기에만 적는 작은 장면
  const tale = (id, small) => { if (!R || !R.story) return false; if (!R.replay) return small ? ST().once(id) : ST().fresh(id); if (R.told.includes(id) || !ST().has(id)) return false; R.told.push(id); save(); return true; };
  const ST = () => window.DunStory, tell = (id, done) => { held = ''; next = ''; glide = false; ST().play(id, MAZES[R ? R.maze : pickMz].bg, () => { if (on()) done(); }); };   // 스토리 장면 (dungeon-story.js)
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
  // 하루는 오전 6시(한국 시간)에 바뀌어요
  const dayNo = () => Math.floor((Date.now() + 3 * 3600e3) / 864e5);
  const MNM = /^mnm:(\d{1,6}):(\d{1,3}):(\d{1,6}):(\d{1,4}):([a-z0-9]{1,6})(:g)?$/;
  function mark(owned) {
    const r = (owned || []).map((x) => MNM.exec(String(x))).find(Boolean), o = { n: 0, xp: 0, rid: '', g: '' };
    if (r) { if (+r[1] === dayNo()) o.n = +r[2]; if (+r[3] === dayNo()) o.xp = +r[4] * 100; o.rid = r[5]; o.g = r[6] || ''; }
    return o;
  }
  const owned = () => (G() ? G().ownedList() : []);
  const left = () => Math.max(0, DAY_MAX - mark(owned()).n);
  // 탐험 마치기: 동료·경험치를 한 번에 저장해요. 같은 탐험(rid)은 두 번 못 받아요
  async function claim(r) {
    let out = null;
    await G().monTx((cur) => {
      const st = M().parse(cur.owned), k = mark(cur.owned);
      if (k.rid === r.rid) { out = { again: true, xp: 0 }; return cur; }
      out = { xp: 0, buddy: null };
      const win = r.end === 'home', full = r.cleared * XP_FLOOR;
      // 경험치는 같이 간 몬스터가, 없거나 자리를 비웠으면 대표 몬스터가 받아요
      const out0 = (id) => Object.values(st.care).some((q) => q.id === id), to = r.mon in st.mons && !out0(r.mon) ? r.mon : st.comp in st.mons ? st.comp : '';
      if (to) {
        const m = M().monOf(to), x0 = st.mons[to], add = Math.min(Math.max(0, XP_DAY - k.xp), win ? full : Math.floor(full / 2));
        st.mons[to] = Math.min(999999999, x0 + add); out.xp = add; k.xp += add;
        const a = M().stageOf(m, x0), b = M().stageOf(m, st.mons[to]); out.to = to; out.st = b; if (b > a) out.evo = { id: to, from: a, to: b };
      }
      if (win && r.buddy) {
        if (k.n >= DAY_MAX) out.full = true;
        else {
          const g = M().monOf(r.buddy).g, has = r.buddy in st.mons; k.n++;
          if (has) st.frag[g] = (st.frag[g] || 0) + 1; else st.mons[r.buddy] = 0;
          out.buddy = { id: r.buddy, g, has };
        }
      }
      const gifts = ST().prize(cur.owned); out.prize = gifts.map(([, q]) => { const has = q in st.mons; if (has) st.frag.l = (st.frag.l || 0) + 1; else st.mons[q] = 0; return { id: q, has }; });   // 스토리를 다 깬 선물 (한 번, 하루 한 마리와 상관없이)
      cur.owned = [...M().repack(cur.owned, st).filter((x) => !MNM.test(String(x))), `mnm:${dayNo()}:${k.n}:${dayNo()}:${Math.floor(k.xp / 100)}:${r.rid}${k.g}`]; cur.owned = ST().into(cur.owned, gifts.map((q) => q[0]));
      return cur;
    });
    return out;
  }
  let R = null;   // 지금 탐험
  const save = () => { try { if (R) localStorage.setItem(KEY, JSON.stringify(R)); else localStorage.removeItem(KEY); } catch (e) { /* 저장소가 없으면 이번에만 */ } };
  function load() {
    try { const r = JSON.parse(localStorage.getItem(KEY) || 'null'); if (r && r.v === 1 && r.uid === uid() && MAZES[r.maze] && M().monOf(r.mon)) { r.hot = []; if (r.story == null) { r.story = !!ST().host(r.maze); r.replay = false; r.told = []; } if (!r.pals) { r.pals = r.buddy ? [{ id: r.buddy, st: 1 }] : []; r.tail = r.pals.map(() => [...r.me]); if (!r.end) r.buddy = ''; } if (!r.things) Object.assign(r, { things: [], coin: 0, boons: [], quest: null, hot: [], fog: 0, key: 0, shopF: 3, nestF: 3 }); return r; } } catch (e) { /* 깨진 저장은 버려요 */ }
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
    R.me = any(cells.filter(([x, y]) => x < n / 2 && y > n / 2)); R.dir = 'd'; R.tail = R.pals.map(() => [...R.me]);
    const d = dist(R.g, R.me[0], R.me[1]), far = cells.filter(([x, y]) => d[y][x] > 0).sort((a, b) => d[b[1]][b[0]] - d[a[1]][a[0]]);
    R.stairs = far[rnd(Math.max(1, Math.floor(far.length * 0.06)))];
    const used = new Set([R.me.join(), R.stairs.join()]);
    const spot = (min) => { let l = far.filter((c) => !used.has(c.join()) && d[c[1]][c[0]] >= min); if (!l.length) l = far.filter((c) => !used.has(c.join())); const c = any(l); used.add(c.join()); return c; };
    if (boss) { const [x, y] = R.stairs; R.foes.push({ x, y, id: R.boss.id, st: R.boss.st || 3, boss: 1, skip: 0 }); }
    for (let i = 0; i < F.foes; i++) { const [x, y] = spot(6); R.foes.push({ x, y, id: pickMon(any(F.g), R.maze), st: any(F.st), skip: 0 }); }
    for (let i = 0; i < F.berry; i++) { const [x, y] = spot(4); R.items.push({ x, y, k: 'berry' }); }
    if (Math.random() < 0.6 || boss) { const [x, y] = spot(4), sk = hero(R.mon); R.items.push({ x, y, k: sk && sk.skill ? 'bolt' : 'berry' }); }
    const note = !boss && R.story && (R.replay || ST().fresh(`${R.maze}.n${f}`)); if (note) { const [x, y] = spot(5); R.items.push({ x, y, k: 'note' }); }   // 아직 못 본 기록이 있으면 층마다 하나
    farAt = d; TH.fill(spot, used);
    look(); R.log = boss ? '공기가 무겁다. 이 층 어딘가에 미로의 주인이 있다.' : f === 1 ? `미로에 들어왔다. ${up() ? '위로 가는 사다리를' : '계단을'} 찾자!` : `${f}층${up() ? '으로 올라왔다' : '에 내려왔다'}.`; if (R.foes.some((e) => e.mid)) R.log = `파수꾼이 ${up() ? '사다리를' : '계단을'} 막고 있다. 쓰러뜨려야 지나갈 수 있다.`; if (note) R.log += R.maze === 'summit' ? ' 어디선가 무전기가 지직거린다.' : ' 어딘가에 찢어진 기록이 있다.';
  }
  // 둘레 4걸음까지 가 본 길로 적어요
  function look() {
    const d = dist(R.g, R.me[0], R.me[1], 4);
    R.seen = R.seen.map((r, y) => [...r].map((c, x) => (d[y][x] >= 0 ? '1' : c)).join(''));
  }
  function begin(mon, maze, story = !ST().seen(maze + '.clear')) {
    let r = Math.random() * 100, g = 'r'; for (const k in BOSS_W) { if (r < BOSS_W[k]) { g = k; break; } r -= BOSS_W[k]; }
    R = { v: 1, uid: uid(), rid: Math.random().toString(36).slice(2, 8) || 'a', mon, maze, hp: 1, charge: false, buddy: '', pals: [], bag: ['berry'], steps: 0, cleared: 0, end: '' };
    TH.begin(); R.story = !!(story && ST().host(maze, true)); R.replay = R.story && ST().seen(maze + '.clear'); R.told = []; R.boss = (R.story && ST().host(maze, true)) || { g, id: pickMon(g, maze, true) };   // 스토리 탐험은 그 장의 주인, 자유 탐험은 랜덤
    floor(1); save(); draw(); title();
  }

  // ============ 지도 ============ (그리기는 dungeon-map.js 의 DunMap)
  const MAP = () => window.DunMap;
  const ITEM = { berry: { name: '회복 열매', use: '체력 30% 회복' }, bolt: { name: '번개병', use: '다음 배틀을 기술 게이지 가득으로' } };
  const spots = () => ({ me: [...R.me], tail: R.tail.map((q) => [...q]), foes: R.foes.map((e) => [e.x, e.y]) });   // 움직이기 전 자리

  // ============ 걷기 ============
  let moving = false, held = '', next = '', glide = false, roll = false, lead = 0, fighting = false, busy = false;   // roll = 밀어서 걷는 중에 꺾기, lead = 미리 꺾고 더 걸은 칸
  const locked = () => !R || R.end || R.ask || moving || fighting || busy || ST().on();
  const foeAt = (x, y) => R.foes.findIndex((e) => e.x === x && e.y === y);
  function step(k) {
    if (moving) { next = k; roll = false; return; }   // 걷는 중에 누르면 다음 칸으로 기억해 둬요
    if (locked()) return;
    const [a, b] = D4[k], x = R.me[0] + a, y = R.me[1] + b; R.dir = k;
    if (wall(x, y)) { glide = false; MAP().bump(a, b); return; }
    const f = foeAt(x, y); if (f >= 0) { held = ''; glide = false; MAP().bump(a, b); meet(f); return; }
    if (TH.touch(x, y)) { held = ''; glide = false; MAP().bump(a, b); return; }
    const from = spots(); MAP().fx('dust', R.me[0], R.me[1]);
    R.tail = [[...R.me], ...R.tail].slice(0, R.pals.length); R.me = [x, y]; R.steps++; R.log = ''; const hit = foes(); TH.turn(); look();
    walk(from, () => { arrive(hit, k); });
  }
  // 미리 꺾기: 꺾을 쪽이 아직 벽이면 가던 쪽으로 두 칸까지 더 걸어요 (앞에 야생이나 위험한 것이 있으면 안 가요)
  function early(k) {
    const [x, y] = R.me, [a, b] = D4[k], [p, q] = D4[R.dir] || D4[k]; if (k === R.dir || !wall(x + a, y + b)) { lead = 0; return false; }
    if (lead >= 2 || p === -a && q === -b || wall(x + p, y + q) || foeAt(x + p, y + q) >= 0 || TH.danger(x + p, y + q)) { lead = 0; return false; } lead++; step(R.dir); return true;
  }
  // 바람에 밀리기: 한 칸씩 최대 n칸. 낭떠러지·문·야생·물건 앞에서 멈춰요
  function slide(k, n, m) {
    if (!R || moving || fighting) return; held = ''; next = ''; glide = false; const [a, b] = D4[k], x = R.me[0] + a, y = R.me[1] + b, f = foeAt(x, y), t = TH.at(x, y);
    if (n <= 0 || wall(x, y) || (t && t.k === 'gate') || f >= 0) {
      if (f >= 0 && n > 0) { R.log = '바람에 밀려 야생과 부딪쳤다!'; lines(); MAP().bump(a, b); meet(f); return; }
      if (!m) { MAP().bump(a, b); R.log = '가장자리를 붙잡고 바람을 버텼다.'; save(); lines(); return; } R.log = '용의 숨결에 밀려났다!'; arrive(-1, k); return;
    }
    const from = spots(); MAP().fx('dust', ...R.me); R.tail = [[...R.me], ...R.tail].slice(0, R.pals.length); R.me = [x, y]; look();
    walk(from, () => slide(k, t || R.items.some((q) => q.x === x && q.y === y) || (x === R.stairs[0] && y === R.stairs[1]) ? 0 : n - 1, m + 1));
  }
  function walk(from, done) { moving = true; const my = R; MAP().move(from, () => { moving = false; if (R === my) done(); }); }
  // 야생이 한 칸씩 움직여요. 나에게 부딪치면 그 번호
  function foes() {
    const d = dist(R.g, R.me[0], R.me[1]); let hit = -1;
    if (TH.asleep() || TH.gaze()) return hit;   // 밤에는 야생이 자고, 왕이 볼 때는 엎드려요
    R.foes.forEach((e, i) => {
      if (e.boss || e.mid) return; if (e.skip > 0) { e.skip--; return; }
      const n = DIRS.map(([a, b]) => [e.x + a, e.y + b]).filter(([x, y]) => !wall(x, y) && foeAt(x, y) < 0 && !TH.solid(x, y) && !(x === R.stairs[0] && y === R.stairs[1]));
      if (!n.length) return;
      const here = d[e.y][e.x], see = here > 0 && here <= 5; if (see && !e.on) MAP().alert(e); e.on = see ? 1 : 0;
      if (see && Math.random() < 0.62) {
        const c = n.sort((p, q) => d[p[1]][p[0]] - d[q[1]][q[0]])[0];
        if (c[0] === R.me[0] && c[1] === R.me[1]) { if (hit < 0) hit = i; return; }
        if (c[0] !== e.x) e.face = c[0] > e.x ? 1 : -1; [e.x, e.y] = c;
      } else if (!see && Math.random() < 0.7) {
        const go = n.filter((c) => c.join() !== e.p), c = any(go.length ? go : n); e.p = [e.x, e.y].join(); if (c[0] === R.me[0] && c[1] === R.me[1]) return; if (c[0] !== e.x) e.face = c[0] > e.x ? 1 : -1; [e.x, e.y] = c;
      }
    });
    return hit;
  }
  function arrive(hit, k) {
    const i = R.items.findIndex((q) => q.x === R.me[0] && q.y === R.me[1]);
    if (i >= 0) {
      const it = R.items[i], I = ITEM[it.k];
      if (it.k === 'note') { R.items.splice(i, 1); R.log = R.maze === 'summit' ? '무전기에서 낯익은 목소리가 들린다.' : '찢어진 기록을 찾았다.'; save(); lines(); sfx('page'); tell(`${R.maze}.n${R.f}`, () => { if (hit >= 0) meet(hit); }); return; }
      if (R.bag.length < bagMax()) { R.items.splice(i, 1); R.bag.push(it.k); MAP().fx('pick', it.x, it.y, it.k); bagUi(); R.log = `${jo(I.name, '을', '를')} 주웠다!`; sfx('pick'); } else R.log = `가방이 꽉 차서 ${jo(I.name, '을', '를')} 못 넣었다.`;
      glide = false;
    }
    const ev = TH.arrive(); if (ev) { glide = false; held = ''; next = ''; bagUi(); }
    if (hit >= 0) { glide = false; held = ''; pend = null; meet(hit); return; }
    if (ev === 'mimic') { const m = foeAt(...R.me); save(); lines(); setTimeout(() => { if (on() && !fighting && R && R.foes[m]) meet(m); }, 420); return; }
    if (pend) { const f = pend; pend = null; save(); panel(); f(); return; } if (R.ask) { save(); panel(); MAP().size(); return; }
    if (!R.open && R.me[0] === R.stairs[0] && R.me[1] === R.stairs[1] && TH.stairs() === 'stop') { glide = false; held = ''; next = ''; save(); lines(); return; }
    if (R.open && R.me[0] === R.stairs[0] && R.me[1] === R.stairs[1]) { glide = false; held = ''; R.ask = 'stairs'; save(); panel(); sfx('page'); return; }
    if (!R.log) R.log = nearTxt();
    save(); lines(); if (TH.due()) { held = ''; next = ''; glide = false; return; }   // 바람이 불 차례
    if (held) { next = ''; if (!early(held)) step(held); return; } if (next) { const q = next, r = roll; next = ''; glide = false; if (r && early(q)) { next = q; roll = true; } else { glide = r; step(q); } return; } lead = 0;
    if (glide) {   // 화면을 밀면 갈림길이나 무언가 보일 때까지 쭉 걸어요
      const [a, b] = D4[k], [x, y] = R.me, side = DIRS.filter(([p, q]) => (p !== -a || q !== -b) && !wall(x + p, y + q));
      const see = R.foes.some((e) => Math.hypot(e.x - x, e.y - y) < 4.3);
      if (side.length !== 1 || see) { glide = false; return; }
      if (TH.danger(x + side[0][0], y + side[0][1]) || R.things.some((t) => t.k === 'statue' && TH.near(t, 5))) { glide = false; return; }
      const nx = Object.keys(D4).find((q) => D4[q][0] === side[0][0] && D4[q][1] === side[0][1]); step(nx);
    }
  }
  // 가까운 야생이 누구인지 미리 알려 줘요 (피할지 싸울지 고르게)
  function nearTxt() {
    if (R.fog) return `포자 때문에 앞이 흐리다. (${R.fog}걸음)`;
    const d = dist(R.g, R.me[0], R.me[1], 3), e = R.foes.filter((q) => d[q.y][q.x] > 0).sort((p, q) => d[p.y][p.x] - d[q.y][q.x])[0];
    if (!e) return any(['', '', '', ...MAZES[R.maze].amb]);
    const m = M().monOf(e.id), g = M().gradeOf(m.g).name;
    return e.mid ? `파수꾼! ${nm(e.id, e.st)} (${g})` : e.boss ? `미로의 주인! ${nm(e.id, e.st)} (${g})` : `가까이에 ${nm(e.id, e.st)} (${g})${e.id in M().parse(owned()).mons ? '' : ' · 도감에 없음!'}`;
  }
  function use(i) {
    if (locked()) return; const k = R.bag[i]; if (!k) return;
    if (k === 'berry') { if (R.hp >= 0.999) { R.log = '체력이 가득해서 아직 안 먹어도 된다.'; lines(); return; } R.hp = Math.min(1, R.hp + HEAL.berry * (TH.has('bag') ? 1.5 : 1)); R.log = '열매를 먹었다. 체력이 돌아왔다!'; MAP().fx('heal', ...R.me); sfx('gauge'); }
    else { if (R.charge) { R.log = '이미 번개가 가득하다.'; lines(); return; } R.charge = true; R.log = '찌릿! 다음 배틀은 기술부터 쓸 수 있다.'; sfx('gauge'); }
    R.bag.splice(i, 1); save(); panel();
  }
  function rest() {
    if (locked()) return; if (!R.rests || R.hp >= 0.999) { R.log = R.rests ? '체력이 가득하다.' : '이 층에서는 더 쉴 수 없다.'; lines(); return; }
    R.rests--; R.hp = Math.min(1, R.hp + HEAL.rest); R.log = '잠깐 앉아서 숨을 돌렸다.'; lines();
    MAP().fx('heal', ...R.me); const from = spots(), hit = foes();
    walk(from, () => { save(); panel(); if (hit >= 0) meet(hit); });
  }

  // ============ 배틀 ============
  const floorOf = () => FLOORS[R.f - 1];
  function meet(i) {
    const e = R.foes[i]; if (!e || fighting) return;
    const me = hero(R.mon); if (!me) { lost(); return; }
    fighting = true; R.fight = i; save(); sfx('swap');
    const my = R; next = ''; MAP().flash();
    setTimeout(() => { if (R === my && fighting && on()) MAP().iris(false, e.x, e.y); }, reduce() ? 0 : 230);
    setTimeout(() => {
      if (R !== my || !fighting || !on()) return;
      const m = M().monOf(e.id), F = floorOf(), P = e.boss ? BOSS[R.boss.g] : e.mid ? MID : F, big = e.boss || e.mid, T = TH.battle(e);
      const box = $('arBattle'); $('dunFight').appendChild(box); bgm();
      const charge = R.charge; R.charge = false;
      AR().wild.start({ me, m, stage: e.st, pow: Math.max(20, Math.round(me.pow * P.mul)), iv: Math.round(P.iv * T.slow), hp: R.hp, gauge: charge ? 100 : T.half ? 50 : 0, bg: new URL((big && ARENA[R.maze]) || MAZES[R.maze].bg, location.href).href, boss: big ? 1 : 0, title: e.title, atk: T.atk, def: T.def, palx: T.palx, guard: T.guard, leaf: T.leaf, pals: R.pals.map((q) => ({ ...q })), hpx: e.boss ? BOSS_HP[0] + BOSS_HP[1] * R.pals.length : e.mid ? 1 + BOSS_HP[1] * R.pals.length : 1, hurt: BOSS_HURT * (e.mid ? 0.7 : 1) * T.def, place: MAZES[R.maze].name, saga: R.story && e.boss && R.maze === 'summit' ? (k, done) => tell('summit.' + k, () => done(ST().picked() || { sunlion: 's', firemonkey: 'm', droplet: 'f' }[R.mon] || 'c')) : null, onEnd: (r) => { if (R === my) after(i, r); } });
    }, reduce() ? 60 : 680);
  }
  function giveBack() { const box = $('arBattle'), sc = document.querySelector('.screen--arena'); if (box && sc && box.parentNode !== sc) sc.insertBefore(box, $('arTut')); bgm(); }
  function after(i, r) {
    fighting = false; giveBack(); const e = R.foes[i]; R.fight = -1; R.hp = r.hp;
    if (r.win) {
      R.foes.splice(i, 1);
      if (e.boss) { R.open = true; R.cleared = FLOORS.length; }
      TH.won(e); const guest = e.boss ? R.boss.guest : e.guest, id = guest ? pickMon(e.mid ? 'a' : 'r', R.maze, true) : e.id;   // 스토리 인물은 동료로 안 오고, 주인에게 잡혀 있던 희귀 몬스터가 와요
      R.log = `이겼다! ${jo(nm(id, 1), '이', '가')} 동료가 되고 싶어 한다.`; R.cand = { id, st: guest ? (e.mid ? 2 : 1) : e.st, boss: e.boss || 0, mid: e.mid || 0, guest: guest ? 1 : 0 }; R.ask = 'buddy';
    } else if (r.quit) flee(e);
    else { R.hp = 0; finish('down'); return; }
    save(); panel(); MAP().size(); MAP().iris(true, ...R.me); MAP().wake(); if (r.win && e.boss && tale(R.maze + '.clear')) tell(R.maze + '.clear', () => {}); else if (r.win && e.mid && e.guest && tale(R.maze + '.midwin', 1)) tell(R.maze + '.midwin', () => {});
  }
  function flee(e) { R.hp = Math.max(0.02, R.hp - RUN_COST); if (e) e.skip = 5; R.log = '간신히 도망쳤다! 야생은 잠깐 숨을 고르고 있다.'; }
  function lost() { R = null; save(); toast('같이 가던 몬스터가 이제 없어서 탐험을 마쳤어요'); draw(); }

  // ============ 끝내기 ============
  async function finish(how) { R.end = how; R.ask = ''; save(); draw(); }
  function down() {   // 다음 층으로: 어두워졌다가 층 이름이 뜨고 다시 밝아져요
    const my = R; busy = true; sfx('page');
    MAP().iris(false, ...R.me, () => {
      busy = false; if (R !== my) return;
      R.cleared = Math.max(R.cleared, R.f); R.hp = Math.min(1, R.hp + HEAL.stairs); floor(R.f + 1); save(); panel(); title();
    });
  }
  function title() {   // 층 이름
    const my = R, b = $('dunName'); if (!b) return; busy = true; b.textContent = ''; b.appendChild(el('small', '', MAZES[R.maze].name)); b.appendChild(el('b', '', R.f === FLOORS.length ? '마지막 층' : `${R.f}층`)); b.hidden = false; MAP().size(); MAP().fresh(); MAP().iris(false, ...R.me);
    setTimeout(() => { b.hidden = true; if (R !== my) { busy = false; return; } MAP().iris(true, ...R.me, () => { busy = false; if (R === my && on() && R.foes.some((e) => e.mid && e.guest) && tale(R.maze + '.mid', 1)) tell(R.maze + '.mid', () => {}); else if (R === my && on() && R.f === FLOORS.length && !R.open && tale(R.maze + '.boss')) tell(R.maze + '.boss', () => {}); }); MAP().wake(); if (!on()) busy = false; }, reduce() ? 500 : 950);
  }

  // ============ 화면 ============
  const on = () => !!document.querySelector('.screen--dungeon.active');
  let nav = null, pick = '', pickMz = 'mushroom', part = 1;
  const MODE = 'game2048.dunmode', mode = () => { try { return localStorage.getItem(MODE) || 'free'; } catch (e) { return 'free'; } };   // 끝낸 장에서 마지막에 고른 것
  const icon = (k) => el('i', 'dun-ic dun-ic--' + k);
  function draw() {
    const box = $('dunBox'); if (!box) return; box.textContent = '';
    document.documentElement.classList.toggle('dun-lock', on() && !!R && !R.end);
    document.querySelector('.screen--dungeon').classList.toggle('p2', (R ? partOf(R.maze) : part) === 2); $('dunTitle').textContent = R && !R.end ? MAZES[R.maze].name : part === 2 ? '몬스터 탐험대 2부' : '몬스터 탐험대';
    bgm(); if (!R) drawPrep(box); else if (R.end) drawEnd(box); else drawPlay(box);
  }
  function drawPrep(box) {
    const w = el('div', 'wrap'); box.appendChild(w); const st = M().parse(owned()), n = left();
    const tt = el('div', 'dun-tt'); tt.appendChild(el('small', '', part === 2 ? '몬스터 탐험대 2부' : '안개 섬')); tt.appendChild(el('b', '', part === 2 ? '일곱 빛깔의 왕' : '몬스터 탐험대')); w.appendChild(tt); if (part === 1) gate2(w);
    const how = el('div', 'dun-how'); [['걷기', '방향키나 화면을 밀어서 미로를 직접 걸어요'], ['배틀', '야생과 부딪치면 결투장과 같은 타일 배틀!'], ['동료', '이기면 동료가 돼요. 세 마리까지 같이 다니며 싸우고, 나갈 때 한 마리를 내 몬스터로!']].forEach(([a, b]) => { const p = el('p'); p.appendChild(el('b', '', a)); p.appendChild(document.createTextNode(b)); how.appendChild(p); }); if (!mark(owned()).rid || mark(owned()).rid === '0') w.appendChild(how);   // 한 번 다녀오면 설명은 접어요
    w.appendChild(storyCard());
    const mz = MAZES[pickMz], h0 = el('h3', 'dun-h', '어디로 갈까요?'), ms = el('div', 'dun-mzs'); w.appendChild(h0); w.appendChild(ms);
    const shut = (k, t) => { const c = el('div', 'dun-mz dun-mz--no'), ct = el('div'); ct.appendChild(el('b', '', `${k}장 · ???`)); ct.appendChild(el('small', '', t)); c.appendChild(ct); ms.appendChild(c); };
    PARTS[part].forEach((k) => {
      if (part === 2 && !ST().open(k)) { shut(ST().TEXT[k].no, `${ST().TEXT[k].no - 1}장을 끝내면 열려요`); return; }   // 2부는 차례대로만
      const q = MAZES[k], c = el('button', 'dun-mz' + (k === pickMz ? ' on' : '')); c.type = 'button'; c.setAttribute('aria-pressed', k === pickMz); c.style.backgroundImage = `url(${q.bg})`;
      const ct = el('div'), nb = el('b'); q.t.forEach((t) => nb.appendChild(typeIc(t))); nb.appendChild(document.createTextNode(part === 2 ? `${ST().TEXT[k].no}장 · ${q.name}` : q.name)); ct.appendChild(nb); ct.appendChild(el('small', '', q.say)); c.appendChild(ct);
      c.addEventListener('click', () => { if (k === pickMz) return; pickMz = k; sfx('click'); const y = window.scrollY; draw(); window.scrollTo(0, y); }); ms.appendChild(c);
    }); if (part === 2) for (let k = 5 + PARTS[2].length; k <= LAST2; k++) shut(k, '아직 갈 수 없는 곳이에요');
    // 스토리로 할지 자유롭게 할지: 그 장을 끝내면 고를 수 있어요 (끝내기 전엔 스토리, 아직 안 열린 장은 자유)
    const S = ST(), T = S.TEXT[pickMz], can = S.open(pickMz), done = S.seen(pickMz + '.clear'), story = can && (!done || mode() === 'story'), md = el('div', 'dun-md');
    [['story', '스토리', can ? `${T.no}장 「${T.name}」` + (done ? ' 다시 하기' : '') : `${T.no - 1}장을 끝내면 열려요`, can], ['free', '자유 탐험', can && !done ? `${T.no}장을 끝내면 열려요` : '5층 주인이 매번 달라요', !can || done]].forEach(([k, a, b, yes]) => {
      const q = btn((k === 'story') === story ? 'on' : '', a, b, () => { if ((k === 'story') === story) return; try { localStorage.setItem(MODE, k); } catch (e) { /* 무시 */ } sfx('click'); const y = window.scrollY; draw(); window.scrollTo(0, y); }); q.disabled = !yes; q.setAttribute('aria-pressed', (k === 'story') === story); md.appendChild(q);
    }); w.appendChild(md);
    const od = el('p', 'dun-odds'); od.appendChild(el('span', '', '1~2층 일반')); od.appendChild(el('span', '', '3~4층 고급')); od.appendChild(el('span', 'hot', story ? '5층 주인 스토리 보스' : `5층 주인 희귀 ${BOSS_W.r}% · 영웅 ${BOSS_W.h}% · 전설 ${BOSS_W.l}%`)); w.appendChild(od);
    w.appendChild(el('p', 'dun-left' + (n ? '' : ' none'), n ? '오늘 한 마리를 데려올 수 있어요. 매일 오전 6시에 다시 채워져요' : '오늘은 이미 데려왔어요. 오전 6시가 지나면 또 데려올 수 있고, 그 전에는 미로 안에서만 같이 싸워요'));
    if (!heroes().includes(pick)) pick = heroes().includes(st.comp) ? st.comp : START[0];
    const h = el('h3', 'dun-h', '누구와 갈까요?'); h.appendChild(el('small', '', `${part === 2 ? '넷 다 같은 세기로' : '셋 다 2단으로'} 누구나 함께 갈 수 있어요. 없는 몬스터로 가면 경험치는 대표 몬스터가 받아요`)); w.appendChild(h);
    const gr = el('div', 'dun-gr'), go = el('div', 'dun-go');
    const good = (t) => { const v = mz.t.map((q) => AR().mult(t, q)); return Math.max(...v) > 1 && Math.min(...mz.t.map((q) => 1 / AR().mult(q, t))) >= 1 ? 1 : 0; };
    if (part === 2) gr.classList.add('four'); heroes().forEach((id) => {
      const s2 = id === BOY ? 1 : 2, m = M().monOf(id), t = AR().typeOf(id), b = el('button', 'dun-c' + (id === pick ? ' on' : '')); b.type = 'button'; b.appendChild(M().sprite(m, s2, part === 2 ? (id === BOY ? 0.95 : 0.62) : 0.72, 'idle'));
      const ti = typeIc(t); ti.className = 'dun-c__t'; b.appendChild(ti); if (good(t)) b.appendChild(el('i', 'dun-c__up', '유리'));
      b.appendChild(el('span', '', nm(id, s2))); b.appendChild(el('small', '', id === BOY ? AR().TYPES[t].name : `2단 · ${AR().TYPES[t].name}`)); b.addEventListener('click', () => { pick = id; gr.querySelectorAll('.on').forEach((q) => q.classList.remove('on')); b.classList.add('on'); label(); sfx('click'); }); gr.appendChild(b);
    });
    w.appendChild(gr);
    const g = btn('btn dun-start', '', '', () => { if (g.disabled) return; g.disabled = true; const go2 = () => begin(pick, pickMz, story), id = pickMz + '.intro'; if (story && (done || S.fresh(id))) tell(id, go2); else go2(); });
    const label = () => { g.firstChild.textContent = `${jo(nm(pick, pick === BOY ? 1 : 2), '과', '와')} 탐험 떠나기`; }; label(); go.appendChild(g); w.appendChild(go);
  }
  // 1부 화면의 2부 입구 (1부를 다 깨면 열려요)
  function gate2(w) {
    if (!window.DUN2_OPEN || !window.DUN2_OPEN()) return; const ok = ST().seen('rainbow.clear'), b = el('button', 'dun-g2' + (ok ? '' : ' off')); b.type = 'button'; b.disabled = !ok;
    b.appendChild(el('small', '', '몬스터 탐험대 2부')); b.appendChild(el('b', '', ok ? '일곱 빛깔의 왕' : '???')); b.appendChild(el('span', '', ok ? '하늘 위로 올라가기' : '4장을 끝내면 열려요')); b.addEventListener('click', () => { sfx('page'); nav('dungeon2'); }); w.appendChild(b);
  }
  // 스토리: 본 장면은 다시 볼 수 있어요
  function storyCard() {
    const S = ST(), c = el('div', 'dun-sc'), chip = (t, id) => { const ok = S.seen(id), b = el('button', '', ok ? t : '???'); b.type = 'button'; b.disabled = !ok; b.addEventListener('click', () => { sfx('page'); tell(id, () => {}); }); return b; };
    const h = el('div', 'dun-sc__h'); h.appendChild(el('b', '', '스토리')); if (part === 1) h.appendChild(chip('오프닝', 'open')); c.appendChild(h);
    for (const k of S.ORDER.filter((q) => S.PART(q) === part)) {   // 끝낸 장은 접고, 지금 장만 펼쳐요. 안 열린 장은 다음 것 하나만 살짝
      const q = S.TEXT[k], end = S.seen(k + '.clear'); if (!S.open(k)) { const t = el('p', 'off'); t.appendChild(el('b', '', `${q.no}장 「???」`)); t.appendChild(el('small', '', `${q.no - 1}장을 끝내면 열려요`)); c.appendChild(t); break; }
      const got = [1, 2, 3, 4].filter((n) => S.seen(`${k}.n${n}`)).length, d = el('details'), t = el('summary'); d.open = !end; t.appendChild(el('b', '', `${q.no}장 「${q.name}」`)); t.appendChild(el('small', '', `${end ? '완료' : MAZES[k].name} · 기록 ${got}/4`)); d.appendChild(t);
      const r = el('div', 'dun-sc__r'); [['시작', 'intro'], ['기록 1', 'n1'], ['기록 2', 'n2'], ['기록 3', 'n3'], ['기록 4', 'n4'], ['주인', 'boss'], ['결말', 'clear']].forEach(([a, b]) => r.appendChild(chip(a, `${k}.${b}`))); d.appendChild(r); c.appendChild(d);
    }
    return c;
  }
  function drawPlay(box) {
    const p = el('div', 'dun-play'), mp = el('div', 'dun-map'), cv = el('canvas'); cv.id = 'dunMap'; mp.appendChild(cv); const nb = el('div', 'dun-name'); nb.id = 'dunName'; nb.hidden = true;
    const mi = el('canvas', 'dun-mini'); mi.id = 'dunMini'; mp.appendChild(mi); const fl = el('div', 'dun-fl'); fl.id = 'dunFl'; mp.appendChild(fl); mp.appendChild(nb); const gq = el('div', 'dun-q'); gq.id = 'dunQ'; mp.appendChild(gq); const bo = el('div', 'dun-bo'); bo.id = 'dunBoons'; mp.appendChild(bo);
    const qt = btn('dun-qt', '포기', '', () => { if (locked()) return; held = ''; next = ''; glide = false; R.ask = 'quit'; save(); panel(); MAP().size(); sfx('click'); }); qt.setAttribute('aria-label', '탐험 포기'); qt.addEventListener('pointerdown', (e) => e.stopPropagation()); mp.appendChild(qt);
    const ui = el('div', 'dun-ui'); ui.id = 'dunUi'; p.appendChild(mp); p.appendChild(ui); box.appendChild(p); swipe(mp); panel(); moving = false; next = '';
    MAP().attach({ cv, mini: mi, R: () => R, typeOf: (id) => AR().typeOf(id), last: FLOORS.length, spike: (t) => TH.spike(t), heat: (h) => TH.heat(h), wind: () => TH.wind(), night: () => TH.night(), eye: () => TH.eye(), on: () => on() && !(fighting && AR().wild.on()) && !document.hidden });
    if (R.fight >= 0) { const e = R.foes[R.fight]; R.fight = -1; flee(e); save(); panel(); }   // 배틀 도중 앱이 꺼졌으면 도망친 걸로
  }
  // 체력 막대·숫자만 바로 고쳐요 (걷는 중에 다치거나 나을 때). 줄면 붉게, 늘면 초록으로 번쩍
  function hpUi() {
    const b = $('dunHp'), n = $('dunHpn'); if (!b || !n || !R) return; const bx = b.parentNode, was = +bx.dataset.hp, d = R.hp - was; bx.dataset.hp = R.hp;
    b.firstChild.style.width = R.hp * 100 + '%'; b.className = 'dun-bar' + (R.hp < 0.25 ? ' lo' : R.hp < 0.5 ? ' mid' : ''); n.textContent = `${Math.max(1, Math.round(R.hp * 100))}%`;
    if (Math.abs(d) < 0.005) return; bx.classList.remove('dun-dn', 'dun-up'); void bx.offsetWidth; bx.classList.add(d < 0 ? 'dun-dn' : 'dun-up'); const p = el('em', 'dun-hpd', `${d < 0 ? '-' : '+'}${Math.round(Math.abs(d) * 100)}%`); bx.appendChild(p); setTimeout(() => p.remove(), 900);
  }
  function lines() { hpUi(); const l = $('dunLog'); if (l) l.textContent = R.log || '\u00a0'; const f = $('dunFl'); if (f) f.textContent = `${R.f}층 / ${FLOORS.length}층 · 코인 ${R.coin}${R.key ? ' · 열쇠' : ''}`; const q = $('dunQ'); if (q) { const t = TH.goal(); q.hidden = !t; q.textContent = ''; q.appendChild(el('small', '', '목표')); q.appendChild(document.createTextNode(t)); q.classList.toggle('done', !!R.open); } const bo = $('dunBoons'); if (bo && bo.childNodes.length !== R.boons.length) { bo.textContent = ''; R.boons.forEach((k) => bo.appendChild(boonIc(k))); } MAP().fit(); }
  const boonIc = (k) => { const i = TH.BOON.findIndex((b) => b.k === k), e = el('i', 'dun-bi'); e.style.backgroundPosition = `${i % 4 * 100 / 3}% ${(i / 4 | 0) * 50}%`; e.title = TH.BOON[i].t; return e; };
  const typeIc = (t) => { const i = el('img'); i.src = `./images/arena/type-${t}.webp`; i.alt = AR().TYPES[t].name; return i; };
  function stageBox(tall) { const s = el('div', 'dun-st' + (tall ? ' dun-st--tall' : '')); s.style.backgroundImage = `url(${MAZES[R.maze].bg})`; return s; }
  const mon = (id, st, act, k, z) => { const d = el('div', 'dun-mon ' + (k || '')); d.appendChild(M().sprite(M().monOf(id), st, z || 1.15, act || 'idle')); return d; };
  function panel() {
    const ui = $('dunUi'); if (!ui || !R) return; ui.textContent = ''; const f = hero(R.mon); if (!f) { lost(); return; }
    if (R.ask === 'buddy') { askBuddy(ui, f); return; }
    const s = stageBox(), bx = el('div', 'dun-bx');
    const h = el('b'); h.appendChild(typeIc(f.type)); h.appendChild(document.createTextNode(f.name)); bx.appendChild(h);
    const bar = el('div', 'dun-bar'), i = el('i'); bar.id = 'dunHp'; i.style.width = R.hp * 100 + '%'; bar.appendChild(i); bx.appendChild(bar);
    const row = (a, b) => { const q = el('p'); q.appendChild(el('span', '', a)); q.appendChild(el('span', '', b)); bx.appendChild(q); return q; };
    row('체력', '').lastChild.id = 'dunHpn'; bx.dataset.hp = R.hp; const bd = row('동료', R.pals.length ? `${R.pals.length}마리` : '아직 없음'); if (R.pals.length) bd.classList.add('has'); if (R.charge) row('번개', '가득!').classList.add('has');
    s.appendChild(bx); if (R.ask === 'shop') { const v = el('div', 'dun-sf'); v.id = 'dunSf'; s.appendChild(v); } else { R.pals.forEach((q, i) => s.appendChild(mon(q.id, q.st, 'idle', 'dun-mon--bd dun-mon--b' + i, 0.6))); s.appendChild(mon(R.mon, f.stage, 'idle', '', R.mon === BOY ? 1.8 : 0)); } ui.appendChild(s);
    const lg = el('p', 'dun-log'); lg.id = 'dunLog'; lg.setAttribute('aria-live', 'polite'); ui.appendChild(lg); lines();
    if (R.ask === 'stairs') { askStairs(ui); return; } if (R.ask === 'quit') { askQuit(ui); return; } if (R.ask === 'home') { askHome(ui); return; } if (R.ask === 'boon') { askBoon(ui); return; } if (R.ask === 'shop') { askShop(ui); return; }
    const c = el('div', 'dun-ct'), dp = el('div', 'dun-dp');
    [['u', '위로'], ['r', '오른쪽으로'], ['d', '아래로'], ['l', '왼쪽으로']].forEach(([k, t]) => { const b = el('button', 'dun-k dun-k--' + k); b.type = 'button'; b.setAttribute('aria-label', t); b.addEventListener('click', (e) => { if (!e.detail) step(k); }); dp.appendChild(b); }); pad(dp);
    const rt = el('div', 'dun-rt'); rt.appendChild(btn('dun-b', '쉬기', `체력 조금 회복 · ${R.rests}번 남음`, rest));
    rt.appendChild(el('small', 'dun-bagt', '가방 (눌러서 쓰기)')); const bg = el('div', 'dun-bag'); bg.id = 'dunBag'; rt.appendChild(bg); c.appendChild(dp); c.appendChild(rt); ui.appendChild(c); bagUi();
  }
  function bagUi() {
    const bg = $('dunBag'); if (!bg) return; bg.textContent = '';
    for (let k = 0; k < bagMax(); k++) { const it = R.bag[k], b = el('button', 'dun-s'); b.type = 'button'; b.disabled = !it; if (it) { b.appendChild(icon(it)); b.setAttribute('aria-label', `${ITEM[it].name}: ${ITEM[it].use}`); b.addEventListener('click', () => use(k)); } bg.appendChild(b); }
  }
  // 강화 셋 중 하나
  function askBoon(ui) {
    $('dunLog').textContent = '강화를 하나 골라요. 이번 탐험 동안 이어져요.'; const c = el('div', 'dun-bl');
    (R.offer || []).forEach((i) => { const b = TH.BOON[i], x = el('button', 'dun-bc'); x.type = 'button'; x.appendChild(boonIc(b.k)); const t = el('div'); t.appendChild(el('b', '', b.t)); t.appendChild(el('small', '', b.s)); x.appendChild(t); x.addEventListener('click', () => { if (R.ask !== 'boon') return; const n = TH.take(i); save(); if (n === 'down') down(); else { panel(); MAP().size(); } }); c.appendChild(x); });
    ui.appendChild(c); if (!(R.offer || []).length) { R.ask = ''; if (R.next === 'down') down(); else panel(); }
  }
  // 떠돌이 상인
  const WARE = { berry: ['회복 열매', '체력 30% 회복'], bolt: ['번개병', '다음 배틀 기술 가득'], full: ['응급 치료', '체력을 모두 회복'], boon: ['강화 두루마리', '강화 셋 중 하나'] };
  let shopF = 0;   // 상인 표정 face-shop.webp: 0 여유 1 웃음 2 노려봄(살 돈이 없음) 3 못마땅
  function askShop(ui) {
    const t = R.things.find((q) => q.k === 'shop' && TH.near(q, 1)); if (!t) { R.ask = ''; panel(); return; } $('dunLog').textContent = R.say || '“살아서 여기까지 왔나. 물건은 있다. 외상은 없다.”'; R.say = ''; const c = el('div', 'dun-sh');
    t.s.forEach((s, i) => { const w = WARE[s.k], b = btn('dun-b' + (s.k === 'boon' ? ' hot' : ''), w[0], w[1], () => { const no = TH.buy(t, i); shopF = no ? 3 : 1; R.say = no || (R.ask === 'shop' ? '“좋은 거래였다.”' : ''); save(); panel(); MAP().size(); }); b.appendChild(el('em', '', s.x ? '팔림' : `코인 ${s.c}`)); b.disabled = !!s.x || R.coin < s.c; c.appendChild(b); });
    $('dunSf').style.backgroundPositionX = (shopF || (t.s.some((q) => !q.x && R.coin >= q.c) ? 0 : 2)) / 3 * 100 + '%'; ui.appendChild(c); const d = el('div', 'dun-ask'); d.appendChild(btn('dun-b', `나가기 (코인 ${R.coin})`, '', () => { R.ask = ''; shopF = 0; R.log = '상인이 등불을 낮춘다.'; save(); panel(); MAP().size(); })); d.style.display = 'grid'; ui.appendChild(d);
  }
  function askStairs(ui) {
    const c = el('div', 'dun-ask'), last = R.f === FLOORS.length, r = el('div', 'dun-2'); $('dunLog').textContent = last ? '밖으로 나가는 빛이 보인다!' : up() ? '위로 올라가는 사다리다.' : '아래로 내려가는 계단이다.';
    if (last) r.appendChild(btn('dun-b hot', '미로 나가기', '얻은 것 모두 챙기기', leave));
    else {
      r.appendChild(btn('dun-b hot', `${R.f + 1}층으로 ${up() ? '올라가기' : '내려가기'}`, R.f + 1 === FLOORS.length ? '미로의 주인이 기다려요' : '체력이 조금 회복돼요', () => { TH.offer('down'); save(); panel(); MAP().size(); sfx('page'); }));
      r.appendChild(btn('dun-b', '여기서 돌아가기', R.pals.length && left() ? '동료 한 마리와 집으로' : '얻은 경험치 챙기기', leave));
    }
    c.appendChild(r); if (!last) c.appendChild(btn('dun-tx', '이 층을 더 둘러볼래요', '', () => { R.ask = ''; R.log = `${up() ? '사다리는' : '계단은'} 여기 있으니 다시 오면 된다.`; save(); panel(); }));
    c.appendChild(el('p', '', last ? '수고했어요!' : '쓰러지면 동료를 모두 놓치고 경험치는 절반만 받아요.')); ui.appendChild(c);
  }
  // 탐험 포기: 쓰러졌을 때와 같아요 (동료는 놓치고 경험치는 절반)
  function askQuit(ui) {
    const back = () => { R.ask = ''; save(); panel(); MAP().size(); }, c = el('div', 'dun-ask'), r = el('div', 'dun-2'), n = R.cleared * XP_FLOOR; $('dunLog').textContent = '탐험을 포기할까요?';
    r.appendChild(btn('dun-b hot', '계속 탐험하기', '', back)); r.appendChild(btn('dun-b', '포기하고 나가기', '', () => finish('quit'))); c.appendChild(r);
    c.appendChild(el('p', '', `${R.pals.length ? '동료를 모두 놓치고, ' : ''}${n ? '지나온 층 경험치는 절반만 받아요.' : '아직 끝낸 층이 없어서 경험치는 없어요.'} ${up() ? '사다리' : '계단'}에서 돌아가면 전부 챙길 수 있어요.`)); ui.appendChild(c);
  }
  // 몬스터 카드 (누를 수 있으면 fn)
  function card(id, st, note, cls, fn) {
    const q = M().monOf(id), c = el(fn ? 'button' : 'div', 'dun-p mg-' + q.g + ' ' + (cls || '')); if (fn) { c.type = 'button'; c.addEventListener('click', fn); }
    c.appendChild(M().gradeBar(q)); const p = el('div', 'dun-p__m'); p.appendChild(M().sprite(q, st, /sm/.test(cls) ? 0.68 : 1, 'idle')); p.appendChild(typeIc(AR().typeOf(id))); c.appendChild(p); c.appendChild(el('b', '', nm(id, st))); if (note) c.appendChild(el('small', /없음!|새/.test(note) ? 'new' : '', note)); return c;
  }
  // 이긴 몬스터가 같이 가고 싶어 할 때. 자리가 없으면 보낼 동료를 골라요 (5층 주인을 이긴 뒤에는 나가기만 하면 되니 자리와 상관없이)
  function askBuddy(ui) {
    const e = R.cand, st = M().parse(owned()), n = left(), full = R.pals.length >= PALS && !e.boss, r = el('div', 'dun-2 dun-ps'), c = el('div', 'dun-ask'), q = el('div', 'dun-2');
    const done = (k) => {   // k = 들어갈 자리, -1 이면 헤어져요
      const out = k >= 0 && R.pals[k]; if (k >= 0) { R.pals[k] = { id: e.id, st: e.st }; if (!R.tail[k]) R.tail[k] = [...(R.tail[k - 1] || R.me)]; sfx('hatch'); }
      R.log = k < 0 ? '손을 흔들며 헤어졌다.' : `${jo(nm(e.id, e.st), '이', '가')} ${out ? `${jo(nm(out.id, out.st), '과', '와')} 자리를 바꿨다.` : '파티에 들어왔다!'}`; R.ask = ''; R.cand = null; if (e.boss) R.log += ' 빛나는 출구가 열렸다!'; if (e.mid) R.log += up() ? ' 올라가는 길이 열렸다!' : ' 계단이 열렸다!';
      save(); panel(); MAP().size(); if (e.boss && R.me[0] === R.stairs[0] && R.me[1] === R.stairs[1]) { R.ask = 'stairs'; panel(); }
    };
    const has = (id) => (id in st.mons ? '도감에 있음' : '도감에 없음!');
    ui.appendChild(el('p', 'dun-log dun-log--big', full ? '이겼다! 파티가 꽉 찼어요. 누구와 바꿀까요?' : `${e.guest ? '붙잡혀 있던 ' : '이겼다! '}${jo(nm(e.id, e.st), '이', '가')} 동료가 되고 싶어 해요`));
    if (full) { R.pals.forEach((p, i) => r.appendChild(card(p.id, p.st, '눌러서 교체', 'sm', () => done(i)))); r.appendChild(card(e.id, e.st, '새 동료', 'sm on')); q.appendChild(btn('dun-b hot', '바꾸지 않고 가기', '지금 파티 그대로', () => done(-1))); }
    else { r.appendChild(card(e.id, e.st, has(e.id), 'on')); q.appendChild(btn('dun-b hot', '같이 가기', e.boss ? '집에 데려갈지는 나갈 때 골라요' : `배틀에서 도와줘요 · 파티 ${R.pals.length + 2}마리`, () => done(R.pals.length))); q.appendChild(btn('dun-b', '보내 주기', '', () => done(-1))); }
    ui.appendChild(r); c.appendChild(q); c.appendChild(el('p', '', n ? '미로를 나갈 때 한 마리를 골라 내 몬스터로 데려가요.' : '오늘은 이미 데려와서 집에는 못 가지만, 미로에서는 같이 싸워요.')); ui.appendChild(c);
  }
  // 미로를 나갈 때: 데려갈 한 마리 고르기
  function leave() { if (R.pals.length && left()) { const st = M().parse(owned()), v = (q) => 'narhl'.indexOf(M().monOf(q.id).g) * 2 + (q.id in st.mons ? 0 : 1); R.take = R.pals.reduce((a, q, i) => (v(q) > v(R.pals[a]) ? i : a), 0); R.ask = 'home'; save(); panel(); MAP().size(); return; } go(); }
  function go() { R.cleared = Math.max(R.cleared, R.f); finish('home'); }
  function askHome(ui) {
    const st = M().parse(owned()), r = el('div', 'dun-2 dun-ps'), c = el('div', 'dun-ask'), q = el('div', 'dun-2'), t = R.pals[R.take] || R.pals[0]; $('dunLog').textContent = '누구를 집으로 데려갈까요?';
    R.pals.forEach((p, i) => r.appendChild(card(p.id, p.st, p.id in st.mons ? '있음 · 조각 1개' : '도감에 없음!', 'sm' + (p === t ? ' on' : ''), () => { R.take = i; save(); panel(); MAP().size(); sfx('click'); }))); ui.appendChild(r);
    q.appendChild(btn('dun-b hot', `${jo(nm(t.id, 1), '과', '와')} 나가기`, '오늘의 한 마리', () => { R.buddy = t.id; go(); })); q.appendChild(btn('dun-b', '혼자 나가기', '오늘 몫을 아껴 둬요', () => { R.buddy = ''; go(); })); c.appendChild(q);
    c.appendChild(btn('dun-tx', '아직 안 나갈래요', '', () => { R.ask = ''; R.log = '조금 더 둘러보자.'; save(); panel(); MAP().size(); })); c.appendChild(el('p', '', '집에 오면 1단부터 키워요. 나머지 동료와는 여기서 헤어져요.')); ui.appendChild(c);
  }
  async function drawEnd(box) {
    const my = R, w = el('div', 'wrap dun-end'), win = R.end === 'home'; box.appendChild(w);
    w.appendChild(el('h2', '', win ? (R.cleared >= FLOORS.length ? '미로를 끝까지 탐험했어요!' : '무사히 돌아왔어요!') : R.end === 'quit' ? '탐험을 포기했어요' : '쓰러지고 말았어요…'));
    const s = stageBox(true); w.appendChild(s); const f = hero(R.mon); if (f) s.appendChild(mon(R.mon, f.stage, win ? 'happy' : 'sleep', R.buddy && win ? 'dun-mon--l' : 'dun-mon--c', R.mon === BOY ? 1.8 : 0));
    if (win && R.buddy) s.appendChild(mon(R.buddy, 1, 'happy', 'dun-mon--r')); const bye = R.pals.filter((q) => q.id !== R.buddy);
    const inf = el('div', 'dun-res'); inf.textContent = '저장하는 중…'; w.appendChild(inf); busy = true; let out;
    try { out = await claim(my); } catch (e) { busy = false; if (R !== my) return; inf.textContent = e && e.user ? e.message : '저장하지 못했어요. 인터넷 연결을 확인해 주세요.'; w.appendChild(btn('btn', '다시 저장하기', '', draw)); return; }
    busy = false; if (R !== my) return; R = null; save(); inf.textContent = '';
    const row = (a, b, c) => { const p = el('p', c || ''); p.appendChild(el('span', '', a)); p.appendChild(el('b', '', b)); inf.appendChild(p); };
    (out.prize || []).forEach((q) => { row(q.has ? '스토리 완료 선물' : '스토리 완료! 새 몬스터', q.has ? '전설 조각 1개' : `${nm(q.id, 1)} (전설)`, 'new'); s.appendChild(mon(q.id, 1, 'happy', my.buddy ? 'dun-mon--p' : 'dun-mon--r')); sfx('win'); });
    if (out.buddy) { const g = M().gradeOf(out.buddy.g).name; row(out.buddy.has ? '이미 있는 친구' : '새 몬스터', out.buddy.has ? `${g} 조각 1개` : `${nm(out.buddy.id, 1)} (${g})`, 'new'); sfx('win'); }
    else if (my.pals.length && !win) row('동료', `${my.pals.length}마리는 ${MAZES[my.maze].bye} 돌아갔어요`);
    else if (out.full) row('동료', '오늘은 이미 데려왔어요');
    if (win && bye.length) row('헤어진 동료', bye.map((q) => nm(q.id, q.st)).join(', '), 'by');
    if (out.to) row(`${nm(out.to, out.st)} 경험치`, `+${nf(out.xp)}`); if (out.to && !out.xp && my.cleared) inf.appendChild(el('small', '', '오늘 탐험 경험치를 다 받았어요. 오전 6시에 다시 채워져요.'));
    row('걸음', `${nf(my.steps)}걸음 · ${Math.min(my.f, FLOORS.length)}층까지`); if (out.again) inf.appendChild(el('small', '', '이 탐험은 이미 저장돼 있어요.'));
    row('오늘 데려오기', left() ? '한 마리 남음' : '완료 · 오전 6시에 다시');
    w.appendChild(btn('btn', '또 탐험하기', '', () => { draw(); window.scrollTo(0, 0); })); if (out.buddy) w.appendChild(btn('btn btn--sub', '내 몬스터 보러 가기', '', () => nav('mon')));
    if (out.evo) M().evolve([out.evo]);
  }
  // 밀기 읽기: 손가락을 떼지 않아도 n 만큼 곧게 밀 때마다 방향을 알려 줘요
  const flick = (n, ratio) => { let x0 = 0, y0 = 0; return { at: (e) => { x0 = e.clientX; y0 = e.clientY; }, move: (e) => {
    const x = e.clientX - x0, y = e.clientY - y0, X = Math.abs(x), Y = Math.abs(y); if (Math.max(X, Y) < n) return ''; x0 = e.clientX; y0 = e.clientY; return X > Y * ratio ? (x > 0 ? 'r' : 'l') : Y > X * ratio ? (y > 0 ? 'd' : 'u') : ''; } }; };
  // 십자 버튼: 전체가 조이스틱 한 개. 누른 자리에서 가장 가까운 방향으로 걷고, 댄 채로 밀면 방향이 바뀌어요
  let padId = null, padOff = () => {};
  function pad(dp) {
    padOff(); let cur = '', zone = ''; const f = flick(20, 2);
    const show = () => { dp.dataset.on = cur; };
    const where = (e) => {   // 가운데는 비워 두고, 대각선 근처에서는 지금 방향을 지켜요
      const r = dp.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; if (Math.hypot(x, y) < 14) return zone;
      const side = /[lr]/.test(zone) ? 1.2 : /[ud]/.test(zone) ? 1 / 1.2 : 1; return Math.abs(x) * side > Math.abs(y) ? (x > 0 ? 'r' : 'l') : y > 0 ? 'd' : 'u';
    };
    const go = (k) => { if (!k || k === cur) return; cur = k; show(); glide = false; held = k; step(k); };
    const off = () => { padId = null; if (held === cur) held = ''; cur = zone = ''; show(); };
    dp.addEventListener('pointerdown', (e) => { if (padId !== null && dp.isConnected && cur) return; e.preventDefault(); padId = e.pointerId; padOff = off; try { dp.setPointerCapture(padId); } catch (x) { /* 무시 */ } cur = zone = ''; f.at(e); go(zone = where(e)); });
    dp.addEventListener('pointermove', (e) => { if (e.pointerId !== padId) return; const z = where(e), k = f.move(e); if (z !== zone) { zone = z; f.at(e); go(z); } else go(k); });
    dp.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  ['pointerup', 'pointercancel'].forEach((n) => document.addEventListener(n, (e) => { if (e.pointerId === padId) padOff(); }));
  // 지도를 밀면 그쪽으로 쭉. 떼지 않고 다른 쪽으로 밀면 이어서 꺾어요
  function swipe(box) {
    let id = null; const f = flick(22, 1);
    box.addEventListener('pointerdown', (e) => { if (id !== null && e.isPrimary === false) return; id = e.pointerId; f.at(e); glide = false; next = ''; });
    box.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const k = f.move(e); if (!k || (moving && glide && k === R.dir)) return; if (moving) { next = k; roll = true; return; } if (locked()) return; glide = true; step(k); });
    ['pointerup', 'pointercancel'].forEach((n) => box.addEventListener(n, (e) => { if (e.pointerId === id) id = null; }));
  }
  document.addEventListener('keydown', (e) => { const k = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r' }[e.key]; if (!k || !on() || !R || R.end || fighting || ST().on()) return; e.preventDefault(); if (e.repeat) return; glide = false; held = k; step(k); });
  document.addEventListener('keyup', (e) => { const k = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r' }[e.key]; if (!k || k === held) held = ''; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) MAP().wake(); });
  // 아이폰은 꾹 누르면 user-select·touch-callout 을 꺼도 글자 돋보기를 띄워요(iOS 15부터의 사파리 버그). 손가락이 닿을 때 막아야 안 떠요.
  // 걷기는 pointer 로 받아서 그대로 되고, 키패드 밖의 버튼(쉬기·가방·포기)은 누르기가 막히지 않게 빼요
  document.addEventListener('touchstart', (e) => { const t = e.target; if (!e.cancelable || !t.closest || !document.documentElement.classList.contains('dun-lock') || !t.closest('.dun-play')) return; if (t.closest('.dun-dp') || !t.closest('button, a, input')) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchmove', (e) => { if (document.documentElement.classList.contains('dun-lock') && e.cancelable) e.preventDefault(); }, { passive: false });
  window.addEventListener('resize', () => { if (on() && R && !R.end) MAP().size(); });
  window.addEventListener('blur', () => { padOff(); held = ''; });
  window.addEventListener('screenchange', (e) => {
    if (/^dungeon2?$/.test(e.detail)) return; held = ''; next = ''; glide = false; ST().stop(); if (moving) { MAP().stop(); moving = false; } document.documentElement.classList.remove('dun-lock');
    if (fighting) { fighting = false; AR().wild.stop(); giveBack(); }   // R.fight 가 남아 있어서 다시 오면 도망친 걸로 해요
  });
  let waitT = 0;
  function open(o) { nav = o.go; if (busy || fighting) return; const p2 = o.part === 2 ? 2 : 1; if (p2 !== part) { ST().stop(); part = p2; pickMz = part === 2 && PARTS[2].filter((k) => ST().open(k)).pop() || PICK[part]; pick = ''; }
    clearTimeout(waitT); R = load();
    // 앱을 막 켜서 내 몬스터를 아직 못 불러왔으면 기다려요 (이때 '몬스터가 없다'고 보고 탐험을 지우면 안 돼요)
    if (R && !START.includes(R.mon) && R.mon !== BOY && !Object.keys(M().parse(owned()).mons).length) { R = null; $('dunBox').textContent = ''; $('dunBox').appendChild(el('p', 'dun-none', '탐험하던 곳을 찾는 중…')); waitT = setTimeout(() => { if (on()) open(o); }, 500); return; }
    if (R && !R.end && !hero(R.mon)) { lost(); return; } draw(); if (!R && part === 1 && ST().fresh('open')) setTimeout(() => { if (on() && !R && !ST().on()) tell('open', draw); }, 0); }

  window.AppDungeon = { open, song, at: () => (part === 2 ? 'dungeon2' : 'dungeon'), fighting: () => fighting, _debug: { R: () => R, set: (r) => { R = r; save(); draw(); }, begin, floor, carve, dist, step, meet, claim, mark, FLOORS, BOSS, BOSS_W, dayNo } };
})();
