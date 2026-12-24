// 몬스터 파견 (12/24) — 화면 #dispatch, 모양은 css/dispatch.css
// - 파티에 없는 몬스터 1~3마리를 2·4·8시간 여행 보내고 보상(경험치·조각·골드·가끔 알 뽑기권)을 받아요. 실패는 없고 '대성공' 확률만 있어요
// - 저장 (규칙 변경 없음, owned 안 표시. 읽기는 monster.js parse 의 trips·away·tripN, 쓰기는 여기):
//     'mnj:<칸 1~3>:<파견지>:<시간>:<떠난 분>:<대성공 %>'  'mnh:<칸>:<몬스터>'  'mno:3' 3번 칸 열림  'mny:<YYYYMMDD>:<횟수>' 오늘 보낸 횟수
//     대성공 확률은 떠날 때 정해서 적어 둬요 (그 뒤에 조건이 바뀌어도 그대로)
// - 파견 간 몬스터는 파티(monster.js)·키우미집·교환소(trade.js, functions/logic.js monBusy)에 못 넣어요
// - 돌아온 알림은 서버 함수 g2048TripPush (10분마다)
// - 새 파견지: images/monsters/trip/<id>.webp(960×640, 아래 1/3 이 바닥)를 넣고 PLACES 에 한 줄 (id 는 소문자·숫자 9자까지)
(() => {
  'use strict';

  // ============ 설정 ============
  const SLOT3 = 1000, PER_DAY = 4, OPEN = 4, TEAM = 3, MAX_C = 80;   // 3번째 칸 골드 · 하루 횟수 · 하루에 열리는 곳 · 한 팀 최대 · 대성공 최대 %
  // xp 1마리마다, p = 조각 기대 개수(1.2 = 1개 확정 + 20% 로 하나 더), egg = 대성공 때 알 뽑기권 확률. [보통, 대성공]
  const PAY = {
    2: { xp: [6000, 9000], gold: [8, 10], p: [0.15, 0.3], egg: 0 },
    4: { xp: [11000, 16500], gold: [14, 18], p: [0.3, 0.6], egg: 0 },
    8: { xp: [20000, 30000], gold: [20, 25], p: [0.6, 1.2], egg: 0.1 }
  };
  const FRAG_W = { n: 65, a: 30, r: 5 };                                  // 조각 등급 %
  const BASE = 10, BY_ST = { 1: 0, 2: 5, 3: 10 }, BY_G = { n: 0, a: 0, r: 1, h: 2, l: 3 }, BY_COND = 20;   // 대성공 %
  const SP = { luck: '대성공 +10%', xp: '경험치 +20%', frag: '조각 +10%' };   // 파견지마다 하나 (sp)
  // room = 이미 있는 몬스터 방 배경, 없으면 trip 폴더
  // log = 여행 중 한 줄, ok·big = 돌아왔을 때 일기 (보통 / 대성공). {a} {b} = 간 몬스터 이름, {a이} = 이/가 {a은} = 은/는 {a을} = 을/를
  const PLACES = [
    { id: 'meadow', room: 1, name: '모험의 시골길', t: ['grass', 'water', 'elec'], sp: 'luck',
      log: ['{a이} 풀숲이 바스락거릴 때마다 멈춰 서요.', '{a이} 표지판을 거꾸로 읽고 왔던 길을 한 번 더 걸었어요.', '{a이} 밀밭에서 머리만 내놓고 숨바꼭질 중이에요.', '{a은} 언덕 위에서 도시락을 먹었어요. 아직 아침인데요.'],
      ok: ['{a이} 갈림길마다 왼쪽만 골랐더니 마을 한 바퀴를 돌았어요. 그래도 다리는 튼튼해졌대요.', '{a은} 울타리 고치는 할머니를 도와드리고 간식을 받아 왔어요.'],
      big: ['{a이} 키 큰 풀숲에 뛰어들었다가 발에 딱딱한 게 걸렸어요. 누가 두고 간 보물 주머니였어요!', '소나기를 피하던 {a이} 헛간에서 낡은 지도를 찾았어요. 표시된 나무 밑을 팠더니 정말 나왔어요!'] },
    { id: 'digital', room: 1, name: '디지털 숲', t: ['elec', 'cosmic', 'grass'], sp: 'xp',
      log: ['{a이} 네모난 나뭇잎을 세다가 1024에서 잠들었어요.', '{a의} 그림자가 0.5초 늦게 따라와요.', '{a이} 오래된 단말기에 인사했더니 단말기도 인사했어요.', '{a은} 숲이 새로고침될 때마다 깜짝 놀라요.'],
      ok: ['{a은} 숲 끝까지 갔다가 화면 밖이라서 돌아왔어요.', '{a이} 버그를 한 마리 잡았어요. 진짜 벌레였어요.'],
      big: ['{a이} 단말기 비밀번호를 한 번에 맞혔어요. 2048이었대요. 숨은 폴더에 보물이 가득했어요!', '길을 막던 오류 창을 {a이} 머리로 밀었더니 창 뒤에서 선물이 쏟아졌어요!'] },
    { id: 'ruins', room: 1, name: '고대 석판 유적', t: ['dark', 'light'], sp: 'frag',
      log: ['{a이} 석판 그림과 눈싸움을 하고 있어요. 지금은 지는 중이에요.', '{a이} 횃불 앞에서 그림자 놀이를 해요.', '{a은} 이상한 글자를 소리 내어 읽다가 스스로 무서워졌어요.', '{a이} 항아리를 세 번 두드렸더니 항아리가 네 번 두드렸어요.'],
      ok: ['{a이} 비밀 문인 줄 알고 벽을 온종일 밀었어요. 그냥 벽이었어요.', '{a은} 석판 먼지를 깨끗이 털어 주고 왔어요. 석판이 조금 웃은 것 같대요.'],
      big: ['{a이} 재채기를 하자 천장에서 돌이 떨어졌어요. 그런데 돌 안에 보물 상자가 들어 있었어요!', '석판이 낸 수수께끼에 {a이} "배고파요"라고 답했어요. 정답이었어요!'] },
    { id: 'shrine', room: 1, name: '요괴 신사 축제', t: ['fire', 'dark'], sp: 'luck',
      log: ['{a이} 노점 앞에서 움직이지 않아요. 세 번째 꼬치래요.', '{a이} 북소리에 맞춰 몸을 흔들어요.', '{a이} 가면을 썼더니 아무도 못 알아봐요. 본인만 그렇게 생각해요.', '{a은} 금붕어 건지기에서 종이만 다섯 장 썼어요.'],
      ok: ['{a이} 뽑은 운세는 소소한 길이었어요. 소소하게 기뻐하며 돌아왔어요.', '{a이} 줄을 섰는데 끝까지 가 보니 화장실 줄이었어요.'],
      big: ['{a이} 축제 길에서 길을 잃었어요. 그런데 가면 가게 뒤에서 반짝이는 상자를 찾았지 뭐예요!', '{a이} 등불을 주워 줬더니 주인이 꼬리가 여럿인 분이었어요. 답례가 어마어마해요!'] },
    // 12/24 사용자 그림 (원본 /mnt/project-files/monster/dispatch/original)
    { id: 'treasure', name: '보물섬 항구', t: ['water', 'fire'], sp: 'frag',
      log: ['{a이} 배 밑에서 갈매기와 빵을 두고 협상 중이에요.', '{a은} 선장 자리에 앉아 봤어요. 발이 안 닿아요.', '{a이} 밧줄에 걸려 자기를 묶었어요.', '{a이} 바다를 향해 큰 소리로 꿈을 외쳤어요. 꿈은 점심이래요.'],
      ok: ['{a은} 보물 지도를 샀는데 이 항구 안내도였어요.', '{a이} 갑판을 반짝반짝 닦고 품삯을 받아 왔어요.'],
      big: ['낚시하던 {a이} 헌 장화를 건졌어요. 그런데 장화 안에 금화가 가득했어요!', '{a이} 통에 숨어 졸다가 보물섬까지 다녀왔어요. 본인은 아직도 모르고 있어요!'] },
    { id: 'ninja', name: '바람골 닌자 마을', t: ['grass', 'fire', 'elec'], sp: 'xp',
      log: ['{a이} 나무 뒤에 숨었어요. 꼬리가 다 보여요.', '{a이} 물 위를 걸어 보려다 헤엄을 배웠어요.', '{a은} 통나무로 바꿔치기를 했는데 통나무가 더 잘생겼대요.', '{a이} 지붕 위를 달리다 간식 냄새에 멈췄어요.'],
      ok: ['{a은} 분신술 시험을 봤어요. 분신이 먼저 집에 가 버렸어요.', '{a이} 두루마리를 끝까지 펼쳤더니 국수 가게 차림표였어요.'],
      big: ['{a이} 마을 어르신의 잃어버린 고양이를 찾아 줬어요. 답례가 비밀 창고 열쇠였어요!', '훈련용 기둥을 {a이} 콩 때렸더니 뚝 부러지며 숨겨 둔 보물이 나왔어요!'] },
    { id: 'wall', name: '거대한 벽의 마을', t: ['light', 'fire'], sp: 'xp',
      log: ['{a이} 벽 높이를 재다가 목이 뻐근해졌어요.', '{a은} 벽 너머에서 난 쿵 소리를 못 들은 척하고 있어요.', '{a이} 건초 수레에서 뒹굴다 건초가 됐어요.', '{a이} 망루에서 내려오는 계단을 세다가 다시 올라갔어요.'],
      ok: ['{a이} 벽에 난 작은 금을 껌으로 막고 왔어요. 마을이 안전해졌대요.', '{a은} 하루 내내 보초를 섰어요. 나타난 건 배고픈 참새뿐이었어요.'],
      big: ['{a이} 벽에 기대자 벽돌 하나가 쏙 들어갔어요. 비밀 창고가 열렸어요!', '{a이} 줄을 타고 휙 날아 지붕에 걸린 보물 주머니를 낚아챘어요. 착지는 못 했어요!'] },
    { id: 'wisteria', name: '등꽃 피는 밤산', t: ['water', 'dark', 'fire'], sp: 'frag',
      log: ['{a이} 꽃잎을 머리에 얹고 얌전한 척해요.', '{a이} 숯 바구니를 지고 산을 오르고 있어요. 부탁받은 적은 없어요.', '{a은} 숨을 크게 쉬는 연습을 하다가 하품을 했어요.', '{a이} 돌계단에서 자기 발소리에 놀랐어요.'],
      ok: ['{a이} 숯 굽는 집에서 군고구마를 얻어먹고 왔어요. 코가 새까매요.', '{a은} 커다란 바위를 가르겠다고 노려봤어요. 바위는 무사해요.'],
      big: ['{a이} 재채기를 하자 등꽃이 우수수 떨어지고, 꽃 아래 묻힌 상자가 드러났어요!', '안개 속에서 길 잃은 아이를 {a이} 집에 데려다줬어요. 가족이 귀한 보물을 내줬어요!'] },
    { id: 'alchemy', name: '태엽 연금술 도시', t: ['elec', 'light'], sp: 'frag',
      log: ['{a이} 기차 시간표를 외우다가 기차를 놓쳤어요.', '{a이} 바닥 동그라미 위에서 손뼉을 쳐요. 아무 일도 안 일어나요.', '{a은} 톱니바퀴와 같은 속도로 돌다가 어지러워졌어요.', '{a이} 파란 물약 냄새를 맡고 파란 트림을 했어요.'],
      ok: ['{a이} 돌멩이를 금으로 바꾸려 했어요. 따뜻한 돌멩이가 됐어요.', '{a은} 고장 난 시계를 고쳤어요. 지금은 거꾸로 가요.'],
      big: ['{a이} 간식을 통에 떨어뜨렸는데 번쩍하더니 보물로 바뀌었어요. 간식은 돌아오지 않아요!', '{a이} 태엽을 끝까지 감자 시계탑 문이 열리고 선물이 굴러 나왔어요!'] },
    { id: 'canyon', name: '별구슬 황무지', t: ['fire', 'cosmic'], sp: 'xp',
      log: ['{a이} 손에 힘을 모으고 있어요. 벌써 세 시간째 기합만 넣어요.', '{a은} 바위기둥에 올라갔다가 내려오는 법을 고민해요.', '{a이} 무거운 도복을 입고 수련해요. 사실은 젖은 도복이에요.', '{a이} 저 멀리 번쩍이는 빛을 보고 못 본 척했어요.'],
      ok: ['{a은} 주먹으로 바위를 쳤어요. 바위가 이겼어요.', '{a이} 하얀 돔 집에서 우주만큼 큰 밥그릇을 비우고 왔어요.'],
      big: ['{a이} 주황색 구슬인 줄 알고 주운 귤 밑에 진짜 보물이 있었어요!', '{a이} 기합을 크게 넣자 땅이 갈라지고 묻혀 있던 보물이 튀어 올랐어요!'] },
    { id: 'moonlight', name: '달빛 변신 거리', t: ['light', 'cosmic'], sp: 'luck',
      log: ['{a이} 달을 보며 변신 자세를 연습해요. 변신은 안 했어요.', '{a이} 인형 뽑기에 이마를 대고 있어요.', '{a은} 보석 가게 유리에 비친 자기 모습에 반했어요.', '{a이} 장미 한 송이를 던지고 멋지게 돌아섰어요. 다시 주우러 갔어요.'],
      ok: ['{a은} 오락실에서 동전을 다 썼지만 최고 기록에 이름을 남겼어요.', '{a이} 리본을 묶다가 가로등과 한 몸이 됐어요.'],
      big: ['달빛이 비추자 {a이} 반짝하고 변신했어요. 3초뿐이었지만 보물 상자를 여는 데는 충분했어요!', '{a이} 인형 뽑기를 단번에 성공했어요. 인형 배 속에 보물이 들어 있었어요!'] },
    { id: 'skyisle', name: '구름 위 떠 있는 섬', t: ['grass', 'water', 'light'], sp: 'luck',
      log: ['{a이} 구름을 한 입 먹어 봤어요. 싱거웠대요.', '{a이} 섬 끝에서 아래를 보고 조용히 뒷걸음쳤어요.', '{a은} 오래된 나무뿌리를 베고 낮잠을 자요.', '{a이} 폭포가 어디로 떨어지는지 궁금해해요. 아래 사람들은 비인 줄 알아요.'],
      ok: ['{a은} 하늘 정원의 풀을 뽑아 주고 왔어요. 뽑고 보니 꽃이었어요.', '{a이} 바람을 타 보려다 잔디밭을 세 바퀴 굴렀어요.'],
      big: ['파란 수정이 빛나자 {a이} 둥실 떠올라 아무도 못 가 본 탑 꼭대기에서 보물을 찾았어요!', '{a이} 이끼 낀 돌문에 하품을 했더니 문이 열렸어요. 천 년 만에 온 손님이래요!'] }
  ];
  // 어디서나 나오는 글. 여럿이 갔을 때만 나오는 글엔 {b}
  const LOG = ['{a이} 길가의 돌멩이에게 이름을 지어 줬어요.', '{a은} 벌써 간식을 다 먹었어요.', '{a이} 셀카를 찍었는데 손가락만 나왔어요.', '{a이} 낮잠 자기 좋은 자리를 찾았어요.',
    '{a와} {b이} 누가 앞장설지 가위바위보를 해요. 열한 번째 비겼어요.', '{b이} 다리가 아프대요. {a이} 못 들은 척해요.', '{a이} 노래를 부르고 {b이} 박자를 놓쳐요.'];
  const OK = ['{a은} 특별한 일은 없었지만 바람이 좋았대요.', '{a이} 가방을 열어 보니 돌멩이가 가득했어요. 그중 하나는 쓸 만했어요.', '{a와} {b은} 싸우고 화해하고 또 싸웠어요. 많이 친해졌어요.'];
  const BIG = ['{a이} 넘어진 자리에 하필 보물 상자가 있었어요!', '{a이} 길을 잘못 든 덕분에 아무도 모르는 지름길과 보물을 찾았어요!', '{b이} 멈춰 서서 가리킨 곳을 {a이} 팠더니 정말 보물이 나왔어요!'];

  // ============ 도우미 ============
  const $ = (id) => document.getElementById(id);
  const M = () => window.AppMonster, G = () => window.AppGold;
  const nf = (n) => Number(n || 0).toLocaleString('ko-KR');
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn) { const b = el('button', cls, text); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; }
  const sfx = (n, a) => { try { if (window.AppSound) window.AppSound.play(n, a); } catch (e) { /* 소리는 없어도 돼요 */ } };
  let toastT = null;
  function toast(msg) { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2800); }
  const err = (m) => M().monErr(m);
  const placeOf = (id) => PLACES.find((p) => p.id === id) || { id: 'meadow', room: 1, name: '먼 곳', t: [], sp: 'luck' };
  const pic = (p) => `./images/monsters/${p.room ? 'rooms' : 'trip'}/${p.id}.webp`;
  const prop = (n, cls) => { const i = el('img', 'dpprop' + (cls ? ' ' + cls : '')); i.src = `./images/monsters/trip/p-${n}.webp`; i.alt = ''; return i; };   // bag 배낭 · chest 상자 · open 열린 상자 · diary 일기장
  const nowMin = () => Date.now() / 60000;
  const endOf = (t) => t.t + t.h * 60, isBack = (t) => nowMin() >= endOf(t);
  const day = () => G().dayKey().replace(/-/g, '');
  // 씨앗으로 늘 같은 값이 나오는 0~1 (모두에게 같은 오늘의 파견지, 다시 열어도 같은 일기)
  function rng(seed) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
  const mix = (list, r) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const JOSA = { 이: ['이', '가'], 은: ['은', '는'], 을: ['을', '를'], 와: ['과', '와'], 의: ['의', '의'] };
  const jong = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
  const fill = (s, a, b) => s.replace(/\{([ab])([이은을와의]?)\}/g, (_, k, j) => { const w = k === 'a' ? a : b; return w + (j ? JOSA[j][jong(w) ? 0 : 1] : ''); });
  const state = (owned) => { const o = owned || G().ownedList(), st = M().parse(o), r = o.map((x) => /^mny:(\d{8}):(\d{1,2})$/.exec(String(x))).find((x) => x && x[1] === day()); st.sent = r ? +r[2] : 0; return st; };

  // ============ 오늘의 파견지와 조건 ============
  // 둘째 조건: ok(고른 것) → 맞았는지, 고른 것 = [{ id, m, s }]
  const pals = (x, y) => window.AppBond && window.AppBond.LIST.some((b) => b.ms.includes(x) && b.ms.includes(y));
  const some = (f) => (t) => t.some(f);
  const COND = [
    { id: 's2', name: '2단 이상 1마리', ok: some((x) => x.s >= 2) },
    { id: 's3', name: '3단 1마리', ok: some((x) => x.s === 3) },
    { id: 'pal', name: '같은 무리 2마리', ok: (t) => t.some((x, i) => t.some((y, j) => j > i && pals(x.id, y.id))) },
    { id: 'low', name: '일반 등급 1마리', ok: some((x) => x.m.g === 'n') },
    { id: 's1', name: '1단 1마리 데려가기', ok: some((x) => x.s === 1) },
    { id: 'mix', name: '서로 다른 타입 3마리', ok: (t) => new Set(t.map((x) => M().typeOfM(x.m))).size >= 3 }
  ];
  // [{ p: 파견지, conds: [{ name, ok }] }]
  function today() {
    const r = rng('trip' + day()), cs = mix(COND, r);
    return mix(PLACES, r).slice(0, OPEN).map((p, i) => {
      const t = p.t[Math.floor(r() * p.t.length)];
      return { p, conds: [{ id: 't', type: t, name: `${M().typeInfo(t).name} 타입 1마리`, ok: some((x) => M().typeOfM(x.m) === t) }, cs[i % cs.length]] };
    });
  }
  const teamOf = (st, ids) => ids.filter((id) => id in st.mons).map((id) => { const m = M().monOf(id); return { id, m, s: M().stageOf(m, st.mons[id]) }; });
  const chance = (d, team) => (!team.length ? 0 : Math.min(MAX_C, BASE + (d.p.sp === 'luck' ? 10 : 0) + team.reduce((a, x) => a + BY_ST[x.s] + BY_G[x.m.g], 0) + d.conds.filter((c) => c.ok(team)).length * BY_COND));
  const payOf = (p, h, big) => { const y = PAY[h], k = big ? 1 : 0; return { xp: Math.round(y.xp[k] * (p.sp === 'xp' ? 1.2 : 1)), gold: y.gold[k], p: y.p[k] + (p.sp === 'frag' ? 0.1 : 0), egg: big ? y.egg : 0 }; };
  const pTxt = (x) => { const n = Math.floor(x + 1e-9), r = Math.round((x - n) * 100); return n ? `조각 ${n}개 확정` + (r ? ` (${r}%로 하나 더)` : '') : `조각 ${r}%`; };
  // 왜 못 보내는지 ('' = 보낼 수 있음)
  const whyNot = (st, id) => (id in st.away ? '파견 중' : st.party.includes(id) ? '파티' : Object.values(st.care).some((c) => c.id === id) ? '키우미집' : window.AppTrade && window.AppTrade.posted(id) ? '교환소' : '');

  const WHY = { '파견 중': '이미 파견 가 있어서', 파티: '파티에 있어서', 키우미집: '키우미집에 있어서', 교환소: '교환소에 올려 둬서' };

  // ============ 저장 ============
  const drop = (owned, k) => owned.filter((x) => !new RegExp(`^mn[jh]:${k}:`).test(String(x)));
  async function send(d, h, ids) {
    let k = '';
    const key = day();
    await G().monTx((cur) => {
      const st = state(cur.owned), team = teamOf(st, ids);
      if (st.sent >= PER_DAY) throw err('오늘 파견은 다 보냈어요. 내일 오전 6시부터 또 보낼 수 있어요.');
      if (key !== day() || !today().some((x) => x.p.id === d.p.id)) throw err('오늘의 파견지가 바뀌었어요. 다시 골라 주세요.');
      k = ['1', '2', '3'].slice(0, st.tripN).find((x) => !st.trips[x]) || '';
      if (!k) throw err('보낼 수 있는 칸이 꽉 찼어요.');
      if (Object.values(st.trips).some((t) => t.place === d.p.id)) throw err('이미 그곳에 가 있는 팀이 있어요.');
      if (!PAY[h] || !team.length || team.length > TEAM || team.length !== new Set(ids).size) throw err('보낼 몬스터를 다시 골라 주세요.');
      const bad = team.find((x) => whyNot(st, x.id));
      if (bad) throw err(`${M().nameOf(bad.m, bad.s)}: ${WHY[whyNot(st, bad.id)]} 지금은 못 보내요.`);
      cur.owned = [...drop(cur.owned, k).filter((x) => !/^mny:/.test(String(x))), `mny:${day()}:${st.sent + 1}`, `mnj:${k}:${d.p.id}:${h}:${Math.floor(nowMin())}:${chance(d, team)}`, ...team.map((x) => `mnh:${k}:${x.id}`)];
      return cur;
    });
    return k;
  }
  // 보상 받기 (돌아온 뒤). 받으면서 대성공을 굴려요
  async function claim(k) {
    let out = null;
    await G().monTx((cur) => {
      const st = state(cur.owned), t = st.trips[k];
      if (!t) throw err('이미 받았어요.');
      if (!isBack(t)) throw err('아직 여행 중이에요.');
      const p = placeOf(t.place), big = Math.random() * 100 < t.c, y = payOf(p, PAY[t.h] ? t.h : 2, big), frags = {};
      const mons = teamOf(st, t.ids).map((x) => {
        const x0 = st.mons[x.id], x1 = Math.min(999999999, x0 + y.xp); st.mons[x.id] = x1;
        return { id: x.id, m: x.m, x0, x1, from: x.s, to: M().stageOf(x.m, x1) };
      });
      let n = Math.floor(y.p + 1e-9); if (Math.random() < y.p - n) n++;
      for (let i = 0; i < n; i++) { let r = Math.random() * 100, g = 'n'; for (const q in FRAG_W) { if (r < FRAG_W[q]) { g = q; break; } r -= FRAG_W[q]; } frags[g] = (frags[g] || 0) + 1; st.frag[g] = (st.frag[g] || 0) + 1; }
      const egg = Math.random() < y.egg ? 1 : 0;
      cur.gold = (cur.gold || 0) + y.gold;
      let owned = M().repack(drop(cur.owned, k), st);
      if (egg) owned = G().withEggTk(owned, 'e', 1);
      cur.owned = owned;
      out = { p, t, big, y, mons, frags, egg };
      return cur;
    });
    return out;
  }
  const recall = (k) => G().monTx((cur) => { cur.owned = drop(cur.owned, k); return cur; });
  const openSlot3 = () => G().monTx((cur) => {
    if (cur.owned.includes('mno:3')) return cur;
    if ((cur.gold || 0) < SLOT3) throw err(`골드가 모자라요. ${nf(SLOT3)}골드예요.`);
    cur.gold -= SLOT3; cur.owned.push('mno:3'); return cur;
  });

  // ============ 여행 이야기 ============
  // 여럿이 갔을 때만 {b} 가 든 글을 써요
  function story(t, pools, n, salt) {
    const st = state(), who = teamOf(st, t.ids).map((x) => M().nameOf(x.m, x.s)); if (!who.length) who.push('몬스터');
    const r = rng(`${t.place}${t.t}${t.ids.join()}${salt}`);
    const pick = mix([].concat(...pools).filter((s) => who.length > 1 || !s.includes('{b')), r).slice(0, n);
    return pick.map((s) => { const w = mix(who, r); return fill(s, w[0], w[1] || w[0]); });
  }
  const logs = (t) => { const p = placeOf(t.place), a = story(t, [p.log || LOG], 2, 'p'), b = story(t, [LOG], 1, 'g'); return [a[0], b[0], a[1]].map((s, i) => ({ s, at: Math.round(t.h * 60 * [0.15, 0.45, 0.8][i]) })); };
  const agoTxt = (min) => (min < 60 ? `${min}분째` : `${Math.floor(min / 60)}시간${min % 60 ? ` ${min % 60}분` : ''}째`);
  const leftTxt = (t) => { const n = Math.max(1, Math.ceil(endOf(t) - nowMin())); return n >= 60 ? `${Math.floor(n / 60)}시간${n % 60 ? ` ${n % 60}분` : ''} 뒤 돌아와요` : `${n}분 뒤 돌아와요`; };
  function clock(min) { const d = new Date(min * 60000), h = d.getHours(), p = h < 6 ? '새벽' : h < 12 ? '아침' : h < 18 ? '오후' : h < 21 ? '저녁' : '밤'; const tm = d.toDateString() !== new Date().toDateString() ? '내일 ' : ''; return `${tm}${p} ${h % 12 || 12}시${d.getMinutes() ? ` ${d.getMinutes()}분` : ''}`; }

  // ============ 화면 ============
  // view: list 파견지 고르기 · pick 몬스터 고르기 · trip 여행 중 · done 돌아왔을 때
  let view = 'list', d = null, hours = 8, sel = [], cur = '', res = null, busy = false, arm = '', armT = 0, tick = 0, leaving = false, again = null;
  const on = () => !!document.querySelector('.screen--dispatch.active');
  const go = (v) => { view = v; arm = ''; draw(); window.scrollTo(0, 0); };
  async function run(fn) {
    if (busy) return; busy = true; draw();
    try { await fn(); } catch (e) { if (!(e && e.user)) console.warn('파견 저장 실패', e); toast(e && e.user ? e.message : '저장하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
    busy = false; if (on()) draw();
  }
  // 두 번 눌러야 하는 단추
  const twice = (id, fn) => () => { if (busy) return; if (arm === id) { arm = ''; clearTimeout(armT); fn(); return; } arm = id; clearTimeout(armT); armT = setTimeout(() => { arm = ''; if (on()) draw(); }, 4000); draw(); };

  // 파견지 그림 위의 몬스터들. mode: 'idle' 서 있기 · 'home' 돌아와서 신남 · 'walk' 어슬렁거리기 · 'leave' 오른쪽으로 떠나기 · 'happy'
  // 걷는 자리는 시계에 맞춰서, 화면을 다시 그려도 걷던 그대로 이어져요 (--at)
  function scene(p, team, mode, cls) {
    const box = el('div', 'dps' + (cls ? ' ' + cls : '')); box.style.backgroundImage = `url(${pic(p)})`;
    const row = el('div', `dps__row dps__row--${mode} dps__row--n${team.length}`);
    team.forEach((x, i) => { const a = el('div', 'dps__mon'); a.style.setProperty('--i', i); const dur = 11 + i * 2.6; a.style.setProperty('--dur2', dur + 's'); a.style.setProperty('--at', `-${((Date.now() / 1000 + i * 3.4) % dur).toFixed(2)}s`); const f = el('div', 'dps__face'); f.appendChild(M().sprite(x.m, x.s, 1, mode === 'happy' || mode === 'home' ? 'happy' : mode === 'idle' ? 'idle' : 'walk')); a.appendChild(f); row.appendChild(a); });
    box.appendChild(row);
    return box;
  }
  const label = (box, p) => { box.appendChild(el('b', 'dps__nm', p.name)); box.appendChild(el('span', 'dps__sp', SP[p.sp])); return box; };
  const bar = (pct, cls) => { const b = el('div', 'dpbar' + (cls ? ' ' + cls : '')), i = el('i'); i.style.width = Math.max(0, Math.min(100, pct)) + '%'; b.appendChild(i); return b; };
  function condEl(c, met) {
    const s = el('span', 'dpc' + (met ? ' dpc--ok' : ''));
    if (c.type) { const i = el('img'); i.src = `./images/arena/type-${c.type}.webp`; i.alt = ''; s.appendChild(i); }
    s.appendChild(document.createTextNode((met ? '✓ ' : '') + c.name)); return s;
  }
  const head = (t, r) => { const h = el('h3', 'dph', t); if (r) h.appendChild(el('small', '', r)); return h; };

  function drawList(box, st) {
    const left = Math.max(0, PER_DAY - st.sent), ks = Object.keys(st.trips).sort(), full = ks.length >= st.tripN;
    const top = el('div', 'dptop'); top.appendChild(el('b', '', left ? `오늘 남은 파견 ${left}번` : '오늘 파견은 다 보냈어요')); top.appendChild(el('small', '', '오전 6시에 파견지가 바뀌어요')); box.appendChild(top);
    if (!Object.keys(st.mons).length) { const n = el('div', 'dpnone'); n.appendChild(el('p', '', '아직 몬스터가 없어요. 첫 알은 무료예요!')); const b = btn('btn', '알 받으러 가기'); b.dataset.go = 'mon'; n.appendChild(b); box.appendChild(n); return; }
    if (ks.length) box.appendChild(head('여행 중', `${ks.length} / ${st.tripN}곳`));
    ks.forEach((k) => {
      const t = st.trips[k], p = placeOf(t.place), home = isBack(t), c = btn('dpcard dpcard--trip' + (home ? ' dpcard--back' : ''), null, () => { if (busy) return; cur = k; sfx('click'); if (home) take(k); else go('trip'); });
      c.appendChild(label(scene(p, teamOf(st, t.ids), home ? 'home' : 'walk', 'dps--s'), p));
      const f = el('div', 'dpcard__ft');
      if (home) { f.appendChild(prop('chest')); f.appendChild(el('b', 'dpcard__go', busy ? '여는 중...' : '돌아왔어요! 눌러서 보상 받기')); }
      else { f.appendChild(bar((nowMin() - t.t) / (t.h * 60) * 100)); f.appendChild(el('small', '', leftTxt(t))); }
      c.appendChild(f); box.appendChild(c);
    });
    box.appendChild(head('오늘의 파견지', full ? '돌아온 팀이 있어야 보낼 수 있어요' : ''));
    const best = teamOf(st, Object.keys(st.mons).filter((id) => !whyNot(st, id)));
    today().filter((x) => !ks.some((k) => st.trips[k].place === x.p.id)).forEach((x) => {
      const c = btn('dpcard' + (full || !left ? ' dpcard--off' : ''), null, () => {
        if (busy) return;
        if (!left) return toast('오늘 파견은 다 보냈어요. 내일 오전 6시부터 또 보낼 수 있어요.');
        if (full) return toast(st.tripN < 3 ? '지금은 2곳까지 보낼 수 있어요. 3번째 칸을 열 수도 있어요.' : '세 곳 모두 여행 중이에요.');
        d = x; sel = []; sfx('click'); go('pick');
      });
      const s = el('div', 'dps dps--s'); s.style.backgroundImage = `url(${pic(x.p)})`; c.appendChild(label(s, x.p));
      const f = el('div', 'dpcard__ft'); x.conds.forEach((q) => f.appendChild(condEl(q, false))); f.appendChild(el('span', 'dpcard__btn', '보내기')); c.appendChild(f);
      box.appendChild(c);
    });
    if (!best.length && !ks.length) box.appendChild(partyHint());
    if (st.tripN < 3) {
      const b = btn('dpslot', null, twice('slot', () => run(async () => { await openSlot3(); sfx('bell'); toast('파견 3번째 칸을 열었어요!'); })));
      b.appendChild(document.createTextNode(arm === 'slot' ? '한 번 더 누르면 열어요 ' : '3번째 칸 열기 ')); b.appendChild(el('b', '', `${nf(SLOT3)}골드`)); b.disabled = busy; box.appendChild(b);
    }
    box.appendChild(el('p', 'dpnote', '파견 간 몬스터는 돌아올 때까지 파티, 키우미집, 교환소에 넣을 수 없어요. 실패는 없어요.'));
  }
  function partyHint() {
    const n = el('div', 'dpnone'); n.appendChild(el('p', '', '보낼 수 있는 몬스터가 없어요. 파티에서 한 마리를 빼거나 알을 뽑아 보세요.'));
    n.appendChild(btn('btn btn--sub', '파티 바꾸기', () => M().openParty({ onClose: () => { if (on()) draw(); } }))); return n;
  }

  function drawPick(box, st) {
    sel = sel.filter((id) => id in st.mons && !whyNot(st, id));
    const team = teamOf(st, sel), c = chance(d, team), s = scene(d.p, team, 'idle', 'dps--m');
    if (!team.length) { s.appendChild(prop('bag', 'dps__bag')); s.appendChild(el('p', 'dps__ask', '아래에서 보낼 몬스터를 골라요')); }
    box.appendChild(label(s, d.p));
    const cs = el('div', 'dpconds'); d.conds.forEach((q) => { const e = condEl(q, q.ok(team)); e.appendChild(el('i', '', ` +${BY_COND}%`)); cs.appendChild(e); }); box.appendChild(cs);
    const tm = el('div', 'dptm'); [2, 4, 8].forEach((h) => { const b = btn(h === hours ? 'on' : '', `${h}시간`, () => { hours = h; sfx('click'); draw(); }); b.setAttribute('aria-pressed', h === hours); tm.appendChild(b); }); box.appendChild(tm);
    const ch = el('div', 'dpch'); ch.appendChild(el('b', '', '대성공 확률')); ch.appendChild(el('strong', '', team.length ? `${c}%` : '-')); box.appendChild(ch); box.appendChild(bar(c, 'dpbar--c'));
    const y = payOf(d.p, hours, false), z = payOf(d.p, hours, true), rw = el('div', 'dprw');
    [['돌아오면', y, ''], ['대성공이면', z, ' y']].forEach(([t, q, k]) => { const p = el('p', ''); p.appendChild(el('b', k, t)); p.appendChild(document.createTextNode(` 1마리마다 경험치 ${nf(q.xp)} · 골드 ${q.gold} · ${pTxt(q.p)}${q.egg ? ` · ${q.egg * 100}%로 알 뽑기권` : ''}`)); rw.appendChild(p); }); box.appendChild(rw);
    box.appendChild(head('누구를 보낼까요', `${team.length} / ${TEAM}마리`));
    // 고르면 새 조건이 맞는 몬스터에 '조건' 표시. 같은 무리·다른 타입 셋은 짝이 있어야 해서 첫 마리는 짝이 있는 몬스터에
    const free = teamOf(st, Object.keys(st.mons).filter((id) => !whyNot(st, id))), gi = (m) => M().GRADES.findIndex((g) => g.id === m.g);
    const helps = (x) => team.length < TEAM && !sel.includes(x.id) && d.conds.some((q) => !q.ok(team) && (q.ok([...team, x]) || (q.id === 'pal' && !team.length && free.some((o) => o.id !== x.id && pals(o.id, x.id)))));
    const all = teamOf(st, Object.keys(st.mons)).map((x) => Object.assign(x, { why: whyNot(st, x.id), hot: false })); all.forEach((x) => { x.hot = !x.why && helps(x); });
    all.sort((a, b) => !!a.why - !!b.why || sel.includes(b.id) - sel.includes(a.id) || b.hot - a.hot || b.s - a.s || gi(b.m) - gi(a.m));
    const grid = el('div', 'dpgrid');
    all.forEach((x) => {
      const at = sel.includes(x.id), b = btn(`dpm mg-${x.m.g}${at ? ' on' : ''}${x.why ? ' off' : ''}`, null, () => {
        if (busy) return;
        if (x.why) return toast(x.why === '파티' ? '파티 몬스터는 못 보내요. 파티에서 먼저 빼 주세요.' : `${WHY[x.why]} 지금은 못 보내요.`);
        if (at) sel = sel.filter((q) => q !== x.id); else if (sel.length >= TEAM) return toast(`한 번에 ${TEAM}마리까지 보낼 수 있어요`); else sel.push(x.id);
        sfx('click'); draw();
      });
      b.setAttribute('aria-pressed', at);
      b.appendChild(M().gradeBar(x.m)); b.appendChild(M().sprite(x.m, x.s, 1, 'idle', true)); b.appendChild(M().typeIc(x.m, 'mtyic--corner')); b.appendChild(el('small', '', M().nameOf(x.m, x.s)));
      b.appendChild(el('em', x.hot ? 'hot' : '', x.why || (x.hot ? `${x.s}단 · 조건` : `${x.s}단`))); grid.appendChild(b);
    });
    box.appendChild(grid);
    if (!free.length) box.appendChild(partyHint());
    const ft = el('div', 'dpft'), b = btn('btn', busy ? '보내는 중이에요...' : team.length ? `${team.length}마리 ${hours}시간 파견 보내기` : '몬스터를 골라 주세요', () => run(async () => {
      cur = await send(d, hours, sel.slice()); sfx('bell'); leaving = true; view = 'trip'; window.scrollTo(0, 0);
      setTimeout(() => { leaving = false; if (on() && view === 'trip') draw(); }, document.documentElement.dataset.rm === '1' ? 1200 : 3000);
    }));
    b.disabled = busy || !team.length; ft.appendChild(b); box.appendChild(ft);
  }

  function drawTrip(box, st) {
    const t = st.trips[cur]; if (!t) { view = 'list'; return drawList(box, st); }
    const p = placeOf(t.place), team = teamOf(st, t.ids), s = scene(p, team, leaving ? 'leave' : 'walk', 'dps--l');
    if (leaving) s.appendChild(el('p', 'dps__say', '다녀올게요!'));
    box.appendChild(s);
    const n = el('div', 'dpinfo'); n.appendChild(el('b', '', leaving ? `${p.name}${jong(p.name) && (p.name.charCodeAt(p.name.length - 1) - 0xac00) % 28 !== 8 ? '으로' : '로'} 떠났어요` : `${p.name} 여행 중`)); n.appendChild(el('p', '', isBack(t) ? '돌아왔어요!' : `${clock(endOf(t))}에 돌아와요 · 대성공 확률 ${t.c}%`)); box.appendChild(n);
    if (isBack(t)) { box.appendChild(btn('btn btn--wide', busy ? '여는 중...' : '보상 받기', () => take(cur))); return; }
    box.appendChild(bar((nowMin() - t.t) / (t.h * 60) * 100)); box.appendChild(el('p', 'dpleft', leftTxt(t)));
    const dy = el('div', 'dpdiary'), gone = nowMin() - t.t; dy.appendChild(prop('diary')); dy.appendChild(el('b', '', '여행 중 한 줄'));
    const ls = logs(t), nx = ls.findIndex((x) => x.at > gone);
    ls.slice(0, nx < 0 ? 3 : nx).forEach((x) => { const q = el('p', ''); q.appendChild(el('small', '', agoTxt(x.at))); q.appendChild(document.createTextNode(x.s)); dy.appendChild(q); });
    if (nx >= 0) dy.appendChild(el('p', 'dim', nx ? '다음 소식을 기다리는 중이에요' : '아직 소식이 없어요. 조금 뒤에 다시 와 보세요'));
    box.appendChild(dy);
    const b = btn('btn btn--sub btn--wide', arm === 'recall' ? '보상 없이 데려올까요? 한 번 더 누르기' : '지금 데려오기 (보상 없음)', twice('recall', () => run(async () => { await recall(cur); view = 'list'; toast('몬스터를 데려왔어요'); }))); b.disabled = busy; box.appendChild(b);
  }

  const take = (k) => run(async () => {
    const t = state().trips[k], r = await claim(k);
    r.diary = story(t, r.big ? [r.p.big || BIG, r.p.big ? [] : BIG] : [r.p.ok || OK, r.p.ok ? OK.slice(0, 1) : []], 1, r.big ? 'big' : 'ok')[0] || '';
    res = r; view = 'done'; again = { place: r.t.place, h: r.t.h, ids: r.t.ids.slice() };
    sfx(r.big ? 'record' : 'bell'); window.scrollTo(0, 0);
  });
  function drawDone(box) {
    const r = res; if (!r) { view = 'list'; return drawList(box, state()); }
    box.appendChild(el('div', 'dpstamp' + (r.big ? ' dpstamp--big' : ''), r.big ? '대성공!' : '잘 다녀왔어요'));
    box.appendChild(label(scene(r.p, r.mons.map((x) => ({ m: x.m, s: x.to })), 'happy', 'dps--m' + (r.big ? ' dps--gold' : '')), r.p));
    if (r.big) box.lastChild.appendChild(prop('open', 'dps__chest'));
    const dy = el('div', 'dpdiary'); dy.appendChild(prop('diary')); dy.appendChild(el('b', '', '오늘의 여행 일기')); dy.appendChild(el('p', '', r.diary)); box.appendChild(dy);
    r.mons.forEach((x) => {
      const g = M().gradeOf(x.m.g), lo = x.to === 1 ? 0 : g.evo[x.to - 2], hi = x.to === 3 ? 0 : g.evo[x.to - 1], T = M().TRAIN;
      const pc = (v) => (x.to === 3 ? ((Math.max(v, lo) - lo) % T) / T * 100 : (Math.max(v, lo) - lo) / (hi - lo) * 100), up = M().powerOf(x.m, x.x1) - M().powerOf(x.m, x.x0);
      const row = el('div', 'dprx'); row.appendChild(M().sprite(x.m, x.to, 0.5, 'happy'));
      const w = el('div', ''); w.appendChild(el('b', '', M().nameOf(x.m, x.to))); w.appendChild(bar(pc(x.x1))); w.appendChild(el('small', '', x.to === 3 ? `전투력 ${nf(M().powerOf(x.m, x.x1))}` : `${x.to + 1}단까지 ${nf(hi - x.x1)}`)); row.appendChild(w);
      const e = el('div', 'dprx__r'); e.appendChild(el('b', '', `+${nf(x.x1 - x.x0)}`)); if (x.to > x.from) e.appendChild(el('small', 'y', `${x.to}단 진화!`)); else if (up) e.appendChild(el('small', '', `전투력 +${up}`)); row.appendChild(e);
      box.appendChild(row);
    });
    const got = el('div', 'dpgot'), cell = (n, t, cls, img) => { const c = el('div', cls || ''); if (img) { const i = el('img'); i.src = img; i.alt = ''; c.appendChild(i); } c.appendChild(el('b', '', n)); c.appendChild(el('small', '', t)); got.appendChild(c); };
    cell(`+${r.y.gold}`, '골드');
    Object.entries(r.frags).forEach(([g, n]) => cell(`+${n}`, `${M().gradeOf(g).name} 조각`, 'mg-' + g));
    if (r.egg) cell('1장', '알 뽑기권', 'mg-l', './images/monsters/egg-n.webp');
    box.appendChild(got);
    if (!Object.keys(r.frags).length) box.appendChild(el('p', 'dpnote', '이번엔 조각을 못 찾았어요.'));
    const evo = r.mons.filter((x) => x.to > x.from).map((x) => ({ id: x.id, from: x.from, to: x.to }));
    const end = () => { res = null; go('list'); if (evo.length) M().evolve(evo.splice(0)); };
    box.appendChild(btn('btn btn--wide', '확인', end));
    const st = state(), nd = again && today().find((x) => x.p.id === again.place);
    if (nd && st.sent < PER_DAY && Object.keys(st.trips).length < st.tripN && again.ids.some((id) => !whyNot(st, id))) {
      box.appendChild(btn('btn btn--sub btn--wide', '같은 몬스터로 다시 보내기', () => { d = nd; hours = again.h; sel = again.ids.slice(); res = null; go('pick'); if (evo.length) M().evolve(evo.splice(0)); }));
    }
  }

  function draw() {
    const box = $('tripBox'); if (!box || !on()) return;
    const old = box.querySelector('.dpgrid'), top = old ? old.scrollTop : 0;
    clearTimeout(tick); tick = setTimeout(() => { if (on() && !busy && !leaving && (view === 'list' || view === 'trip')) draw(); }, 20000);
    const st = state(); box.textContent = '';
    if (view === 'pick' && !d) view = 'list';
    if (view === 'pick') drawPick(box, st); else if (view === 'trip') drawTrip(box, st); else if (view === 'done') drawDone(box); else drawList(box, st);
    const g = box.querySelector('.dpgrid'); if (g) g.scrollTop = top;
  }
  function open() { view = 'list'; d = null; sel = []; res = null; leaving = false; arm = ''; draw(); if (window.AppTrade) window.AppTrade.peek(); }
  // 광장 버튼 아래 줄
  const back = () => { try { return Object.values(M().parse(G().ownedList()).trips).filter(isBack).length; } catch (e) { return 0; } };
  function badge(b) {
    if (!b) return;
    const n = back(), go2 = Object.keys(M().parse(G().ownedList()).trips).length;
    b.querySelector('small').textContent = n ? '몬스터가 돌아왔어요! 보상 받기' : go2 ? `${go2}팀이 여행 중이에요` : '쉬는 몬스터 여행 보내기';
    b.classList.toggle('mplaza__trip--hot', !!n);
  }
  // 안쪽 화면에서 '뒤로'는 파견지 목록으로 (app.js 의 뒤로보다 먼저 받아요)
  const bk = $('tripBack'); if (bk) bk.addEventListener('click', (e) => { if (view === 'list') return; e.stopPropagation(); if (busy) return; if (view === 'done') { const ok = $('tripBox').querySelector('.btn--wide'); if (ok) { ok.click(); return; } } go('list'); });
  window.addEventListener('screenchange', (e) => { if (e.detail !== 'dispatch') clearTimeout(tick); });
  window.addEventListener('gold:change', () => { if (on() && !busy && !leaving && view !== 'done') draw(); });

  window.AppDispatch = { open, back, badge, PLACES, _debug: { send, claim, recall, openSlot3, today, chance, payOf, state, teamOf, logs, story, whyNot } };
})();
