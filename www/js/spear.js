// 창 던지기 (1/2, 사용자 "창던지기 게임어때 … 서로 맞추는건데") — 마주 보고 번갈아 창을 던져 맞히는 1:1 대결. 화면 #spear
// - 여기는 처음 화면·컴퓨터 연습·한 폰으로 둘이서·30초 2048·던지기 계산과 그림. 친구와 실시간은 js/spear-live.js, 배경은 js/spear-bg.js
// - 체력 3, 몸 1 · 머리 2 (한 차례에 최대 2). 맞는 크기(HEAD·BODY)는 몬스터가 달라도 똑같아요: 그림에서 얼굴 자리를 찾아(faceOf) 얼굴 높이가 같아지게 키워요. 새 몬스터도 저절로 돼요
// - 3라운드마다 자리(거리·언덕·바위), 라운드마다 바람이 바뀌어요 (두 사람이 같은 조건으로 한 번씩). 값은 씨앗(S.seed)과 라운드 번호로만 정해요
// - 언덕(둘째 자리부터, 높은 쪽이 번갈아 바뀌어요) · 공중 하트(3라운드부터, 다친 사람이 있을 때. 창으로 맞히면 체력 1칸) · 마지막 한 방 뒤에는 속성마다 다른 마무리(finish, 그림뿐이라 승부와 상관없어요)
// - 화면은 두 칸: 위는 경기, 아래는 조준 패드(spPad). 세로 폰에서 손가락이 선수를 가리지 않고 길게 당길 수 있어요
// - 두 폰이 똑같이 계산하게: 던진 창은 정수 글 '번호:앞으로 속도×10:위로 속도×10:창 종류' 로만 주고받고, 한 걸음(DT)이 늘 같고, 승부 계산에는 + - * / sqrt 만 써요
//   (sin·cos·atan2·hypot 는 기기마다 끝자리가 달라요. 그리기와 컴퓨터 상대에만). 승부에 무작위가 필요하면 꼭 dice(라운드) 로
(() => {
  'use strict';
  const BG = window.AppSpearBg, MS = window.AppMonster, C = window.AppCloud;
  const $ = (i) => document.getElementById(i), TAU = Math.PI * 2, D2R = Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, rand = (a, b) => a + Math.random() * (b - a);
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const sfx = (n, v) => { if (window.AppSound) window.AppSound.play(n, v); };
  const buzz = (p) => { if (window.AppSound) window.AppSound.buzz(p); };
  const calm = () => document.documentElement.dataset.rm === '1';
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem('game2048.' + k); localStorage.setItem('game2048.' + k, v); } catch (e) { /* 저장이 안 되면 그냥 기본값 */ } return null; };

  const HEAD = { y: -56, r: 20 }, BODY = { y: -24, rx: 32, ry: 30 };   // 모두 같은 과녁
  const G = 500, VMIN = 550, VMAX = 950, PW = 64, L = 80, WIND = 12, M1 = 10, STAGE = 3, DT = 1 / 240, HAND = { x: 6, y: -82 };
  // 상대는 화면 밖에 멀리 있어요 (1/2 사용자 "엄청 멀리 … 보우마스터처럼"). M1: 화면 길이 10 = 1m. 같은 자리에서 STAGE 라운드를 던져야 지난번을 보고 고쳐 던질 수 있어요
  const COS5 = 0.9961946981, SIN5 = 0.0871557427;   // 세 갈래 창이 벌어지는 5도
  const SP = { t: ['세 갈래 창', '한 번에 세 자루가 날아가요'], h: ['바위 깨는 창', '가운데 바위를 뚫고 지나가요'], c: ['바람 없는 창', '바람에 밀리지 않아요'] };
  const KINDS = Object.keys(SP), TURN_S = 20;   // TURN_S: 친구와 할 때 한 번 던지는 시간
  const COLS = { fire: '#ff5a4a', water: '#5ec8e8', grass: '#b6f03c', elec: '#ffe066', light: '#fff0b0', dark: '#b58cff', cosmic: '#ff8ad9' };
  const LOAN = ['acorn', 'otter', 'blackcat'];   // 몬스터가 없는 사람에게 빌려주는 선수 (1단)

  // ---------- 몬스터 그림: 얼굴 자리 찾기 ----------
  // 가장 큰 덩어리만 봐요 (물방울·불티는 빼고). 위쪽 38% 의 가운데 = 얼굴
  function faceOf(im) {
    const N = 112, [, g] = BG.mk(N, N); g.drawImage(im, 0, 0, N, N, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data, seen = new Uint8Array(N * N); let best = [];
    for (let i = 0; i < N * N; i++) {
      if (seen[i] || d[i * 4 + 3] < 90) continue;
      const q = [i]; seen[i] = 1;
      for (let k = 0; k < q.length; k++) { const p = q[k], x = p % N; [x ? p - 1 : -1, x < N - 1 ? p + 1 : -1, p - N, p + N].forEach((n) => { if (n >= 0 && n < N * N && !seen[n] && d[n * 4 + 3] >= 90) { seen[n] = 1; q.push(n); } }); }
      if (q.length > best.length) best = q;
    }
    if (!best.length) return { hx: 56, hy: 56, k: 1 };
    best.sort((a, b) => a - b);
    const y0 = Math.floor(best[Math.floor(best.length * 0.02)] / N), H = 108 - y0, top = best.filter((p) => Math.floor(p / N) <= y0 + H * 0.38).map((p) => p % N).sort((a, b) => a - b);
    const hx = top[top.length >> 1] * 0.65 + best.reduce((a, p) => a + p % N, 0) / best.length * 0.35, hy = Math.min(96, y0 + H * 0.24);
    return { hx, hy, k: 56 / (108 - hy) };
  }
  const arts = new Map();
  function artOf(p) {   // p = { m, stage }
    const key = p.m.id + '-' + p.stage; if (arts.has(key)) return arts.get(key);
    const a = { ok: false, live: null, hx: 56, hy: 56, k: 1, col: COLS[MS.typeOfM(p.m)] || '#ffd27a', wait: [] }; arts.set(key, a);
    const im = new Image(), lv = new Image();
    im.onload = () => { Object.assign(a, faceOf(im)); a.im = im; a.ok = true; a.wait.forEach((f) => f()); a.wait = []; };
    im.src = MS.artSrc(p.m, p.stage); lv.onload = () => { a.live = lv; }; lv.src = MS.liveSrc(p.m, p.stage);
    return a;
  }
  function facePic(p, s, flip) {   // 얼굴만 잘라 낸 작은 그림
    const [k, g] = BG.mk(s, s), a = artOf(p);
    const go = () => { g.imageSmoothingEnabled = false; if (flip) { g.translate(s, 0); g.scale(-1, 1); } const q = 46 / a.k + 6; g.drawImage(a.im, a.hx - q / 2, a.hy - q / 2, q, q, 0, 0, s, s); };
    if (a.ok) go(); else a.wait.push(go); return k;
  }
  function roster() {   // 내가 쓸 수 있는 선수: 가진 몬스터, 없으면 빌려주는 셋
    const own = window.AppGold ? MS.parse(window.AppGold.ownedList()) : { mons: {}, comp: '' };
    const list = Object.keys(own.mons).map((id) => ({ m: MS.monOf(id), stage: MS.stageOf(MS.monOf(id), own.mons[id]), xp: own.mons[id] })).filter((p) => p.m && p.m.art);
    list.sort((a, b) => (b.m.id === own.comp) - (a.m.id === own.comp) || b.stage - a.stage || b.xp - a.xp);
    return list.length ? list : LOAN.map((id) => MS.monOf(id)).filter(Boolean).map((m) => ({ m, stage: 1, loan: true }));
  }
  let meP = null, foeP = null;
  const pickMe = () => { const r = roster(), id = LS('spearMon'); meP = r.find((p) => p.m.id === id) || r[0]; return meP; };
  const anyFoe = () => { const l = MS.MONS.filter((m) => m.art && (!meP || m.id !== meP.m.id)); return { m: l[Math.floor(Math.random() * l.length)], stage: 1 + Math.floor(Math.random() * 3) }; };
  const nameP = (p) => MS.nameOf(p.m, p.stage);
  function strip(on) {   // 선수 고르는 줄 (처음 화면·대기실)
    const box = el('div', 'sp-pick');
    roster().forEach((p) => { const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', nameP(p)); b.title = nameP(p); b.appendChild(facePic(p, 92)); b.classList.toggle('on', p.m.id === meP.m.id);
      b.addEventListener('click', () => { meP = p; LS('spearMon', p.m.id); box.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); sfx('tok', 4); on(p); }); box.appendChild(b); });
    return box;
  }

  // ---------- 화면 조각 ----------
  let cv, c, pd, pc, W = 0, H = 0, PH = 0, DPR = 1, PL = null, ctx = {}, built = false;
  const box = () => $('spBox');
  const HTML = `<canvas id="spCv"></canvas><div class="sp-pad" id="spPad"><canvas id="spPadC"></canvas></div>
    <div class="sp-hud" id="spHud"><div class="sp-pl" id="spP0"><i></i><div><b></b><span></span></div></div><div class="sp-mid"><small id="spRound"></small><div id="spWind"><i></i><b></b></div></div><div class="sp-pl sp-pl--r" id="spP1"><i></i><div><b></b><span></span></div></div></div>
    <div class="sp-aim" id="spAim"><b id="spDeg"></b><div><i id="spBar"></i><u id="spLast"></u></div><b id="spPow"></b></div>
    <div class="sp-ban" id="spBan" role="status"></div><p class="sp-hint" id="spHint" role="status"></p><div class="sp-emo" id="spEmo"></div>
    <div class="sp-tools" id="spTools"><div class="sp-react" id="spReact"></div><button type="button" id="spQuit">그만하기</button><button type="button" id="spUse"></button><button type="button" class="sound-btn" data-sound-toggle aria-label="소리 켜기 끄기"></button></div>
    <section class="sp-menu" id="spMenu"><header><div><button type="button" id="spBack">뒤로</button><button type="button" class="sound-btn" data-sound-toggle aria-label="소리 켜기 끄기"></button></div><h1>창 던지기</h1><p>당겨서 겨누고, 놓아서 맞혀요</p></header><div class="sp-panel" id="spPanel"></div></section>
    <section class="sp-over" id="spMini"><div class="sp-panel"><h2>더 큰 타일을 만들면 먼저 던지고 특별한 창도 받아요</h2><div class="sp-vs"><span>나 <b id="spMe">2</b></span><strong id="spT">30</strong><span><q id="spFoeN">상대</q> <b id="spFoe">2</b></span></div><div id="spGrid"></div><p id="spMiniP">밀어서 움직여요</p><button type="button" id="spMiniQ">그만하기</button></div></section>
    <section class="sp-over" id="spGift"><div class="sp-panel"><h2 id="spGiftT"></h2><div id="spGiftL"></div></div></section>
    <section class="sp-over sp-over--end" id="spEnd"><div class="sp-panel"><h1 id="spEndT"></h1><p id="spEndS"></p><div id="spEndB"></div></div></section>`;
  const PARTS = ['spHud', 'spAim', 'spTools', 'spMenu', 'spMini', 'spGift', 'spEnd', 'spUse'];
  const show = (...ids) => PARTS.forEach((i) => { $(i).hidden = !ids.includes(i); });
  const hint = (t) => { if ($('spHint').textContent !== t) $('spHint').textContent = t; };
  function fit() {
    if (!cv) return; DPR = Math.min(2, window.devicePixelRatio || 1); W = box().clientWidth; const all = box().clientHeight; PH = mode === 'play' ? Math.round(clamp(all * 0.4, 220, 360)) : 0; H = all - PH;
    cv.style.height = H + 'px'; $('spPad').style.height = PH + 'px'; $('spPad').hidden = !PH; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); pd.width = cv.width; pd.height = Math.max(1, Math.round((PH - 4) * DPR));
  }
  function build() {
    if (built) return; built = true;
    box().innerHTML = HTML; const so = document.querySelector('.topbar [data-sound-toggle]'); if (so) box().querySelectorAll('[data-sound-toggle]').forEach((b) => { b.innerHTML = so.innerHTML; b.className = so.className; }); cv = $('spCv'); c = cv.getContext('2d'); pd = $('spPadC'); pc = pd.getContext('2d'); PL = { dusk: BG.makePlace('dusk'), snow: BG.makePlace('snow') };
    bind(); window.addEventListener('resize', fit);
  }

  // ---------- 창 그림 ----------
  const pics = {};
  function spearPic(col, kind) {
    const [k, g] = BG.mk(PW, 11), R = (f, x, y, w, h) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    const st = kind === 'h' ? ['#5b5560', '#8d8794', '#c9c3cf'] : kind === 'c' ? ['#3f8f9a', '#8fe0e0', '#e8ffff'] : ['#5f6b80', '#b9c6d6', '#ffffff'];
    R('#2a1018', 0, 4, 48, 4); R('#8a5230', 1, 5, 46, 1); R('#5f3520', 1, 6, 46, 1); R('#f0b95a', 2, 4, 3, 4); R('#f0b95a', 40, 4, 5, 4); R(col, 41, 4, 2, 4);
    R('#2a1018', 45, 2, 9, 8); R('#2a1018', 54, 3, 5, 6); R('#2a1018', 59, 4, 5, 4); R(st[1], 46, 3, 8, 3); R(st[0], 46, 6, 8, 3); R(st[1], 54, 4, 5, 2); R(st[0], 54, 6, 5, 2); R(st[2], 46, 5, 16, 1);
    return k;
  }
  function drawSpear(s, cut) {
    const cu = cut || 0, q = calm() ? 0 : Math.sin(T * 14 + s.x) * 2, pic = pics[s.col + s.kind] || (pics[s.col + s.kind] = spearPic(s.col, s.kind));
    c.save(); c.translate(s.x, s.y); c.rotate(s.a); c.fillStyle = s.col; c.fillRect(12, 4, 2, 8 + q); c.fillRect(14, 4, 2, 5 - q); c.fillRect(10, 4, 2, 4 + q);
    c.drawImage(pic, 0, 0, PW - cu, 11, -L / 2, -6.9, L - cu * 1.25, 13.75); c.restore();
  }

  // ---------- 상태 ----------
  let S = null, T = 0, cam = { x: 0, y: 0, z: 1 }, goal = { x: 0, y: 0, z: 1 }, bits = [], texts = [], waits = [];
  let flash = 0, shake = 0, slow = 1, stop = 0, lv = +(LS('spearLv') || 1), mode = 'menu', drag = null, place = 'dusk';
  const after = (s, f) => waits.push({ t: T + s, f, s: S });
  const fighter = (p, f, x) => ({ p, a: artOf(p), f, x, tx: x, h: 0, vh: 0, hp: 3, pull: 0, ang: 40 * D2R, aimTo: null, lunge: 0, knock: 0, hurt: 0, stuck: [], sp: '', n: 0, hit: 0, ko: 0, joy: 0, last: null, trail: [] });
  const baseY = () => H * (PH ? 0.8 : 0.66);
  const hash = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
  const dice = (key) => { let h = hash(S.seed + key) || 1; return (a, b) => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return a + h % (b - a + 1); }; };   // 정수 a~b
  function seeBoth() { const d = Math.abs(S.p[1].tx - S.p[0].tx); goal.x = (S.p[0].tx + S.p[1].tx) / 2; goal.y = 0; goal.z = clamp(W / (d + 104), 0.3, 1.5); }
  // 겨눌 때: 던지는 선수를 화면 한쪽에 두고, 세게 당길수록 멀리 보여요
  function seeAim(p) { const z = Math.min(1.15, W / 400) * lerp(1, 0.62, p.pull); goal.x = p.tx + p.f * W * 0.27 / z; goal.y = -p.h * 0.85; goal.z = z; }
  function seeFoe(p, far) { goal.x = p.tx - p.f * (far || 0); goal.y = -p.h * 0.85 - 10; goal.z = Math.min(1.15, W / 400); }
  // o: { me, foe: { m, stage }, names, duo, first 먼저 던지는 쪽(0 나 · 1 상대), sp: [내 창, 상대 창], place, seed, mir(-1 이면 좌우를 뒤집어요: 둘 다 자기가 왼쪽), live }
  // live(친구와 실시간): { sent(글), aim(각도, 힘), end(이긴 쪽 0·1), quit() }
  function setup(o) {
    S = { o, duo: !!o.duo, live: o.live || null, seed: o.seed || String(Math.random()), mir: o.mir || 1, p: [fighter(o.me, 1, -190), fighter(o.foe, -1, 190)], turn: 0, first: o.first || 0, i: 0, r: 0, wind: 0, wall: null, heart: null, fin: null, flying: [], ground: [], st: 'walk', use: false, inbox: {}, due: 0 };
    bits = []; texts = []; waits = []; drag = null; stop = 0; slow = 1; place = o.place || (Math.random() < 0.5 ? 'dusk' : 'snow');
  }
  function begin(o) {
    setup(o); mode = 'play'; fit(); show('spHud', 'spTools'); lock(); $('spEmo').textContent = '';
    (o.sp || []).forEach((x, i) => { S.p[i].sp = x || ''; });
    S.p.forEach((p, i) => { const e = $('spP' + i); e.querySelector('b').textContent = (o.names && o.names[i]) || nameP(p.p); e.querySelector('i').replaceChildren(facePic(p.p, 44, i)); });
    hp(); S.turn = S.first; newRound();
  }
  const HEART = (x, p) => `<svg viewBox="0 0 10 9" shape-rendering="crispEdges" class="${x ? 'x' : ''}${p ? ' pop' : ''}"><path fill="#ff5f6d" d="M1 0h3v1h2V0h3v1h1v3H9v1H8v1H7v1H6v1H4V7H3V6H2V5H1V4H0V1h1z"/><path fill="#ffc2c2" d="M2 1h1v1H2zM1 2h1v1H1z"/></svg>`;
  function hp(who, lost) { S.p.forEach((p, i) => { const e = $('spP' + i).querySelector('span'); e.innerHTML = [0, 1, 2].map((k) => HEART(k >= p.hp, i === who && k >= p.hp && k < p.hp + lost)).join(''); e.setAttribute('aria-label', `체력 ${p.hp}`); }); }
  function say(t) { const b = $('spBan'); b.textContent = t; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }
  const pop = (x, y, t, col, big) => texts.push({ x, y, t, col, big, t0: T });
  function newRound() {
    S.r++; const n = Math.floor((S.r - 1) / STAGE), first = (S.r - 1) % STAGE === 0, d6 = dice('#' + S.r), M = S.mir;
    if (first) {   // 새 자리: 거리 · 언덕 · 바위
      const g = dice('#stage' + n), d = n ? g(900, 1400) : g(750, 900), m = g(-60, 60) * M, hi = g(50, 150), lo = g(0, 30), up = (dice('#hill')(0, 1) + n) % 2, rock = g(1, 10) <= 7, rx = g(-80, 80) * M, rh = Math.floor(d * g(13, 20) / 100);   // up: 이번에 높은 쪽 (0 신청한 사람 · 1 상대)
      S.p[0].tx = m - d / 2; S.p[1].tx = m + d / 2; S.d = d; S.wall = n && rock ? { x: m + rx, w: 44, h: rh, t: T } : null; S.ground = [];
      S.p.forEach((p, i) => { const side = M < 0 ? 1 - i : i; p.h = !n ? 0 : side === up ? hi : lo; p.x = p.tx - p.f * 46; p.vh = 0; p.trail = []; p.miss = null; });
      const f = S.p[1 - S.turn]; seeFoe(f); cam.x = goal.x; cam.y = goal.y; cam.z = goal.z;   // 상대부터 보여 주고 던질 사람에게 가요
    }
    const wd = d6(-4, 4) * M, hx = d6(-120, 120) * M, hy = Math.floor(S.d * d6(20, 30) / 100) + 60, lucky = d6(1, 10) <= 5, mid = (S.p[0].tx + S.p[1].tx) / 2;
    S.wind = S.r === 1 ? 0 : wd || 0; S.heart = S.r > 2 && lucky && S.p.some((p) => p.hp < 3) ? { x: mid + hx, y: -hy, t: T } : null; S.ground = S.ground.slice(-10); S.st = 'walk';
    $('spRound').textContent = S.r + '라운드'; const w = $('spWind'); w.className = S.wind ? (S.wind < 0 ? 'l' : '') : 'z'; w.querySelector('b').textContent = S.wind ? Math.abs(S.wind) : '바람 없음';
    hint(''); say(S.r === 1 ? `거리 ${meters(S.d)}m` : first ? `새 자리! ${meters(S.d)}m` : S.heart ? '하트가 떴다!' : '바람이 바뀌었다!'); after(first ? 1.7 : 0.7, turn);
  }
  const meters = (v) => Math.round(Math.abs(v) / M1);
  // 그 자리의 땅 높이 (언덕: 가운데 80 은 평평하고 양옆 24 는 비탈)
  const landAt = (x) => { let h = 0; for (const p of S.p) { const d = Math.abs(x - p.tx), k = d < 40 ? 1 : d < 64 ? (64 - d) / 24 : 0; if (p.h * k > h) h = p.h * k; } return h; };
  const human = () => S.duo || S.turn === 0;
  function turn() {
    if (S.st === 'over') return;
    S.st = 'aim'; S.use = false; S.p.forEach((p, i) => { p.x = p.tx; $('spP' + i).classList.toggle('on', i === S.turn); });
    const p = S.p[S.turn]; p.aimTo = null; S.tAt = Date.now(); S.due = S.live && S.turn === 0 ? Date.now() + TURN_S * 1000 : 0;
    if (human()) { hint(S.duo ? (S.turn ? '오른쪽 차례!' : '왼쪽 차례!') : '내 차례!'); if (S.live && p.n) sfx('tok', 4); }
    else { hint(S.live ? '상대가 겨누고 있어요' : '컴퓨터가 겨누고 있어요'); if (!S.live) bot(); }
    useBtn(); take();
  }
  function useBtn() { const p = S.p[S.turn], b = $('spUse'), v = !!p.sp && human() && S.st === 'aim'; b.hidden = !v; if (v) { b.textContent = SP[p.sp][0] + (S.use ? ' 들었어요' : ' 쓰기'); b.classList.toggle('on', S.use); } }

  // ---------- 던지기 ----------
  // 창 하나: 앞으로 속도 vf, 위로 속도 vy (둘 다 ×10 정수에서)
  const shot = (p, vf, vy, kind) => ({ x: p.tx - HAND.x * p.f, y: HAND.y - p.h, vx: vf * p.f, vy: -vy, a: 0, t: 0, n: 0, col: p.a.col, kind: kind || '', by: p });
  const aimShot = (p, ang, pow, kind) => { const v = lerp(VMIN, VMAX, pow); return shot(p, Math.round(Math.cos(ang) * v * 10) / 10, Math.round(Math.sin(ang) * v * 10) / 10, kind); };
  const tip = (s) => { const k = Math.sqrt(s.vx * s.vx + s.vy * s.vy) || 1; return [s.x + s.vx / k * (L / 2), s.y + s.vy / k * (L / 2)]; };
  function step(s, dt, wind) { if (s.kind !== 'c') s.vx += wind * WIND * dt; s.vy += G * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.t += dt; s.n++; }
  const inHead = (p, x, y) => { const a = x - p.tx, b = y + p.h - HEAD.y; return a * a + b * b < HEAD.r * HEAD.r; };
  const inBody = (p, x, y) => { const a = (x - p.tx) / BODY.rx, b = (y + p.h - BODY.y) / BODY.ry; return a * a + b * b < 1; };
  const nearHeart = (x, y) => { const a = x - S.heart.x, b = y - S.heart.y; return a * a + b * b < 32 * 32; };
  function touch(s, foe, wall) {
    const [x, y] = tip(s);
    if (inHead(foe, x, y)) return 'head';
    if (inBody(foe, x, y)) return 'body';
    if (s.t > 0.7 && s.vy > 0) { if (inHead(s.by, x, y)) return 'selfhead'; if (inBody(s.by, x, y)) return 'self'; }
    if (wall && Math.abs(x - wall.x) < wall.w / 2 && y > -wall.h) return 'wall';
    return y > 2 - landAt(x) ? 'ground' : '';
  }
  function launch(ang, pow) {   // 내 손(또는 컴퓨터)이 던져요
    const p = S.p[S.turn], s = aimShot(p, ang, pow, ''), ev = [S.i, Math.round(s.vx * p.f * 10), Math.round(-s.vy * 10), S.use ? p.sp : ''].join(':');
    p.last = [ang, pow]; if (S.live && S.turn === 0) S.live.sent(ev);
    fly(ev);
  }
  function fly(ev) {
    const [, a, b, k0] = ev.split(':'), p = S.p[S.turn], vf = +a / 10, vy = +b / 10, k = k0 && k0 === p.sp ? k0 : ''; if (k) p.sp = '';
    S.st = 'fly'; S.acc = 0; S.dealt = 0; S.near = 1e9; S.spot = null; S.due = 0; p.n++; p.trail = []; p.pull = 0; p.aimTo = null; p.auto = null; p.lunge = 1; p.ang = Math.atan2(vy, vf);
    $('spUse').hidden = true; $('spAim').hidden = true; hint('');
    S.flying = (k === 't' ? [0, 1, -1] : [0]).map((q) => shot(p, q ? vf * COS5 - vy * SIN5 * q : vf, q ? vy * COS5 + vf * SIN5 * q : vy, k)); sfx('spToss');
  }
  // 친구가 던진 글: 그 차례가 되면 던져요 (내 화면이 늦으면 쌓아 뒀다가)
  function remote(ev) { const i = +String(ev).split(':')[0]; if (S && S.live && i >= S.i && /^\d{1,3}:-?\d{1,4}:-?\d{1,4}:[thc]?$/.test(ev)) { S.inbox[i] = ev; take(); } }
  function take() { if (!S || !S.live || S.st !== 'aim' || S.turn !== 1 || !S.inbox[S.i]) return; const ev = S.inbox[S.i], s = S, i = S.i; delete S.inbox[S.i]; S.st = 'ready'; const q = ev.split(':'); S.p[1].aimTo = [Math.atan2(+q[2], +q[1]), clamp((Math.sqrt(q[1] * q[1] + q[2] * q[2]) / 10 - VMIN) / (VMAX - VMIN), 0.05, 1)]; after(0.35, () => { if (S === s && S.i === i) fly(ev); }); }
  function remoteAim(ang, pow) { if (S && S.live && S.st === 'aim' && S.turn === 1) S.p[1].aimTo = [clamp(ang, -10, 85) * D2R, clamp(pow, 0, 1)]; }
  let BOT = [3.6, 2, 1.55];   // 살살 · 보통 · 매콤이 빗나가는 정도. 같은 자리에서는 던질수록 조금씩 정확해져요
  function bot() {
    const p = S.p[1], foe = S.p[0]; if (p.sp && S.r > 1 && Math.random() < 0.5) S.use = true;
    const kind = S.use ? p.sp : '', wall = kind === 'h' ? null : S.wall, best = { e: 1e9, a: 45, q: 0.4 }, ty = Math.random() < [0.05, 0.15, 0.4][lv] ? HEAD.y : BODY.y;
    for (let a = 30; a < 72; a += 5) for (let q = 0; q <= 1; q += 0.01) {
      const s = aimShot(p, a * D2R, q, kind); let e = 1e9, h = '', gift = 0;
      while (!h && s.t < 5) { step(s, 1 / 60, S.wind); const [x, y] = tip(s); e = Math.min(e, Math.hypot(x - foe.tx, y - ty + foe.h)); if (S.heart && p.hp < 3 && nearHeart(x, y)) gift = lv * 7; h = touch(s, foe, wall); }
      e += Math.random() * 9 + (h === 'wall' ? 200 : 0) - gift; if (e < best.e) Object.assign(best, { e, a, q });
    }
    const k = BOT[lv] * Math.pow(0.9, (S.r - 1) % STAGE), A = (best.a + rand(-2, 2) * k) * D2R, Q = clamp(best.q + rand(-0.05, 0.05) * k, 0.02, 1), t0 = T, du = rand(1.1, 1.8), a0 = p.ang;
    p.auto = () => { const x = clamp((T - t0) / du, 0, 1), e = x * x * (3 - 2 * x); p.ang = lerp(a0, A, e) + Math.sin(T * 5) * 0.05 * (1 - x); p.pull = Q * e; if (T - t0 > du + 0.25) launch(A, Q); };
  }
  function land(s, h) {
    const self = h.startsWith('self'), foe = self ? s.by : S.p[1 - S.turn], [x, y] = tip(s); s.done = true; s.a = Math.atan2(s.vy, s.vx);
    if (h === 'ground' || h === 'wall') {
      const k = h === 'wall' ? 8 : 12; s.x += Math.cos(s.a) * k; s.y += Math.sin(s.a) * k; s.w = T; s.flat = h === 'ground' && y > -3; S.ground.push(s);
      if (s === S.flying[0]) { s.by.miss = { v: Math.round((x - foe.tx) * s.by.f), wall: h === 'wall' }; S.spot = [x, Math.min(y, 0)]; }
      if (h === 'wall') { sfx('smash'); pop(S.wall.x, -S.wall.h - 24, '깡!', '#fff1dc', 1); } else sfx('spDirt');
      burst(x, Math.min(y, 0), 10, h === 'wall' ? '#b9a6a0' : BG.PLACES[place].grass[1]); return;
    }
    const head = h.endsWith('head'), dmg = Math.min(head ? 2 : 1, 2 - S.dealt, foe.hp); if (!self) s.by.hit++;
    if (s === S.flying[0]) s.by.miss = { v: 0 }; S.spot = null;
    foe.stuck.push({ dx: s.x - foe.tx + Math.cos(s.a) * 12, dy: s.y + foe.h + Math.sin(s.a) * 12, a: s.a, col: s.col, kind: s.kind, w: T }); if (foe.stuck.length > 5) foe.stuck.shift();
    foe.knock = (calm() ? 0.4 : 1) * Math.sign(s.vx) * (head ? 26 : 18); foe.hurt = 1; flash = calm() ? 0 : head ? 0.5 : 0.25; shake = calm() ? 0 : head ? 12 : 7; stop = head ? 0.16 : 0.09;
    sfx(head ? 'spHead' : 'hit'); buzz(head ? [40, 40, 90] : 45); burst(x, y, head ? 22 : 13, '#fff1dc'); burst(x, y, 10, s.col);
    if (dmg > 0) { S.dealt += dmg; foe.hp -= dmg; hp(S.p.indexOf(foe), dmg); }
    pop(foe.tx, -104 - foe.h, self ? '자기 창에 맞았다!' : head ? '머리 명중!' : '퍽!', head ? '#ffd27a' : '#ff9a7a', 1); if (dmg > 0) pop(foe.tx + 30, -78 - foe.h, '-' + dmg, '#ff5f6d');
    goal.x = foe.tx; goal.y = -40 - foe.h; goal.z = Math.max(1.5, W / 330); if (foe.hp <= 0) { foe.dizzy = T; foe.kd = Math.sign(s.vx); stop = calm() ? 0.2 : 0.42; }
  }
  function settle() {
    S.st = 'wait'; S.i++; const di = S.p.findIndex((p) => p.hp <= 0);
    if (di >= 0) { S.st = 'over'; const i = 1 - di; if (S.live) S.live.end(i); after(0.7, () => finish(i)); return; }
    const q = S.p[1 - S.turn], sp = S.spot; if (!S.dealt && sp) { const d = Math.abs(sp[0] - q.tx); if (d < 620) { goal.x = (sp[0] + q.tx) / 2; goal.y = -q.h * 0.6; goal.z = clamp(W / (d + 190), 0.45, 1.1); } else { goal.x = sp[0]; goal.y = 0; } const m = S.p[S.turn].miss; if (m && !m.wall) pop(sp[0], -46, m.v < 0 ? `${meters(m.v)}m 모자라요` : `${meters(m.v)}m 넘었어요`, '#fff1dc'); }
    after(S.dealt ? 1.05 : 1.45, () => { if (S.turn !== S.first) { S.turn = S.first; newRound(); } else { S.turn = 1 - S.turn; turn(); } });
  }
  function cheer(i) {
    const w = S.p[i], good = !i || S.duo; w.joy = 1; goal.x = w.tx; goal.z = Math.max(1.5, W / 330); goal.y = -w.h - 20; $('spTools').hidden = true; $('spEmo').textContent = '';
    say(S.duo ? (i ? '오른쪽 승리!' : '왼쪽 승리!') : i ? '졌다…' : '이겼다!'); sfx(good ? 'win' : 'over');
    for (let k = 0; k < (good ? (calm() ? 12 : 40) : 0); k++) bits.push({ x: w.tx + rand(-90, 90), y: rand(-230, -120), vx: rand(-20, 20), vy: rand(10, 60), g: 60, l: 3, c: ['#ffd27a', '#ff7a52', '#fff1dc', w.a.col][k % 4], s: 4 });
  }
  function ended(i) {
    const me = S.p[0]; mode = 'end'; fit(); cam.y = goal.y = Math.max(0, baseY() - (H - 300)) / (goal.z * 0.9) - S.p[i].h; cam.x = goal.x = S.p[i].tx; lock();
    result(S.duo ? (i ? '오른쪽 승리' : '왼쪽 승리') : i ? '아깝게 졌어요' : '승리', S.duo ? `${S.r}라운드 만에 끝났어요` : `${S.r}라운드, 내 창 ${me.n}자루 가운데 ${me.hit}자루 명중`);
  }
  function result(t, sub, btns) {
    show('spEnd', S && S.r ? 'spHud' : ''); hint(''); $('spEndT').textContent = t; $('spEndS').textContent = sub; const b = $('spEndB'); b.textContent = '';
    if (S && S.live && !btns) { S.live.card(b); return; }
    (btns || [['한 판 더', () => again(), 'go'], ['처음으로', menu]]).forEach(([x, f, k]) => { const e = el('button', k || '', x); e.type = 'button'; e.addEventListener('click', f); b.appendChild(e); });
  }
  function burst(x, y, n, col) { if (calm()) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = rand(0, TAU), v = rand(40, 190); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 420, l: rand(0.3, 0.8), c: col, s: Math.floor(rand(2, 5)) }); } }

  // ---------- 한 장면씩 ----------
  function tick(dt) {
    T += dt; const due = waits.filter((w) => w.t <= T); waits = waits.filter((w) => w.t > T); due.forEach((w) => { if (w.s === S) w.f(); });
    if (!S) return;
    S.p.forEach((p) => {
      const d = p.tx - p.x; p.walk = Math.abs(d) > 2; const vt = p.walk ? 0 : p.h; p.vh += clamp(vt - p.vh, -420 * dt, 300 * dt); p.x += p.walk ? clamp(d, -190 * dt, 190 * dt) : d; if (p.auto) p.auto();
      if (p.aimTo) { const k = 1 - Math.exp(-7 * dt); p.ang = lerp(p.ang, p.aimTo[0], k); p.pull = lerp(p.pull, p.aimTo[1], k); }
      p.lunge *= Math.exp(-7 * dt); p.hurt *= Math.exp(-5 * dt); p.knock *= Math.exp(-6 * dt);
    });
    if (S.st === 'fly') flight(dt); else slow = 1; if (S.fin) finTick(dt); if (S.st === 'aim' || S.st === 'ready') seeAim(S.p[S.turn]);
    // 바람에 날리는 풀잎·눈: 바람 방향과 세기가 보여요
    if (bits.length < 260 && Math.random() < (calm() ? 0.1 : place === 'snow' ? 0.8 : 0.22 + Math.abs(S.wind) * 0.08)) bits.push({ x: cam.x + rand(-1, 1) * W / cam.z * 0.8 - S.wind * 30, y: cam.y - rand(40, H * 0.6 / cam.z), vx: S.wind * 34 + rand(-10, 10), vy: rand(14, 44), g: 0, l: 5, c: BG.PLACES[place].bit, s: Math.floor(rand(1, 4)), air: 1 });
    bits = bits.filter((b) => { b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.l -= dt; if (b.y > 0 && !b.air) { b.y = 0; b.vy *= -0.35; b.vx *= 0.6; } return b.l > 0 && b.y < 12; });
    texts = texts.filter((t) => T - t.t0 < 1.5);
  }
  function flight(dt) {
    const foe = S.p[1 - S.turn]; S.acc += dt;
    while (S.acc >= DT) {
      S.acc -= DT;
      for (const s of S.flying) {
        if (s.done) continue;
        step(s, DT, S.wind); const h = touch(s, foe, S.wall);
        if (h === 'wall' && s.kind === 'h') { burst(S.wall.x, -S.wall.h / 2, 46, '#a08a92'); pop(S.wall.x, -S.wall.h - 20, '와르르!', '#ffd27a', 1); sfx('smash'); sfx('pound', 3); shake = calm() ? 0 : 9; S.wall = null; } else if (h) land(s, h);
        const [x, y] = tip(s); if (!S.dealt) S.near = Math.min(S.near, Math.hypot(x - foe.tx, y + foe.h - HEAD.y));
        if (S.heart && !s.done && nearHeart(x, y)) catchHeart(s.by);
        if (s === S.flying[0] && !s.done && s.n % 11 === 0) s.by.trail.push([x - s.by.tx, y]);
      }
    }
    const f = S.flying.find((s) => !s.done);
    if (!f) { slow = 1; if (!S.dealt && S.near < HEAD.r + 22) pop(foe.tx, -100 - foe.h, '아깝다!', '#fff1dc', 1); settle(); return; }
    f.a = Math.atan2(f.vy, f.vx); const d = Math.hypot(f.x - foe.tx, f.y + 36 + foe.h); goal.x = f.x; goal.y = Math.min(0, f.y + 70); goal.z = clamp(W / (430 + Math.max(0, -f.y) * 0.5), 0.5, 1.1); slow = d < 150 ? 0.3 : 1;
    if (d < 150) { goal.x = lerp(f.x, foe.tx, 0.6); goal.z = Math.max(1.45, W / 330); }
    if (Math.random() < 0.6) bits.push({ x: f.x - Math.cos(f.a) * 30, y: f.y - Math.sin(f.a) * 30, vx: 0, vy: 0, g: 0, l: 0.35, c: f.col, s: 3 });
  }
  function catchHeart(p) {
    const h = S.heart; S.heart = null; burst(h.x, h.y, 24, '#ff5f6d'); burst(h.x, h.y, 10, '#fff1dc'); sfx('heart'); buzz(30);
    if (p.hp < 3) { p.hp++; hp(); pop(h.x, h.y - 20, '하트 +1', '#ff8f9a', 1); } else pop(h.x, h.y - 20, '하트를 부쉈다!', '#ff8f9a', 1);
  }
  // ---------- 마무리: 이긴 선수가 속성에 맞는 거대한 창을 떨어뜨려요 ----------
  const FIN = { fire: '불기둥', water: '해일', grass: '가시 숲', elec: '낙뢰', light: '빛기둥', dark: '그림자 구덩이', cosmic: '유성' };
  function finish(i) {
    const w = S.p[i], l = S.p[1 - i]; S.fin = { w, l, t: T, ty: MS.typeOfM(w.p.m), hit: false, i }; $('spTools').hidden = true; say('끝내 버려!'); sfx('spPull'); goal.x = w.tx; goal.y = -40 - w.h; goal.z = Math.max(1.35, W / 360);
  }
  function finTick() {
    const f = S.fin, t = T - f.t, w = f.w, l = f.l;
    if (t < 0.95) { w.pull = Math.min(1, t / 0.8); w.ang = lerp(w.ang, 62 * D2R, 0.12); if (Math.random() < 0.5) { const a = rand(0, TAU); bits.push({ x: w.tx + Math.cos(a) * 60, y: -50 - w.h + Math.sin(a) * 60, vx: -Math.cos(a) * 110, vy: -Math.sin(a) * 110, g: 0, l: 0.45, c: w.a.col, s: 4, air: 1 }); } return; }
    if (!f.go) { f.go = T; w.pull = 0; w.lunge = 1.6; sfx('spToss'); say(FIN[f.ty] || '마지막 창'); goal.x = l.tx; goal.y = -70 - l.h; f.pan = 1; goal.z = Math.max(1.15, W / 400); }
    if (!f.hit && T - f.go > 0.62) {
      f.hit = true; f.at = T; l.ko = T; l.dizzy = 0; l.stuck = []; flash = calm() ? 0 : 0.75; shake = calm() ? 0 : 20; stop = 0.14; sfx('boom'); sfx('spHead'); buzz([60, 40, 140]); l.hurt = 1;
      burst(l.tx, -20 - l.h, 46, w.a.col); burst(l.tx, -20 - l.h, 30, '#fff1dc'); const s = S; after(1.15, () => cheer(f.i)); after(2.7, () => { if (S === s) ended(f.i); });
    }
  }
  function drawFin() {
    const f = S.fin; if (!f || !f.go) return; const col = f.w.a.col, x = f.l.tx, y = -f.l.h;
    if (!f.hit) {   // 하늘에서 떨어지는 거대한 창
      const k = clamp((T - f.go - 0.2) / 0.42, 0, 1); if (!k) return; c.save(); c.translate(lerp(x - f.w.f * 190, x, k), lerp(y - 430, y - 40, k)); c.scale(2.6, 2.6); drawSpear({ x: 0, y: 0, a: Math.atan2(390, f.w.f * 190), col, kind: 'h' }); c.restore(); return;
    }
    const t = T - f.at, k = clamp(t / 1.1, 0, 1), o = Math.min(1, (1 - k) * 2.2), P = 6, px = (a, b, w, h, q, z) => { c.globalAlpha = Math.max(0, o * (z == null ? 1 : z)); c.fillStyle = q; c.fillRect(Math.round(a / 3) * 3, Math.round(b / 3) * 3, w, h); };
    if (k >= 1) return;
    const grow = Math.min(1, t / 0.16), n = (i, m) => { const v = Math.sin(i * 127.1 + (m || 0) * 311.7) * 43758.5; return v - Math.floor(v); };
    if (f.ty === 'elec') [[0, 11, 380, '#fffbe0'], [-46, 5, 250, col], [44, 5, 300, col]].forEach(([dx, th, tall, q], b) => {
      const sd = Math.floor(T * (calm() ? 3 : 14)) * 9 + b * 31, N = Math.round(tall / 36); c.globalAlpha = o; c.lineJoin = 'miter'; c.beginPath(); for (let i = 0; i <= N; i++) { const r = 1 - i / N, X = x + dx * r + (i < N ? (i % 2 ? 1 : -1) * (12 + n(sd + i) * 16) : 0), Y = y - tall * r; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }
      c.strokeStyle = b ? '#7a5a10' : col; c.lineWidth = th + 8; c.stroke(); c.strokeStyle = q; c.lineWidth = th; c.stroke(); });
    else if (f.ty === 'water') for (let i = -16; i <= 16; i++) { const h = Math.max(0, (150 - Math.abs(i) * 7) * Math.sin(Math.min(1, t / 0.9) * Math.PI) * (0.8 + 0.2 * Math.sin(i * 1.3 + T * 9))); px(x + i * 7, y - h, 8, h, i % 3 ? col : '#8fe0f5', 0.85); px(x + i * 7, y - h - 5, 8, 7, '#f2fdff'); }
    else if (f.ty === 'grass') for (let i = -7; i <= 7; i++) { const h = (60 + n(i) * 90) * grow, lean = i * 3; for (let j = 0; j < h; j += P) { const w = Math.max(3, 15 * (1 - j / h)); px(x + i * 13 + lean * j / 60 - w / 2, y - j, w, P, j % 18 ? '#5da02c' : col); } }
    else if (f.ty === 'dark') { for (let r = 84; r > 0; r -= 12) { const q = r * grow * (1 - k * 0.5); c.globalAlpha = o * 0.55; c.fillStyle = r % 24 ? '#2a0f45' : '#7a3fc4'; c.beginPath(); c.ellipse(x, y - 34, q, q * 0.86, 0, 0, TAU); c.fill(); } for (let i = 0; i < 22; i++) { const a = i * 0.9 + T * 5, r = 110 * (1 - ((T * 1.2 + n(i)) % 1)); px(x + Math.cos(a) * r, y - 34 + Math.sin(a) * r * 0.8, P, P, col); } }
    else if (f.ty === 'cosmic') for (let i = 0; i < 9; i++) { const q = clamp((t - i * 0.07) / 0.3, 0, 1), X = x + (n(i) - 0.5) * 190; if (q <= 0) continue; if (q < 1) for (let j = 0; j < 6; j++) px(X + (1 - q) * 120 + j * 9, y - (1 - q) * 300 - j * 20, 12 - j * 1.6, 12 - j * 1.6, j ? col : '#fff', 1 - j * 0.14); else for (let j = 0; j < 8; j++) px(X + Math.cos(j * 0.785) * (t - i * 0.07) * 70, y - 8 + Math.sin(j * 0.785) * (t - i * 0.07) * 40, P, P, '#ffe3f6'); }
    else { const w = (f.ty === 'light' ? 62 : 54) * grow * (1 - k * 0.6); px(x - w, y - 460, w * 2, 460, col, 0.5); px(x - w * 0.62, y - 460, w * 1.24, 460, f.ty === 'light' ? '#fff7d0' : '#ffb347', 0.8); px(x - w * 0.28, y - 460, w * 0.56, 460, '#fffdf0'); for (let i = 0; i < 26; i++) { const q = (T * 1.6 + n(i)) % 1; px(x + (n(i, 2) - 0.5) * w * 3, y - q * 330, P + 2, P + 5, i % 2 ? col : '#ffe9a8', 1 - q); } }
    c.globalAlpha = 1;
  }
  function drawHill(p) {
    const h = Math.round(p.vh); if (h < 2) return; const d = place === 'snow' ? ['#2b3a5e', '#5d7399', '#7f99bd', '#ffffff', '#dcebf7'] : ['#2a1024', '#5a2743', '#7a3a4e', '#e58a4a', '#c05a45'];
    for (let y = 0; y < h + 4; y += 4) { const w = 40 + 24 * Math.min(1, y / h) + ((y * 7) % 3), q = -h + y; c.fillStyle = d[0]; c.fillRect(p.x - w - 3, q, w * 2 + 6, 4); c.fillStyle = d[1]; c.fillRect(p.x - w, q, w * 2, 4); if (y % 12 === 8) { c.fillStyle = d[2]; c.fillRect(p.x - w + 8 + (y * 5) % 30, q, 18, 3); c.fillRect(p.x + 4 + (y * 3) % 24, q, 12, 3); } }
    c.fillStyle = d[3]; c.fillRect(p.x - 42, -h - 2, 84, 4); c.fillStyle = d[4]; c.fillRect(p.x - 44, -h + 2, 88, 4); for (let i = -40; i < 40; i += 8) c.fillRect(p.x + i, -h + 6, 3, 2 + (i * i) % 5);
  }
  function drawHeart(h) {
    const k = clamp((T - h.t - 0.4) / 0.3, 0, 1), y = h.y + (calm() ? 0 : Math.sin(T * 3) * 4), q = 6.5 * k; if (!k) return;
    c.save(); c.translate(h.x - 5 * q, y - 4.5 * q); c.fillStyle = '#fff1dc'; c.globalAlpha = 0.35; c.fillRect(-q, -q, 12 * q, 11 * q); c.globalAlpha = 1;
    [[1, 0, 3], [6, 0, 3], [0, 1, 10], [0, 2, 10], [0, 3, 10], [1, 4, 8], [2, 5, 6], [3, 6, 4], [4, 7, 2]].forEach(([a, b, w]) => { c.fillStyle = '#4a0f22'; c.fillRect(a * q - 2, b * q - 2, w * q + 4, q + 4); });
    [[1, 0, 3], [6, 0, 3], [0, 1, 10], [0, 2, 10], [0, 3, 10], [1, 4, 8], [2, 5, 6], [3, 6, 4], [4, 7, 2]].forEach(([a, b, w]) => { c.fillStyle = '#ff5f6d'; c.fillRect(a * q, b * q, w * q, q + 0.5); }); c.fillStyle = '#ffd6d6'; c.fillRect(2 * q, q, q, q); c.fillRect(q, 2 * q, q, q); c.restore();
  }
  function drawMon(p, i) {
    const a = p.a; if (!a.ok) return;
    c.save(); c.translate(p.x + p.knock + (p.hurt > 0.2 && !calm() ? Math.sin(T * 70) * 3 * p.hurt : 0), -p.vh); if (p.dizzy) c.rotate(Math.sin((T - p.dizzy) * 5) * 0.12);
    if (!p.ko) { c.fillStyle = 'rgba(20,5,20,.35)'; c.beginPath(); c.ellipse(0, 3, 32, 6, 0, 0, TAU); c.fill(); }
    else { const k = Math.min(1, (T - p.ko) / 0.9), spin = calm() ? 0 : 1; c.translate(p.kd * k * (spin ? 150 : 46), -Math.sin(k * Math.PI) * 170 * spin - k * 22 + k * p.vh); c.rotate(p.kd * (k * 1.5 + (k < 1 ? k * TAU * spin : 0))); if (k >= 1) c.translate(0, 22); }
    c.translate(p.f * (p.lunge * 16 - p.pull * 10), 0); c.rotate(p.f * (p.lunge * 0.16 - p.pull * 0.13));
    c.save(); c.scale(p.walk ? Math.sign(p.tx - p.x) : p.f, 1); const k = a.k; if (p.hurt > 0.35 && !calm()) c.globalAlpha = 0.45 + 0.55 * (Math.floor(T * 24) % 2);
    if (a.live && !p.walk && !p.joy) c.drawImage(a.live, Math.floor(T / (calm() ? 0.16 : 0.08)) % 24 * 128, 0, 128, 128, (-8 - a.hx) * k, -126 * k, 128 * k, 128 * k);
    else c.drawImage(a.im, Math.floor(T / 0.09) % 8 * 112, (p.joy ? 2 : 1) * 112, 112, 112, -a.hx * k, -108 * k, 112 * k, 112 * k);
    c.restore();
    p.stuck.forEach((s) => drawSpear({ x: s.dx, y: s.dy, a: s.a + Math.exp(-(T - s.w) * 5) * Math.sin((T - s.w) * 50) * 0.14, col: s.col, kind: s.kind }, 16)); if (p.dizzy) for (let q = 0; q < 4; q++) { const a = T * (calm() ? 1 : 4) + q * 1.57; c.fillStyle = q % 2 ? '#ffd27a' : '#fff1dc'; c.fillRect(Math.cos(a) * 30 - 3, -92 + Math.sin(a) * 8, 7, 7); } c.restore();
    if (((S.fin && S.fin.w === p && !S.fin.go) || S.st === 'aim' || S.st === 'ready') && (S.fin || S.turn === i) && mode === 'play') drawSpear({ x: p.x - HAND.x * p.f - Math.cos(p.ang) * p.f * p.pull * 20, y: HAND.y - p.vh + Math.sin(p.ang) * p.pull * 20 + (p.pull ? 0 : Math.sin(T * 3) * 2), a: Math.atan2(-Math.sin(p.ang), Math.cos(p.ang) * p.f), col: a.col, kind: S.use ? p.sp : '' });
  }
  function drawWall(w) {
    const k = clamp((T - w.t - 0.3) / 0.35, 0, 1), h = w.h * k, x = w.x - w.w / 2, d = place === 'snow' ? ['#2b3a5e', '#5d7399', '#8fa8c9', '#eaf4fb'] : ['#3a1a2e', '#7d5462', '#a87c7c', '#ffb37a']; if (!k) return;
    c.fillStyle = d[0]; c.fillRect(x - 3, -h - 3, w.w + 6, h + 8); c.fillStyle = d[1]; c.fillRect(x, -h, w.w, h + 4);
    for (let y = 0, r = 0; y < h; y += 15, r++) { c.fillStyle = d[2]; c.fillRect(x + (r % 2 ? 2 : 15), -h + y + 2, 15, 5); c.fillStyle = d[0]; c.fillRect(x, -h + y + 12, w.w, 2); c.fillRect(x + (r % 2 ? 19 : 11), -h + y, 2, 12); }
    c.fillStyle = d[3]; c.fillRect(x - 3, -h - 3, w.w + 6, 4);
  }
  function drawGuide() {   // 내가 겨눌 때: 지난번에 간 길(흐린 점) + 날아갈 길 앞부분(바람은 안 넣어요)
    const p = S.p[S.turn]; if (S.st !== 'aim' || !human()) return;
    c.fillStyle = p.a.col; c.globalAlpha = 0.55; p.trail.forEach(([x, y]) => c.fillRect(p.x + x - 1.5, y - 1.5, 3, 3)); c.globalAlpha = 1;
    if (!drag || !drag.p) return;
    const s = aimShot(p, p.ang, p.pull, ''), N = Math.min(80, Math.floor(30 + p.pull * 40));
    for (let i = 1; i < N; i++) { step(s, 1 / 60, 0); if (i % 3) continue; const q = 6 - i / N * 3, [x, y] = tip(s); c.globalAlpha = 1 - i / (N + 4) * 0.9; c.fillStyle = '#3a1020'; c.fillRect(x - q / 2 - 1, y - q / 2 - 1, q + 2, q + 2); c.fillStyle = '#ffe9a8'; c.fillRect(x - q / 2, y - q / 2, q, q); }
    c.globalAlpha = 1;
  }
  function draw() {
    c.setTransform(DPR, 0, 0, DPR, 0, 0); const by = baseY(), gy = by - cam.y * cam.z * 0.9; c.translate(shake * Math.sin(T * 90), shake * Math.cos(T * 77));
    BG.drawPlace(c, PL[place], W, H, cam, gy, by, T);
    c.save(); c.translate(W / 2, gy); c.scale(cam.z, cam.z); c.translate(-cam.x, 0);
    if (S) {
      S.ground.forEach((s) => drawSpear(Object.assign({}, s, { a: s.a + Math.exp(-(T - s.w) * 5) * Math.sin((T - s.w) * 46) * 0.16 }), 14)); if (S.wall) drawWall(S.wall); S.p.forEach(drawHill); if (S.heart) drawHeart(S.heart);
      drawGuide(); S.p.forEach(drawMon); if (S.fin) drawFin(); S.flying.forEach((s) => { if (!s.done) drawSpear(s); });
    }
    bits.forEach((b) => { c.globalAlpha = Math.min(1, b.l * 2) * (b.air ? 0.75 : 1); c.fillStyle = b.c; c.fillRect(b.x, b.y, b.s + (b.air && place === 'dusk' ? 2 : 0), b.s); }); c.globalAlpha = 1;
    c.restore(); BG.drawFront(c, PL[place], W, H, cam, gy, by);
    texts.forEach((t) => { const a = T - t.t0, z = (t.big ? 30 : 24) * (a < 0.1 && !calm() ? 1.8 - a * 8 : 1); c.globalAlpha = clamp((1.5 - a) * 3, 0, 1); c.font = z + 'px Galmuri, sans-serif'; c.textAlign = 'center'; c.lineWidth = 7; c.lineJoin = 'round'; c.strokeStyle = '#3a1020'; c.fillStyle = t.col; const hw = c.measureText(t.t).width / 2 + 8, x = clamp(W / 2 + (t.x - cam.x) * cam.z, hw, W - hw), y = Math.max(128, gy + t.y * cam.z - a * 22); c.strokeText(t.t, x, y); c.fillText(t.t, x, y); }); c.globalAlpha = 1;
    if (S && mode === 'play' && (S.st === 'aim' || S.st === 'ready')) drawFar(S.p[S.turn], S.p[1 - S.turn], gy);
    if (flash > 0) { c.fillStyle = `rgba(255,250,235,${flash})`; c.fillRect(-20, -20, W + 40, H + 40); }
  }
  // 화면 밖에 있는 상대: 그쪽 가장자리에 얼굴과 거리
  function drawFar(me, foe, gy) {
    const X = W / 2 + (foe.tx - cam.x) * cam.z; if (X > 40 && X < W - 40) return; const r = X > W / 2, w = 74, x = r ? W - w - 6 : 6, y = Math.round(clamp(gy - (foe.h + 60) * cam.z - 40, 128, H - 110)), t = meters(S.d) + 'm', k = foe.pic || (foe.pic = facePic(foe.p, 88, foe.f < 0)), n = calm() ? 0 : Math.round(Math.sin(T * 5) * 2);
    c.fillStyle = 'rgba(48,18,40,.9)'; c.fillRect(x, y, w, 76); c.strokeStyle = '#8d3f58'; c.lineWidth = 2; c.strokeRect(x, y, w, 76); c.drawImage(k, x + w / 2 - 22, y + 4, 44, 44);
    c.fillStyle = '#ffd27a'; c.font = '17px Galmuri, sans-serif'; c.textAlign = 'center'; c.fillText(t, x + w / 2 + (r ? -6 : 6), y + 67); const ax = (r ? x + w - 13 : x + 13) + n, d = r ? 1 : -1; for (let i = 0; i < 4; i++) c.fillRect(ax + d * i * 2 - 1, y + 61 - (3 - i) * 2, 3, (3 - i) * 4 + 2);
  }
  // 아래 칸: 조준 패드. 지난번에 던진 자리를 동그라미로 남겨서 조금씩 고쳐 던질 수 있어요
  function drawPad() {
    if (!PH || !S || mode !== 'play') return; const g = pc, h = PH - 4, on = S.st === 'aim' && human(), p = S.p[S.turn], f = on ? p.f : 1, ox = f > 0 ? W * 0.86 : W * 0.14, oy = 44, R = pullMax(), ci = (x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a || 0, b || TAU); };
    const spot = (q, ang) => { const d = 14 + (R - 14) * q; return [ox - f * d * Math.cos(ang), oy + d * Math.sin(ang)]; };
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, h); g.globalAlpha = on ? 1 : 0.35; g.textAlign = 'center'; g.lineWidth = 2;
    [0.25, 0.5, 0.75, 1].forEach((q) => { const r = 14 + (R - 14) * q, x = ox - f * r; g.strokeStyle = q === 1 ? '#8d3f58' : '#6a2f4c'; ci(ox, oy, r, f > 0 ? Math.PI / 2 : 0.001, f > 0 ? Math.PI * 1.03 : Math.PI / 2); g.stroke(); g.fillStyle = '#b98089'; g.font = '13px Galmuri, sans-serif'; if (x > 14 && x < W - 14) g.fillText(q * 100, x, oy - 12); });
    [30, 45, 60].forEach((a) => { const C1 = Math.cos(a * D2R), S1 = Math.sin(a * D2R); g.strokeStyle = '#5a2743'; g.beginPath(); g.moveTo(ox - f * 30 * C1, oy + 30 * S1); g.lineTo(ox - f * R * C1, oy + R * S1); g.stroke(); });
    if (on && p.last) { const [x, y] = spot(p.last[1], p.last[0]); g.strokeStyle = g.fillStyle = '#fff1dc'; g.setLineDash([3, 4]); ci(x, y, 11); g.stroke(); g.setLineDash([]); g.fillText(p.miss && p.miss.v && !p.miss.wall ? `지난번 ${meters(p.miss.v)}m ${p.miss.v < 0 ? '모자람' : '넘음'}` : p.miss && p.miss.wall ? '지난번 바위에 막힘' : '지난번', clamp(x, 70, W - 70), Math.min(h - 6, y + 27)); }
    g.fillStyle = '#ffd27a'; g.fillRect(ox - 6, oy - 6, 12, 12);
    if (drag && drag.p) { const [x, y] = spot(drag.p, p.ang); g.strokeStyle = '#ffd27a'; g.lineWidth = 4; g.beginPath(); g.moveTo(ox, oy); g.lineTo(x, y); g.stroke(); g.fillStyle = '#ff7a52'; ci(x, y, 15); g.fill(); g.strokeStyle = '#fff1dc'; g.lineWidth = 3; g.stroke(); }
    else if (on) { g.fillStyle = '#fff1dc'; g.font = '16px Galmuri, sans-serif'; g.fillText(`아무 데나 짚고 ${f > 0 ? '왼쪽' : '오른쪽'} 아래로 당겨요`, W / 2, h * 0.52); }
    g.globalAlpha = 1;
  }
  function frame(dt) {
    if (S && S.due) { const l = (S.due - Date.now()) / 1000; if (l <= 0) { const p = S.p[0], q = drag && drag.p; drag = null; launch(q ? p.ang : 45 * D2R, q || 0.3); } else if (l < 8 && !drag) hint(`${Math.ceil(l)}초 안에 던져요!`); }
    if (stop > 0) stop -= dt; else tick(dt * slow);
    flash = Math.max(0, flash - dt * 2.4); shake *= Math.exp(-7 * dt); const k = 1 - Math.exp(-(S && (S.st === 'fly' || (S.fin && S.fin.go && !S.fin.hit)) ? 10 : 4) * dt); cam.x = lerp(cam.x, goal.x, k); cam.y = lerp(cam.y, goal.y, k); cam.z = lerp(cam.z, goal.z, k);
    draw(); drawPad();
  }
  // 친구와 하는 판을 바로 끝내요 (포기·끊김). 결과 창의 버튼은 spear-live.js card()
  function stopNow(t, sub) { if (!S || !raf) return; S.st = 'over'; S.fin = null; S.live = S.live || { card(b) { window.AppSpearLive.card(b); } }; waits = []; drag = null; M = null; clearInterval(mini.t); mode = 'end'; fit(); lock(); seeBoth(); result(t, sub); }
  let raf = 0, last = 0, manual = false;
  const loop = (t) => { raf = requestAnimationFrame(loop); if (manual) return; frame(Math.min(0.033, (t - last) / 1000 || 0)); last = t; };

  // ---------- 손가락 ----------
  const pullMax = () => Math.min(330, W * 0.8);   // 이만큼 당기면 힘 100. 길수록 손가락이 조금 흔들려도 덜 바뀌어요 (1/2 사용자 "휴대폰에서 세로라 그런지 조준이 힘들긴 하네")
  const at = (e) => { const r = pd.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function down(e) { if (mode !== 'play' || S.st !== 'aim' || !human() || drag) return; const [x, y] = at(e); try { pd.setPointerCapture(e.pointerId); } catch (x2) { /* 없어도 돼요 */ } drag = { id: e.pointerId, x0: x, y0: y, x, y, rx: x, ry: y, p: 0, n: 0 }; }
  function moveTo(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const [x, y] = at(e), sm = clamp(Math.hypot(x - drag.rx, y - drag.ry) / 9, 0.3, 1); drag.rx = x; drag.ry = y; drag.x += (x - drag.x) * sm; drag.y += (y - drag.y) * sm;   // 천천히 움직이면 더 조금씩
    const p = S.p[S.turn], dx = (drag.x0 - drag.x) * p.f, dy = drag.y - drag.y0, d = Math.hypot(dx, dy); if (d < 14) { drag.p = p.pull = 0; $('spAim').hidden = true; return; }
    const r = Math.atan2(dy, dx); p.ang = r > 2.6 ? 85 * D2R : clamp(r, -10 * D2R, 85 * D2R); p.pull = drag.p = clamp((d - 14) / (pullMax() - 14), 0.01, 1);
    const n = Math.floor(p.pull * 12); if (n !== drag.n) { drag.n = n; sfx('spPull', n); }
    $('spAim').hidden = false; $('spDeg').textContent = Math.round(p.ang / D2R) + '°'; $('spPow').textContent = Math.round(p.pull * 100); $('spBar').style.width = p.pull * 100 + '%'; $('spLast').hidden = !p.last; if (p.last) $('spLast').style.left = p.last[1] * 100 + '%';
    hint(''); if (S.live) S.live.aim(Math.round(p.ang / D2R), Math.round(p.pull * 100));
  }
  function up(e) {
    if (!drag || e.pointerId !== drag.id) return; const p = S.p[S.turn], q = drag.p; drag = null; $('spAim').hidden = true;
    if (q > 0 && e.type === 'pointerup') launch(p.ang, q); else { p.pull = 0; hint('조금 더 길게 당겨 봐요'); }
  }

  // ---------- 처음 화면 ----------
  let friends = false;
  function menu() {
    if (!box().isConnected || !built) return; mode = 'menu'; fit(); lock(); pickMe(); if (!foeP) foeP = anyFoe(); setup({ me: meP, foe: foeP }); S.st = 'idle'; S.p.forEach((p, i) => { p.x = p.tx = i ? 78 : -78; });
    show('spMenu'); hint(''); $('spBan').classList.remove('on'); panel();
    goal = { x: 0, y: clamp((baseY() - ($('spPanel').getBoundingClientRect().top - cv.getBoundingClientRect().top - 30)) / (Math.min(1.4, W / 290) * 0.9), 0, 400), z: Math.min(1.4, W / 290) }; cam = Object.assign({}, goal);
  }
  function panel() {
    const b = $('spPanel'), btn = (t, f, k) => { const e = el('button', k || '', t); e.type = 'button'; e.addEventListener('click', f); return e; }; b.textContent = '';
    if (friends) { const h = el('div', 'sp-row'); h.appendChild(el('h2', '', '누구와 붙을까요?')); h.appendChild(btn('돌아가기', () => { friends = false; menu(); })); b.appendChild(h); const l = el('div', 'sp-list'); b.appendChild(l); window.AppSpearLive.list(l, ctx); return; }
    b.appendChild(el('h2', '', meP.loan ? '빌려 쓰는 선수 (내 몬스터가 생기면 바꿀 수 있어요)' : '내 선수')); b.appendChild(strip((p) => { S.p[0].p = p; S.p[0].a = artOf(p); S.p[0].lunge = 1; }));
    if (window.AppSpearLive && window.AppSpearLive.on()) b.appendChild(btn('친구와 실시간 대결', () => { friends = true; menu(); }, 'go'));
    const q = el('div', 'sp-row sp-row--lv'); q.appendChild(el('h2', '', '컴퓨터 실력')); ['살살', '보통', '매콤'].forEach((t, i) => q.appendChild(btn(t, () => { lv = i; LS('spearLv', i); sfx('tok', 4); q.querySelectorAll('button').forEach((x, j) => x.classList.toggle('on', j === i)); }, i === lv ? 'on' : ''))); b.appendChild(q);
    const g = el('div', 'sp-two'); g.appendChild(btn('연습하기', () => start(() => { const k = KINDS[Math.floor(Math.random() * 3)]; return { me: meP, foe: foeP, sp: [k, k] }; }))); g.appendChild(btn('2048부터', practice));
    g.appendChild(btn('한 폰으로 둘', () => start(() => { const k = KINDS[Math.floor(Math.random() * 3)]; return { me: meP, foe: foeP, sp: [k, k], duo: true, names: ['왼쪽 선수', '오른쪽 선수'] }; }))); b.appendChild(g);
  }
  let again = () => menu();
  function start(mk) { again = () => { foeP = anyFoe(); begin(mk()); }; begin(mk()); }

  // ---------- 30초 2048 ----------
  let B = null, M = null;
  const COL = { 2: '#f3e3cf', 4: '#f2cf9f', 8: '#ffae6b', 16: '#ff8c5a', 32: '#ff6a52', 64: '#e8455a', 128: '#ffd27a', 256: '#ffc04a', 512: '#ffe9a8' };
  function spawn() { const z = B.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0); if (!z.length) return -1; const i = z[Math.floor(Math.random() * z.length)]; B[i] = Math.random() < 0.9 ? 2 : 4; return i; }
  function paint(nw, mg) { $('spGrid').innerHTML = B.map((v, i) => `<div class="${i === nw ? 'n' : mg && mg.includes(i) ? 'm' : ''}" style="${v ? `background:${COL[v] || '#fff'};color:#3a1020` : ''}">${v || ''}</div>`).join(''); const x = Math.max(...B); $('spMe').textContent = x; if (x > M.top) { M.top = x; if (M.o.onTop) M.o.onTop(x); } }
  function slide(d) {
    if (mode !== 'mini' || !M || Date.now() < M.go || Date.now() >= M.go + 30000) return; const old = B.join(), mg = [];
    for (let k = 0; k < 4; k++) {
      const ix = [0, 1, 2, 3].map((j) => (d === 0 ? k * 4 + j : d === 1 ? k * 4 + 3 - j : d === 2 ? j * 4 + k : (3 - j) * 4 + k)), v = ix.map((i) => B[i]).filter(Boolean), o = [];
      for (let i = 0; i < v.length; i++) if (v[i] === v[i + 1]) { mg.push(ix[o.length]); o.push(v[i] * 2); M.score += v[i] * 2; i++; } else o.push(v[i]);
      ix.forEach((i, j) => { B[i] = o[j] || 0; });
    }
    if (B.join() === old) return; if (mg.length) sfx('merge', mg.map((i) => B[i])); else sfx('move'); paint(spawn(), mg);
    if (!B.includes(0) && !B.some((v, i) => (i % 4 < 3 && v === B[i + 1]) || v === B[i + 4])) { const x = Math.max(...B); B = B.map((_, i) => (i ? 0 : x)); paint(spawn()); }   // 꽉 막히면 가장 큰 타일만 남기고 이어서
  }
  // o: { goAt(이 기기 시각), foeName, foeTop() 상대 최고 타일, onTop(내 최고 타일), done(타일, 점수) }
  function mini(o) {
    if (o.foe) { setup({ me: o.me, foe: o.foe }); S.st = 'idle'; }
    mode = 'mini'; fit(); lock(); show('spMini'); hint(''); M = { o, go: o.goAt, top: 0, score: 0 }; const m = M; B = Array(16).fill(0); spawn(); paint(spawn()); $('spFoeN').textContent = o.foeName || '상대'; $('spMiniP').textContent = '밀어서 움직여요';
    clearInterval(mini.t); let cnt = 0;
    mini.t = setInterval(() => {
      if (M !== m || mode !== 'mini') { clearInterval(mini.t); return; }
      const w = (m.go - Date.now()) / 1000, l = w + 30; $('spT').textContent = w > 0 ? '준비 ' + Math.ceil(w) : Math.max(0, Math.ceil(l)); if (w > 0 && Math.ceil(w) !== cnt) { cnt = Math.ceil(w); sfx('tok', 4); } $('spFoe').textContent = o.foeTop();
      if (l <= 0) { clearInterval(mini.t); sfx('bell'); $('spMiniP').textContent = '끝! 상대 기록을 기다려요'; o.done(m.top, m.score); }
    }, 150);
  }
  // 창 고르기: win 이면 내가 골라요 (pick(종류)), 아니면 상대가 고르는 동안 기다려요
  function gift(o) {
    mode = 'gift'; fit(); lock(); show('spGift'); $('spGiftT').textContent = `내 타일 ${o.me}, 상대 타일 ${o.foe}.${o.tie ? ' 점수로 갈랐어요.' : ''} ${o.win ? '내가 먼저 던져요! 창을 하나 골라요' : '상대가 먼저 던지고 특별한 창도 가져가요'}`; const l = $('spGiftL'); l.textContent = ''; sfx(o.win ? 'win' : 'tok', 4);
    if (!o.win && o.wait) { l.appendChild(el('p', '', '상대가 창을 고르고 있어요…')); return; }
    (o.win ? KINDS : ['']).forEach((k) => { const b = el('button', k ? '' : 'go', k ? null : '받아 주마'); b.type = 'button'; if (k) { b.appendChild(el('b', '', SP[k][0])); b.appendChild(document.createTextNode(SP[k][1])); } b.addEventListener('click', () => { if (mode === 'gift') o.pick(k); }); l.appendChild(b); });
  }
  function practice() {
    again = () => { foeP = anyFoe(); practice(); }; const top = [32, 64, 128][lv] * (Math.random() < 0.35 ? 2 : 1), n = Math.log2(top) - 1, t0 = Date.now() + 3000, foe = foeP;
    mini({ goAt: t0, foeTop: () => 2 ** Math.min(n + 1, 1 + Math.floor(Math.pow(clamp((Date.now() - t0) / 30000, 0, 1), 0.6) * (n + 0.6))), done: (a) => { const win = a >= top; gift({ me: a, foe: top, win, pick: (k) => begin({ me: meP, foe, first: win ? 0 : 1, sp: win ? [k, ''] : ['', KINDS[Math.floor(Math.random() * 3)]] }) }); } });
  }

  // ---------- 누르기 ----------
  function bind() {
    pd.addEventListener('pointerdown', down); pd.addEventListener('pointermove', moveTo); pd.addEventListener('pointerup', up); pd.addEventListener('pointercancel', up);
    $('spUse').addEventListener('click', () => { if (!S || S.st !== 'aim') return; S.use = !S.use; sfx('tok', 4); useBtn(); });
    $('spBack').addEventListener('click', () => ctx.back());
    const leave = (f) => { if (window.confirm('그만하면 진 걸로 끝나요. 그만할까요?')) f(); };
    $('spMiniQ').addEventListener('click', () => { if (M && M.o.quit) leave(M.o.quit); else { M = null; menu(); } });
    $('spQuit').addEventListener('click', () => { if (S.live) leave(S.live.quit); else menu(); });
    let sw = null; const mn = $('spMini');
    mn.addEventListener('pointerdown', (e) => { sw = [e.clientX, e.clientY]; });
    mn.addEventListener('pointermove', (e) => { if (!sw) return; const x = e.clientX - sw[0], y = e.clientY - sw[1]; if (Math.max(Math.abs(x), Math.abs(y)) < 24) return; sw = null; slide(Math.abs(x) > Math.abs(y) ? (x < 0 ? 0 : 1) : y < 0 ? 2 : 3); });
    ['pointerup', 'pointercancel'].forEach((n) => mn.addEventListener(n, () => { sw = null; }));
    document.addEventListener('keydown', (e) => { const d = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key); if (d >= 0 && mode === 'mini' && raf) { e.preventDefault(); slide(d); } });
    // 던지거나 2048 을 하는 동안 화면이 딸려 움직이지 않게 (고르는 줄·친구 목록은 밀 수 있게)
    box().addEventListener('touchmove', (e) => { if (e.cancelable && !e.target.closest('.sp-pick, .sp-list')) e.preventDefault(); }, { passive: false });
  }
  // 판 도중인지 <html data-spear> 에 적어요: 다른 신청 띠를 숨기고(spear.css), 밀어서 뒤로 가기를 막아요(app.js · game.js)
  function lock() { const on = !!raf && (mode === 'play' || mode === 'mini' || mode === 'gift'); if (on) document.documentElement.dataset.spear = 'play'; else delete document.documentElement.dataset.spear; }
  function open(x) { ctx = x || {}; build(); if (raf) return; raf = requestAnimationFrame(loop); last = performance.now(); fit(); document.documentElement.classList.add('spear-on'); if (mode === 'menu' || mode === 'end' || !S) menu(); }
  function close() { if (!raf) return; cancelAnimationFrame(raf); raf = 0; clearInterval(mini.t); mode = 'menu'; drag = null; S = null; M = null; friends = false; document.documentElement.classList.remove('spear-on'); lock(); }
  window.addEventListener('screenchange', (e) => { if (e.detail !== 'spear') close(); });
  let own = ''; window.addEventListener('gold:change', () => { if (!raf || mode !== 'menu' || friends) return; const k = roster().map((p) => p.m.id + p.stage).join(); if (k !== own) { own = k; menu(); } });   // 처음 화면을 먼저 열고 내 몬스터가 나중에 온 경우

  window.AppSpear = { open, menu, begin, mini, gift, result, remote, remoteAim, hint, stop: stopNow,
    turnNo: () => (S ? { i: S.i, mine: S.st === 'aim' && S.turn === 0, wait: S.st === 'aim' && S.turn === 1, ms: Date.now() - (S.tAt || 0) } : { i: -1 }),
    strip, pickMe, nameP, facePic, KINDS, say, get me() { return meP || pickMe(); },
    covered: () => (raf && document.documentElement.dataset.spear === 'play' ? 'play' : window.AppSpearLive ? window.AppSpearLive.covered() : ''),
    emo(side, t) { const b = $('spEmo'), e = el('span', side ? 'r' : '', t); b.querySelectorAll(side ? '.r' : ':not(.r)').forEach((x) => x.remove()); b.appendChild(e); setTimeout(() => e.remove(), 2200); },
    _debug: { get S() { return S; }, get mode() { return mode; }, get cam() { return cam; }, bot(a) { BOT = a; }, get B() { return B; }, launch, aimShot, step, touch, frame, faceOf, D2R, manual(v) { manual = v; }, lv(n) { lv = n; }, DT } };
})();
