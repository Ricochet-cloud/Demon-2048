// 몬스터 결투장 1단계 — 챔피언 로드 (봇과 싸우기)
// - 퍼즐: 4×4 판에 타일이 놓여 나오고 새 타일은 안 나와요. 목표 타일(32·64·128)을 정해진 수 안에 만들면 내 몬스터가 공격해요
//   · 판은 목표 타일을 거꾸로 쪼개 흩어 놓고(+방해 타일) 너비 우선 탐색으로 '최소 몇 수에 풀리는지' 확인한 것만 써요 → 항상 풀려요
// - 배틀: 5분 또는 한쪽 체력 0. 시간이 끝나면 남은 체력 비율이 높은 쪽이 이겨요
//   · 체력 = 결투 전투력 × 3, 공격력 = 결투 전투력 ÷ 4 (BAL 한 곳에서 조정)
//   · 결투 전투력: 1단 = 등급 기본값 × 0.6, 2단 × 0.8, 3단 = 몬스터 전투력(기본값 + 훈련치) — monster.js powerOf
//   · 피해 = 공격력 × 상성(강함 1.5 · 약함 0.75) × 빠르게 풀기(5초 안 1.5) × 콤보(연속으로 풀 때마다 +10%, 최대 +50%)
//   · 타입 7개: 물 → 불 → 풀 → 번개 → 물 고리, 빛 ⇄ 어둠 서로 강함, 코스믹은 공격마다 6타입 중 하나로(받을 땐 상성 없음)
//   · 기술: 타입마다 2개, 몬스터마다 1개(계정+몬스터로 정해져요, 저장 안 함). 2단부터 생겨요. 타일을 합칠 때마다 게이지가 차요
// - 봇: 챔피언 14명(포켓몬챔피언 타일 그림). 퍼즐은 안 풀고 정해진 간격마다 공격, 공격 4번에 기술 1번
// - 보상(owned, gold.js monTx): 'mac:<n>' 처음 깬 가장 높은 챔피언 번호(첫 격파 골드), 'maw:<주 시작일 8자리>:<n>' 이번 주 진행(주간 재격파 골드)
//   · 한 주는 월요일 오전 6시에 시작(weekly.js 와 같아요). 이번 주에 깬 다음 챔피언까지만 도전할 수 있어요
// - 2단계 친구 고스트 결투: 챔피언 로드를 한 판(20초 넘게) 하면 내 공격 시간표가 '방어 기록'으로 저장돼요(더 잘했거나 몬스터가 바뀌었을 때만)
//   · 친구에게 도전하면 그 친구의 기록이 그대로 다시 재생되며 공격해 와요 (실시간이 아니라 녹화)
//   · 저장: game2048_arena_def/{uid} 방어 기록, game2048_arena_logs/{자동} 결투 한 판 기록 (규칙 추가 필요)
//   · 결투 점수(Elo, 처음 1000, K=24)는 따로 저장하지 않고 이번 시즌(매주 월요일 오전 6시부터) 결투 기록을 시간순으로 다시 계산해요 (듀얼과 같은 방법)
//   · 하루 5번, 같은 친구에게 하루 2번(한국 시간 오전 6시에 바뀜), 이기면 20골드·지면 5골드
// - 폭주 몬스터(12/15): 친구 모두가 같은 1단 몬스터(커지고 분홍빛) 하나를 퍼즐로 때려 잠재우는 연습장. 반격·시간 제한 없음, 때린 만큼 경험치(RAID)
//   · 공유 문서 game2048_arena_raid/cur { i 몇 번째 몬스터, hp, max, last 막타 uid, lastAt } — 트랜잭션으로 깎고, 0 이 되면 막타 친 사람이 다음 몬스터로 넘겨요
//   · 누가 얼마나 때렸는지는 저장하지 않아요. 경험치는 때린 사람 화면에서 바로 계산해요. 잠들면 막타 친 사람을 띄우고 3초 뒤 다음 몬스터. 챔피언들이 가끔 응원해요
// - 공개 전에는 관리자만 (app.js ARENA_PUBLIC)
(() => {
  'use strict';

  // ============ 숫자 ============
  const BAL = { hp: 3, atk: 0.25, time: 300000, fast: 5000, fastMul: 1.5, combo: 0.1, comboMax: 5, gaugeMerge: 10, botGauge: 25, resetMs: 3000 };
  const STAGE_MUL = [0.6, 0.8];
  // 파티 배틀 (12/17): 내 파티 최대 4마리. 쓰러지면 다음 몬스터, 체력바 위 작은 얼굴을 누르면 교체(판이 SWAP_MS 묶여요)
  // 챔피언도 뒤로 갈수록 여러 마리(TEAM_N, 데리고 다니는 대표 몬스터가 마지막). 시간 = BAL.time + 한 마리 더마다 TEAM_SEC (12/18 사용자: 몇 마리든 5분 → TEAM_SEC 0)
  const SWAP_MS = 1500, TEAM_SEC = 0;
  const TEAM_N = [1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4];
  // 폭주 (12/18, 사용자 아이디어): 한 판에 한 번, 싸우는 몬스터가 DMAX.ms 동안 커지고 체력 ×hp(최대·지금 모두), 공격 ×atk, 기술 게이지 ×gauge, 그동안 교체 못 함
  // 챔피언은 DMAX.botFrom 번째(0부터)부터 마지막 몬스터가 체력 절반 아래면 폭주, 레드(boss)는 마지막 몬스터가 나오자마자. 친구 고스트(12/19)도 마지막 몬스터가 체력 절반 아래면 자동 폭주(기록에 폭주 시각이 없어서). 폭주 몬스터 레이드는 없음
  const DMAX = { ms: 20000, hp: 1.5, atk: 1.3, gauge: 2, botFrom: 8, botAt: 0.5 };   // 1단·2단 결투 전투력 = 등급 기본값 × 이 값
  // 폭주 기술 (12/21 사용자: 일반·전설 등급 격차 줄이기). 폭주하는 동안은 일반 기술 대신 타입마다 폭주 기술 하나만 (1단도 써요)
  // 피해는 고정 숫자(dmg): 전투력·등급·단계·특성·폭주 공격 ×1.3 모두 무시, 상성만 (빛·코스믹은 상성도 무시). 장막·막기·분신·피하기·방패로도 못 막아요
  // 방어: 맞는 쪽도 폭주 중이면 피해 ×RAGE.vs(맞불), 한 번에 맞는 쪽 최대 체력의 RAGE.cap 까지만(한 방 상한)
  // 횟수: 변신이 끝나면 게이지 100 으로 바로 1번, 2번째는 게이지를 다시 채우면(폭주 게이지 2배 없이). 최대 RAGE.max 번
  // 챔피언·친구 고스트는 변신 뒤 RAGE.botAt 에 1번, 레드(boss)만 RAGE.boss2 에 한 번 더. 폭주 전 게이지는 따로 두었다가 폭주가 끝나면 돌려줘요
  const RAGE = { vs: 0.6, cap: 0.5, max: 2, botAt: 1500, boss2: 11000, burn: 5 };
  const RAGE_SK = {
    water: { id: 'rgWater', name: '해구의 포효', desc: '110 고정 피해 + 상대 기술 게이지 0', dmg: 110 },
    fire: { id: 'rgFire', name: '태양 낙하', desc: '130 고정 피해 + 6초 화상', dmg: 130 },
    grass: { id: 'rgGrass', name: '세계수의 분노', desc: '100 고정 피해 + 내 체력 25% 회복', dmg: 100 },
    elec: { id: 'rgElec', name: '천벌 낙뢰', desc: '45 고정 피해 3번 (합 135)', dmg: 45, n: 3 },
    light: { id: 'rgLight', name: '천상의 창', desc: '120 고정 피해 (상성 무시) + 상대 좋은 효과 모두 지우기', dmg: 120, holy: true },
    dark: { id: 'rgDark', name: '심연의 아가리', desc: '120 고정 피해 + 준 피해 40% 회복', dmg: 120 },
    cosmic: { id: 'rgCosmic', name: '빅뱅', desc: '80~180 고정 피해 (무작위)', dmg: 80, rnd: 100 }
  };
  Object.keys(RAGE_SK).forEach((k) => { RAGE_SK[k].rage = true; RAGE_SK[k].t = k; });
  // 폭주 날씨 (12/24 사용자 아이디어): 평소엔 날씨가 없고, 폭주 기술이 맞는 순간 그 몬스터 속성의 날씨가 WX.ms 동안. 상대가 폭주 기술을 쓰면 상대 날씨로 뒤집혀요
  // 그 속성 몬스터는 양쪽 모두 일반 공격·기술 공격력 ×WX.atk (폭주 기술 고정 피해·화상 같은 지속 피해는 그대로). 깎이는 건 없음. 보이는 건 arena-weather.js
  // 30초인 까닭: 폭주가 20초라 20초로는 폭주가 끝나는 순간 날씨도 끝나서, 이어서 나온 같은 속성 동료가 못 받아요
  const WX = { ms: 30000, atk: 1.1 };
  // 속성 각성 (12/28 사용자 아이디어, 테라스탈처럼): 한 판에 한 번, 싸우는 몬스터가 미리 정해 둔 속성으로 바뀌어요. 쓰러지거나 판이 끝날 때까지. 폭주와는 한 판에 둘 중 하나만 (B.dmaxUsed 를 같이 써요)
  // 바뀌는 것: 맞을 때 상성 · 기본 공격 속성 · 받는 날씨. 그대로인 것: 기술 속성(f.base = 원래 속성) · 특성 · 궁합. 공격 ×atk, 각성하는 순간 최대 체력의 heal 만큼 회복. 날씨는 안 불러요
  // 숫자 까닭: 모의 전투에서 공격 +10%만으로는 폭주보다 많이 약했어요. 보이는 것·고르는 창은 arena-awaken.js
  // 상대: 친구 방어 파티는 주인이 고른 작전(방어 기록 w), 챔피언은 CHAMPS 의 aw: true 인 사람만 폭주 대신 각성. 상대는 몬스터가 마주 선 지 watch 가 지나야 써요 (교체하자마자 당하지 않게)
  const AW = { ms: 2000, rmMs: 900, atk: 1.2, heal: 0.3, watch: 3000, half: 0.5 };

  // ============ 타입 ============
  const TYPES = {
    water: { name: '물', c: '#3d8be0' }, fire: { name: '불', c: '#e8602e' }, grass: { name: '풀', c: '#47a843' },
    elec: { name: '번개', c: '#e2bb1f' }, light: { name: '빛', c: '#f1dc8a' }, dark: { name: '어둠', c: '#7a52b8' },
    cosmic: { name: '코스믹', c: '#c66ce0' }
  };
  const SIX = ['water', 'fire', 'grass', 'elec', 'light', 'dark'];
  const BEATS = { water: 'fire', fire: 'grass', grass: 'elec', elec: 'water', light: 'dark', dark: 'light' };
  const mult = (a, b) => (b === 'cosmic' || a === 'cosmic' ? 1 : BEATS[a] === b ? 1.5 : BEATS[b] === a ? 0.75 : 1);
  const beatenBy = (t) => SIX.find((k) => BEATS[k] === t);
  const baseT = (f) => f.base || f.type;   // 각성해도 안 바뀌는 원래 속성 (기술은 이걸로)
  const strongVs = (b, r) => (b === 'cosmic' ? SIX[Math.floor((r || Math.random)() * 6)] : Object.keys(BEATS).find((k) => BEATS[k] === b));
  // 몬스터 타입 (id 는 monster.js MONS). 12/17 부터 새 몬스터는 MONS 의 t 에 적어요
  const MON_TYPE = {
    firemonkey: 'fire', phoenix: 'fire', dragon: 'fire', cupcat: 'fire',
    droplet: 'water', penguin: 'water', slime64: 'water',
    acorn: 'grass', mushroom: 'grass', bee: 'grass',
    wolf: 'elec', robot: 'elec', golem: 'elec',
    skull: 'dark', ghostdoll: 'dark', imp: 'dark', fox: 'dark',
    seraph: 'light', princess: 'light',
    starwhale: 'cosmic', puff: 'cosmic',
    // 12/15 추가 14마리
    mud: 'grass', butterfly: 'grass', mermaid: 'water', bunny: 'fire', ranger: 'elec',
    grandpa: 'elec', gangster: 'elec', ronin: 'elec', wildboy: 'light', creator: 'light',
    succubus: 'dark', pierrot: 'dark', flylord: 'grass', sage: 'cosmic'
  };
  const typeOf = (id) => MON_TYPE[id] || ((M() && M().monOf(id)) || {}).t || 'cosmic';
  const SKILLS = {
    // 앞의 2개 = 2단에 생기는 기술, 뒤의 2개 = 3단으로 진화하면 하나 더 생기는 기술 (12/15)
    water: [{ id: 'heal', name: '치유의 물', desc: '체력 20% 회복' }, { id: 'splash', name: '물보라 방패', desc: '1배 공격 + 다음에 받는 공격 2번 피해 절반' },
      { id: 'tide', name: '해일', desc: '1.5배 공격 + 상대 기술 게이지 -30%' }, { id: 'mist', name: '물안개', desc: '12초 동안 받는 피해 -50% + 체력 12% 회복' },
      { id: 'cannon', name: '물대포', desc: '1.3배 공격 + 상대의 좋은 효과 하나 지우기' }, { id: 'bubble', name: '거품 방울', desc: '다음에 받는 공격 3번 피해 -40% + 체력 10% 회복' },
      { id: 'whirl', name: '소용돌이', desc: '6초 동안 1초마다 작은 피해 + 상대 기술 게이지 안 참' }, { id: 'spring', name: '생명의 샘', desc: '나와 대기 중인 동료 모두 체력 15% 회복' }],
    fire: [{ id: 'double', name: '불꽃 연타', desc: '다음 공격 2배' }, { id: 'burn', name: '화상', desc: '8초 동안 1초마다 작은 피해' },
      { id: 'heat', name: '폭염', desc: '0.8배 공격 + 12초 동안 내 공격 +40%' }, { id: 'blast', name: '불꽃 폭발', desc: '상대 남은 체력의 25% 피해 (적어도 1.5배 공격만큼)' },
      { id: 'ember', name: '불씨 던지기', desc: '0.8배 공격 + 3초 화상' }, { id: 'rage', name: '분노', desc: '내 체력 5%를 깎고 다음 공격 3배' },
      { id: 'erupt', name: '화산 분화', desc: '2배 공격 + 5초 화상' }, { id: 'flamesh', name: '불꽃 방패', desc: '12초 동안 받는 피해 -20% + 나를 때린 상대에게 5초 화상' }],
    grass: [{ id: 'vine', name: '덩굴 묶기', desc: '1배 공격 + 상대 다음 공격 5초 늦춤 (내 판이 묶일 땐 3초)' }, { id: 'photo', name: '광합성', desc: '체력 8% 회복 + 12초 동안 공격할 때마다 8% 회복' },
      { id: 'pollen', name: '꽃가루', desc: '체력 15% 회복 + 화상·저주·덩굴 풀기' }, { id: 'thorn', name: '가시 갑옷', desc: '1배 공격 + 12초 동안 받은 피해의 60% 되돌려 주기' },
      { id: 'seed', name: '씨앗 폭탄', desc: '0.8배 공격, 3초 뒤 1.2배로 한 번 더 터짐' }, { id: 'root', name: '뿌리내리기', desc: '10초 동안 1초마다 체력 2% 회복 (그동안 교체 못 함)' },
      { id: 'grove', name: '꽃의 숲', desc: '나와 대기 중인 동료 체력 10% 회복' }, { id: 'spore', name: '독 포자', desc: '10초 동안 상대 회복 절반 + 1초마다 작은 피해' }],
    elec: [{ id: 'shock', name: '감전', desc: '0.8배 공격 + 상대 다음 공격 1번 막기' }, { id: 'haste', name: '가속', desc: '다음 퍼즐 3개가 쉬워지고 기술 게이지 +25' },
      { id: 'chain', name: '연쇄 번개', desc: '0.6배 공격 3번' }, { id: 'charge', name: '과충전', desc: '지금 퍼즐 남은 수 +3 + 다음 공격 2배' },
      { id: 'static', name: '정전기', desc: '1.2배 공격 + 상대 기술 게이지 -30%' }, { id: 'step', name: '번개 발걸음', desc: '0.8배 공격 + 12초 동안 받는 공격 50% 피함' },
      { id: 'bolt', name: '낙뢰', desc: '2초 뒤 3배 공격 (그 사이 교체하면 취소)' }, { id: 'relay', name: '번개 교대', desc: '대기 동료와 바로 교체(판 안 묶임) + 들어온 동료 첫 공격 1.5배' }],
    light: [{ id: 'holy', name: '성스러운 빛', desc: '상성 무시 2배 공격' }, { id: 'bless', name: '축복', desc: '체력 10% 회복 + 다음 공격 1.5배' },
      { id: 'purify', name: '정화의 빛', desc: '나쁜 효과 모두 풀기 + 체력 20% 회복' }, { id: 'veil', name: '빛의 장막', desc: '8초 동안 피해 안 받음 + 체력 10% 회복' },
      { id: 'flash', name: '섬광', desc: '1.3배 공격 + 상대 다음 공격 3초 늦춤' }, { id: 'hope', name: '희망', desc: '체력 25% 아래면 30%, 아니면 10% 회복' },
      { id: 'judge', name: '심판', desc: '상대의 좋은 효과 모두 지우고 1.6배 공격' }, { id: 'revive', name: '부활의 빛', desc: '쓰러진 동료 1마리를 체력 25%로 대기줄에 (판당 1번)' }],
    dark: [{ id: 'curse', name: '저주', desc: '0.8배 공격 + 15초 동안 상대 공격력 -40%' }, { id: 'vamp', name: '흡혈', desc: '1.2배 공격 + 준 피해의 70% 회복' },
      { id: 'shadow', name: '그림자 습격', desc: '상성 무시 1.8배 공격 + 상대 다음 공격 2초 늦춤' }, { id: 'fear', name: '공포', desc: '상대 기술 게이지 0으로' },
      { id: 'night', name: '악몽', desc: '0.8배 공격 + 상대 기술 게이지 -40%' }, { id: 'decoy', name: '그림자 분신', desc: '다음 공격 1번 완전히 피함' },
      { id: 'soul', name: '영혼 거래', desc: '내 체력 10%를 바쳐 상대 최대 체력 25% 피해' }, { id: 'seal', name: '봉인', desc: '1배 공격 + 12초 동안 상대 기술 못 씀' }],
    cosmic: [{ id: 'star', name: '별자리 맞추기', desc: '다음 공격 3번이 상대에게 강한 타입으로' }, { id: 'hole', name: '블랙홀', desc: '상대 기술 게이지 절반 흡수 + 공격' },
      { id: 'meteor', name: '유성우', desc: '0.5배 공격 4번 (공격마다 무작위 타입)' }, { id: 'warp', name: '시간 왜곡', desc: '남은 시간 +10초 + 상대 다음 공격 5초 늦춤 + 다음 퍼즐 2개 쉬움' },
      { id: 'grav', name: '중력', desc: '1배 공격 + 상대 다음 공격 3초 늦춤 + 기술 게이지 -20%' }, { id: 'comet', name: '혜성', desc: '1.4배 공격, 늘 상대에게 강한 타입으로' },
      { id: 'nova', name: '초신성', desc: '3배 공격, 대신 내 판 3초 묶임' }, { id: 'portal', name: '차원 문', desc: '대기 동료와 바로 교체 + 들어온 동료 체력 15% 회복 + 상대 다음 공격 3초 늦춤' }]
  };
  // 특성 (12/18): 몬스터마다 하나(monster.js MONS 의 tr, 이름·설명은 AppMonster.TRAITS). 효과는 여기서
  // tr 을 안 적은 몬스터는 타입 기본 특성
  const DEF_TRAIT = { water: 'regen', fire: 'passion', grass: 'tough', elec: 'first', light: 'guard', dark: 'drain', cosmic: 'focus' };
  const TR = { tough: 0.85, giant: [1.25, 0.9], mighty: [0.9, 1.15], agile: 0.15, first: 1.5, crit: [0.2, 1.6], passion: [10000, 0.04, 5], comeback: [0.3, 1.35],
    regen: [5000, 0.03], drain: 0.15, spiky: 0.15, poison: [0.25, 4000, 0.2], slow: [0.25, 1000], awe: 0.9, trick: 1500, focus: 1.25, thief: 8, cheer: 0.06, guard: 0.06, rebirth: 0.35, guts: 1, ambush: 1, swarm: 2, gamble: 0.5, puzzle: 5000 };
  // 3단이 되면 특성이 강해져요 (12/23, 모의 전투로 특성마다 전투력 약 3%만큼씩). 도감 글은 monster.js TRAITS 의 up
  const TR3 = { tough: 0.8, giant: [1.32, 0.9], mighty: [0.9, 1.23], agile: 0.2, first: 2.2, crit: [0.25, 1.8], passion: [10000, 0.05, 6], comeback: [0.35, 1.5], guts: 1.7,
    regen: [4000, 0.03], drain: 0.2, spiky: 0.21, poison: [0.35, 5000, 0.2], slow: [0.35, 1500], awe: 0.85, trick: 3000, focus: 1.4, thief: 10, ambush: 2, swarm: 2.5, cheer: 0.1, guard: 0.09, gamble: 0.65, puzzle: 6500, rebirth: 0.4 };
  const BENCH_MAX = 0.18;      // 응원·수호가 여럿이어도 여기까지 (1·2단 세 마리와 같아요. 파티 궁합과 겹쳐도 안 넘치게)
  const AMBUSH_CD = 12000;     // 기습은 몬스터마다 12초에 한 번 (교체만 반복해서 때리지 못하게)
  const trUp = (f) => !!f && f.stage >= 3;
  const trv = (f) => (trUp(f) ? TR3 : TR)[f.tr];   // 이 몬스터의 특성 수치
  function traitOf(m, st) { const A = M(), id = (m && m.tr) || DEF_TRAIT[typeOf(m.id)] || 'focus'; const t = Object.assign({ id }, (A && A.TRAITS && A.TRAITS[id]) || { name: id, desc: '' }); if (st >= 3 && t.up) t.desc = t.up; return t; }   // st = 단계 (3단이면 강해진 설명)
  // 12/18: 타입마다 8개. 번호 0·1·4·5 = 2단 기술, 2·3·6·7 = 3단 기술 (예전 번호는 그대로 둬요: 방어 기록 sk 가 이 번호)
  const S2 = [0, 1, 4, 5], S3 = [2, 3, 6, 7];
  // 전설 고유 기술 (3단 두 번째 기술 자리)
  const SIG = {
    starwhale: { id: 'song', name: '은하의 노래', desc: '나와 대기 동료 모두 체력 25% 회복 + 12초 동안 받는 피해 -25%', sig: true },
    phoenix: { id: 'sunburst', name: '태양 폭발', desc: '내 체력이 적을수록 세져요 (2배~4배) + 5초 화상', sig: true },
    ranger: { id: 'gattai', name: '오색 합체', desc: '1배 연타 4번 + 파티에 남은 동료가 있으면 1번 더 (최대 5번)', sig: true },
    creator: { id: 'genesis', name: '천지창조', desc: '쓰러진 동료 모두 체력 30%로 되살림 (판당 1번), 살릴 동료가 없으면 체력 35% 회복 + 다음 공격 1.5배', sig: true },
    flylord: { id: 'flies', name: '파리 떼', desc: '0.8배 공격 + 12초 동안 1초마다 작은 피해 + 상대 회복 못 함', sig: true },
    gateangel: { id: 'heaven', name: '천국의 문', desc: '10초 동안 피해 안 받음, 끝날 때 2배 빛 공격 + 막은 피해 전부 반격', sig: true },
    whitedragon: { id: 'breath', name: '백룡의 숨결', desc: '상성 무시 3.5배 공격 + 상대 기술 게이지 -40%', sig: true },
    orochi: { id: 'eight', name: '여덟 머리', desc: '0.5배 공격 8번', sig: true },
    darkness: { id: 'eclipse', name: '일식', desc: '2배 공격 + 10초 동안 상대 기술 봉인 + 내 공격 +30%', sig: true },
    chimera: { id: 'storm', name: '폭풍 변신', desc: '1배 공격 + 15초 동안 모든 공격이 상대에게 강한 타입으로 + 공격 +20%', sig: true },
    skydragon: { id: 'pearl', name: '여의주 승천', desc: '체력 30% 회복 + 나쁜 효과 모두 풀기 + 10초 동안 기술 게이지 2배로 참', sig: true },
    wishbell: { id: 'wish', name: '소원의 종소리', desc: '종이 3번 울려 소원 5개 중 3개가 무작위로 이뤄져요 (체력 25% 회복 / 2배 공격 / 받는 공격 3번 피해 절반 / 기술 게이지 +50 / 나쁜 효과 풀기 + 다음 공격 2배)', sig: true },
    pegasus: { id: 'gallop', name: '천마 낙하', desc: '하늘로 날아올라 상대 다음 공격 1번 완전히 피하고, 내려찍으며 2.5배 공격 + 5초 화상', sig: true },
    ironlord: { id: 'throne', name: '철의 왕좌', desc: '2배 공격 + 15초 동안 받는 피해 -40% + 상대 기술 게이지 절반 빼앗기', sig: true },
    earth: { id: 'orbit', name: '달의 공전', desc: '15초 동안 달 3개가 주위를 돌며 받는 공격을 대신 맞아요 (피해 -60%, 막을 때마다 0.8배 반격). 남은 달은 끝날 때 0.6배씩 날아가요 + 체력 10% 회복', sig: true },
    seagod: { id: 'tsunami', name: '삼지창 심판', desc: '1배 찌르기 3번. 찌를 때마다 상대 좋은 효과를 하나씩 지우고, 지울 게 없으면 그 찌르기는 1.5배', sig: true },
    analogpc: { id: 'reboot', name: '강제 재부팅', desc: '2배 공격 + 상대 기술 게이지 0 + 상대 다음 공격 5초 늦춤 + 내 나쁜 효과 풀기', sig: true },
    seraphant: { id: 'halo', name: '천상의 나팔', desc: '코로 나팔을 불어 1.2배 공격 + 상대 다음 공격 5초 늦춤 + 나와 대기 동료 모두 다음 공격 1.5배 + 체력 15% 회복', sig: true },
    paladin: { id: 'duality', name: '양면 전환', desc: '쓸 때마다 면이 바뀌어요. ☀️빛: 상성 무시 2배 공격 + 상대 좋은 효과 모두 지우기 + 체력 20% 회복 / 🌑어둠: 어둠 타입 2.5배 공격 + 준 피해 60% 흡혈 (처음은 빛)', sig: true },
    timecat: { id: 'chrono', name: '시간 되감기', desc: '내 체력을 10초 전으로 되돌려요 (적어도 15% 회복) + 나쁜 효과 모두 풀기 + 상대 다음 공격 5초 늦춤', sig: true },
    bloodfiend: { id: 'bloodmoon', name: '핏빛 만월', desc: '1.3배 공격 + 10초 동안 붉은 달이 떠서 1초마다 상대 체력을 빨아들여요 (준 피해만큼 회복)', sig: true },
    cheonma: { id: 'swordspirit', name: '천마검무', desc: '검령이 1배, 천마가 1배, 함께 1.8배 베기 (모두 상성 무시). 마지막 베기는 상대 좋은 효과를 하나 지워요', sig: true },
    absorber: { id: 'absorb', name: '전부 내 것', desc: '10초 동안 받는 공격 피해 -40%, 막기 전 피해를 모았다가 한 번에 돌려줘요 (적어도 2.5배, 최대 5배 공격만큼)', sig: true },
    kirin: { id: 'thunderrun', name: '천뢰질주', desc: '번개 3번 (1배 + 1배 + 1.6배 공격) + 상대 다음 공격 3초 늦춤', sig: true },
    sansin: { id: 'mountainlord', name: '산군강림', desc: '산이 솟아 2.2배 공격 + 체력 22% 회복', sig: true },
    haetae: { id: 'haetae', name: '액운 소멸', desc: '나쁜 효과 모두 풀기 + 받는 공격 3번 피해 절반 + 황금 뿔로 2.5배 공격', sig: true },
    redlily: { id: 'redbloom', name: '홍화만개', desc: '1.8배 공격 + 10초 동안 상대를 홀려요. 홀린 상대는 공격이 30% 약해지고, 때릴 때마다 붉은 꽃이 피어요 (최대 5송이). 끝날 때 꽃이 터져 1배 + 한 송이마다 0.6배 피해', sig: true },
    gemdragon: { id: 'rainbow', name: '일곱 빛깔', desc: '상성 무시 0.35배 공격 7번 + 상대가 가장 약한 타입으로 1.4배 마무리', sig: true },
    blacklion: { id: 'collar', name: '왕의 목줄', desc: '1.8배 공격 + 10초 동안 목줄을 채워 1초마다 기술 게이지를 3씩 빼앗아요. 끝나면 상대를 버리며 1배 피해 + 잃은 체력이 많을수록 더 (최대 3배 추가)', sig: true },
    susanoo: { id: 'eightjars', name: '여덟 술독', desc: '2배 공격 + 10초 동안 상대를 취하게 해요. 취한 상대의 공격은 절반이 빗나가고, 빗나갈 때마다 1배로 받아쳐요. 여덟 머리 오로치는 전부 빗나가요 (폭주 몬스터에게는 3배 공격)', sig: true },
    amaterasu: { id: 'iwato', name: '천암호 개방', desc: '2.5배 공격 + 15초 동안 해가 떠요. 해가 뜬 동안 공격할 때마다 30%씩 더 세져요 (최대 +120%). 해가 지면 3배 피해', sig: true },
    izanami: { id: 'yomi', name: '황천의 문', desc: '3배 공격, 이번 배틀에서 쓰러진 몬스터(양쪽)마다 0.5배 더 (최대 5.5배). 12초 동안 상대는 체력을 회복하는 만큼 거꾸로 다쳐요', sig: true },
    cthulhu: { id: 'rlyeh', name: '르뤼에의 꿈', desc: '2.5배 공격 + 10초 동안 상대를 악몽에 빠뜨려요. 악몽 속에서 공격으로 준 피해를 모았다가, 깨어날 때 그 절반에 2배 피해를 더해 한 번 더 줘요 (최대 5배)', sig: true }
  };
  // ============ 비급서 (12/21, 골드로 배우는 기술) ============
  // 3단 칸에만 끼워요(전설은 고유 기술 대신 끼울 수도 있어요). 산 비급서는 계정에 남고, 한 번에 한 마리만 쓸 수 있어요(옮기기 무료)
  // 저장: 산 것 owned 'mnq:<기술 id>', 끼운 것 'mnb:<몬스터>:<기술 id>'
  // ① 무속성 기술 6개: 어떤 타입이든 배워요
  const NEU = [
    { id: 'nfocus', name: '기 모으기', desc: '기술 게이지 50% 돌려받기 + 다음 공격 1.5배', price: 2000 },
    { id: 'nendure', name: '버티기', desc: '10초 동안 쓰러지지 않고 체력 1로 버팀 (판당 1번, 그 뒤엔 체력 15% 회복)', price: 2500 },
    { id: 'npass', name: '떠넘기기', desc: '내 나쁜 효과를 모두 상대에게 옮기기 (없으면 1배 공격)', price: 1500 },
    { id: 'nmimic', name: '흉내', desc: '상대가 마지막에 쓴 기술을 똑같이 따라 쓰기 (전설 기술은 못 따라 함, 아직 안 썼으면 1배 공격)', price: 2500 },
    { id: 'nhelp', name: '퍼즐 도우미', desc: '1배 공격 + 지금 퍼즐 방향 힌트 + 다음 퍼즐 1개 쉬움', price: 1500 },
    { id: 'ncoin', name: '행운의 동전', desc: '앞면이면 2.5배 공격, 뒷면이면 0.5배 공격 (반반)', price: 2000 }
  ].map((x) => Object.assign(x, { neu: true }));
  // ② 다른 타입 기술: 2단용(번호 0·1·4·5) 3,000골드, 3단용(2·3·6·7) 4,000골드. 전설 고유 기술은 안 팔아요
  // 남의 타입 기술은 서툴러서, 쓰고 나면 기술 게이지가 FAR_DEBT 만큼 더 늦게 차요
  const BOOK_PRICE = { s2: 3000, s3: 4000 }, FAR_DEBT = 30;
  const SK_HOME = {};   // 기술 id → 타입
  Object.keys(SKILLS).forEach((t) => SKILLS[t].forEach((k) => { SK_HOME[k.id] = t; }));
  // 기술 id → 기술 (무속성이거나 다른 타입 기술). 타입 t 몬스터가 쓰면 far 표시가 붙어요
  function bookSkill(id, t) {
    const n = NEU.find((x) => x.id === id); if (n) return n;
    const h = SK_HOME[id]; if (!h) return null;
    const k = SKILLS[h].find((x) => x.id === id);
    return h === t ? k : Object.assign({}, k, { far: h });
  }
  const bookPrice = (id) => { const n = NEU.find((x) => x.id === id); if (n) return n.price; const h = SK_HOME[id]; return h ? (S2.includes(SKILLS[h].findIndex((x) => x.id === id)) ? BOOK_PRICE.s2 : BOOK_PRICE.s3) : 0; };
  const MNQ_RE = /^mnq:([a-z0-9]{1,12})$/, MNB_RE = /^mnb:([a-z0-9]{1,12}):([a-z0-9]{1,12})$/;
  function booksOwned(list) { const o = {}; (list || []).forEach((x) => { const r = MNQ_RE.exec(String(x)); if (r) o[r[1]] = true; }); return o; }
  // 이 몬스터에 끼운 비급서 (산 것만)
  function bookOn(id, list) {
    list = list || (G() && G().ownedList()) || []; const own = booksOwned(list);
    for (const x of list) { const r = MNB_RE.exec(String(x)); if (r && r[1] === id && own[r[2]]) return r[2]; }
    return '';
  }
  // 비급서를 쓰는 몬스터 id
  function bookUser(sk, list) { for (const x of list || []) { const r = MNB_RE.exec(String(x)); if (r && r[2] === sk) return r[1]; } return ''; }

  // 고른 기술 (12/18, 무료): owned 'mns:<몬스터>:<2단 번호>:<3단 번호>'. 안 골랐으면 계정+몬스터로 정해진 기술(예전 그대로)
  const MNS_RE = /^mns:([a-z0-9]{1,12}):([0-7]):([0-7])$/;
  function choiceOf(id) {
    const list = (G() && G().ownedList()) || [];
    for (const x of list) { const r = MNS_RE.exec(String(x)); if (r && r[1] === id) return { a: S2.includes(+r[2]) ? +r[2] : -1, b: S3.includes(+r[3]) ? +r[3] : -1 }; }
    return null;
  }
  function skillsOf(uid, id, stage) {
    const t = typeOf(id), ch = choiceOf(id);
    const a = ch && ch.a >= 0 ? ch.a : skillIdx(uid, id), b = ch && ch.b >= 0 ? ch.b : skillIdx2(uid, id);
    const bk = bookOn(id), bs = bk ? bookSkill(bk, t) : null;
    return { skill: stage >= 2 ? SKILLS[t][a] : null, skill2: stage >= 3 ? (bs || SIG[id] || SKILLS[t][b]) : null, a, b, book: bk };
  }
  // 봇(챔피언·도전자)의 3단 기술: 전설이면 고유 기술, 아니면 이름+몬스터로 정해진 3단 기술 (12/21 사용자: 봇도 3단·전설 기술)
  function botSkill2(seed, m, t, st) {
    if (st < 3) return null;
    return SIG[m.id] || SKILLS[t][S3[hashOf(seed + '#s3#' + m.id) % S3.length]];
  }
  // 고스트 3단 기술: 방어 기록 q 에 적힌 기술(없으면 그 친구 계정으로 정해진 기술)
  function ghostSkill2(uid, mid, t, st, code) {
    if (st < 3) return null;
    if (code) {
      if (SIG[mid] && SIG[mid].id === code) return SIG[mid];
      const k = bookSkill(code, t); if (k) return k;
    }
    return SIG[mid] || SKILLS[t][skillIdx2(uid, mid)];
  }
  // 계정 + 몬스터로 기술 하나 (안 골랐을 때)
  function skillIdx(uid, monId) { let h = 7; for (const ch of String(uid) + ':' + monId) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 2; }
  // 3단 두 번째 기술 (뒤의 2개 중 하나)
  function skillIdx2(uid, monId) { let h = 11; for (const ch of monId + '#3#' + String(uid)) h = (h * 37 + ch.charCodeAt(0)) >>> 0; return 2 + (h % 2); }

  // ============ 속성 각성 고르기 (12/28) ============
  // owned 'mna:<몬스터>:<속성>' = 이 몬스터의 각성 속성, 'mnz:<a|r|w>:<몬스터|0>' = 방어 작전 (a 알아서 · r 폭주 · w 정한 몬스터를 각성)
  const MNA_RE = /^mna:([a-z0-9]{1,12}):(water|fire|grass|elec|light|dark)$/, MNZ_RE = /^mnz:([arw]):([a-z0-9]{1,12})$/;
  const AWC = { water: 'w', fire: 'f', grass: 'g', elec: 'e', light: 'l', dark: 'd' }, AWT = Object.keys(AWC).reduce((o, k) => { o[AWC[k]] = k; return o; }, {});
  const AWR_RE = /^([arw])([0-3])([wfgeld]{1,4})$/;   // 방어 기록 w: 작전 + 각성할 몬스터 자리 + 파티 각성 속성
  const awRec = (t) => (t === 'light' || t === 'dark' || t === 'cosmic' ? '' : beatenBy(beatenBy(t)));   // 추천 = 내 약점을 이기는 속성 (빛·어둠·코스믹은 딱 맞는 게 없어요)
  const awDef = (id) => awRec(typeOf(id)) || SIX[hashOf('awaken#' + id) % 4];   // 안 골랐을 때
  function awOf(id, list) {
    for (const x of list || (G() && G().ownedList()) || []) { const r = MNA_RE.exec(String(x)); if (r && r[1] === id && r[2] !== typeOf(id)) return r[2]; }
    return awDef(id);
  }
  function planOf(list) {
    for (const x of list || (G() && G().ownedList()) || []) { const r = MNZ_RE.exec(String(x)); if (r) return { m: r[1], id: r[2] }; }
    return { m: 'a', id: '0' };
  }
  // 방어 기록에 적는 한 줄 (파티 순서대로)
  function awLine(team) {
    const p = planOf(), i = team.findIndex((f) => f.m.id === p.id), ok = p.m !== 'w' || i >= 0;
    return (ok ? p.m : 'a') + Math.max(0, i) + team.slice(0, 4).map((f) => AWC[awOf(f.m.id)]).join('');
  }
  async function saveAw(fn) {   // fn(지금 owned) → 새 owned. 바뀌면 방어 기록도 맞춰요
    await G().monTx((c) => { c.owned = fn(c.owned); return c; });
    synced = false; loadFriends().then(() => syncDef()).catch(() => null);
  }
  const setAw = (id, t) => saveAw((o) => o.filter((x) => { const r = MNA_RE.exec(String(x)); return !(r && r[1] === id); }).concat(`mna:${id}:${t}`));
  const setPlan = (m, id) => saveAw((o) => o.filter((x) => !MNZ_RE.test(String(x))).concat(`mnz:${m}:${id || '0'}`));

  // ============ 챔피언 로드 (봇) ============
  // say = 대사 (hi 등장 · low 체력 35% 아래 · win 봇이 이겼을 때 · lose 봇이 졌을 때). 대사는 이 게임에서 새로 쓴 것
  // aw = 폭주 대신 파트너가 속성 각성을 하는 챔피언 (12/28, 머리 쓰는 쪽. DMAX.botFrom 번째 자리부터)
  // ace = 파트너가 나올 때 등장 연출 대사 (12/18 사용자 확인, aceAct = 대사 아래 작은 지문)
  // tile = 포켓몬챔피언 타일 그림(images/themes/pokechamp/<tile>.webp), mon = 파트너(팀 마지막에 나오는 에이스, 12/18 사용자: 챔피언마다 고정)
  // st·pw·iv·first·week (몬스터 단계·결투 전투력·공격 간격 ms·첫 격파·주간 골드)는 '자리' 값이에요 — 매주 순서를 섞어도 자리를 따라가요 (SLOTS)
  const CHAMPS = [
    { tile: '2', name: '그린', mon: 'wolf', st: 1, pw: 50, iv: 10000, first: 30, week: 10,
      ace: '몸풀기는 끝났어. 가자, 파트너! 그날처럼 번개보다 먼저 달려!',
      say: { hi: '어이, 내가 먼저 왔다고! 한판 붙자!', low: '잠깐, 이게 아닌데…!', win: '봤지? 내가 한발 빨랐어!', lose: '칫… 다음엔 안 봐준다.' } },
    { tile: '4', name: '목호', mon: 'skydragon', st: 1, pw: 60, iv: 9500, first: 40, week: 10,
      ace: '폭포를 거슬러 오른 날개다. 쉽게 꺾일 거라 생각하지 마라.',
      say: { hi: '용의 기세를 견딜 수 있겠나?', low: '용의 비늘이 흔들리다니…', win: '아직 날개가 덜 자랐군.', lose: '훌륭하다. 용과 겨룰 자격이 있다.' } },
    { tile: '8', name: '성호', aw: true, mon: 'gemturtle', st: 2, pw: 70, iv: 9000, first: 50, week: 15,
      ace: '내 가장 귀한 원석을 보여 줄게. 눈부셔도 눈 감으면 안 돼!',
      say: { hi: '반짝이는 돌처럼 단단한 승부를 보여 줄게.', low: '이 정도 압력이라니…!', win: '원석을 조금 더 갈고닦아 봐.', lose: '정말 좋은 원석을 찾은 것 같아.' } },
    { tile: '16', name: '윤진', aw: true, mon: 'manta', st: 2, pw: 80, iv: 8500, first: 60, week: 15,
      ace: '이제부터가 진짜 공연이야. 무지개 물결 속으로 초대할게.',
      say: { hi: '승부도 아름다워야지. 우아하게 가 볼까?', low: '물결이 거칠어지는군…', win: '아직 아름다움이 부족해.', lose: '아름다운 승리였어. 인정할게.' } },
    { tile: '32', name: '난천', aw: true, mon: 'inkdragon', st: 2, pw: 90, iv: 8000, first: 80, week: 20,
      ace: '기록장의 마지막 쪽을 펼칠 때가 왔어. 먹물이여, 깨어나라.',
      say: { hi: '숫자 하나에도 이야기가 깃들어 있어. 보여 줄래?', low: '…흥미로워. 조금 더 진지해져야겠네.', win: '조금만 더 깊이 생각해 봐.', lose: '멋진 승부였어. 너의 이야기는 이제 시작이야.' } },
    { tile: '64', name: '노간주', mon: 'panda', st: 2, pw: 100, iv: 7500, first: 100, week: 20,
      ace: '허허, 여기까진 몸풀기였다! 친구야, 대나무 숲의 힘을 보여 주자!',
      say: { hi: '하하! 젊은 기운이 느껴지는군. 마음껏 덤벼라!', low: '허허, 제법인데!', win: '넘어져도 다시 일어나면 된다!', lose: '좋다, 좋아! 오늘은 너의 날이구나!' } },
    { tile: '128', name: '아이리스', mon: 'dragon', st: 2, pw: 110, iv: 7200, first: 120, week: 25,
      ace: '우리 둘은 같은 날 태어났어. 그러니까 둘이면 절대 안 져!',
      say: { hi: '와! 너 강해 보인다! 빨리 하자!', low: '으앗, 잠깐잠깐!', win: '헤헤, 내가 이겼다!', lose: '우와… 진짜 세다! 다음엔 꼭 이길 거야!' } },
    { tile: '256', name: '카르네', aw: true, mon: 'peacock', st: 2, pw: 120, iv: 7000, first: 150, week: 25,
      ace: '조명, 음악, 준비! 오늘 밤의 진짜 주인공이 등장할 시간이야.',
      say: { hi: '무대 위에선 누구나 주인공이야. 준비됐어?', low: '관객들이 숨을 죽였네…', win: '막이 내렸어. 다음 공연을 기대할게.', lose: '브라보! 오늘의 주인공은 너야.' } },
    { tile: '512', name: '영태', mon: 'tiger', st: 3, pw: 130, iv: 6800, first: 180, week: 30,
      ace: '땀은 거짓말을 안 하지! 우리 둘의 훈련 결과, 지금 보여 주마!',
      say: { hi: '좋은 날씨다! 땀 좀 흘려 볼까?', low: '크으, 뜨거운데!', win: '훈련이 조금 더 필요하겠는걸!', lose: '최고의 한 판이었어! 고마워!' } },
    { tile: '1024', name: '단델', mon: 'pegasus', st: 3, pw: 140, iv: 6500, first: 220, week: 30,
      ace: '자, 하이라이트다! 하늘길은 우리가 연다! 최고의 시간을 만들자!',
      say: { hi: '자, 최고의 시간을 만들어 보자!', low: '이거… 진짜 챔피언 승부인걸!', win: '좋은 승부였어. 언제든 다시 도전해!', lose: '축하해! 넌 오늘 진짜 챔피언이야!' } },
    { tile: '2048', name: '테사', aw: true, mon: 'golem', st: 3, pw: 150, iv: 6200, first: 260, week: 35,
      ace: '계산은 끝났어. 마지막 한 수는 처음부터 이 아이였어.',
      say: { hi: '2048까지 왔구나. 여기서부턴 계산이 달라.', low: '계산이 어긋났어…', win: '한 수가 모자랐네.', lose: '완벽한 풀이였어. 인정할 수밖에.' } },
    { tile: '4096', name: '카지', aw: true, mon: 'fox', st: 3, pw: 160, iv: 6000, first: 300, week: 40,
      ace: '…그림자에서 나와라. 끝을 내자.',
      say: { hi: '…말은 필요 없지. 시작하자.', low: '…좋은 움직임이다.', win: '…아직이다.', lose: '…훌륭하다.' } },
    { tile: '8192', name: 'N', aw: true, mon: 'whitedragon', st: 3, pw: 170, iv: 5800, first: 350, week: 45,
      ace: '들려? 이 아이가 너와 싸우고 싶다고 말하고 있어.',
      say: { hi: '네 몬스터의 목소리를 듣고 싶어.', low: '이 마음… 진심이구나.', win: '몬스터와 더 이야기해 봐.', lose: '너와 몬스터는 서로를 믿고 있어. 보였어.' } },
    { tile: 'big', name: '레드', mon: 'starwhale', st: 3, pw: 180, iv: 5500, first: 500, week: 50, boss: true, rev: '…… (다시 일어선다)',
      ace: '……', aceAct: '(모자 챙을 내리자 별이 떨어진다)',
      say: { hi: '……', low: '……!', win: '……', lose: '…… (모자를 고쳐 쓴다)' } }
  ];
  // 주간 순서 (12/18 사용자): 1~12번 자리는 매주(월요일 오전 6시, AppWeekly) 챔피언을 섞어요. N(13번)·레드(14번)는 그대로.
  // 강함·보상은 자리 값(SLOTS = 위 목록 순서의 값), 얼굴·이름·대사·파트너는 챔피언 것. 같은 주엔 모두에게 같은 순서
  const SLOTS = CHAMPS.map((c) => ({ st: c.st, pw: c.pw, iv: c.iv, first: c.first, week: c.week }));
  const SHUFFLE_N = 12;
  let BOTS = CHAMPS, botsWk = '';
  function weekBots() {
    const wk = wkKey(); if (wk === botsWk) return BOTS;
    const ord = CHAMPS.map((_, i) => i);
    let h = hashOf('champ-order#' + wk);
    for (let i = SHUFFLE_N - 1; i > 0; i--) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const j = h % (i + 1); [ord[i], ord[j]] = [ord[j], ord[i]]; }
    BOTS = ord.map((k, i) => Object.assign({}, CHAMPS[k], SLOTS[i], { ci: k }));   // ci = CHAMPS 번호 (응원 대사 등)
    botsWk = wk; return BOTS;
  }
  // 챔피언 난이도 자동 맞추기 (12/21 사용자): 전투력 = 내 파티 평균 전투력 × 자리 배율 (첫 자리 0.8 → N 1.25, 레드 1.35)
  // 최저선 = 원래 전투력 × 0.6 (레드는 0.7 — 끝판왕 느낌), 최고 = 원래 × 1.6. 보상 골드·경험치도 '맞춘 전투력 ÷ 원래 전투력'만큼 오르내려요
  // 약한 몬스터를 일부러 넣어 쉽게 깨도 최저선 아래로는 안 내려가고 보상도 같이 줄어요. 공격 간격(iv)은 자리 값 그대로
  // 몬스터 단계·마릿수도 내 파티에 맞춰요 (12/21 사용자 "3단 4마리면 처음부터 3단"): 단계 = 내 파티 평균 단계(반올림), 마릿수 = 내 파티 마릿수. 레드만 둘 다 +1 (최대 3단·4마리)
  // 전투력 최고선은 원래의 3배(강한 파티도 첫 챔피언부터 해볼 만하게), 보상 배율은 최대 2배
  const TUNE = { lo: 0.8, hi: 1.25, boss: 1.35, floor: 0.6, bossFloor: 0.7, cap: 3, gcap: 2 };
  function myShape() {
    const t = myTeam(); if (!t.length) return { st: 1, n: 1 };
    return { st: Math.max(1, Math.min(3, Math.round(t.reduce((s, f) => s + f.stage, 0) / t.length))), n: Math.min(4, t.length) };
  }
  const tuneMul = (i, b) => b.boss ? TUNE.boss : TUNE.lo + (TUNE.hi - TUNE.lo) * Math.min(1, i / Math.max(1, BOTS.length - 2));
  const gold5 = (x) => x < 20 ? Math.max(1, Math.round(x)) : Math.round(x / 5) * 5;
  function tunedBot(i) {
    const b = weekBots()[i]; if (!b) return b;
    const base = b.pw, lo = base * (b.boss ? TUNE.bossFloor : TUNE.floor), hi = base * TUNE.cap;
    const pw = Math.round(Math.min(hi, Math.max(lo, myAvgPow() * tuneMul(i, b)))), rr = Math.min(TUNE.gcap, pw / base), sh = myShape();
    const st = b.boss ? Math.min(3, sh.st + 1) : sh.st, tn = b.boss ? Math.min(4, sh.n + 1) : sh.n;
    return Object.assign({}, b, { pw, basePw: base, rr, st, tn, first: gold5(b.first * rr), week: gold5(b.week * rr) });
  }
  const botImg = (b) => (b.img || `./images/themes/pokechamp/${b.tile}.webp`);
  const typeImg = (t) => `./images/arena/type-${t}.webp`;

  // ============ 도우미 ============
  const $ = (id) => document.getElementById(id);
  const G = () => window.AppGold, M = () => window.AppMonster;
  const nf = (n) => Number(n || 0).toLocaleString('ko-KR');
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  // 설명 글: 아이폰이 '0.8배'를 '0.' 과 '8배'로 끊어서, 소수는 한 덩어리로 묶어요 (12/24)
  function elN(tag, cls, text) {
    const e = el(tag, cls);
    String(text).split(/(\S*\d\.\d\S*)/).forEach((x, i) => { if (!x) return; if (i % 2) { const n = el('span', '', x); n.style.cssText = 'display:inline;white-space:nowrap'; e.appendChild(n); } else e.appendChild(document.createTextNode(x)); });
    return e;
  }
  const sfx = (n, a, o) => { try { if (window.AppSound) window.AppSound.play(n, a, o); } catch (e) { /* 소리는 없어도 돼요 */ } };
  // 배틀 소리 (12/18): 내 쪽은 왼쪽·상대는 오른쪽 스피커, 콜로세움 울림, 칠 때마다 높낮이 조금씩 다르게, 큰 소리는 배경음악을 잠깐 줄여요
  const bsfx = (n, side, a, duck) => sfx(n, a, { pan: side === 'me' ? -0.45 : side === 'foe' ? 0.45 : 0, wet: 0.28, pitch: 0.06, duck: duck || 0 });
  const reduce = () => !!(window.AppMotion && window.AppMotion.reduce());
  let toastTimer = null;
  function toast(msg) { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400); }
  // 상성 글: 코스믹은 때릴 때마다 타입이 바뀌어서 숫자 대신 '매번 달라요'
  const muTxt = (a, b) => (a === 'cosmic' ? '매번 달라요' : '×' + mult(a, b));
  function typeTag(t, small) {
    const s = el('span', 'artype' + (small ? ' artype--s' : '')); s.style.setProperty('--tc', TYPES[t].c);
    const i = el('img'); i.src = typeImg(t); i.alt = ''; s.appendChild(i); s.appendChild(el('b', '', TYPES[t].name)); return s;
  }

  // 결투 전투력
  function battlePow(m, xp) {
    const A = M(), st = A.stageOf(m, xp), g = A.gradeOf(m.g);
    return st === 3 ? A.powerOf(m, xp) : Math.round(g.pw * STAGE_MUL[st - 1]);
  }
  // 내 함께하는 몬스터 → 싸울 준비
  function fighterOf(c) {
    const A = M(), t = typeOf(c.m.id), uid = (window.AppCloud && window.AppCloud.uid) || '';
    const sk = skillsOf(uid, c.m.id, c.stage);
    return { m: c.m, stage: c.stage, xp: c.xp, name: A.nameOf(c.m, c.stage), type: t, pow: battlePow(c.m, c.xp), skill: sk.skill, skill2: sk.skill2 };
  }
  // 먼저 나가는 몬스터 = 파티 1번 (12/26: 대표는 따로 고르는 몬스터라 결투와 상관없어요)
  const myFighter = () => myTeam()[0] || null;
  // 내 파티 (1번부터)
  function myTeam() {
    const A = M(); if (!A || !G()) return [];
    return A.partyOf(G().ownedList()).filter((c) => c && c.m).map(fighterOf);
  }
  // 파티 바꾸기 창 (monster.js openParty): 지금 탭의 상대 타입을 넘겨 유리·불리 표시, 닫으면 로비 다시 그리기 (12/19)
  function vsOne(t, list) {
    if (t === 'cosmic') return 0; let up = 0, dn = 0;
    list.forEach((f) => { if (f === 'cosmic') return; if (mult(t, f) > 1) up++; if (mult(f, t) > 1) dn++; });
    return up > dn ? 1 : dn > up ? -1 : 0;
  }
  function openPartyEd() {
    const A = M(); if (!A || !A.openParty) { if (window.AppApp && window.AppApp.go) window.AppApp.go('mon'); return; }
    let vs = [], vsName = '';
    try {
      if (tab === 'road' && pickIdx >= 0) { vs = botTeam(pickIdx).map((x) => x.type); vsName = '챔피언 ' + weekBots()[pickIdx].name; }
      else if (tab === 'raid' && RS.d) { vs = [typeOf(raidMon(RS.d.i).id)]; vsName = '폭주 몬스터'; }
    } catch (e) { vs = []; }
    A.openParty({ vs, vsName, onClose: () => { renderLobby(); if (tab === 'fr') renderFriends(); if (tab === 'raid') drawRaidCard(); } });
  }
  // 속성 각성·방어 작전 고르는 창 (12/28, arena-awaken.js)
  const PLAN_NM = { a: '알아서', r: '폭주', w: '속성 각성' };
  function openAw() {
    if (!window.AppAwaken) return;
    window.AppAwaken.open({ el, M, TYPES, SIX, BEATS, typeImg, beatenBy, team: myTeam, awOf: (id) => awOf(id), rec: awRec, typeOf, plan: () => planOf(), planNm: PLAN_NM, setAw, setPlan, toast, sfx, onClose: () => { renderLobby(); if (tab === 'fr') renderFriends(); } });
  }
  // 챔피언 팀: 정해진 몬스터들(챔피언마다 늘 같음, 타입이 겹치지 않게) + 마지막에 대표 몬스터
  function botTeam(i) {
    const b = tunedBot(i), A = M(), n = b.tn || TEAM_N[i] || 1, out = [], used = new Set(CHAMPS.map((c) => c.mon)), types = new Set([typeOf(b.mon)]);
    const pool = A.MONS.filter((m) => m.art);
    let h = hashOf(b.name + '#team#' + npcDay());   // 파트너 말고 나머지 팀원은 매일 오전 6시에 바뀌어요 (12/19 사용자). 같은 날엔 모두에게 같은 팀, 챔피언 파트너 14마리는 팀원으로 안 나와요
    for (let k = 1; k < n && pool.length; k++) {
      let m = null;
      for (let t = 0; t < 80; t++) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const c = pool[h % pool.length]; if (!used.has(c.id) && (!types.has(typeOf(c.id)) || t > 60)) { m = c; break; } }
      if (!m) break;
      used.add(m.id); types.add(typeOf(m.id));
      const t = typeOf(m.id);
      out.push({ bot: b, idx: i, m, stage: b.st, name: A.nameOf(m, b.st), type: t, pow: Math.round(b.pw * 0.9), skill: b.st >= 2 ? SKILLS[t][0] : null, skill2: botSkill2(b.name, m, t, b.st) });
    }
    out.push(botFighter(i, b));
    return out;
  }
  function botFighter(i, tb) {
    const b = tb || tunedBot(i), A = M(), m = A.monOf(b.mon), t = typeOf(b.mon);
    return { bot: b, idx: i, m, stage: b.st, name: A.nameOf(m, b.st), type: t, pow: b.pw, skill: b.st >= 2 ? SKILLS[t][0] : null, skill2: botSkill2(b.name, m, t, b.st) };
  }

  // ============ 오늘의 도전자 (12/18, 사용자 그림 16장) ============
  // 매일 오전 6시(G().dayKey)에 15명 중 3명이 와요: 초급(몬스터 1마리)·중급(2)·상급(3). 일요일엔 상급 자리에 '검은 양복'(4마리).
  // 도전자는 한 타입만 데려와요(t). 강함은 내 파티 평균 전투력 × 등급 배수라 누구나 해볼 만해요. 마릿수도 내 파티보다 많지 않게.
  // 이기면 그날 한 번 골드 + 파티 경험치, 그 뒤로 다시 이기면 경험치 절반만. 저장 owned 'mad:<날짜8자리>:<이긴 칸 비트>'
  // 방어 기록·챔피언 진행·폭주(거다이맥스)와는 상관없어요. 그림 images/arena/npc/<id>.webp
  const NPCS = [
    { id: 'teo', name: '태오', role: '고글 탐험가', t: 'elec', say: { hi: '이 고글로 네 약점 다 보인다! 덤벼!', low: '어, 어라? 고글에 김이 서렸나…', win: '봤지? 탐험가의 감이라고!', lose: '다음 탐험지는 너로 정했다!' } },
    { id: 'harin', name: '하린', role: '열혈 포니테일', t: 'fire', say: { hi: '몸 다 풀었어! 오늘은 불꽃처럼 간다!', low: '아직 안 꺼졌어!', win: '후끈했지? 더 뜨거워져서 와!', lose: '와, 너 진짜 뜨겁다…!' } },
    { id: 'yuna', name: '유나', role: '반짝반짝 디저트 요정', t: 'light', say: { hi: '승부 끝나고 마카롱 먹을래? 이긴 사람이 사기!', low: '크림이 녹고 있어…!', win: '헤헤, 마카롱은 네가 사는 거다?', lose: '좋아, 마카롱은 내가 살게!' } },
    { id: 'daon', name: '다온', role: '별 보는 아이', t: 'cosmic', say: { hi: '저기 봐! 오늘 별자리가 너랑 싸우래!', low: '별이 흔들려…', win: '별자리 말이 맞았지?', lose: '오늘 별은 네 편이었구나!' } },
    { id: 'bomi', name: '보미', role: '바닷가 여행자', t: 'water', say: { hi: '파도 타러 가는 길이었어. 한판만 하고 갈까?', low: '앗, 물보라가 세다!', win: '파도는 기다려 주지 않는다구~', lose: '오늘 파도는 네 거야!' } },
    { id: 'jun', name: '준', role: '등산 소년', t: 'grass', say: { hi: '산 정상까지 3시간 남았어. 빨리 끝내자.', low: '헉헉… 오르막이다…', win: '등산은 체력이야!', lose: '정상은 네가 먼저 밟아.' } },
    { id: 'chan', name: '찬', role: '배달 알바생', t: 'fire', say: { hi: '배달 30분 전이야! 빨리빨리!', low: '배달 늦겠다…!', win: '배달 완료! 승리도 완료!', lose: '아… 배달 늦었다…' } },
    { id: 'luna', name: '루나', role: '밴드 보컬', t: 'dark', say: { hi: '…공연 전에 목 좀 풀까.', low: '…음 이탈.', win: '…앙코르는 없어.', lose: '…오늘 무대는 네 거야.' } },
    { id: 'doyun', name: '도윤', role: '동네 대장', t: 'water', say: { hi: '이 동네 결투장은 내가 대장이야!', low: '대, 대장은 원래 이 정도는 맞아!', win: '역시 대장은 나지!', lose: '오늘부터 네가 대장 해…' } },
    { id: 'siu', name: '시우', role: '숲 지킴이', t: 'grass', say: { hi: '숲에서 시끄럽게 굴면 혼난다?', low: '나무가 흔들린다…', win: '숲을 아끼는 마음이 부족했어.', lose: '숲도 너를 인정했어.' } },
    { id: 'kanghyuk', name: '강혁', role: '라이벌을 찾는 아이', t: 'dark', say: { hi: '드디어 찾았다, 내 라이벌!', low: '역시 내 라이벌…!', win: '라이벌이라면 더 강해져서 와!', lose: '인정한다. 넌 내 진짜 라이벌이야.' } },
    { id: 'raon', name: '라온', role: '성질 급한 아이', t: 'elec', say: { hi: '빨리! 빨리 하자! 기다리는 거 싫어!', low: '으아, 왜 이렇게 오래 걸려!', win: '거봐, 빠른 게 이기는 거야!', lose: '벌금이다! 아니, 내가 벌금이다…' } },
    { id: 'haejun', name: '해준', role: '사진 찍는 여행자', t: 'water', say: { hi: '승부 장면 찍어도 되지? 자, 웃어!', low: '초점이 흔들린다…', win: '오늘의 베스트 컷!', lose: '이 사진, 네 승리 기념으로 줄게.' } },
    { id: 'serin', name: '세린', role: '번개 모델', t: 'elec', say: { hi: '런웨이처럼 짜릿하게 가 볼까?', low: '조명이 꺼졌잖아…', win: '찌릿했지? 포즈 잡아!', lose: '오늘의 주인공 자리는 양보할게.' } },
    { id: 'soi', name: '소이', role: '뜨개질 소녀', t: 'light', say: { hi: '목도리 다 뜰 때까지만 놀아 줄게!', low: '실이 엉켰어…!', win: '한 코 한 코 정성이 이긴 거야.', lose: '이 목도리, 너 줄게!' } }
  ];
  const NPC_BOSS = { id: 'suit', name: '검은 양복', role: '뒷모습만 보이는 남자', t: 'dark', mix: true, boss2: true, say: { hi: '…돌아볼 필요도 없겠군.', low: '…흥, 제법이군.', win: '…아직 멀었다.', lose: '…다음 주에 다시 오지.' } };
  // 등급: n = 몬스터 수, mul = 내 파티 평균 전투력 × 이만큼, iv = 공격 간격, st = 몬스터 단계, gold·xp = 그날 첫 승리 보상
  const NPC_TIER = [
    { name: '초급', n: 1, mul: 0.65, iv: 10000, st: 1, gold: 10, xp: 2000, g: ['n', 'a'] },
    { name: '중급', n: 2, mul: 0.85, iv: 8500, st: 2, gold: 20, xp: 4000, g: ['n', 'a', 'r'] },
    { name: '상급', n: 3, mul: 1.0, iv: 7200, st: 3, gold: 30, xp: 6000, g: ['a', 'r', 'h'] },
    { name: '수상한 손님', n: 4, mul: 1.1, iv: 6500, st: 3, gold: 50, xp: 9000, g: ['r', 'h', 'l'] }
  ];
  const npcImg = (b) => `./images/arena/npc/${b.id}.webp`;
  const npcDay = () => (G() ? G().dayKey() : new Date().toISOString().slice(0, 10)).replace(/-/g, '');
  const isSunday = (d) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8))).getUTCDay() === 0;
  let NPC_TODAY = null, npcDayKey = '';
  function npcToday() {
    const d = npcDay(); if (d === npcDayKey && NPC_TODAY) return NPC_TODAY;
    const ord = NPCS.map((_, i) => i); let h = hashOf('npc#' + d);
    for (let i = ord.length - 1; i > 0; i--) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const j = h % (i + 1); [ord[i], ord[j]] = [ord[j], ord[i]]; }
    const list = ord.slice(0, 3).map((k, i) => Object.assign({}, NPCS[k], { npc: true, tier: i, img: npcImg(NPCS[k]) }));
    if (isSunday(d)) list[2] = Object.assign({}, NPC_BOSS, { npc: true, tier: 3, img: npcImg(NPC_BOSS) });
    NPC_TODAY = list; npcDayKey = d; return list;
  }
  // 이 타입을 이기는 타입 (코스믹은 없음)
  const counterOf = (t) => Object.keys(BEATS).find((k) => BEATS[k] === t) || '';
  function npcTip(b) {
    if (b.mix) return '여러 타입을 섞어 데려와요. 상대가 나오면 상성 좋은 몬스터로 바꿔 가며 싸워요!';
    if (b.t === 'cosmic') return '코스믹 타입만 데려와요. 받을 땐 상성이 없으니 전투력 높은 몬스터로 밀어붙여요!';
    const c = counterOf(b.t);
    return `${TYPES[b.t].name} 타입만 데려와요. ${TYPES[c].name} 타입 몬스터를 앞에 두면 1.5배로 때려요!`;
  }
  // 내 파티 평균 전투력 (없으면 1단 일반 기준)
  function myAvgPow() { const t = myTeam(); return t.length ? t.reduce((s, f) => s + f.pow, 0) / t.length : 60; }
  function npcTeam(k) {
    const b = npcToday()[k], T = NPC_TIER[b.tier], A = M(), out = [];
    const n = Math.max(1, Math.min(T.n, myTeam().length || 1)), pw = Math.max(30, Math.round(myAvgPow() * T.mul));
    let pool = A.MONS.filter((m) => m.art && T.g.includes(m.g) && (b.mix || typeOf(m.id) === b.t));
    if (pool.length < n) pool = A.MONS.filter((m) => m.art && (b.mix || typeOf(m.id) === b.t));
    let h = hashOf(b.id + '#' + npcDay()); const used = new Set();
    for (let i = 0; i < n && pool.length; i++) {
      let m = null;
      for (let t = 0; t < 60; t++) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const c = pool[h % pool.length]; if (!used.has(c.id)) { m = c; break; } }
      if (!m) break; used.add(m.id);
      const ty = typeOf(m.id), bot = Object.assign({}, b, { iv: T.iv, pw });
      out.push({ bot, idx: -1, m, stage: T.st, name: A.nameOf(m, T.st), type: ty, pow: pw, skill: T.st >= 2 ? SKILLS[ty][0] : null, skill2: botSkill2(b.id, m, ty, T.st) });
    }
    return out;
  }
  const MAD_RE = /^mad:(\d{8}):(\d{1,2})$/;
  function npcBeaten(owned) {
    const d = npcDay(); let mask = 0;
    (owned || []).forEach((x) => { const r = MAD_RE.exec(String(x)); if (r && r[1] === d) mask |= +r[2]; });
    return mask;
  }
  async function claimNpc(k) {
    let got = { gold: 0, first: false };
    const T = NPC_TIER[npcToday()[k].tier];
    await G().monTx((cur) => {
      const had = npcBeaten(cur.owned), bit = 1 << k;
      got = { gold: 0, first: false };
      if (!(had & bit)) { got = { gold: T.gold, first: true }; cur.owned = cur.owned.filter((x) => !MAD_RE.test(String(x))); cur.owned.push(`mad:${npcDay()}:${had | bit}`); cur.gold += T.gold; }
      return cur;
    });
    got.xp = got.first ? T.xp : Math.floor(T.xp / 2);
    return got;
  }

  // ============ 진행·보상 (owned) ============
  const wkKey = () => (window.AppWeekly ? window.AppWeekly.key() : G().dayKey()).replace(/-/g, '');
  const MAC_RE = /^mac:(\d{1,2})$/, MAW_RE = /^maw:(\d{8}):(\d{1,2})$/;
  function progress(owned) {
    const wk = wkKey(); let best = 0, week = 0;
    (owned || []).forEach((x) => { let r; const s = String(x); if ((r = MAC_RE.exec(s))) best = Math.max(best, +r[1]); else if ((r = MAW_RE.exec(s)) && r[1] === wk) week = Math.max(week, +r[2]); });
    return { best, week, wk };
  }
  // 챔피언별 첫 격파 (12/18, 챔피언 안내서 숨은 이야기·도장): owned 'mab:<CHAMPS 번호 비트 합>'. 자리가 매주 섞여서 mac(자리 번호)로는 누구를 이겼는지 몰라요.
  // mab 가 없던 사람은 mac(섞기 전 순서 = CHAMPS 순서)과 이번 주 maw(이번 주 순서)로 채워요
  const MAB_RE = /^mab:(\d{1,5})$/;
  function beatenMask(owned) {
    let mask = -1;
    (owned || []).forEach((x) => { const r = MAB_RE.exec(String(x)); if (r) mask = Math.max(mask, 0) | +r[1]; });
    if (mask >= 0) return mask;
    const p = progress(owned), wb = weekBots(); mask = 0;
    for (let i = 0; i < Math.min(p.best, CHAMPS.length); i++) mask |= 1 << i;
    for (let i = 0; i < Math.min(p.week, wb.length); i++) mask |= 1 << wb[i].ci;
    return mask;
  }
  // n번째(1부터) 챔피언을 이겼을 때: 첫 격파면 첫 격파 골드, 아니면 이번 주 새 진행일 때 주간 골드
  // tb = 싸울 때 맞춘 챔피언 (tunedBot) — 보상 골드는 판 시작 때 세기 기준이에요
  async function claimWin(n, tb) {
    let got = { gold: 0, first: false };
    const b = tb || tunedBot(n - 1);
    await G().monTx((cur) => {
      const p = progress(cur.owned);
      got = { gold: 0, first: false };
      if (n > p.best) { got = { gold: b.first, first: true }; cur.owned = cur.owned.filter((x) => !MAC_RE.test(String(x))); cur.owned.push('mac:' + n); }
      else if (n === p.week + 1) got = { gold: b.week, first: false };
      if (n > p.week) { cur.owned = cur.owned.filter((x) => !MAW_RE.test(String(x))); cur.owned.push(`maw:${p.wk}:${n}`); }
      const had = beatenMask(cur.owned), bit = 1 << b.ci;
      got.stamp = !(had & bit);
      if (got.stamp || !cur.owned.some((x) => MAB_RE.test(String(x)))) { cur.owned = cur.owned.filter((x) => !MAB_RE.test(String(x))); cur.owned.push('mab:' + (had | bit)); }
      cur.gold += got.gold;
      return cur;
    });
    return got;
  }
  const champXp = (n, rr) => Math.round((3000 + (n - 1) * 1500) * (rr || 1) / 100) * 100;   // 원래 그린 3천 … 레드 2만 2천5백, 난이도 맞춘 만큼 × rr
  // 결투장에서 이기면 매번 파티 모두 경험치 (12/18): 골드 받는 판은 champXp, 같은 챔피언 되풀이는 절반, 친구 결투 승리는 GHOST_XP
  const GHOST_XP = 8000;
  const winXp = (xp) => { if (B) B.xpPre = xpSnap(); try { window.dispatchEvent(new CustomEvent('game2048:xp', { detail: { score: xp, kind: 'arena', party: true } })); } catch (e) { /* 무시 */ } };
  async function resetMine() { await G().monTx((cur) => { cur.owned = cur.owned.filter((x) => !MAC_RE.test(String(x)) && !MAW_RE.test(String(x))); return cur; }); }

  // ============ 퍼즐 ============
  // 판 = 16칸 배열(0 = 빈칸). dir: 0 왼 1 오른 2 위 3 아래
  const LINES = [];
  for (let d = 0; d < 4; d++) {
    const ls = [];
    for (let k = 0; k < 4; k++) {
      const l = [];
      for (let j = 0; j < 4; j++) {
        const r = d < 2 ? k : (d === 2 ? j : 3 - j), c = d < 2 ? (d === 0 ? j : 3 - j) : k;
        l.push(r * 4 + c);
      }
      ls.push(l);
    }
    LINES.push(ls);
  }
  // 값만 움직여 보기 (탐색용)
  function slideVals(b, dir) {
    const nb = b.slice(); let moved = false;
    LINES[dir].forEach((l) => {
      const v = l.map((i) => b[i]).filter((x) => x), out = [];
      for (let i = 0; i < v.length; i++) { if (v[i] === v[i + 1]) { out.push(v[i] * 2); i++; } else out.push(v[i]); }
      l.forEach((idx, j) => { const x = out[j] || 0; if (nb[idx] !== x) moved = true; nb[idx] = x; });
    });
    return moved ? nb : null;
  }
  // 목표 타일을 만드는 최소 수 (maxD 까지만, 못 만들면 0)
  function minMoves(b, T, maxD) {
    let frontier = [b], seen = new Set([b.join(',')]);
    for (let d = 1; d <= maxD; d++) {
      const nx = [];
      for (const s of frontier) for (let dir = 0; dir < 4; dir++) {
        const r = slideVals(s, dir); if (!r) continue;
        if (r.includes(T)) return d;
        const k = r.join(','); if (!seen.has(k)) { seen.add(k); nx.push(r); }
      }
      frontier = nx; if (!frontier.length) break;
    }
    return 0;
  }
  // 퍼즐 하나 만들기. lv 0 쉬움 · 1 보통 · 2 어려움
  // 목표 타일은 32·64·128 세 가지만 (12/15 사용자: 그 이상은 안 나오게, 128 도 충분히 어려움)
  const PZ_MIX = [0.5, 0.35, 0.15];          // 32 · 64 · 128 이 나올 확률
  const PZ_MUL = { 32: 1, 64: 1.2, 128: 1.5 };  // 어려운 목표일수록 세게 때려요
  const LV = [{ T: 32, sp: [2, 3], dec: 1, mm: [1, 3] }, { T: 64, sp: [3, 4], dec: 2, mm: [2, 4] }, { T: 128, sp: [4, 5], dec: 3, mm: [3, 5] }];
  function makePuzzle(lv, rnd) {
    rnd = rnd || Math.random;
    const L = LV[Math.max(0, Math.min(2, lv))];
    for (let tries = 0; tries < 300; tries++) {
      let parts = [L.T];
      const n = L.sp[0] + Math.floor(rnd() * (L.sp[1] - L.sp[0] + 1));
      for (let k = 0; k < n; k++) {
        const big = parts.map((v, i) => [v, i]).filter((x) => x[0] >= 8);
        if (!big.length) break;
        const [v, i] = big[Math.floor(rnd() * big.length)];
        parts.splice(i, 1, v / 2, v / 2);
      }
      const dec = L.dec;
      for (let k = 0; k < dec; k++) parts.push([2, 4, 8][Math.floor(rnd() * 3)]);
      if (parts.length > 14) continue;
      const b = new Array(16).fill(0), cells = [...Array(16).keys()];
      for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
      parts.forEach((v, i) => { b[cells[i]] = v; });
      const mm = minMoves(b, L.T, L.mm[1]);
      if (mm >= L.mm[0]) return { b, T: L.T, min: mm, limit: mm + 2 };
    }
    // 만약 못 만들면 아주 쉬운 판 (나란히 놓인 반쪽 두 개)
    const b = new Array(16).fill(0); b[5] = L.T / 2; b[6] = L.T / 2; b[0] = 2; return { b, T: L.T, min: 1, limit: 3 };
  }

  // ============ 배틀 ============
  let B = null;   // 지금 배틀

  // bd = 파티 궁합 합계 (mon-bond.js bondOf). 전투력을 올리는 lift 는 여기서만 곱해요: 챔피언 난이도(myAvgPow)·방어 기록에는 안 들어가요
  const bondOf = (team) => (window.AppBond ? window.AppBond.sum(team.map((f) => f.m.id)) : null);
  function fighterState(f, bd) {
    if (bd) f = Object.assign({}, f, { bd, pow: f.pow * (1 + (bd.lift[f.m.id] || 0)) });
    const tr = f.tr || traitOf(f.m).id, gm = tr === 'giant' || tr === 'mighty' ? trv({ tr, stage: f.stage }) : [1, 1], hm = gm[0], am = gm[1];
    const hp = Math.round(f.pow * BAL.hp * hm * (1 + (bd ? bd.hp : 0)));
    return Object.assign({}, f, { tr, hp, max: hp, atk: f.pow * BAL.atk * am, gauge: 0, fx: {} });
  }

  // i = 챔피언 번호(0부터), gh = 친구 고스트 { uid, u, def, f } (그땐 i 는 -1), npc = 오늘의 도전자 번호(0~2, 그땐 i 는 -1), lv = 실시간 배틀 (liveStart, 그땐 i 는 -1)
  // wd = 미로 탐험의 야생 몬스터 (dungeon.js, 그땐 i 는 -1): { me 내 몬스터, m, stage, pow, iv, hp 남은 체력 비율, gauge, bg 무대 그림, onEnd({ win, quit, hp }) }
  function wildFoe(w) {
    const t = typeOf(w.m.id), name = M().nameOf(w.m, w.stage);
    return { bot: { name, iv: w.iv, pw: w.pow, wild: true, say: {}, ace: w.boss ? DBS.say(w.m.id, w.place) : '' }, idx: -1, m: w.m, stage: w.stage, name, type: t, pow: w.pow, skill: w.stage >= 2 ? SKILLS[t][0] : null, skill2: botSkill2(name, w.m, t, w.stage) };
  }
  function start(i, gh, npc, lv, wd) {
    weekBots();
    const meT = lv ? lv.meT : wd ? [wd.me] : myTeam(); if (!meT.length) return;
    const isNpc = npc != null && npc >= 0;
    const foeT = lv ? lv.foeT : gh ? ghostTeam(gh) : wd ? [wildFoe(wd)] : isNpc ? npcTeam(npc) : botTeam(i);
    if (!foeT.length) return;
    stop();
    // 파티 궁합은 나와 친구 고스트만 (챔피언·도전자는 세기를 이미 내 파티에 맞춰서 빼요)
    const mb = bondOf(meT), fb = gh || lv ? bondOf(foeT) : null;
    const mt = meT.map((f) => fighterState(f, mb)), ft = foeT.map((f) => fighterState(f, fb));
    B = {
      idx: i, meTeam: mt, foeTeam: ft, meI: 0, foeI: 0, me: mt[0], foe: ft[0], t0: Date.now(), end: 0, over: false, revived: false,
      combo: 0, solved: 0, maxCombo: 0, pz: null, pzAt: 0, moves: 0, easy: 0, lockUntil: 0, botN: 0, haste: 0, tick: 0, burnTick: { me: 0, foe: 0 },
      ghost: gh || null, npc: isNpc ? npc : -1, dmaxUsed: { me: false, foe: false }, awUsed: { me: false, foe: false }, plan: { m: 'r', f: null }, live: lv || null, wild: wd || null, rec: gh || isNpc || lv || wd ? null : { a: [], k: [], s: [] }   // rec = 방어 기록으로 남길 내 공격 시간표 (챔피언 로드에서만)
    };
    // 속성 각성: 내 몬스터는 고른 속성, 친구는 방어 기록, 챔피언은 파트너만
    if (!lv) mt.forEach((f) => { f.aw = awOf(f.m.id); });   // 실시간 배틀은 양쪽 다 파티 글에 적혀 있어요
    if (gh) B.plan = { m: gh.def.plan, f: ft.find((f) => f.awT) || null };
    else if (!isNpc && B.foe.bot.aw && i >= DMAX.botFrom) { const f = ft[ft.length - 1]; f.aw = awDef(f.m.id); B.plan = { m: 'w', f }; }
    if (wd) { B.me.hp = Math.max(1, Math.min(B.me.max, Math.round(B.me.max * wd.hp))); if (wd.gauge && B.me.skill) B.me.gauge = Math.min(100, +wd.gauge || 100); B.me.atk *= wd.atk || 1; B.foe.atk *= wd.def || 1; }   // 미로에서는 체력이 다음 배틀로 이어져요
    // 시작 신호(3·2·1 FIGHT!) 동안은 시계·봇이 멈춰 있고 판도 못 움직여요
    const intro = reduce() ? 1500 : 3000;
    // 파트너 한 마리뿐인 챔피언(앞 자리)은 배틀 시작 전에 파트너 등장 연출부터 (끝나면 3·2·1)
    const ace = !gh && !isNpc && !lv && (!wd || wd.boss) && ft.length === 1 ? aceMs(ft[0]) : 0;   // 미로 5층 주인도
    B.goAt = lv ? lv.goAt : B.t0 + ace + intro; B.t0 = B.goAt;
    B.end = B.t0 + BAL.time + TEAM_SEC * (Math.max(mt.length, ft.length) - 1);
    if (lv) { B.end = B.t0 + LIVE.ms; B.foe.nextAt = Infinity; }
    else if (gh) { B.g = { i: 0, rep: 0, si: 0, srep: 0, base: B.t0, sPrev: B.t0 }; ghostNext(); markPend(gh); }
    else B.foe.nextAt = B.t0 + 1500 + B.foe.bot.iv * 0.4;
    if (wd && wd.hpx) B.foe.hp = B.foe.max = Math.round(B.foe.max * wd.hpx);   // 동료가 많을수록 주인 체력이 늘어요
    B.aceFirst = !!ace; if (wd && wd.boss) DBS.init();
    const W = !!(lv && lv.watch);   // 구경: 판이 없고 양쪽 다 소식으로 움직여요
    if (W && lv.snaps) ['me', 'foe'].forEach((s) => liveSeat(s, lv.snaps[s]));
    buildBattle();
    if (W && lv.snaps) liveDress(); else if (!W) nextPuzzle();
    if (ace) aceShow(B.foe, ace, () => countdown()); else if (lv && lv.mid) { ['arbMe', 'arbFoe'].forEach((x) => { const e = $(x); if (e) setTimeout(() => e.classList.remove('enter'), 60); }); } else if (lv) { const my = B; setTimeout(() => { if (B === my) countdown(); }, Math.max(0, lv.goAt - intro - Date.now())); } else countdown();
    B.tick = setInterval(loop, 100);
    document.documentElement.classList.add('arena-lock');
  }
  function stop() {
    if (B && B.live && !B.over) { B.over = true; B.live.link.quit(); }   // 실시간 배틀 도중에 화면을 나가면 포기한 걸로
    if (B && B.tick) clearInterval(B.tick);
    if (B) B.over = true;
    if (B && B.bs) DBS.off();
    if (B && B.rvBgm) { B.rvBgm = false; bgmRate(1); }   // 레드 부활로 빨라진 배경음악 되돌리기
    document.documentElement.classList.remove('arena-lock');
  }

  function nextPuzzle() {
    // 목표: 32 가 자주, 64 가 그다음, 128 은 가끔 (12/15 사용자: 뒤로 갈수록 128 만 나와 너무 어려움)
    // 처음 두 판은 32, 128 은 두 번 연달아 안 나와요. 가속 기술이면 32
    let lv = 0;
    if (B.easy > 0) B.easy--;
    else if (B.solved >= 2) { const r = Math.random(); lv = r < PZ_MIX[0] ? 0 : r < PZ_MIX[0] + PZ_MIX[1] ? 1 : 2; if (lv === 2 && B.pz && B.pz.T === 128) lv = 1; }
    const p = makePuzzle(lv);
    if (B.me && B.me.tr === 'puzzle') { p.limit += 1; tfx('puzzle', 'me'); }
    B.pz = p; B.pzAt = Date.now(); B.moves = 0; B.fails = 0; B.hintNow = false;
    B.board = p.b.map((v) => (v ? { id: ++tileSeq, v } : null));
    B.start = B.board.map((t) => (t ? t.v : 0));
    drawBoard(true); drawGoal(); drawHint();
  }
  // 판 바꾸기 (12/18 사용자: 너무 어려운 판에 갇히지 않게) — 콤보는 끊기고 잠깐 묶여요. 퍼즐 번호는 그대로
  const PZ_SWAP_MS = 1500, HINT_AFTER = 2;
  function swapPuzzle() {
    if (!B || B.over || Date.now() < B.goAt) return;
    B.combo = 0; drawCombo();
    B.lockUntil = Math.max(B.lockUntil, Date.now() + PZ_SWAP_MS); B.lockWhy = '새 판으로 바꿔요';
    nextPuzzle(); drawLock(Date.now());
    floatTxt('me', '판 바꾸기', '#9fd8ff'); sfx('click');
  }
  // 같은 판을 두 번 실패하면 다음에 둘 방향을 화살표로 알려 줘요 (남은 수 안에 풀 수 있는 길이 있을 때만)
  function hintDir() {
    const cur = B.board.map((t) => (t ? t.v : 0)), left = B.pz.limit - B.moves;
    if (left <= 0 || B.board.some(hxWall)) return -1;   // 벽이 있으면 힌트 계산이 틀려서 잠깐 숨겨요
    let best = -1, bestD = 99;
    for (let dir = 0; dir < 4; dir++) {
      const r = slideVals(cur, dir); if (!r) continue;
      const d = r.includes(B.pz.T) ? 0 : (left > 1 ? minMoves(r, B.pz.T, left - 1) || 99 : 99);
      if (d < bestD) { bestD = d; best = dir; }
    }
    return best;
  }
  function drawHint() {
    const box = $('arbBoard'); if (!box || !B) return;
    let h = box.querySelector('.arpz__hint');
    const dir = ((B.fails || 0) >= HINT_AFTER || B.hintNow) && !B.over ? hintDir() : -1;
    if (dir < 0) { if (h) h.remove(); return; }
    if (!h) { h = el('div', 'arpz__hint'); h.appendChild(el('b')); h.appendChild(el('small', '', '힌트')); box.appendChild(h); }
    h.dataset.dir = dir; h.firstChild.textContent = ['←', '→', '↑', '↓'][dir];
  }
  function resetPuzzle(auto) {
    if (B.wild && B.wild.guard && B.combo) { B.wild.guard = 0; floatTxt('me', '황금 사슬! 콤보 유지', '#ffe27a'); } else B.combo = 0;
    B.fails = (B.fails || 0) + 1;
    B.board = B.start.map((v) => (v ? { id: ++tileSeq, v } : null)); B.moves = 0;
    B.lockUntil = Math.max(B.lockUntil, Date.now() + BAL.resetMs); B.lockWhy = auto ? '수를 다 썼어요' : '처음부터 다시';
    drawBoard(true); drawGoal(); drawLock(Date.now()); drawHint();
    floatTxt('me', auto ? '수 초과! 다시' : '다시', '#ffcf4a');
    if (B.fails === HINT_AFTER) setTimeout(() => floatTxt('me', '힌트 화살표를 따라가 봐요', '#9fd8ff'), 500);
  }

  // 판 움직이기 (타일 id 를 따라가며)
  let tileSeq = 0;
  function moveBoard(dir) {
    const b = B.board, nb = new Array(16).fill(null), gone = []; let moved = false, merges = 0;
    LINES[dir].forEach((l) => {
      // 벽(비기: 수정에 갇힌 타일·돌 타일)은 제자리. 벽 사이 칸끼리만 밀려요
      let seg = [];
      const flush = () => {
        const ts = seg.map((i) => b[i]).filter(Boolean), out = [];
        for (let i = 0; i < ts.length; i++) {
          if (ts[i + 1] && ts[i].v === ts[i + 1].v) { out.push({ id: ts[i].id, v: ts[i].v * 2, merged: true }); gone.push({ t: ts[i + 1], to: seg[out.length - 1] }); merges++; i++; }
          else out.push({ id: ts[i].id, v: ts[i].v });
        }
        seg.forEach((idx, j) => { nb[idx] = out[j] || null; }); seg = [];
      };
      l.forEach((idx) => { if (hxWall(b[idx])) { flush(); nb[idx] = b[idx]; } else seg.push(idx); });
      flush();
      l.forEach((idx) => { const o = b[idx], n = nb[idx]; if ((o && o.id) !== (n && n.id) || (n && n.merged)) moved = true; });
    });
    if (!moved) return null;
    return { nb, gone, merges };
  }
  function onMove(dir) {
    if (!B || B.over) return;
    const now = Date.now();
    if (now < B.goAt) return;
    if (B.moves >= B.pz.limit) return;   // 수를 다 써서 처음으로 돌아가는 중 (그사이 더 밀면 실패가 여러 번 세어져요)
    if (now < B.lockUntil) { floatTxt('me', B.vined && now < B.vined ? '덩굴에 묶였어요!' : '잠깐!', '#9be08b'); return; }
    if (dir < 2 && hxOn('drunk')) dir = 1 - dir;   // 비기 취권: 좌우 반대
    const r = moveBoard(dir); if (!r) return;
    B.board = r.nb; B.moves++;
    drawBoard(false, r.gone);
    if (r.merges) { sfx('merge', B.board.filter((t) => t && t.merged).map((t) => t.v)); gain(B.me, r.merges * BAL.gaugeMerge); }
    else sfx('move');
    B.board.forEach((t) => { if (t) delete t.merged; });
    if (B.bs) { const my = B; DBS.move(dir); if (B !== my || B.over) return; }   // 왕의 명령: 막힌 쪽으로 밀면 아파요
    if (B.board.some((t) => t && t.v === B.pz.T)) { solved(); return; }
    if (B.moves >= B.pz.limit) setTimeout(() => { if (B && !B.over) resetPuzzle(true); }, 250);
    drawGoal(); drawHint();
  }
  function solved() {
    const dt = Date.now() - B.pzAt, fast = dt <= (B.me.tr === 'puzzle' ? trv(B.me) : BAL.fast);
    B.solved++; if (B.boss) BOSS.solved(); if (B.bs) DBS.solved(); if (B.wild && B.wild.leaf) heal(B.me, Math.round(B.me.max * B.wild.leaf));
    { const h = document.querySelector('#arbBoard .arpz__hint'); if (h) h.remove(); }
    const k = (PZ_MUL[B.pz.T] || 1) * (fast ? BAL.fastMul : 1) * (1 + BAL.combo * (B.me.tr === 'swarm' ? trv(B.me) : 1) * Math.min(B.combo, BAL.comboMax));
    B.combo++; B.maxCombo = Math.max(B.maxCombo, B.combo);
    if (B.rec && B.rec.a.length < REC_MAX) { B.rec.a.push(Math.round((Date.now() - B.t0) / 100)); B.rec.k.push(Math.round(k * 100)); }
    drawCombo();
    const my = B;
    flyTile().then(() => { if (B === my && !my.over) { liveEmit('a', Math.round(k * 1000), my.combo, fast ? 1 : 0, my.solved); attack(my.me, my.foe, k, { fast, combo: my.combo, basic: true }); if (my.wild) PALS.help(my, my.combo); } });
    setTimeout(() => { if (B === my && !my.over) nextPuzzle(); }, 280);
  }

  // a 가 b 를 때려요. k = 배수
  function attack(a, b, k, o) {
    o = o || {};
    const now = Date.now(), who = a === B.me ? 'me' : 'foe', tgt = a === B.me ? 'foe' : 'me';
    const own = o.basic ? a.type : baseT(a);   // 각성해도 기술은 원래 속성
    const rnd = rndOf(who);
    let t = own;
    const mv = o.basic ? a : null;   // 기본 공격이면 몬스터마다 다른 연출 (arena-atk.js), 기술은 기술 이펙트가 따로 있어요
    if (own === 'cosmic' || (a.awOn && a.base === 'cosmic' && a.fx.star)) { t = a.fx.star ? strongVs(b.type, rnd) : SIX[Math.floor(rnd() * 6)]; a.fx.star = a.fx.star > 1 ? a.fx.star - 1 : 0; }   // star = 남은 횟수 (예전 true 는 1번)
    if ((a.fx.stormUntil || 0) > now) t = strongVs(b.type, rnd);   // 폭풍 변신
    if (o.type) t = o.type;   // 정해진 타입으로 (양면 기사 어둠 면)
    const mu = o.holy ? 1 : mult(t, b.type);
    let dmg = a.atk * k * mu;
    const tags = [], raidFoe = B.raid && b === B.foe, av = trv(a), bv = trv(b);
    // 여덟 술독: 취한 쪽은 절반이 빗나가고, 술을 먹인 몬스터가 나와 있으면 받아쳐요 (연타 기술에 여러 번 받아치지 않게 0.9초에 한 번)
    if (!o.back && (a.fx.drunkUntil || 0) > now && rnd() < (a.m && a.m.id === 'orochi' ? 1 : 0.5)) {
      anim(who, tgt, t, 0, '취해서 헛손질!', false, mv);
      if (a.fx.drunkBy === b && now - (a.fx.drunkAt || 0) > 900) { const my = B; a.fx.drunkAt = now; setTimeout(() => { if (B === my && !my.over && B[tgt] === b && b.hp > 0 && B[who] === a && a.hp > 0) attack(b, a, 1, { back: true }); }, 420); }
      return;
    }
    const tv = [];   // 이번 공격에서 보여 줄 특성 [이름, 누구, 맞는 순간에?, 값]
    if (a.fx.gutsPow) { dmg *= a.fx.gutsPow; a.fx.gutsPow = 0; }   // 근성 3단: 버틴 다음 공격
    // 특성 — 때리는 쪽
    if (a.bd) { dmg *= 1 + a.bd.atk; if (!a.fx.firstDone) dmg *= 1 + a.bd.first; }   // 파티 궁합
    if (b.bd && !raidFoe) dmg *= 1 - b.bd.def;
    if (a.tr === 'first' && !a.fx.firstDone) { const bf = a.bd ? a.bd.first : 0; dmg *= (av + bf) / (1 + bf); tags.push('선공!');   // 궁합의 첫 공격 보너스와는 곱하지 않고 더해요
      tv.push(['first', who]); }
    a.fx.firstDone = true;
    if (a.tr === 'crit' && rnd() < av[0]) { dmg *= av[1]; tags.push('급소!'); tv.push(['crit', who]); }
    if (a.tr === 'gamble') { const g = av + rnd() * (2 - av); dmg *= g; tv.push(['gamble', who, 0, { g }]); tags.push(g >= 1.5 ? '대박!' : g < 0.8 ? '꽝…' : '도박'); }
    if (a.tr === 'passion') dmg *= 1 + av[1] * passionN(a, now);
    if (a.tr === 'mighty') tv.push(['mighty', who, 1]);
    if (a.tr === 'comeback' && a.hp / a.max < av[0]) { dmg *= av[1]; tags.push('역전!'); }
    { const c = bench(a, 'cheer'); if (c) { dmg *= 1 + c; tv.push(['cheer', who]); } }
    // 특성 — 맞는 쪽 (폭주 몬스터는 빼고)
    if (!raidFoe) {
      if (b.tr === 'awe') { dmg *= bv; tv.push(['awe', tgt]); }
      if (b.tr === 'tough') { dmg *= bv; tv.push(['tough', tgt, 1]); }
      { const g = bench(b, 'guard'); if (g) { dmg *= 1 - g; tv.push(['guard', tgt]); } }
      if (b.tr === 'agile' && rnd() < bv) { const h = anim(who, tgt, t, 0, '피했다!', false, mv); tfx('agile', tgt, Math.max(0, h - 160)); return; }
      if ((b.fx.stepUntil || 0) > now && rnd() < 0.5) { anim(who, tgt, t, 0, '번개처럼 피했다!', false, mv); return; }
      if (b.fx.decoy) { b.fx.decoy = false; anim(who, tgt, t, 0, '분신이었다!', false, mv); return; }
      if ((b.fx.heavenUntil || 0) > now) { b.fx.heavenSum = (b.fx.heavenSum || 0) + dmg; anim(who, tgt, t, 0, '천국의 문!', false, mv); return; }
      if (b.fx.bubble > 0) { dmg *= 0.6; b.fx.bubble--; }
      if (b.fx.moon > 0 && (b.fx.moonUntil || 0) > now) { dmg *= 0.4; b.fx.moon--; moonHit(b, a); }   // 달의 공전
      if ((b.fx.songUntil || 0) > now) dmg *= 0.8;
      if ((b.fx.throneUntil || 0) > now) dmg *= 0.6;
      if ((b.fx.flameUntil || 0) > now) dmg *= 0.8;   // 불꽃 방패
    }
    if (a.fx.double) { dmg *= 2; a.fx.double = false; }
    if (a.fx.bless) { dmg *= 1.5; a.fx.bless = false; }
    if (a.fx.rage) { dmg *= 3; a.fx.rage = false; }
    if (a.fx.relay) { dmg *= 1.5; a.fx.relay = false; }
    if ((a.fx.eclipseUntil || 0) > now) dmg *= 1.3;
    if ((a.fx.stormUntil || 0) > now) dmg *= 1.2;   // 폭풍 변신
    if ((a.fx.sunUntil || 0) > now) { if (now - (a.fx.sunAt || 0) > 900) { a.fx.sunAt = now; a.fx.sunN = Math.min(4, (a.fx.sunN || 0) + 1); floatTxt(who, '☀️ +' + a.fx.sunN * 30 + '%', '#ffb347'); } dmg *= 1 + 0.3 * a.fx.sunN; }   // 천암호 개방: 공격할수록 해가 높이 (연타는 한 번으로)
    if (dmaxOn(a)) dmg *= DMAX.atk;
    if (a.awOn) dmg *= AW.atk;   // 속성 각성
    if (wxFor(a, now)) dmg *= WX.atk;   // 폭주 날씨
    if ((a.fx.curseUntil || 0) > now) dmg *= 0.6;
    if ((a.fx.bloomUntil || 0) > now) { dmg *= 0.7; if ((a.fx.bloomN || 0) < 5) { a.fx.bloomN = (a.fx.bloomN || 0) + 1; floatTxt(who, '🌺 ' + a.fx.bloomN + '송이', '#ff5a6a'); } }   // 홍화만개: 홀린 쪽이 때릴 때마다 꽃
    if ((a.fx.heatUntil || 0) > now) dmg *= 1.3;
    if ((b.fx.mistUntil || 0) > now) dmg *= 0.5;
    if ((b.fx.veilUntil || 0) > now) { anim(who, tgt, t, 0, '장막!', false, mv); return; }
    if (b.fx.block) { b.fx.block = false; anim(who, tgt, t, 0, '막았다!', false, mv); return; }
    if (b.fx.shield) { dmg *= 0.5; b.fx.shield = b.fx.shield > 1 ? b.fx.shield - 1 : 0; }   // shield = 남은 횟수
    dmg = Math.max(1, Math.round(dmg));
    if (!raidFoe && (b.fx.absUntil || 0) > now) { b.fx.absSum = (b.fx.absSum || 0) + dmg; dmg = Math.max(1, Math.round(dmg * 0.6)); }   // 전부 내 것: 모아 두고 60%만 받기
    if (a.tr === 'thief' && b.gauge > 0) { const n = Math.min(av, b.gauge); b.gauge -= n; a.gauge = Math.min(100, a.gauge + n); tv.push(['thief', who, 1]); }
    if ((b.fx.dreamUntil || 0) > now) b.fx.dreamSum = (b.fx.dreamSum || 0) + dmg;   // 르뤼에의 꿈: 악몽 속에서 받은 피해 모으기
    if (B.raid && b === B.foe) {   // 폭주 몬스터: 체력은 공유 문서에서 깎아요 (화면 체력은 문서가 바뀌면 따라와요)
      if (B.boss) dmg = Math.max(1, Math.round(BOSS.mul(dmg, mu, !!o.basic)));   // 대장 레이드: 보호막·분노·합동 공격
      raidHit(dmg);
      anim(who, tgt, t, dmg, [o.combo > 1 ? `콤보×${o.combo}` : '', o.fast ? '빠르다!' : '', mu > 1 ? '효과 굉장!' : mu < 1 ? '효과 별로…' : ''].concat(tags).filter(Boolean).join(' '), mu > 1 || o.fast || o.holy || k >= 2, mv, tv);
      if ((o.combo || 0) >= 3 && o.combo % 3 === 0) cheer('combo');
      return;
    }
    b.hp = Math.max(0, b.hp - dmg);
    if (b.hp <= 0 && b.tr === 'guts' && !b.fx.gutsUsed) { b.fx.gutsUsed = true; b.hp = 1; b.fx.gutsPow = bv > 1 ? bv : 0; tv.push(['guts', tgt, 1]); setTimeout(() => floatTxt(tgt, '근성으로 버텼다!', '#ffcf4a'), 300); }
    if (a.tr === 'drain' && a.hp > 0) { heal(a, Math.max(1, Math.round(dmg * av))); tv.push(['drain', who, 1]); }
    if (b.tr === 'spiky' && b.hp > 0) { const r = Math.max(1, Math.round(dmg * bv)); tv.push(['spiky', tgt, 1]); a.hp = Math.max(0, a.hp - r); setTimeout(() => floatTxt(who, '-' + r + ' 가시', '#9be08b'), 420); }
    if (a.tr === 'poison' && b.hp > 0 && rnd() < av[0]) { tv.push(['poison', who, 1]); b.fx.poisonUntil = now + av[1]; b.fx.poisonBy = a; setTimeout(() => floatTxt(tgt, '독!', '#b07fe0'), 300); }
    if (a.tr === 'slow' && b.hp > 0 && rnd() < av[0]) { slowSide(tgt, av[1], '둔화'); tv.push(['slow', who, 1, { ms: av[1] }]); }
    if (a.fx.vamp) { heal(a, Math.round(dmg * (a.fx.vamp === true ? 0.5 : a.fx.vamp))); a.fx.vamp = false; }   // vamp = 회복 비율 (예전 true 는 절반)
    if ((b.fx.flameUntil || 0) > now && a.hp > 0) { a.fx.burnUntil = Math.max(a.fx.burnUntil || 0, now + 5000); a.fx.burnBy = b; }
    if ((b.fx.thornUntil || 0) > now && b.hp > 0) { const r = Math.max(1, Math.round(dmg * 0.6)); a.hp = Math.max(0, a.hp - r); setTimeout(() => floatTxt(who, '-' + r + ' 🌵', '#9be08b'), 380); }
    if ((a.fx.photoUntil || 0) > now) heal(a, Math.round(a.max * 0.08));
    const tag = mu > 1 ? '효과 굉장!' : mu < 1 ? '효과 별로…' : '';
    anim(who, tgt, t, dmg, [o.combo > 1 ? `콤보×${o.combo}` : '', o.fast ? '빠르다!' : '', tag].concat(tags).filter(Boolean).join(' '), mu > 1 || o.fast || o.holy || k >= 2, mv, tv);
    if (b === B.foe && !B.saidLow && b.hp > 0 && b.hp / b.max < 0.35) { B.saidLow = true; say(b.bot.say.low); }
    drawBars();
    checkEnd();
    if (b === B.foe) botDmax();
  }
  // 대기 중(살아 있고 지금 싸우지 않는) 같은 편 몬스터 가운데 특성 tr 인 수
  function bench(f, tr) {
    if (!B) return 0;
    const side = f === B.me ? 'me' : f === B.foe ? 'foe' : '', t = side && B[side + 'Team'];
    return t ? Math.min(BENCH_MAX, t.reduce((n, x) => n + (x !== f && x.hp > 0 && x.tr === tr ? trv(x) : 0), 0)) : 0;
  }
  const passionN = (f, now) => { const v = trv(f); return Math.min(v[2], Math.floor(Math.max(0, now - B.t0) / v[0])); };
  // 특성 연출 (12/23, arena-trait.js): side = 특성 주인 쪽, delay = 몇 ms 뒤. 체력 카드의 특성 이름표도 같이 반짝
  function tfx(id, side, delay, ex) {
    const my = B, A = window.AppTrait; if (!B || !A) return;
    const go = () => {
      if (B !== my) return;
      const self = $(side === 'me' ? 'arbMe' : 'arbFoe'), foe = $(side === 'me' ? 'arbFoe' : 'arbMe'), fx = $('arbFx'), tag = $('arbTrt-' + side), f = B[side], o = B[side === 'me' ? 'foe' : 'me'];
      if (!self || !foe || !fx || !f) return;
      let up = trUp(f), mate = null;
      if (id === 'cheer' || id === 'guard') { const m = (B[side + 'Team'] || []).find((x) => x !== f && x.hp > 0 && x.tr === id); if (!m) return; up = trUp(m); mate = M().sprite(m.m, m.stage, 0.6, 'happy'); }
      else if (tag) { tag.classList.remove('on'); void tag.offsetWidth; tag.classList.add('on'); }
      const st = fx.parentNode, shake = () => { if (B !== my || my.over || reduce()) return; st.classList.remove('shake'); void st.offsetWidth; st.classList.add('shake'); };
      fxLoad();
      try { A.play(id, Object.assign({ fx, self, foe, st: f.stage, foeSt: o && o.stage, up, mate, rm: reduce(), tint: fxTint, shake }, ex || {})); } catch (e) { console.warn('특성 연출 실패', e); }
    };
    if (delay > 0) setTimeout(go, delay); else go();
  }
  // 늘 보이는 특성: 열정 불씨 · 역전 붉은 김 · 무리 분신 · 거대한 몸 · 독 도는 몸 (loop 에서, 바뀐 것만)
  function drawTr(now) {
    if (!window.AppTrait) return;
    ['me', 'foe'].forEach((s) => {
      const el = $(s === 'me' ? 'arbMe' : 'arbFoe'), f = B[s]; if (!el || !f || (B.raid && s === 'foe')) return;
      const live = f.hp > 0, tr = f.tr;
      window.AppTrait.state(el, { id: f.m.id, rm: reduce(), tint: fxTint, big: tr === 'giant', flame: live && tr === 'passion' ? passionN(f, now) : 0, back: live && tr === 'comeback' && f.hp / f.max < trv(f)[0],
        swarm: live && tr === 'swarm' ? Math.min(BAL.comboMax, s === 'me' ? B.combo : 2) : 0, poison: live && (f.fx.poisonUntil || 0) > now });
    });
  }
  const dmaxOn = (f) => !!(f && f.fx && f.fx.dmaxUntil);
  // ============ 속성 각성 (12/28) ============
  function awaken(side) {
    if (!B || B.over || B.raid || B.dmaxUsed[side]) return;
    const f = B[side]; if (!f || f.hp <= 0 || !f.aw || f.awOn || f.aw === f.type) return;
    const rm = reduce(), ms = rm ? AW.rmMs : AW.ms, my = B, box = $(side === 'me' ? 'arbMe' : 'arbFoe');
    if (side === 'me') liveEmit('w');
    B.dmaxUsed[side] = B.awUsed[side] = true;
    f.base = f.type; f.type = f.aw; f.awOn = true;
    hold(B.live ? AW.ms : ms);   // 실시간 배틀은 멈추는 길이가 두 화면에서 같아야 시계가 안 어긋나요 (한쪽만 동작 줄이기여도)
    drawDmax();
    bsfx('skill', side, f.type, 0.5);
    if (side === 'foe' || watching()) { if (B.live) liveBan(`${f.bot.name}님이 ${TYPES[f.type].name} 속성으로 각성!`); else say('속성이 바뀌면 승부도 바뀌지!'); }
    if (box && window.AppAwaken) window.AppAwaken.on(box, f.type, { rm, ms });
    setTimeout(() => {   // 수정이 깨지는 순간
      if (B !== my || my.over) return;
      B.faceAt = Date.now();
      if (B[side] !== f || f.hp <= 0) return;
      bsfx('shatter', side, null, 0.4);
      drawTypeIc(side);
      heal(f, Math.round(f.max * AW.heal));
      drawTeam(); drawBars(); drawDmax();
    }, Math.round(ms * (window.AppAwaken ? window.AppAwaken.BREAK : 0.68)));
  }
  function drawTypeIc(side) {   // 체력 카드의 속성 아이콘 (각성하면 옆에 원래 속성을 작고 흐리게)
    const f = B[side], ti = $('arbTy-' + side); if (!ti) return;
    ti.src = typeImg(f.type); ti.alt = TYPES[f.type].name; ti.classList.toggle('arbar__type--aw', !!f.awOn); ti.style.setProperty('--tc', TYPES[f.type].c);
    const old = ti.parentNode.querySelector('.arbar__was'); if (old) old.remove();
    if (f.awOn) { const w = el('img', 'arbar__was'); w.src = typeImg(f.base); w.alt = '원래 ' + TYPES[f.base].name; ti.after(w); }
  }
  // 상대가 각성하면 지금 내 몬스터에게 유리해지는지 (이미 유리하면 안 써요)
  function awFlip(f, o) {
    if (!f.aw || f.awOn || f.aw === f.type) return false;
    const v = (t) => mult(t, o.type) / mult(o.type, t);
    return mult(f.aw, o.type) > 1 && v(f.aw) > v(f.type);
  }
  // 상대가 각성을 아껴 두는 중이면 폭주는 안 해요
  const awWaits = () => { const p = B.plan; if (p.m === 'w') return !!(p.f && p.f.hp > 0 && !B.dmaxUsed.foe); return p.m === 'a' && awFlip(B.foe, B.me); };
  function botAw(now) {   // loop 에서
    const p = B.plan, f = B.foe, o = B.me; if (p.m === 'r' || B.dmaxUsed.foe || B.dmaxPend || f.hp <= 0 || o.hp <= 0) return;
    const k = o.m.id + o.type + f.m.id; if (B.faceK !== k) { B.faceK = k; B.faceAt = now; }   // 마주 선 몬스터가 바뀌면 다시 지켜봐요
    if (now - B.faceAt < AW.watch || now < (B.hidBusy || 0)) return;
    if (p.m === 'w' ? f === p.f && (awFlip(f, o) || f.hp / f.max < AW.half) : awFlip(f, o)) awaken('foe');
  }
  // 폭주 변신 연출 (12/18 사용자 "거다이맥스처럼 웅장하게"): 하늘 어두워짐·번개구름 → 빛 기둥 → 쿵·쿵·쿵 세 번 커짐 → 포효(충격파·번쩍·'폭주!')
  // 변신하는 동안(DMX_MS) 배틀은 멈춰요(hold) — 폭주 20초는 변신이 끝난 뒤부터. 동작 줄이기면 흔들림·알갱이 없이 짧게
  const DMX_MS = 2700, DMX_RM_MS = 1300, DMX_STEP = [600, 1000, 1400], DMX_ROAR = 1900;
  function dynamax(side) {
    if (!B || B.over || B.raid || !B.dmaxUsed || B.dmaxUsed[side]) return;
    const f = B[side]; if (!f || f.hp <= 0) return;
    const rm = reduce(), ms = rm && !B.live ? DMX_RM_MS : DMX_MS, my = B;
    if (side === 'me') liveEmit('d');
    B.dmaxUsed[side] = true;
    f.fx.dmaxUntil = side === 'foe' && B.bs ? Infinity : Date.now() + DMAX.ms;   // 미로 주인의 2페이즈는 쓰러질 때까지
    f.fx.gaugePre = f.gauge; f.gauge = 100; f.fx.rageN = 0;   // 폭주 기술 게이지 (폭주 전 게이지는 끝나면 돌려줘요)
    if (side === 'me') buildSkills();
    f.max = Math.round(f.max * DMAX.hp); f.hp = Math.round(f.hp * DMAX.hp);
    hold(ms); B.goAt = Math.max(B.goAt, Date.now() + ms);   // 배틀 중이면 goAt 이 지나 있어서 hold 만으론 판·봇이 안 멈춰요
    drawDmax(); drawBars();
    if (B.live && (side === 'foe' || B.live.watch)) liveBan(`${f.bot.name}님이 폭주!`);
    else if (side === 'foe' && B.bs) DBS.rage();
    else if (side === 'foe' && f.bot && f.bot.say) say(f.bot.boss ? '……!!' : '이게 진짜 힘이다!');
    dmaxShow(side, f, rm, () => {
      if (B !== my || my.over) return;
      const st = $('arbStage'); if (st) st.classList.add('arb__stage--dmax');
      floatTxt(side, '폭주! 체력 ×' + DMAX.hp, '#ff7ad8', true);
      drawDmax(); drawBars();
      if (side === 'foe' && B.bs) DBS.roared();
      else if (side === 'foe' && !B.live) {   // 챔피언·고스트: 변신 뒤 조금 있다가 폭주 기술, 레드는 한 번 더
        const go = () => { if (B === my && !my.over && B.foe === f && dmaxOn(f)) { f.gauge = 100; useRage(f); } };
        setTimeout(go, RAGE.botAt);
        if (f.bot && f.bot.boss) setTimeout(go, RAGE.boss2);
      }
    });
  }
  // 폭주 포효 순간 (12/18 사용자 "화면 전체랑 타일도 깨지고 흔들리게, 보랏빛으로"):
  // 화면 전체에 몬스터 자리에서 뻗는 보랏빛 금 + 퍼즐 판에도 금·유리 조각 + 화면 전체 크게 흔들림·타일 지지직, 폭주 동안 화면 가장자리 보랏빛 맥박(.arrage-glow, endDmax 에서 치움)
  // 동작 줄이기면 흔들림·지지직·조각 없이 금과 보랏빛만 잠깐
  function crackSvg(w, h, ox, oy, n, len, cls) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', cls); svg.setAttribute('viewBox', `0 0 ${Math.round(w)} ${Math.round(h)}`); svg.setAttribute('preserveAspectRatio', 'none');
    const line = (pts, k) => {
      const p = document.createElementNS(NS, 'polyline');
      p.setAttribute('points', pts.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' '));
      p.setAttribute('pathLength', '1'); p.style.setProperty('--k', k);
      svg.appendChild(p);
    };
    for (let i = 0; i < n; i++) {
      let a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.5, x = ox, y = oy;
      const pts = [[x, y]], seg = 5 + Math.floor(Math.random() * 3), step = len / seg;
      for (let s = 0; s < seg; s++) {
        a += (Math.random() - 0.5) * 0.7; x += Math.cos(a) * step * (0.7 + Math.random() * 0.6); y += Math.sin(a) * step * (0.7 + Math.random() * 0.6);
        pts.push([x, y]);
        if (s > 0 && Math.random() < 0.45) { const b = a + (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.5), bl = step * (0.5 + Math.random() * 0.6); line([[x, y], [x + Math.cos(b) * bl, y + Math.sin(b) * bl]], (s + 1) / seg); }
      }
      line(pts, 0);
    }
    // 가운데 둥근 충격 자국
    const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', ox); c.setAttribute('cy', oy); c.setAttribute('r', Math.max(6, len * 0.022)); c.setAttribute('class', 'arrage__dent'); svg.appendChild(c);
    return svg;
  }
  const CRACK_IMG = './images/arena/crack.webp';
  function rageBreak(side) {
    const box = $('arBattle'), mon = $(side === 'me' ? 'arbMe' : 'arbFoe'), bd = $('arbBoard'); if (!box) return;
    const rm = reduce(), my = B, R = box.getBoundingClientRect();
    const mr = mon ? mon.getBoundingClientRect() : { left: R.width / 2, top: R.height / 3, width: 0, height: 0 };
    const ov = el('div', 'arrage' + (rm ? ' arrage--rm' : ''));
    // 사용자 그림 금 (images/arena/crack.webp, 원본 monster/arena/art/crack-original.png): 몬스터 자리 가운데, 화면 끝까지 닿게 크게, 매번 돌리고 뒤집어서 같은 모양이 안 보이게
    const cx = mr.left - R.left + mr.width / 2, cy = mr.top - R.top + mr.height * 0.6, sz = Math.hypot(Math.max(cx, R.width - cx), Math.max(cy, R.height - cy)) * 1.45;
    const ci = el('img', 'arrage__img'); ci.src = CRACK_IMG; ci.alt = '';
    Object.assign(ci.style, { left: cx + 'px', top: cy + 'px', width: sz + 'px', height: sz + 'px' });
    ci.style.setProperty('--rot', Math.round(Math.random() * 360) + 'deg'); ci.style.setProperty('--fx', Math.random() < 0.5 ? -1 : 1);
    ov.appendChild(ci);
    box.appendChild(ov); setTimeout(() => ov.remove(), 2200);
    bsfx('shatter', side, null, 0.5);
    if (bd) {
      const b = bd.getBoundingClientRect(), bo = el('div', 'arrage arrage--board' + (rm ? ' arrage--rm' : ''));
      const bx = b.width * (0.3 + Math.random() * 0.4), by = b.height * (0.3 + Math.random() * 0.4), bi = el('img', 'arrage__img arrage__img--board'); bi.src = CRACK_IMG; bi.alt = '';
      Object.assign(bi.style, { left: bx + 'px', top: by + 'px', width: b.width * 1.5 + 'px', height: b.width * 1.5 + 'px' });
      bi.style.setProperty('--rot', Math.round(Math.random() * 360) + 'deg'); bi.style.setProperty('--fx', Math.random() < 0.5 ? -1 : 1);
      bo.appendChild(bi);
      bo.appendChild(crackSvg(b.width, b.height, bx, by, rm ? 4 : 6, Math.max(b.width, b.height) * 0.7, 'arrage__crack'));
      if (!rm) for (let k = 0; k < 10; k++) { const s = el('i', 'arrage__shard'); s.style.setProperty('--x', Math.round(Math.random() * 100) + '%'); s.style.setProperty('--y', Math.round(Math.random() * 100) + '%'); s.style.setProperty('--dx', Math.round(Math.random() * 160 - 80) + 'px'); s.style.setProperty('--dy', Math.round(-40 - Math.random() * 90) + 'px'); s.style.setProperty('--r', Math.round(Math.random() * 540 - 270) + 'deg'); bo.appendChild(s); }
      bd.appendChild(bo); setTimeout(() => bo.remove(), 2200);
      if (!rm) { bd.classList.remove('arpz--glitch'); void bd.offsetWidth; bd.classList.add('arpz--glitch'); setTimeout(() => { if (B === my) bd.classList.remove('arpz--glitch'); }, 900); }
    }
    if (!rm) { box.classList.remove('arb--quake'); void box.offsetWidth; box.classList.add('arb--quake'); setTimeout(() => box.classList.remove('arb--quake'), 800); }
    // 폭주 동안 화면 가장자리 보랏빛 맥박
    if (!box.querySelector('.arrage-glow')) box.appendChild(el('div', 'arrage-glow' + (rm ? ' arrage-glow--rm' : '')));
    // 폭주 동안 퍼즐 타일도 금 간 검보라 폭주 타일로 (끝나면 endDmax 에서 원래대로)
    if (bd) bd.classList.add('arpz--rage');
  }
  function dmaxShow(side, f, rm, roared) {
    const st = $('arbStage'), box = $(side === 'me' ? 'arbMe' : 'arbFoe'), my = B;
    if (!st || !box) { if (box) box.classList.add('dmax'); roared(); return; }
    const at = (t, fn) => setTimeout(() => { if (B === my && !my.over) fn(); }, t);
    const ov = el('div', 'ardmx ardmx--' + side + (rm ? ' ardmx--rm' : ''));
    ov.appendChild(el('i', 'ardmx__sky'));
    ov.appendChild(el('i', 'ardmx__cloud'));
    ov.appendChild(el('i', 'ardmx__beam'));
    if (!rm) for (let k = 0; k < 14; k++) { const p = el('i', 'ardmx__p'); p.style.setProperty('--x', (Math.random() * 90 - 45).toFixed(0) + 'px'); p.style.setProperty('--d', Math.round(Math.random() * 1200) + 'ms'); ov.appendChild(p); }
    ov.appendChild(el('i', 'ardmx__ring'));
    ov.appendChild(el('i', 'ardmx__flash'));
    const w = el('b', 'ardmx__word', '폭주!'); ov.appendChild(w);
    st.appendChild(ov);
    // 연출 위치 = 몬스터 발밑 가운데 (무대 기준 %)
    const sr = st.getBoundingClientRect(), br = box.getBoundingClientRect();
    ov.style.setProperty('--mx', (sr.width ? ((br.left + br.width / 2 - sr.left) / sr.width) * 100 : side === 'me' ? 25 : 75).toFixed(1) + '%');
    requestAnimationFrame(() => ov.classList.add('in'));
    const shake = (big) => { if (rm) return; st.classList.remove('shake', 'shake--big'); void st.offsetWidth; st.classList.add(big ? 'shake--big' : 'shake'); };
    if (rm) {
      box.classList.add('dmax');
      bsfx('dmax', side, null, 0.6);
      at(150, () => { ov.classList.add('roar'); rageBreak(side); });
      at(DMX_RM_MS - 200, () => { ov.classList.add('out'); roared(); });
      setTimeout(() => ov.remove(), DMX_RM_MS + 400);
      return;
    }
    bsfx('dmaxRise', side, null, 0.5);
    at(250, () => ov.classList.add('beam'));
    DMX_STEP.forEach((t, i) => at(t, () => { box.classList.remove('dmx1', 'dmx2'); box.classList.add(i < 2 ? 'dmx' + (i + 1) : 'dmax'); bsfx('dmaxStep', side, i, 0.4); shake(false); }));
    at(DMX_ROAR - 1000, () => bsfx('dmax', side, null, 0.7));   // 효과음 파일은 1초쯤에 가장 커요 → 포효에 맞춰 미리
    at(DMX_ROAR, () => { box.classList.remove('dmx1', 'dmx2'); box.classList.add('dmax'); ov.classList.add('roar'); shake(true); rageBreak(side); });
    at(DMX_MS - 250, () => { ov.classList.add('out'); roared(); });
    setTimeout(() => { ov.remove(); box.classList.remove('dmx1', 'dmx2'); }, DMX_MS + 500);
  }
  function endDmax(f) {
    if (!dmaxOn(f)) return;
    if (B.live && B.meTeam.includes(f)) liveEmit('z');
    f.fx.dmaxUntil = 0;
    { const o = f === B.me ? B.foe : B.me, g = $('arBattle') && $('arBattle').querySelector('.arrage-glow'); if (!(o && dmaxOn(o))) { if (g) g.remove(); const bd = $('arbBoard'); if (bd) bd.classList.remove('arpz--rage'); } }   // 둘 다 끝났으면 보랏빛 맥박 끄기
    f.max = Math.round(f.max / DMAX.hp); f.hp = f.hp > 0 ? Math.max(1, Math.round(f.hp / DMAX.hp)) : 0;
    f.gauge = f.fx.gaugePre || 0; f.fx.gaugePre = 0;
    const side = f === B.me ? 'me' : f === B.foe ? 'foe' : '';
    if (side === 'me') buildSkills();
    const box = side && $(side === 'me' ? 'arbMe' : 'arbFoe');
    if (box) {
      box.classList.remove('dmax', 'dmx1', 'dmx2');
      // 끝: 몸이 빛 알갱이로 펑 터지며 원래 크기로
      if (!reduce()) { box.classList.remove('dmx-end'); void box.offsetWidth; box.classList.add('dmx-end'); setTimeout(() => box.classList.remove('dmx-end'), 700); }
      const st = $('arbStage');
      if (st && f.hp > 0) {
        const pop = el('div', 'ardmx-pop' + (reduce() ? ' ardmx-pop--rm' : '')), sr = st.getBoundingClientRect(), br = box.getBoundingClientRect();
        pop.style.left = (sr.width ? ((br.left + br.width / 2 - sr.left) / sr.width) * 100 : 50).toFixed(1) + '%';
        if (!reduce()) for (let k = 0; k < 12; k++) { const p = el('i'); p.style.setProperty('--a', (k * 30) + 'deg'); pop.appendChild(p); }
        st.appendChild(pop); setTimeout(() => pop.remove(), 900);
      }
    }
    if (!dmaxOn(B.me) && !dmaxOn(B.foe)) { const st = $('arbStage'); if (st) st.classList.remove('arb__stage--dmax'); }
    if (side && f.hp > 0) { floatTxt(side, '폭주가 끝났다', '#ffb3b3'); bsfx('swap', side); }
    drawDmax(); drawBars();
  }
  function drawRage() {
    const rg = $('arbRage'); if (!rg || !B) return;
    const s = rageOf(B.me), left = rageLeft(B.me), ok = left > 0 && B.me.gauge >= 100 && !B.over && Date.now() >= B.goAt;
    rg.disabled = !ok; rg.classList.toggle('on', ok); rg.style.setProperty('--tc', TYPES[B.me.type].c);
    const t = left <= 0 ? '폭주 기술 다 씀' : ok ? `💥 ${s.name}!` : `💥 ${s.name} ${B.me.gauge}%`;
    if (rg.textContent !== t) rg.textContent = t;
    rg.dataset.left = left > 0 ? '남은 ' + left + '번' : '';
  }
  function drawDmax() {
    drawRage();
    const b = $('arbDmax'); if (!b || !B) return;
    const on = dmaxOn(B.me), used = B.dmaxUsed && B.dmaxUsed.me;
    const aw = $('arbAw'), awu = B.awUsed.me, f = B.me;   // 폭주·각성 버튼: 하나를 쓰면 다른 하나는 사라져요
    if (aw) {
      aw.hidden = used && !awu; aw.disabled = used || B.over; aw.classList.toggle('on', awu && !!f.awOn); aw.classList.toggle('off', awu && !f.awOn);
      const t = f.awOn ? f.type : f.aw, k = t + awu + !!f.awOn;
      if (aw.dataset.k !== k) { aw.dataset.k = k; aw.style.setProperty('--tc', TYPES[t].c); aw.textContent = ''; const i = el('img'); i.src = typeImg(t); i.alt = TYPES[t].name; aw.appendChild(i); aw.appendChild(document.createTextNode(f.awOn ? '각성 중' : awu ? '각성 씀' : '각성')); }
    }
    b.hidden = !!B.raid || awu;
    b.disabled = used || B.over;
    b.classList.toggle('on', on);
    b.textContent = on && Date.now() < B.goAt ? '🔥 변신 중…' : on ? `🔥 폭주 중 ${Math.max(0, Math.ceil((B.me.fx.dmaxUntil - Date.now()) / 1000))}초` : used ? '폭주 끝' : '🔥 폭주';
  }
  // 챔피언 폭주: 마지막 몬스터가 체력 절반 아래로 (레드는 나오자마자)
  // 친구 고스트도 (12/19 사용자): 몇 번째 결투든 마지막 몬스터가 체력 절반 아래로 떨어지면 한 번
  function botDmax() {
    if (!B || B.over || B.raid || B.dmaxUsed.foe || (!B.ghost && !B.bs && B.idx < DMAX.botFrom)) return;
    const t = B.foeTeam; if (!t || B.foeI !== t.length - 1 || B.foe.hp <= 0) return;
    if (!(B.foe.bot.boss || B.foe.hp / B.foe.max < DMAX.botAt) || B.dmaxPend || awWaits()) return;
    // 파트너 비기 예고·발동 중이면 그게 끝난 뒤에 폭주 (두 연출이 겹치지 않게)
    const my = B; B.dmaxPend = true;
    setTimeout(() => {
      if (B !== my || my.over) return;
      my.dmaxPend = false;
      if (Date.now() < (my.hidBusy || 0)) { botDmax(); return; }
      dynamax('foe');
    }, Math.max(500, (B.hidBusy || 0) - Date.now() + 300));
  }
  // 같은 편 대기 동료(살아 있는) 체력 r 비율 회복
  function healBench(f, r) {
    const side = f === B.me ? 'me' : 'foe', t = B[side + 'Team'] || [];
    t.forEach((x) => { if (x !== f && x.hp > 0) x.hp = Math.min(x.max, x.hp + Math.round(x.max * r)); });
    drawTeam();
  }
  // 달의 공전 (12/21): 공격을 대신 맞은 달이 0.8배로 되받아쳐요
  function moonHit(f, o) {
    const my = B, side = f === B.me ? 'me' : 'foe';
    floatTxt(side, '🌙 달이 막았다!', '#cfe3ff');
    setTimeout(() => { if (B === my && !my.over && B[side] === f && f.hp > 0 && o.hp > 0 && B[side === 'me' ? 'foe' : 'me'] === o) attack(f, o, 0.8); }, 380);
  }
  // 시간 되감기 (12/21): 싸우는 몬스터 체력을 0.5초마다 적어 둬요 (최근 12초)
  function histTick(now) {
    ['me', 'foe'].forEach((s) => {
      const f = B[s]; if (!f || f.hp <= 0) return;
      const h = f.hh || (f.hh = []);
      if (h.length && now - h[h.length - 1][0] < 500) return;
      h.push([now, f.hp]); while (h.length && now - h[0][0] > 12000) h.shift();
    });
  }
  function hpAgo(f, ms) {
    const h = f.hh || [], at = Date.now() - ms; let best = null;
    for (const e of h) { if (e[0] <= at + 250) best = e; else break; }
    return best ? best[1] : (h.length ? h[0][1] : f.hp);
  }
  // 소원의 종소리 (12/21): 소원 5개 중 3개
  const WISHES = [
    ['🌸 체력 25%', (f) => heal(f, Math.round(f.max * 0.25))],
    ['⚔️ 2배 공격', (f, o) => attack(f, o, 2)],
    ['🛡️ 방패 3번', (f) => { f.fx.shield = Math.max(f.fx.shield || 0, 3); }],
    ['⚡ 게이지 +50', (f) => { f.gauge = Math.min(100, f.gauge + 50); drawBars(); }],
    ['✨ 정화 + 다음 2배', (f) => { cleanse(f); f.fx.double = true; }]
  ];
  // 쓰러진 동료 살리기 (n 마리, 체력 r 비율)
  function reviveMates(f, n, r) {
    const side = f === B.me ? 'me' : 'foe', t = B[side + 'Team'] || []; let c = 0;
    t.forEach((x) => { if (c < n && x !== f && x.hp <= 0) { x.hp = Math.round(x.max * r); x.fx = {}; c++; } });
    if (c) { floatTxt(side, `동료 ${c}마리 부활!`, '#fff2a8', true); drawTeam(); }
    return c;
  }
  // 상대의 좋은 효과 지우기 (all 이면 모두, 아니면 하나)
  const GOOD = ['double', 'bless', 'shield', 'block', 'vamp', 'star', 'rage', 'relay', 'decoy', 'bubble', 'moon'], GOOD_T = ['pearlUntil', 'mistUntil', 'heatUntil', 'veilUntil', 'thornUntil', 'photoUntil', 'stepUntil', 'flameUntil', 'rootUntil', 'songUntil', 'endureUntil', 'eclipseUntil', 'stormUntil', 'heavenUntil', 'throneUntil', 'absUntil', 'sunUntil'];
  function hasGood(f) { const now = Date.now(); return GOOD.some((k) => f.fx[k]) || GOOD_T.some((k) => (f.fx[k] || 0) > now); }
  function dispel(f, all) {
    const now = Date.now(); let n = 0;
    for (const k of GOOD) { if (f.fx[k]) { f.fx[k] = 0; n++; if (!all) break; } }
    if (all || !n) for (const k of GOOD_T) { if ((f.fx[k] || 0) > now) { f.fx[k] = 0; n++; if (!all) break; } }
    if (n) floatTxt(f === B.me ? 'me' : 'foe', '효과가 사라졌다!', '#9ad7ff');
  }
  // 교체 기술: 대기 동료로 바로 (판 묶임 없음). 바꿀 동료가 없으면 false
  function quickSwap(f) {
    const side = f === B.me ? 'me' : 'foe'; if (B[side] !== f || dmaxOn(f)) return false;
    const n = nextAlive(side); if (n < 0) return false;
    const lock = B.lockUntil; swapIn(side, n, '교대!');
    if (side === 'me') B.lockUntil = lock; else if (!B.ghost && !B.live) B.foe.nextAt = Date.now() + 800;
    return true;
  }
  // side 쪽의 다음 공격을 늦춰요 (상대면 공격 시각을 미루고, 나면 판을 잠깐 묶어요)
  function slowSide(side, ms, why) {
    if (side === 'foe') { if (!B.raid || B.boss) delayFoe(ms); }
    else { if (B.live) ms = Math.min(ms, LIVE.lockMax); B.lockUntil = Math.max(B.lockUntil, Date.now() + ms); B.lockWhy = why; }
    floatTxt(side, why + '!', '#9ad7ff');
  }
  function heal(f, n) {
    const nw = Date.now();
    if ((f.fx.fliesUntil || 0) > nw) { floatTxt(f === B.me ? 'me' : 'foe', '회복 못 함!', '#b07fe0'); return; }
    if ((f.fx.yomiUntil || 0) > nw && f.hp > 0) { n = Math.min(n, f.hp - 1); if (n > 0) { f.hp -= n; floatTxt(f === B.me ? 'me' : 'foe', '-' + n + ' 💀', '#7fe8c0'); drawBars(); } return; }   // 황천의 문: 회복이 거꾸로 (이걸로 쓰러지진 않아요)
    if ((f.fx.sporeUntil || 0) > nw) n = Math.round(n / 2); f.hp = Math.min(f.max, f.hp + n); floatTxt(f === B.me ? 'me' : 'foe', '+' + n, '#7fe07a'); drawBars(); }
  // 상성·배수 없이 정한 만큼 (불꽃 폭발)
  function pureHit(a, b, n, t) {
    const who = a === B.me ? 'me' : 'foe', tgt = a === B.me ? 'foe' : 'me';
    if (B.raid && b === B.foe) { raidHit(n); anim(who, tgt, t, n, '', true); return; }
    b.hp = Math.max(0, b.hp - n); anim(who, tgt, t, n, '', true); drawBars(); checkEnd();
  }
  // 나쁜 효과 풀기: 화상·저주(내 공격 약해짐)·덩굴(판 묶임)
  function cleanse(f) {
    f.fx.burnUntil = 0; f.fx.curseUntil = 0; f.fx.poisonUntil = 0; f.fx.sporeUntil = 0; f.fx.fliesUntil = 0; f.fx.blazeUntil = 0; f.fx.whirlUntil = 0; f.fx.sealUntil = 0; f.fx.moonrUntil = 0; f.fx.bloomUntil = 0; f.fx.bloomN = 0; f.fx.collarUntil = 0; f.fx.drunkUntil = 0; f.fx.yomiUntil = 0; f.fx.dreamUntil = 0; f.fx.dreamSum = 0;
    if (f === B.me && B.vined && Date.now() < B.vined) { B.vined = 0; B.lockUntil = Date.now(); }
    floatTxt(f === B.me ? 'me' : 'foe', '깨끗해졌다!', '#fff2a8');
  }
  function gain(f, n) { if ((f.fx.whirlUntil || 0) > Date.now()) return; if (f.tr === 'focus') { n *= trv(f); if (Date.now() - (f.fx.focusFx || 0) > 4000) { f.fx.focusFx = Date.now(); tfx('focus', f === B.me ? 'me' : 'foe'); } } if ((f.fx.pearlUntil || 0) > Date.now()) n *= 2; if (f.fx.gdebt > 0) { const d = Math.min(n, f.fx.gdebt); f.fx.gdebt -= d; n -= d; if (n <= 0) return; } const was = f.gauge; f.gauge = Math.min(100, Math.round(f.gauge + n)); if (was < 100 && f.gauge >= 100 && B && f === B.me) bsfx('gauge', 'me'); drawBars(); }

  // 기술 쓰기 (me 또는 foe)
  // which = 2 면 3단 두 번째 기술. 게이지는 같이 써요
  function useSkill(f, which) {
    if (B && dmaxOn(f)) return;   // 폭주 중엔 폭주 기술만 (useRage)
    const sk = which === 2 ? f.skill2 : f.skill;
    if (!B || B.over || !sk || f.gauge < 100) return;
    if (Date.now() < B.goAt) { if (f !== B.me) { const my = B; setTimeout(() => { if (B === my) useSkill(f, which); }, B.goAt - Date.now() + 400); } return; }   // 멈춘 동안(시작 신호·파트너 등장)엔 나중에
    const now = Date.now(), o = f === B.me ? B.foe : B.me, side = f === B.me ? 'me' : 'foe';
    if ((f.fx.sealUntil || 0) > now) { if (f === B.me) floatTxt('me', '봉인됐어요!', '#c9a6ff'); return; }
    if (f === B.me) liveEmit('k', which === 2 ? 2 : 1);
    f.gauge = 0; f.skN = (f.skN || 0) + 1;   // 쓴 횟수 (봉인돼서 못 쓴 건 안 세요, botWhich)
    if (f === B.me && B.rec && B.rec.s.length < 20) B.rec.s.push(Math.round((now - B.t0) / 100));   // 12/21: 3단 기술도 기록 (고스트가 botWhich 순서로 써요)
    cutIn(f, sk);
    if (sk.id !== 'nmimic') skillFx(f, sk);
    bsfx('skill', side, baseT(f), 0.45);
    skEffect(f, sk);
    if (sk.far) f.fx.gdebt = FAR_DEBT;   // 남의 타입 기술: 게이지가 늦게 차요
    if (sk.id !== 'nmimic') { B.lastSk = B.lastSk || {}; B.lastSk[side] = sk; }
    if (f.tr === 'trick' && o.hp > 0) { const my = B; setTimeout(() => { if (B === my && !my.over) { slowSide(side === 'me' ? 'foe' : 'me', trv(f), '장난'); tfx('trick', side, 0, { ms: trv(f) }); } }, 500); }
    drawBars();
  }
  // 봇·고스트가 게이지가 찼을 때 쓸 기술: 체력이 적으면 회복 기술 먼저, 아니면 3단 기술부터 세 번에 두 번 (3단·3단·2단)
  // 12/31 사용자 "3단 기술 더 자주": 예전엔 2단부터 번갈아라, 한 마리가 8번 때릴 때까지 버텨야 3단 기술이 처음 나왔어요
  function botWhich(f) {
    if (!f.skill2) return 1;
    const heals = (k) => /회복|되살림/.test(k.desc || '');
    if (f.hp / f.max < 0.35 && !f.fx.lowPick) { f.fx.lowPick = 1; if (heals(f.skill2)) return 2; if (heals(f.skill)) return 1; }
    return (f.skN || 0) % 3 === 2 ? 1 : 2;
  }
  // 기술 효과 (흉내가 상대 기술을 그대로 부를 수 있게 따로 뺐어요)
  function skEffect(f, sk) {
    const now = Date.now(), o = f === B.me ? B.foe : B.me, side = f === B.me ? 'me' : 'foe', my = B;
    switch (sk.id) {
      case 'heal': heal(f, Math.round(f.max * 0.2)); break;
      case 'splash': f.fx.shield = 2; attack(f, o, 1); break;
      case 'double': f.fx.double = true; break;
      case 'burn': o.fx.burnUntil = now + 8000; o.fx.burnBy = f; break;
      case 'vine':
        attack(f, o, 1); if (B.over) break;
        if (o === B.foe) delayFoe(5000); else { B.lockUntil = Math.max(B.lockUntil, now + 3000); B.vined = now + 3000; B.lockWhy = '덩굴에 묶였어요'; }   // 내 판은 3초만 (챔피언도 이 기술을 써요)
        break;
      case 'photo': heal(f, Math.round(f.max * 0.08)); f.fx.photoUntil = now + 12000; break;
      case 'shock': f.fx.block = true; attack(f, o, 0.8); break;
      case 'haste': if (f === B.me) { B.easy = 3; } else if (B.ghost) delayFoe(-2000); else B.haste = 3; gain(f, 25); break;
      case 'holy': attack(f, o, 2, { holy: true }); break;
      case 'bless': heal(f, Math.round(f.max * 0.1)); f.fx.bless = true; break;
      case 'curse': o.fx.curseUntil = now + 15000; attack(f, o, 0.8); break;
      case 'vamp': f.fx.vamp = 0.7; attack(f, o, 1.2); f.fx.vamp = false; break;
      case 'star': f.fx.star = 3; break;
      case 'hole': o.gauge = Math.floor(o.gauge / 2); attack(f, o, 1); break;
      // 3단 기술
      case 'tide': o.gauge = Math.max(0, o.gauge - 30); attack(f, o, 1.5); break;
      case 'mist': f.fx.mistUntil = now + 12000; heal(f, Math.round(f.max * 0.12)); break;
      case 'heat': attack(f, o, 0.8); f.fx.heatUntil = now + 12000; break;
      case 'blast': pureHit(f, o, Math.max(1, Math.round(o.hp * 0.25), Math.round(f.atk * 1.5)), 'fire'); break;
      case 'pollen': heal(f, Math.round(f.max * 0.15)); cleanse(f); break;
      case 'thorn': f.fx.thornUntil = now + 12000; attack(f, o, 1); break;
      case 'chain': [0, 260, 520].forEach((d) => setTimeout(() => { if (B === my && !my.over) attack(f, o, 0.6); }, d)); break;
      case 'charge': f.fx.double = true; if (f === B.me && B.pz) { B.pz.limit += 3; drawGoal(); floatTxt('me', '남은 수 +3 · 다음 2배', '#ffe14a'); } break;
      case 'purify': cleanse(f); heal(f, Math.round(f.max * 0.2)); break;
      case 'veil': f.fx.veilUntil = now + 8000; heal(f, Math.round(f.max * 0.1)); break;
      case 'shadow': attack(f, o, 1.8, { holy: true }); if (o === B.foe) delayFoe(2000); else if (B.live) slowSide('me', 2000, '그림자'); break;
      case 'fear': o.gauge = 0; floatTxt(side === 'me' ? 'foe' : 'me', '기술 게이지 0!', '#c9a6ff'); break;
      case 'meteor': [0, 220, 440, 660].forEach((d) => setTimeout(() => { if (B === my && !my.over) attack(f, o, 0.5); }, d)); break;
      case 'warp': if ((f === B.me || B.live) && isFinite(B.end)) B.end += 10000; if (f === B.me) B.easy = Math.max(B.easy || 0, 2); if (o === B.foe) delayFoe(5000); else if (B.live) slowSide('me', 3000, '시간 왜곡'); floatTxt(side, '⏳ +10초', '#c08aff'); break;
      // 12/18 새 기술
      case 'cannon': dispel(o, false); attack(f, o, 1.3); break;
      case 'bubble': f.fx.bubble = 3; heal(f, Math.round(f.max * 0.1)); break;
      case 'whirl': o.fx.whirlUntil = now + 6000; o.fx.whirlBy = f; break;
      case 'spring': heal(f, Math.round(f.max * 0.15)); healBench(f, 0.15); break;
      case 'ember': o.fx.burnUntil = Math.max(o.fx.burnUntil || 0, now + 3000); o.fx.burnBy = f; attack(f, o, 0.8); break;
      case 'rage': f.hp = Math.max(1, f.hp - Math.round(f.max * 0.05)); f.fx.rage = true; floatTxt(side, '분노!', '#ff7a4a'); break;
      case 'erupt': o.fx.burnUntil = Math.max(o.fx.burnUntil || 0, now + 5000); o.fx.burnBy = f; attack(f, o, 2); break;
      case 'flamesh': f.fx.flameUntil = now + 12000; break;
      case 'seed': attack(f, o, 0.8); setTimeout(() => { if (B === my && !my.over && B[side] === f) attack(f, side === 'me' ? B.foe : B.me, 1.2); }, 3000); break;
      case 'root': f.fx.rootUntil = now + 10000; break;
      case 'grove': heal(f, Math.round(f.max * 0.1)); healBench(f, 0.1); break;
      case 'spore': o.fx.sporeUntil = now + 10000; o.fx.sporeBy = f; break;
      case 'static': o.gauge = Math.max(0, o.gauge - 30); attack(f, o, 1.2); break;
      case 'step': f.fx.stepUntil = now + 12000; attack(f, o, 0.8); break;
      case 'bolt': floatTxt(side === 'me' ? 'foe' : 'me', '⚡ 낙뢰가 온다!', '#ffe14a'); setTimeout(() => { if (B === my && !my.over && B[side] === f && f.hp > 0) attack(f, side === 'me' ? B.foe : B.me, 3); }, 2000); break;
      case 'relay': if (quickSwap(f)) B[side].fx.relay = true; else attack(f, o, 1.2); break;
      case 'flash': attack(f, o, 1.3); if (o.hp > 0) slowSide(side === 'me' ? 'foe' : 'me', 3000, '섬광'); break;
      case 'hope': heal(f, Math.round(f.max * (f.hp / f.max < 0.25 ? 0.3 : 0.1))); break;
      case 'judge': dispel(o, true); attack(f, o, 1.6); break;
      case 'revive': if (B.reviveUsed && B.reviveUsed[side]) { heal(f, Math.round(f.max * 0.1)); break; } B.reviveUsed = B.reviveUsed || {}; if (reviveMates(f, 1, 0.25)) B.reviveUsed[side] = true; else heal(f, Math.round(f.max * 0.1)); break;
      case 'night': o.gauge = Math.max(0, o.gauge - 40); floatTxt(side === 'me' ? 'foe' : 'me', '악몽! 게이지 -40', '#c9a6ff'); attack(f, o, 0.8); break;
      case 'decoy': f.fx.decoy = true; break;
      case 'soul': f.hp = Math.max(1, f.hp - Math.round(f.max * 0.1)); pureHit(f, o, Math.max(1, Math.round(o.max * 0.25)), 'dark'); break;
      case 'seal': o.fx.sealUntil = now + 12000; floatTxt(side === 'me' ? 'foe' : 'me', '기술 봉인!', '#c9a6ff'); attack(f, o, 1); break;
      case 'grav': o.gauge = Math.max(0, o.gauge - 20); attack(f, o, 1); if (!B.over && o.hp > 0) slowSide(side === 'me' ? 'foe' : 'me', 3000, '중력'); break;
      case 'comet': f.fx.star = true; attack(f, o, 1.4); break;
      case 'nova': attack(f, o, 3); if (f === B.me) { B.lockUntil = Math.max(B.lockUntil, now + 3000); B.lockWhy = '초신성 반동'; } else delayFoe(3000); break;
      case 'portal': if (quickSwap(f)) heal(B[side], Math.round(B[side].max * 0.15)); slowSide(side === 'me' ? 'foe' : 'me', 3000, '차원 문'); break;
      // 전설 고유 기술
      case 'song': heal(f, Math.round(f.max * 0.25)); healBench(f, 0.25); f.fx.songUntil = now + 12000; break;
      case 'sunburst': attack(f, o, 2 + 2 * (1 - f.hp / f.max)); if (!B.over && o.hp > 0) { o.fx.burnUntil = Math.max(o.fx.burnUntil || 0, Date.now() + 5000); o.fx.burnBy = f; } break;
      case 'gattai': { const n = Math.min(5, 4 + (B[side + 'Team'] || []).filter((x) => x !== f && x.hp > 0).length); for (let i = 0; i < n; i++) setTimeout(() => { if (B === my && !my.over && B[side] === f) attack(f, side === 'me' ? B.foe : B.me, 1); }, i * 240); break; }
      case 'genesis': if (B.genesis && B.genesis[side]) { heal(f, Math.round(f.max * 0.35)); f.fx.bless = true; break; } B.genesis = B.genesis || {}; if (reviveMates(f, 4, 0.3)) B.genesis[side] = true; else { heal(f, Math.round(f.max * 0.35)); f.fx.bless = true; } break;
      case 'flies': o.fx.fliesUntil = now + 12000; o.fx.fliesBy = f; attack(f, o, 0.8); break;
      case 'heaven': f.fx.heavenUntil = now + 10000; f.fx.heavenSum = 0; break;
      case 'breath': o.gauge = Math.max(0, o.gauge - 40); attack(f, o, 3.5, { holy: true }); break;
      case 'eight': for (let i = 0; i < 8; i++) setTimeout(() => { if (B === my && !my.over && B[side] === f) attack(f, side === 'me' ? B.foe : B.me, 0.5); }, i * 150); break;
      case 'eclipse': dispel(o, true); o.fx.sealUntil = now + 10000; f.fx.eclipseUntil = now + 10000; attack(f, o, 2); break;
      case 'storm': f.fx.stormUntil = now + 15000; attack(f, o, 1); break;
      case 'pearl': heal(f, Math.round(f.max * 0.3)); cleanse(f); f.fx.pearlUntil = now + 10000; floatTxt(side, '🐉 게이지 ×2', '#9fe0ff'); break;
      case 'wish': {   // 소원 5개 중 3개 (종이 한 번 울릴 때마다 하나씩)
        const pool = WISHES.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rndOf(side)() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
        const got = pool.slice(0, 3);
        got.forEach(([lab, fn], i) => setTimeout(() => { if (B !== my || my.over || B[side] !== f || f.hp <= 0) return; bsfx('gauge', side); floatTxt(side, `🔔 ${i + 1}. ${lab}`, '#fff2a8', true); fn(f, side === 'me' ? B.foe : B.me); }, 120 + i * 520));
        break;
      }
      case 'gallop': f.fx.decoy = true; floatTxt(side, '🐎 하늘로!', '#ffb36b'); setTimeout(() => { if (B !== my || my.over || B[side] !== f || f.hp <= 0) return; const t = side === 'me' ? B.foe : B.me; attack(f, t, 2.5); if (!B.over && t.hp > 0) { t.fx.burnUntil = Math.max(t.fx.burnUntil || 0, Date.now() + 5000); t.fx.burnBy = f; } }, 420); break;
      case 'throne': { f.fx.throneUntil = now + 15000; const n = Math.floor(o.gauge / 2); o.gauge -= n; f.gauge = Math.min(100, f.gauge + n); floatTxt(side === 'me' ? 'foe' : 'me', '게이지 -' + n, '#9be08b'); attack(f, o, 2); break; }
      case 'orbit': heal(f, Math.round(f.max * 0.1)); f.fx.moon = 3; f.fx.moonUntil = now + 15000; floatTxt(side, '🌙 달 ×3', '#cfe3ff'); break;
      case 'tsunami':   // 삼지창 3번: 좋은 효과가 있으면 하나 지우고 1배, 없으면 1.5배
        for (let i = 0; i < 3; i++) setTimeout(() => {
          if (B !== my || my.over || B[side] !== f || f.hp <= 0) return;
          const t = side === 'me' ? B.foe : B.me, had = hasGood(t);
          if (had) dispel(t, false);
          attack(f, t, had ? 1 : 1.5);
        }, i * 300);
        break;
      case 'reboot': o.gauge = 0; cleanse(f); attack(f, o, 2); if (!B.over && o.hp > 0) slowSide(side === 'me' ? 'foe' : 'me', 5000, '재부팅'); break;
      case 'halo': {   // 천상의 나팔: 공격(축복 전에) → 상대 늦춤 → 나·대기 동료 축복 + 회복
        attack(f, o, 1.2);
        if (!B.over && o.hp > 0) slowSide(side === 'me' ? 'foe' : 'me', 5000, '🎺 깜짝');
        f.fx.bless = true; (B[side + 'Team'] || []).forEach((x) => { if (x !== f && x.hp > 0) x.fx.bless = true; });
        heal(f, Math.round(f.max * 0.15)); drawTeam(); break;
      }
      case 'duality':   // 양면 전환: 빛 → 어둠 → 빛 … (f.fx 가 아닌 f.face 에 적어요: 좋은 효과 지우기에 안 지워지게)
        if (!f.face) { dispel(o, true); heal(f, Math.round(f.max * 0.2)); attack(f, o, 2, { holy: true }); floatTxt(side, '☀️ 빛의 면!', '#fff2a8', true); }
        else { f.fx.vamp = 0.6; attack(f, o, 2.5, { type: 'dark' }); floatTxt(side, '🌑 어둠의 면!', '#c9a6ff', true); }
        f.face = !f.face; if (f === B.me) drawBars();
        break;
      case 'chrono': {   // 시간 되감기: 10초 전 체력 (적어도 15% 회복). 되감기는 시간 마법이라 회복 막기(파리 떼)도 무시해요
        const to = Math.min(f.max, Math.max(hpAgo(f, 10000), f.hp + Math.round(f.max * 0.15))), n = to - f.hp;
        cleanse(f); f.hp = to; f.hh = [];
        floatTxt(side, '⏪ 시간 되감기! +' + n, '#c08aff', true); drawBars();
        slowSide(side === 'me' ? 'foe' : 'me', 5000, '시간 멈춤');
        break;
      }
      case 'bloodmoon': o.fx.moonrUntil = now + 10000; o.fx.moonrBy = f; attack(f, o, 1.3); floatTxt(side, '🌕 붉은 달!', '#ff5a7a', true); break;
      case 'swordspirit':   // 천마검무: 검령 → 천마 → 함께 (마지막 베기 전에 좋은 효과 하나 지우기)
        [1, 1, 1.8].forEach((k, i) => setTimeout(() => {
          if (B !== my || my.over || B[side] !== f || f.hp <= 0) return;
          const t = side === 'me' ? B.foe : B.me;
          if (i === 2 && hasGood(t)) dispel(t, false);
          attack(f, t, k, { holy: true });
        }, i * 300));
        break;
      // 12/29 새 전설
      case 'absorb': f.fx.absUntil = now + 10000; f.fx.absSum = 0; floatTxt(side, '⬛ 전부 내 것!', '#ffd54a', true); break;   // 모으기는 attack(), 돌려주기는 loop
      case 'thunderrun':
        [1, 1, 1.6].forEach((k, i) => setTimeout(() => {
          if (B !== my || my.over || B[side] !== f || f.hp <= 0) return;
          const t = side === 'me' ? B.foe : B.me;
          attack(f, t, k);
          if (i === 2 && B === my && !my.over && t.hp > 0) slowSide(side === 'me' ? 'foe' : 'me', 3000, '감전');
        }, i * 300));
        break;
      case 'mountainlord': heal(f, Math.round(f.max * 0.22)); attack(f, o, 2.2); break;
      case 'haetae': cleanse(f); f.fx.shield = 3; attack(f, o, 2.5); break;
      // 12/30 새 전설
      case 'redbloom': attack(f, o, 1.8); o.fx.bloomUntil = now + 10000; o.fx.bloomN = 0; o.fx.bloomAtk = f.atk; floatTxt(side === 'me' ? 'foe' : 'me', '🌺 홀렸다!', '#ff5a6a', true); break;   // 꽃 세기는 attack(), 터지기는 loop
      // 12/31 흑사자: 묶고, 빼앗고, 버리기 (빼앗기·버리기는 loop)
      case 'collar': attack(f, o, 1.8); o.fx.collarUntil = now + 10000; o.fx.collarAt = now + 1000; o.fx.collarAtk = f.atk; floatTxt(side === 'me' ? 'foe' : 'me', '⛓️ 목줄!', '#c9a24a', true); break;
      // 12/31 신화 세트 (취함·해돋이는 attack(), 해넘이는 loop, 회복 뒤집기는 heal())
      case 'eightjars': attack(f, o, B.raid ? 3 : 2); if (!B.raid) { o.fx.drunkUntil = now + 10000; o.fx.drunkBy = f; floatTxt(side === 'me' ? 'foe' : 'me', '🍶 취했다!', '#7fe0e8', true); } break;
      case 'iwato': attack(f, o, 2.5); f.fx.sunUntil = now + 15000; f.fx.sunN = 0; f.fx.sunAt = 0; floatTxt(side, '☀️ 해가 떴다!', '#ffb347', true); break;
      case 'yomi': {
        const n = (B.meTeam || []).concat(B.foeTeam || []).filter((x) => x.hp <= 0).length;
        o.fx.yomiUntil = now + 12000; floatTxt(side === 'me' ? 'foe' : 'me', n ? `💀 망자 ${n}명의 손!` : '💀 황천의 문!', '#7fe8c0', true);
        attack(f, o, Math.min(5.5, 3 + 0.5 * n)); break;
      }
      // 12/31 크툴루: 악몽 동안 공격 피해를 모았다가 깰 때 절반 + 2배 (모으기는 attack(), 깨우기는 loop)
      case 'rlyeh': attack(f, o, 2.5); o.fx.dreamUntil = now + 10000; o.fx.dreamSum = 0; o.fx.dreamAtk = f.atk; floatTxt(side === 'me' ? 'foe' : 'me', '🐙 악몽!', '#9fd08a', true); break;
      case 'rainbow':
        ['fire', 'elec', 'light', 'grass', 'water', 'dark', 'cosmic', ''].forEach((ty, i) => setTimeout(() => {
          if (B !== my || my.over || B[side] !== f || f.hp <= 0) return;
          const t = side === 'me' ? B.foe : B.me;
          if (ty) attack(f, t, 0.35, { holy: true, type: ty }); else attack(f, t, 1.4, { type: strongVs(t.type, rndOf(side)) });
        }, i < 7 ? i * 130 : 1100));
        break;
      // 비급서 무속성 기술 (12/21)
      case 'nfocus': f.fx.bless = true; setTimeout(() => { if (B === my && !my.over) { f.gauge = Math.max(f.gauge, 50); floatTxt(side, '게이지 +50', '#e8ecf5'); drawBars(); } }, 50); break;
      case 'nendure':
        B.endured = B.endured || {};
        if (B.endured[side]) { heal(f, Math.round(f.max * 0.15)); break; }
        B.endured[side] = true; f.fx.endureUntil = now + 10000; floatTxt(side, '버티기!', '#e8ecf5', true); break;
      case 'npass': {
        const BAD = ['burnUntil', 'curseUntil', 'poisonUntil', 'sporeUntil', 'fliesUntil', 'blazeUntil', 'whirlUntil', 'sealUntil', 'moonrUntil', 'bloomUntil', 'collarUntil', 'drunkUntil', 'yomiUntil', 'dreamUntil'];
        let n = 0;
        BAD.forEach((k) => { if ((f.fx[k] || 0) > now) { o.fx[k] = Math.max(o.fx[k] || 0, f.fx[k]); f.fx[k] = 0; n++; } });
        ['burnBy', 'poisonBy', 'sporeBy', 'fliesBy', 'blazeBy', 'whirlBy', 'moonrBy', 'drunkBy'].forEach((k) => { if (n) o.fx[k] = f; }); if (n) { o.fx.bloomAtk = o.fx.collarAtk = o.fx.dreamAtk = f.atk; o.fx.dreamSum = 0; o.fx.bloomN = 0; o.fx.collarAt = now + 1000; }
        if (f === B.me && B.vined && now < B.vined) { const left = B.vined - now; B.vined = 0; B.lockUntil = now; if (o === B.foe) delayFoe(left); n++; }
        if (n) floatTxt(side === 'me' ? 'foe' : 'me', `나쁜 효과 ${n}개 받아라!`, '#e8ecf5'); else attack(f, o, 1);
        break;
      }
      case 'nmimic': {
        const c = B.lastSk && B.lastSk[side === 'me' ? 'foe' : 'me'];
        if (c && !c.sig && !c.dmax && c.id !== 'nmimic') { floatTxt(side, `흉내: ${c.name}!`, '#e8ecf5'); skillFx(f, c); skEffect(f, c); }
        else { skillFx(f, sk); attack(f, o, 1); }
        break;
      }
      case 'nhelp':
        attack(f, o, 1);
        if (f === B.me) { B.easy = Math.max(B.easy || 0, 1); B.hintNow = true; drawHint(); floatTxt('me', '힌트 화살표!', '#9fd8ff'); }
        else gain(f, 20);
        break;
      case 'ncoin': { const head = rndOf(side)() < 0.5; floatTxt(side, head ? '앞면!' : '뒷면…', head ? '#ffe14a' : '#b9b9c9', head); attack(f, o, head ? 2.5 : 0.5); break; }
    }
  }

  // ============ 폭주 기술 (12/21) ============
  // ---------- 폭주 날씨 ----------
  const wxFor = (f, now) => !!(B && B.wx && B.wx.until > now && f && f.type === B.wx.t);
  function setWx(t, side) {
    if (!B || B.raid || !TYPES[t]) return;
    const same = B.wx && B.wx.t === t, A = window.AppWeather, st = $('arbStage');
    B.wx = { t, until: Date.now() + WX.ms };
    if (A && st && !same) {   // 같은 날씨면 시간만 다시
      try { A.show(st, t, { from: side, boss: st.classList.contains('arb__stage--summit'), rm: reduce() }); } catch (e) { console.warn('날씨 연출 실패', e); }
      const box = $('arBattle'), w = A.LIST[t]; wxTagOff();
      const tag = el('div', 'arwx-tag'), b = el('b'), bg = el('i', 'arwx-bg'); tag.id = 'arbWx';
      [tag, bg].forEach((e) => e.style.setProperty('--tc', TYPES[t].c));
      b.appendChild(el('u', '', w.name)); b.appendChild(el('span')); tag.appendChild(el('i', '', w.icon)); tag.appendChild(b); const sm = el('small', '', TYPES[t].name); sm.appendChild(el('u', '', ' 공격')); sm.append(` +${Math.round((WX.atk - 1) * 100)}%`); tag.appendChild(sm); st.appendChild(tag);
      if (box) box.appendChild(bg);
    }
    drawWx(Date.now()); drawBars();
  }
  function wxTagOff() { const t = $('arbWx'), g = $('arBattle') && $('arBattle').querySelector('.arwx-bg'); if (t) t.remove(); if (g) g.remove(); }
  function drawWx(now) {   // loop 에서: 남은 시간, 다 되면 원래 하늘로
    if (!B || !B.wx) return;
    if (now >= B.wx.until) { B.wx = null; wxTagOff(); if (window.AppWeather) window.AppWeather.hide($('arbStage')); drawBars(); return; }
    const s = Math.ceil((B.wx.until - now) / 1000), t = $('arbWx'), n = t && t.querySelector('b span'); if (n && n.textContent !== s + '초') { n.textContent = s + '초'; t.classList.toggle('lo', s <= 5); }
  }
  const rageOf = (f) => RAGE_SK[f.type] || RAGE_SK.cosmic;
  const rageLeft = (f) => (dmaxOn(f) ? RAGE.max - (f.fx.rageN || 0) : 0);
  function useRage(f) {
    if (!B || B.over || B.raid || !dmaxOn(f) || rageLeft(f) <= 0 || f.gauge < 100 || f.hp <= 0) return;
    if (Date.now() < B.goAt) { if (f !== B.me) { const my = B; setTimeout(() => { if (B === my) useRage(f); }, B.goAt - Date.now() + 400); } return; }
    const sk = rageOf(f), side = f === B.me ? 'me' : 'foe', my = B;
    if (side === 'me') liveEmit('r');
    f.gauge = 0; f.fx.rageN = (f.fx.rageN || 0) + 1;
    cutIn(f, sk);
    const hitAt = rageFx(f, sk);
    hold((B.live ? RG_HIT : hitAt) + 300);   // 연출 동안 배틀 잠깐 멈춤 (판·봇·시계, 폭주 남은 시간도 같이 밀려요)
    const n = sk.n || 1;
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        if (B !== my || my.over || B[side] !== f || f.hp <= 0) return;
        const o = side === 'me' ? B.foe : B.me;
        if (i === 0) setWx(f.type, side);   // 맞는 순간 하늘이 그 몬스터 속성의 날씨로
        const dmg = rageHit(f, o, sk.dmg + (sk.rnd ? Math.round(rndOf(side)() * sk.rnd) : 0), sk, n > 1 ? `${i + 1}/${n}` : '');
        if (B.over || !dmg) return;
        if (sk.id === 'rgWater') { o.gauge = 0; floatTxt(side === 'me' ? 'foe' : 'me', '기술 게이지 0!', '#9ad7ff'); }
        if (sk.id === 'rgFire' && o.hp > 0) { o.fx.burnUntil = Math.max(o.fx.burnUntil || 0, Date.now() + 6000); o.fx.burnBy = { atk: RAGE.burn / 0.3 }; }
        if (sk.id === 'rgGrass') heal(f, Math.round(f.max * 0.25));
        if (sk.id === 'rgLight' && o.hp > 0) dispel(o, true);
        if (sk.id === 'rgDark') heal(f, Math.max(1, Math.round(dmg * 0.4)));
        drawBars();
      }, hitAt + i * 380);
    }
    drawBars();
  }
  // 폭주 기술 연출: 화면이 어두워지며 타입 색으로 모였다가(모으기) → 맞는 순간 번쩍·크게 흔들림 → 사라짐. 맞는 시각(ms)을 돌려줘요
  // 그림: images/arena/rage/<타입>.webp (가로 16칸 한 줄, 칸은 정사각형. 사용자가 GPT로 뽑은 4×4 그림을 잘라 붙여요) — 없으면 공용 기술 그림(FX_A)을 크게 겹쳐서 대신
  const RG_ART = {}, RG_V = 1, RG_HIT = 900, RG_HIT_RM = 450;
  const RG_FALLBACK = {
    water: [['wave', 0], ['wave', 320], ['boom', 620]], fire: [['drop', 120], ['boom', 560], ['dot', 1000]], grass: [['bind', 100], ['slash', 560], ['boom', 680]],
    elec: [['drop', 380], ['drop', 760], ['drop', 1140]], light: [['drop', 280], ['slash', 700], ['boom', 760]], dark: [['drain', 0], ['bind', 360], ['slash', 700]],
    cosmic: [['drain', 0], ['boom', 600], ['multi', 760]]
  };
  function rageLoad(types) {   // 그림이 장마다 200KB 쯤이라 이번 배틀에 나오는 타입만
    fxLoad();
    (types || Object.keys(RAGE_SK)).forEach((t) => { if (!RAGE_SK[t]) return; if (RG_ART[t]) return; const im = new Image(); im.onerror = () => { im.bad = true; }; im.src = 'images/arena/rage/' + t + '.webp?v=' + RG_V; RG_ART[t] = im; });
  }
  function rageFx(f, sk) {
    const rm = reduce(), hitAt = rm ? RG_HIT_RM : RG_HIT, side = f === B.me ? 'me' : 'foe', other = side === 'me' ? 'foe' : 'me', my = B, t = sk.t;
    const box = $('arBattle'), fx = $('arbFx'), st = $('arbStage'), c = TYPES[t].c;
    bsfx('skill', side, t, 0.5); bsfx('pillar', side, null, 0.5);
    setTimeout(() => { if (B === my && !my.over) bsfx('boom', other, null, 0.6); }, hitAt);
    if (box) {
      const ov = el('div', 'arrg' + (rm ? ' arrg--rm' : '')); ov.style.setProperty('--tc', c); ov.style.setProperty('--hit', hitAt + 'ms');
      box.appendChild(ov); setTimeout(() => ov.remove(), hitAt + 1400);
    }
    if (st) {   // 맞는 순간 무대에 타입 색 번쩍 (맞는 쪽 중심)
      const fl = el('i', 'arrg__flash'); fl.style.setProperty('--tc', c); fl.style.setProperty('--hit', hitAt + 'ms'); fl.dataset.side = other;
      st.appendChild(fl); setTimeout(() => fl.remove(), hitAt + 900);
    }
    if (st && !rm) setTimeout(() => { if (B !== my || my.over) return; st.classList.remove('shake', 'shake--big'); void st.offsetWidth; st.classList.add('shake--big'); }, hitAt);
    if (!fx) return hitAt;
    rageLoad([t]);
    const im = RG_ART[t];
    if (im && im.complete && im.naturalWidth && !im.bad) {   // 사용자 그림: 16칸 (앞 5칸 모으기 → 6칸째가 맞는 순간, 칸마다 hitAt/6)
      const fr = rm ? 0 : Math.round(hitAt / 6), e = el('div', 'arrgfx arfx--' + other + (rm ? ' arrgfx--rm' : ''));
      e.style.backgroundImage = `url(${im.src})`; e.style.setProperty('--fd', (fr * 16 || 900) + 'ms');
      if (side === 'foe') e.classList.add('arfx--flip');
      fx.appendChild(e); setTimeout(() => e.remove(), (fr * 16 || 900) + 150);
    } else {   // 그림 오기 전: 공용 그림을 크게
      fxLoad();
      (RG_FALLBACK[t] || RG_FALLBACK.cosmic).forEach(([n, at]) => setTimeout(() => {
        if (B !== my || my.over) return;
        const url = fxTint(n, c); if (!url) return;
        const [ms, pos] = FX_A[n], e = el('div', `arfx arfx--rage arfx--${pos === 'fly' ? 'mid' : pos} arfx--${other}` + (side === 'foe' ? ' arfx--flip' : ''));
        e.style.backgroundImage = `url(${url})`; e.style.setProperty('--fd', (ms * 8) + 'ms');
        fx.appendChild(e); setTimeout(() => e.remove(), rm ? 700 : ms * 8 + 120);
      }, rm ? Math.min(at, hitAt) : at));
    }
    return hitAt;
  }
  // 고정 피해: 상성만, 맞불(맞는 쪽도 폭주 중)·한 방 상한. 근성 특성은 그대로
  function rageHit(a, b, base, sk, lab) {
    const who = a === B.me ? 'me' : 'foe', tgt = a === B.me ? 'foe' : 'me', t = sk.t;
    const mu = sk.holy ? 1 : mult(t, b.type);
    let dmg = base * mu; const tags = [];
    if (dmaxOn(b)) { dmg *= RAGE.vs; tags.push('맞불!'); }
    const cap = Math.max(1, Math.round(b.max * RAGE.cap));
    if (dmg > cap) { dmg = cap; tags.push('버텼다!'); }
    dmg = Math.max(1, Math.round(dmg));
    b.hp = Math.max(0, b.hp - dmg);
    if (b.hp <= 0 && b.tr === 'guts' && !b.fx.gutsUsed) { b.fx.gutsUsed = true; b.hp = 1; b.fx.gutsPow = trv(b) > 1 ? trv(b) : 0; tfx('guts', tgt, 340); setTimeout(() => floatTxt(tgt, '근성으로 버텼다!', '#ffcf4a'), 300); }
    anim(who, tgt, t, dmg, [lab, mu > 1 ? '효과 굉장!' : mu < 1 ? '효과 별로…' : ''].concat(tags).filter(Boolean).join(' '), true);
    if (b === B.foe && !B.saidLow && b.hp > 0 && b.hp / b.max < 0.35) { B.saidLow = true; say(b.bot.say.low); }
    drawBars();
    checkEnd();
    if (!B.over && b === B.foe) botDmax();
    return dmg;
  }

  function loop() {
    if (!B || B.over) return;
    const now = Date.now();
    if (now < B.goAt) return;
    // 챔피언 파트너 비기: 쓸 때가 됐는지, 판 방해가 끝났는지
    if (!B.raid && !B.ghost && !B.live) hidTick(now);
    if (B.bs) { DBS.tick(now); if (!B || B.over || now < B.goAt) return; }
    if (!B.raid) botAw(now);
    histTick(now);
    if (B.hx && now >= B.hx.until) hxEnd();
    if (B.foe.fx.decoy === false) { const fb = $('arbFoe'); if (fb && fb.classList.contains('arb__mon--clone')) fb.classList.remove('arb__mon--clone'); }
    // 봇 공격 예고 (1초 전): 머리 위 ❗ + 판 테두리 빨갛게
    const warn = B.foe.nextAt - now <= 1000;
    if (warn !== !!B.warned) { B.warned = warn; const f = $('arbFoe'), bd = $('arbBoard'); if (f) f.classList.toggle('warn', warn); if (bd) bd.classList.toggle('arpz--warn', warn); }
    // 폭주 몬스터: 반격 없음, 가끔 챔피언 응원
    if (B.raid) { if (now >= B.cheerAt) cheer(); if (now >= B.sqAt && !B.boss) squad(false); if (now >= B.roarAt) raidRoar(); if (now >= B.beatAt) { B.beatAt = now + RAID.beatMs; presBeat(); drawParty(); } if (B.boss) { BOSS.tick(now); if (!B || B.over) return; } }
    // 친구 고스트: 기록된 시각에 기록된 세기로 공격, 기록된 시각에 기술
    else if (B.ghost) { ghostTick(now); if (B.over) return; }
    // 봇 공격
    else if (now >= B.foe.nextAt) {
      B.botN++;
      attack(B.foe, B.me, 1, { basic: true });
      hitMe();
      if (B.over) return;
      gain(B.foe, BAL.botGauge);
      if (B.foe.gauge >= 100 && B.foe.skill && !(B.bs && DBS.busy())) { const w = botWhich(B.foe); setTimeout(() => useSkill(B.foe, w), 600); }
      let iv = B.foe.bot.iv + (Math.random() * 1600 - 800);
      if (B.haste > 0) { iv *= 0.6; B.haste--; }
      if (hxOn('roar')) iv *= 0.5;   // 비기 관중의 함성
      B.foe.nextAt = now + iv;
    }
    // 화상
    ['me', 'foe'].forEach((s) => {
      const f = B[s];
      if ((f.fx.burnUntil || 0) > now && now - B.burnTick[s] >= 1000) {
        B.burnTick[s] = now; const n = Math.max(1, Math.round(f.fx.burnBy.atk * 0.3));
        if (B.raid && s === 'foe') { raidHit(n); floatTxt(s, '-' + n + ' 🔥', '#ff8a4a'); return; }
        f.hp = Math.max(0, f.hp - n); floatTxt(s, '-' + n + ' 🔥', '#ff8a4a'); drawBars(); checkEnd();
      }
    });
    if (B.over) return;
    // 폭주 시간
    ['me', 'foe'].forEach((s) => { const f = B[s]; if (dmaxOn(f) && now >= f.fx.dmaxUntil + (B.live && (s === 'foe' || B.live.watch) ? 5000 : 0)) endDmax(f); });   // 실시간 상대의 폭주 끝은 상대가 알려 줘요 (소식이 늦으면 5초 뒤에)
    if (dmaxOn(B.me)) drawDmax();
    // 홍화만개 끝: 핀 꽃이 한꺼번에 터져요 (폭주 몬스터도)
    ['me', 'foe'].forEach((s) => {
      const f = B[s]; if (B.over || !f || !f.fx.bloomUntil || now < f.fx.bloomUntil || (f.hp <= 0 && !(B.raid && s === 'foe'))) return;
      const n = f.fx.bloomN || 0, w = s === 'me' ? 'foe' : 'me', by = B[w]; f.fx.bloomUntil = 0; f.fx.bloomN = 0;
      sigFx(by, SIG.redlily, w, 'o'); floatTxt(s, n ? `🌺 ${n}송이 만개!` : '🌺 만개!', '#ff5a6a', true);
      pureHit(by, f, Math.max(1, Math.round(f.fx.bloomAtk * (1 + 0.6 * n))), 'dark');
    });
    if (B.over) return;
    // 르뤼에의 꿈 끝: 악몽에서 깨며 모인 피해의 절반 + 2배 (최대 5배)
    ['me', 'foe'].forEach((s) => {
      const f = B[s]; if (B.over || !f || !f.fx.dreamUntil || now < f.fx.dreamUntil || (f.hp <= 0 && !(B.raid && s === 'foe'))) return;
      const w = s === 'me' ? 'foe' : 'me', by = B[w], n = Math.min(f.fx.dreamAtk * 5, f.fx.dreamAtk * 2 + (f.fx.dreamSum || 0) * 0.5); f.fx.dreamUntil = 0; f.fx.dreamSum = 0;
      sigFx(by, SIG.cthulhu, w, 'o'); floatTxt(s, '👁️ 깨어났다!', '#ffb52a', true);
      pureHit(by, f, Math.max(1, Math.round(n)), 'water');
    });
    if (B.over) return;
    // 천암호 개방 끝: 해가 지며 한 번 더
    ['me', 'foe'].forEach((s) => {
      const f = B[s]; if (B.over || !f || !f.fx.sunUntil || now < f.fx.sunUntil) return;
      f.fx.sunUntil = 0; f.fx.sunN = 0; if (f.hp <= 0) return;
      const w = s === 'me' ? 'foe' : 'me'; if (!B[w] || (B[w].hp <= 0 && !B.raid)) return;
      floatTxt(s, '🌅 해넘이!', '#ff8a4a', true); fxPlay('boom', w, s, TYPES.fire.c, true);
      pureHit(f, B[w], Math.max(1, Math.round(f.atk * 3)), 'fire');
    });
    if (B.over) return;
    // 왕의 목줄: 1초마다 게이지 3 빼앗기, 끝나면 버리기 (잃은 체력이 많을수록 세요. 폭주 레이드는 체력을 다 같이 깎아서 절반으로 쳐요)
    ['me', 'foe'].forEach((s) => {
      const f = B[s]; if (B.over || !f || !f.fx.collarUntil || (f.hp <= 0 && !(B.raid && s === 'foe'))) return;
      const w = s === 'me' ? 'foe' : 'me', by = B[w];
      if (now >= f.fx.collarAt && f.fx.collarAt <= f.fx.collarUntil) { f.fx.collarAt += 1000; f.gauge = Math.max(0, f.gauge - 3); if (by && by.hp > 0) by.gauge = Math.min(100, by.gauge + 3); drawBars(); }
      if (now < f.fx.collarUntil) return;
      f.fx.collarUntil = 0; const lost = B.raid ? 0.5 : 1 - Math.max(0, f.hp) / f.max;
      floatTxt(s, '⛓️ 버려졌다!', '#c9a24a', true); if (by) sigFx(by, SIG.blacklion, w, 'o');
      pureHit(by, f, Math.max(1, Math.round(f.fx.collarAtk * (1 + 3 * lost))), 'dark');
    });
    if (B.over) return;
    // 특성: 재생(5초마다) · 독(1초마다)
    ['me', 'foe'].forEach((s) => {
      const f = B[s]; if (B.over || !f || f.hp <= 0 || (B.raid && s === 'foe')) return;
      if (f.tr === 'regen') { if (!f.fx.regenAt) f.fx.regenAt = now + trv(f)[0]; else if (now >= f.fx.regenAt) { f.fx.regenAt = now + trv(f)[0]; if (f.hp < f.max) { heal(f, Math.max(1, Math.round(f.max * trv(f)[1]))); tfx('regen', s); } } }
      if (f.bd && f.bd.regen) { if (!f.fx.bdAt) f.fx.bdAt = now + 5000; else if (now >= f.fx.bdAt) { f.fx.bdAt = now + 5000; if (f.hp < f.max) heal(f, Math.max(1, Math.round(f.max * f.bd.regen))); } }   // 궁합 회복
      if ((f.fx.rootUntil || 0) > now && now - (f.fx.rootTick || 0) >= 1000) { f.fx.rootTick = now; if (f.hp < f.max) heal(f, Math.max(1, Math.round(f.max * 0.02))); }
      [['whirlUntil', 'whirlBy', 0.3, '🌀', '#7fc8ff'], ['sporeUntil', 'sporeBy', 0.2, '포자', '#b07fe0'], ['fliesUntil', 'fliesBy', 0.25, '파리', '#a0a060'], ['blazeUntil', 'blazeBy', 0.3, '🔥', '#ff8a3a'], ['moonrUntil', 'moonrBy', 0.2, '붉은 달', '#ff5a7a']].forEach(([u, by, r, lab, c]) => {
        if (B.over || f.hp <= 0 || !((f.fx[u] || 0) > now) || now - (f.fx[u + 'T'] || 0) < 1000) return;
        f.fx[u + 'T'] = now; const n = Math.max(1, Math.round(f.fx[by].atk * r));
        f.hp = Math.max(0, f.hp - n); floatTxt(s, '-' + n + ' ' + lab, c);
        if (u === 'moonrUntil') { const by2 = B[s === 'me' ? 'foe' : 'me']; if (by2 === f.fx[by] && by2.hp > 0 && by2.hp < by2.max) heal(by2, n); }   // 붉은 달: 쓴 몬스터가 나와 있으면 빨아들인 만큼 회복
        drawBars(); checkEnd();
      });
      if (B.over || f.hp <= 0) return;
      if (f.fx.heavenUntil && now >= f.fx.heavenUntil) {
        const sum = f.fx.heavenSum || 0; f.fx.heavenUntil = 0; f.fx.heavenSum = 0;
        if (sum > 0) pureHit(f, s === 'me' ? B.foe : B.me, Math.max(1, Math.round(sum)), 'light');
        if (!B.over && f.hp > 0) attack(f, s === 'me' ? B.foe : B.me, 2, { holy: true });
        if (B.over) return;
      }
      if (f.fx.absUntil && now >= f.fx.absUntil) {   // 전부 내 것 끝: 모은 피해를 한 번에 (2.5배~5배 공격만큼)
        const n = Math.round(Math.min(f.atk * 5, Math.max(f.atk * 2.5, f.fx.absSum || 0))); f.fx.absUntil = 0; f.fx.absSum = 0;
        if (f.skill2) sigFx(f, SIG.absorber, s, 'o'); floatTxt(s, '돌려줄게!', '#ffd54a', true);
        pureHit(f, s === 'me' ? B.foe : B.me, Math.max(1, n), 'elec');
        if (B.over || f.hp <= 0) return;
      }
      if (f.fx.moonUntil && now >= f.fx.moonUntil) {   // 달의 공전 끝: 남은 달이 0.6배씩 날아가요
        const n = f.fx.moon || 0, my = B; f.fx.moonUntil = 0; f.fx.moon = 0;
        for (let i = 0; i < n; i++) setTimeout(() => { if (B === my && !my.over && B[s] === f && f.hp > 0) attack(f, s === 'me' ? B.foe : B.me, 0.6); }, i * 260);
        if (n) floatTxt(s, `🌙 달 ${n}개 발사!`, '#cfe3ff');
      }
      if ((f.fx.poisonUntil || 0) > now && now - (f.fx.poisonTick || 0) >= 1000) {
        f.fx.poisonTick = now; const n = Math.max(1, Math.round(f.fx.poisonBy.atk * TR.poison[2]));
        f.hp = Math.max(0, f.hp - n); floatTxt(s, '-' + n + ' 독', '#b07fe0'); drawBars(); checkEnd();
      }
    });
    if (B.over) return;
    drawLock(now);
    drawWx(now);
    drawSt(now);
    drawTr(now);
    if (now >= B.end && B.live && B.live.watch) { drawTime(); if (!B.live.tEnd) { B.live.tEnd = true; liveBan('시간 끝!'); } return; }   // 구경: 승부는 두 사람이 정해요
    if (now >= B.end) { if (B.live) { liveWait('시간 끝! 결과를 맞춰 보는 중…'); B.live.link.timeUp(); return; } finish(teamR(B, 'me') > teamR(B, 'foe')); return; }
    drawTime();
  }
  // 미로 배틀 도중 내 몬스터를 sg단으로 (7장 최종전). 세기는 부르는 쪽이 정해요
  function growMe(sg) {
    const f = B && B.me, w = f && window.AppArena.wild.fighter(f.m.id, sg); if (!w) return; Object.assign(f, { stage: sg, name: w.name, skill: w.skill, skill2: w.skill2 });
    const box = $('arbMe'), old = box && box.querySelector('.mspr'), sp = M().sprite(f.m, sg, 1.05, 'idle'); if (old) old.replaceWith(sp); const nm = $('arbNm-me'); if (nm) nm.textContent = f.name; buildSkills(); drawBars();
  }
  function checkEnd() {
    if (!B || B.over || (B.raid && !B.boss)) return; if (B.bs && DBS.stay()) return;
    if (B.boss && B.me.hp > 0) return;   // 대장 체력은 공유 문서가 정해요 (boss.js)
    if (B.rvUntil) { if (B.foe.hp <= 0) B.foe.hp = 0; return; }   // 레드 부활 연출 중엔 승부를 미뤄요 (끝나면 다시 봐요)
    if (B.live && B.live.watch && B.me.hp <= 0) B.me.hp = 1;
    if (B.live && B.foe.hp <= 0) B.foe.hp = 1;   // 실시간: 상대가 쓰러졌는지는 상대 화면이 정해요 (소식이 올 때까지 1)
    ['me', 'foe'].forEach((s) => { const f = B[s]; if (f.hp <= 0 && (f.fx.endureUntil || 0) > Date.now()) { f.hp = 1; if (!f.fx.endSaid || Date.now() - f.fx.endSaid > 1500) { f.fx.endSaid = Date.now(); floatTxt(s, '버텼다!', '#e8ecf5', true); } drawBars(); } });   // 비급서 버티기
    ['me', 'foe'].forEach((s) => { if (B[s].hp <= 0 && dmaxOn(B[s])) endDmax(B[s]); });
    // 특성 부활: 한 판에 한 번
    for (const s of ['me', 'foe']) {
      const f = B[s];
      if (f.hp <= 0 && f.tr === 'rebirth' && !f.fx.reborn) {
        if (s === 'me') liveEmit('n');
        f.fx.reborn = true; f.hp = Math.round(f.max * trv(f)); tfx('rebirth', s, 300); f.fx.burnUntil = 0; f.fx.poisonUntil = 0;
        floatTxt(s, '불꽃 속에서 부활!', '#ffb347', true); sfx('hype'); drawBars(); return;
      }
    }
    const fn = nextAlive('foe');
    if (B.foe.hp <= 0 && !B.boss && fn < 0 && B.foe.bot.boss && !B.revived) { redRevive(B.foe); return; }
    if (B.foe.hp <= 0 && !B.boss) { if (fn >= 0) { bsfx('ko', 'foe', null, 0.4); swapIn('foe', fn, '쓰러졌다!'); } else finish(true); }
    else if (B.me.hp <= 0) { const mn = nextAlive('me'); if (mn >= 0) { bsfx('ko', 'me', null, 0.4); swapIn('me', mn, '다음 몬스터!'); } else if (B.boss) BOSS.end('ko'); else if (B.live) { liveWait(''); B.live.link.ko(); } else finish(false); }
  }
  // 팀 체력 비율 (시간이 다 되면 이걸로 승부)
  function teamR(b, side) {
    const t = b[side + 'Team'] || [b[side]];
    return t.reduce((a, f) => a + Math.max(0, f.hp), 0) / Math.max(1, t.reduce((a, f) => a + f.max, 0));
  }
  function nextAlive(side) {
    const t = B[side + 'Team'] || [B[side]], i0 = B[side + 'I'] || 0;
    for (let k = 1; k <= t.length; k++) { const j = (i0 + k) % t.length; if (t[j].hp > 0 && j !== i0) return j; }
    return -1;
  }
  // 몬스터 바꾸기 (쓰러졌을 때 자동, 내 쪽은 얼굴을 눌러서도)
  function swapIn(side, idx, why) {
    const t = B[side + 'Team'], f = t && t[idx]; if (!f || f.hp <= 0) return;
    if (dmaxOn(B[side])) endDmax(B[side]);
    if (side === 'me') liveEmit('s', idx, B.me.hp <= 0 ? 1 : 0);
    B[side + 'I'] = idx; B[side] = f;
    f.fx.firstDone = false; f.fx.regenAt = 0; f.fx.bdAt = 0;
    const tc = $('arbTrt-' + side); if (tc) { tc.textContent = traitOf(f.m).name; tc.classList.toggle('arbar__tr--up', trUp(f)); }
    if (f.tr === 'giant') tfx('giant', side, 120);
    if (f.tr === 'ambush' && Date.now() - (f.fx.ambAt || 0) >= AMBUSH_CD) { f.fx.ambAt = Date.now(); const my = B; setTimeout(() => { if (B === my && !my.over && B[side] === f && f.hp > 0) { const o = side === 'me' ? B.foe : B.me; if (o.hp > 0) { floatTxt(side, '기습!', '#ff7a7a'); tfx('ambush', side); attack(f, o, trv(f));  } } }, 700); }
    const box = $(side === 'me' ? 'arbMe' : 'arbFoe');
    if (box) {
      if (window.AppAtk) window.AppAtk.stop(box);
      const old = box.querySelector('.mspr'), sp = M().sprite(f.m, f.stage, B.raid && side === 'me' ? RAID.party[0] : 1.05, 'idle');
      if (old) old.replaceWith(sp); else box.appendChild(sp);
      box.classList.remove('down', 'pant', 'warn'); box.classList.add('enter');
      setTimeout(() => box.classList.remove('enter'), 60);
    }
    drawTypeIc(side);
    if (box && window.AppAwaken) { if (f.awOn) window.AppAwaken.on(box, f.type, { rm: reduce(), ms: 0 }); else window.AppAwaken.off(box); }
    const gr = $('arbGr-' + side); if (gr) drawGrade(gr, f);
    if (side === 'me') {
      const nm = $('arbNm-me'); if (nm && !watching()) nm.textContent = f.name;
      B.lockUntil = Math.max(B.lockUntil, Date.now() + SWAP_MS); B.lockWhy = why;
      buildSkills();
      if (B.raid) presBeat();   // 친구 화면의 내 몬스터도 바뀌게
    } else {
      B.saidLow = false;
      if (B.live) f.nextAt = Infinity; else if (B.ghost) delayFoe(SWAP_MS); else B.foe.nextAt = Date.now() + SWAP_MS + f.bot.iv * 0.4;
    }
    floatTxt(side, why + ' ' + f.name, '#ffe14a');
    const ace = side === 'foe' && isAce(f);
    if (!ace && !B.raid) { const my = B; setTimeout(() => { if (B === my && !my.over && B[side] === f) monSay(side, f); }, 650); }
    if (!ace) { const my = B; setTimeout(() => { if (B === my && !my.over) bsfx('swap', side); }, 260); }
    drawTeam(); drawBars(); if (side === 'me' && !B.raid) drawDmax();
    if (ace) { const ms = aceMs(f); hold(ms); aceShow(f, ms, () => botDmax()); }
    else if (side === 'foe') botDmax();
  }
  // 체력바 아래 파티 얼굴 (내 쪽은 눌러서 교체)
  function drawTeam() {
    ['me', 'foe'].forEach((side) => {
      const box = $('arbTeam-' + side), t = B && B[side + 'Team']; if (!box) return;
      box.textContent = '';
      if (!t || t.length < 2) { box.hidden = true; return; }
      box.hidden = false;
      t.forEach((f, k) => {
        // 내 쪽: 지금 상대 몬스터에게 상성 좋은(내 공격 ×1.5) 살아 있는 몬스터에 '유리' 표시 — 없으면 아무것도 안 붙어요
        const mine = side === 'me' && !watching(), good = mine && f.hp > 0 && B.foe && B.foe.hp > 0 && mult(f.type, B.foe.type) > 1;
        const b = el(mine ? 'button' : 'span', 'arbar__pm' + (k === B[side + 'I'] ? ' on' : '') + (f.hp <= 0 ? ' out' : '') + (good ? ' good' : ''));
        b.style.setProperty('--tc', TYPES[f.type].c);
        b.appendChild(M().sprite(f.m, f.stage, 0.3, 'idle'));
        if (mine) {
          b.type = 'button'; b.setAttribute('aria-label', f.name + '(으)로 바꾸기');
          b.disabled = f.hp <= 0 || k === B.meI;
          b.addEventListener('click', () => { if (!B || B.over || Date.now() < B.goAt || Date.now() < B.lockUntil || f.hp <= 0 || k === B.meI) return; if ((B.me.fx.rootUntil || 0) > Date.now()) { floatTxt('me', '뿌리를 내려서 못 바꿔요', '#9be08b'); return; } if (dmaxOn(B.me)) { floatTxt('me', '폭주 중엔 못 바꿔요', '#ff8a8a'); return; } sfx('click'); swapIn('me', k, '교체!'); });
        }
        if (good) { const w = el('span', 'arbar__slot'); w.appendChild(b); w.appendChild(el('i', 'arbar__good', '유리')); box.appendChild(w); }
        else box.appendChild(b);
      });
    });
  }

  async function finish(win) {
    if (B.over) return;
    const b = B; stop();
    b.over = true;
    if (b.st) ['me', 'foe'].forEach((k) => Object.values(b.st[k]).forEach((e) => e.remove()));   // 몸에 남은 상태 그림
    if (window.AppTrait) ['arbMe', 'arbFoe'].forEach((id) => { if ($(id)) window.AppTrait.state($(id), { big: $(id).classList.contains('artr-big') }); });   // 특성 불씨·분신도
    const ko = b.me.hp <= 0 || b.foe.hp <= 0, quit = !win && !ko && Date.now() < b.end;
    if (!quit) koFx(b, win, ko);
    const wait = new Promise((r) => setTimeout(r, quit ? 0 : reduce() ? 700 : 1500));
    if (b.wild && win) PALS.win();
    if (b.wild) {   // 미로의 야생 몬스터: 결과 창 없이 미로로 돌아가요 (보상은 dungeon.js)
      await wait; if (B !== b) return;
      if (!quit) bsfx(win ? 'win' : 'over', '', null, 0.7);
      closeWild(); b.wild.onEnd({ win, quit: quit || (!win && !ko), hp: Math.max(0, b.me.hp / b.me.max) });
      return;
    }
    let got = null;
    if (b.ghost) {
      try { got = await postLog(b, win); } catch (e) { console.warn('결투 기록 저장 실패', e); got = { err: '결투 기록을 저장하지 못했어요. 인터넷 연결을 확인해 주세요.' }; }
      if (win && got && !got.err) { got.xp = GHOST_XP; winXp(got.xp); }
    } else if (b.npc >= 0) {
      if (win) { try { got = await claimNpc(b.npc); } catch (e) { got = { err: e.user ? e.message : '보상을 받지 못했어요. 인터넷 연결을 확인해 주세요.' }; } }
      if (win && got && !got.err) winXp(got.xp);
    } else {
      const tb = b.foeTeam[b.foeTeam.length - 1].bot;   // 판 시작 때 맞춘 챔피언 (마지막 = 파트너)
      if (win) { try { got = await claimWin(b.idx + 1, tb); } catch (e) { got = { err: e.user ? e.message : '보상을 받지 못했어요. 인터넷 연결을 확인해 주세요.' }; } }
      // 챔피언을 이기면 파티 모두 경험치 (골드를 받는 판 = 첫 격파·이번 주 진행은 전부, 되풀이는 절반)
      if (win && got && !got.err) { got.xp = got.gold > 0 ? champXp(b.idx + 1, tb.rr) : Math.floor(champXp(b.idx + 1, tb.rr) / 2); winXp(got.xp); }
      if (!quit) { try { b.defSaved = await saveDef(b); } catch (e) { console.warn('방어 기록 저장 실패', e); } }
    }
    await wait;
    if (B !== b) return;   // 그사이 나갔으면 결과는 안 띄워요
    bsfx(win ? 'win' : 'over', '', null, 0.7);
    showResult(b, win, got);
  }

  // ============ 실시간 배틀 (12/28, 친구와 동시에 — 연결·대기실·결과는 arena-live.js) ============
  // 내 화면에서 상대는 '상대가 보낸 소식'(livePlay)으로만 움직여요. 내 몬스터 체력은 내 화면이 정하고, 상대 체력은 상대가 보낸 값(liveApply)에 맞춰요
  // 급소·회피 같은 무작위는 소식 번호로 만든 씨앗을 써서 두 화면이 같은 값이 나와요 (rndOf)
  // eqPow = '맞추고 싸우기' 전투력(모두 3단), lockMax = 상대 기술로 내 판이 묶이는 최대 시간
  const LIVE = { ms: 180000, eqPow: 150, lockMax: 3000 };
  const LIVE_RE = /^([a-z0-9]{1,12}):([1-3]):(\d{1,5}):([0-7]):([a-z0-9]{0,12}):([wfgeld])$/;
  function seeded(str) { let a = hashOf(str); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function rndOf(side) { return (B && B.live && B.live.r[side]) || Math.random; }
  // 내 파티를 글로: 몬스터:단계:전투력:2단 기술 번호:3단 기술 id:각성 속성 (맞추고 싸울 땐 1·2단도 3단 기술까지 써서 늘 다 적어요)
  const recOf = (f) => { const k = skillsOf(myUid(), f.m.id, 3); return `${f.m.id}:${f.stage}:${Math.round(f.pow)}:${Math.max(0, SKILLS[f.type].indexOf(k.skill))}:${k.skill2 ? k.skill2.id : ''}:${AWC[awOf(f.m.id)]}`; };
  const liveRec = () => myTeam().slice(0, 4).map(recOf);
  // 오늘의 무료 몬스터 (12/29 사용자 "매일매일 무료몬스터 로테이션"): 없어도 픽창에서 누구나 쓸 수 있는 8마리. 속성마다 한 마리씩 + 전설 한 마리, 매일 오전 6시에 바뀌고 모두에게 같아요
  function freeToday() {
    const n = Math.floor((Date.now() + 3 * 3600e3) / 864e5), sort = (l) => l.sort((a, b) => hashOf('free#' + a.id) - hashOf('free#' + b.id) || (a.id < b.id ? -1 : 1)), all = M().MONS.filter((m) => m.art);
    const out = Object.keys(TYPES).map((t) => { const l = sort(all.filter((m) => typeOf(m.id) === t)); return l[n % l.length]; }).filter(Boolean), lg = sort(all.filter((m) => m.g === 'l'));
    for (let i = 0; i < lg.length; i++) { const m = lg[(n + i) % lg.length]; if (!out.includes(m)) { out.unshift(m); break; } }
    return out;
  }
  // 픽창에서 고를 수 있는 내 몬스터 모두 (같은 글로). 파티 → 오늘의 무료 → 센 순서. 키우미집·파견 간 몬스터는 빼요
  //   무료 몬스터는 3단에 전투력은 내 파티 평균. 내가 가진 몬스터면 더 센 쪽으로
  function livePool() {
    const A = M(), st = A.parse(G().ownedList()), pt = myTeam(), out = new Set([...pt.map((f) => f.m.id), ...Object.values(st.care).map((c) => c.id), ...Object.keys(st.away)]);
    const rest = Object.keys(st.mons).filter((id) => !out.has(id)).map((id) => { const m = A.monOf(id); return fighterOf({ m, stage: A.stageOf(m, st.mons[id]), xp: st.mons[id] }); });
    const avg = pt.length ? pt.reduce((n, f) => n + f.pow, 0) / pt.length : 100, fr = freeToday(), lend = (m) => ({ m, stage: 3, type: typeOf(m.id), pow: avg });
    const up = (f) => (fr.includes(f.m) && (f.stage < 3 || f.pow < avg) ? lend(f.m) : f), mine = rest.map(up), free = fr.filter((m) => !pt.some((f) => f.m === m)).map((m) => mine.find((f) => f.m === m) || lend(m));
    return pt.map(up).concat(free, mine.filter((f) => !free.includes(f)).sort((a, b) => b.pow - a.pow)).map(recOf);
  }
  // 글 → 몬스터들. 두 화면 모두 양쪽 파티를 이걸로 만들어서 숫자가 똑같아요
  // 픽창에서 고를 수 있는 기술 (12/29): s2 = 2단 [번호, 기술], s3 = 3단 [기술 id, 기술]. 전설은 고유 기술, 비급서를 끼워 둔 몬스터는 그것도
  function liveSkills(m) {
    const t = typeOf(m.id), bk = bookOn(m.id), b = bk && bookSkill(bk, t), s3 = SIG[m.id] ? [SIG[m.id]] : S3.map((i) => SKILLS[t][i]);
    if (b && !s3.some((k) => k.id === b.id)) s3.push(Object.assign({ book: true }, b));
    return { s2: S2.map((i) => [i, SKILLS[t][i]]), s3: s3.map((k) => [k.id, k]) };
  }
  function liveRead(tm, uid, eq, bot) {
    const A = M();
    return (Array.isArray(tm) ? tm : []).slice(0, 4).map((x) => LIVE_RE.exec(String(x))).filter((r) => r && A.monOf(r[1])).map((r) => {
      const m = A.monOf(r[1]), t = typeOf(m.id), st = eq ? 3 : +r[2];
      return { bot, idx: -1, m, stage: st, name: A.nameOf(m, st), type: t, pow: eq ? LIVE.eqPow : Math.max(1, +r[3]), aw: AWT[r[6]] === t ? awDef(m.id) : AWT[r[6]],
        skill: st >= 2 ? SKILLS[t][S2.includes(+r[4]) ? +r[4] : 0] : null, skill2: ghostSkill2(uid, m.id, t, st, r[5]) };
    });
  }
  // o = { id 판 번호, goAt 시작 시각(이 기기 시계), eq, me: { uid, tm }, foe: { uid, tm, u }, link: { emit, ko, timeUp, quit, build, result } }
  function liveStart(o) {
    const bot = { ghost: true, live: true, uid: o.foe.uid, u: o.foe.u, name: nick(o.foe.u), say: {} };
    let meT = liveRead(o.me.tm, o.me.uid, o.eq), foeT = liveRead(o.foe.tm, o.foe.uid, o.eq, bot);
    if (o.eq) { const n = Math.min(meT.length, foeT.length); meT = meT.slice(0, n); foeT = foeT.slice(0, n); }   // 마릿수도 적은 쪽에 맞춰요
    if (!meT.length || !foeT.length) return false;
    closeTutQuiet();
    start(-1, null, null, { id: o.id, goAt: o.goAt, link: o.link, meU: o.me.uid, foeU: o.foe.uid, meT, foeT, n: 0, r: {}, combo: 0, solved: 0 });
    return true;
  }
  // 내가 한 일 보내기: [번호, 종류, 값…] — a 공격(배수×1000, 콤보, 빠르게, 푼 퍼즐) k 기술(1·2) s 교체(자리, 쓰러져서?) d 폭주 z 폭주 끝 r 폭주 기술 w 각성 n 특성 부활
  function liveEmit(t, ...v) {
    if (!B || !B.live || B.over || B.live.watch) return;
    const L = B.live, n = ++L.n;
    if (t === 'a' || t === 'k' || t === 'r') L.r.me = seeded(L.id + L.meU + n);
    L.link.emit([n, t, ...v].join('|'));
  }
  const watching = () => !!(B && B.live && B.live.watch);
  // side 쪽 사람이 한 일 그대로 하기 (배틀에선 늘 상대 'foe', 구경에선 양쪽 다). 돌려주는 글 = 구경 화면의 중계 한 줄
  function livePlay(ev, side = 'foe') {
    if (!B || !B.live || B.over) return '';
    const [n, t, x, y, z, w] = String(ev).split('|'), L = B.live, W = L.watch, f = B[side], o = side === 'foe' ? B.me : B.foe;
    if (t === 'a' || t === 'k' || t === 'r') { L.r[side] = seeded(L.id + (side === 'foe' ? L.foeU : L.meU) + n); if (f.hp <= 0) f.hp = 1; }
    if (t === 'a') {
      const c = +y || 0; if (side === 'foe') { L.combo = c; L.solved = +w || 0; } else { B.combo = c; B.solved = +w || 0; }
      attack(f, o, Math.max(0.1, Math.min(6, +x / 1000 || 1)), { fast: z === '1', combo: c, basic: true }); if (!W) hitMe();
      return `${f.name}의 ${z === '1' ? '빠른 ' : ''}공격!${c > 1 ? ` ${c}콤보` : ''}`;
    }
    if (t === 'k') { if (dmaxOn(f)) endDmax(f); f.gauge = 100; f.fx.sealUntil = 0; const k = +x === 2 ? f.skill2 : f.skill; useSkill(f, +x); return k ? `⚡ ${f.name}의 ${k.name}!` : ''; }
    if (t === 'd') { dynamax(side); return `🔥 ${f.name} 폭주!`; }
    if (t === 'z') endDmax(f);
    else if (t === 'r') { if (dmaxOn(f)) { f.gauge = 100; f.fx.rageN = 0; useRage(f); return `💥 폭주 기술 ${rageOf(f).name}!`; } }
    else if (t === 'w') { awaken(side); return `💎 ${f.name} ${TYPES[f.type].name} 속성으로 각성!`; }
    else if (t === 'n') { tfx('rebirth', side, 300); floatTxt(side, '불꽃 속에서 부활!', '#ffb347', true); return `${f.name} 부활!`; }
    else if (t === 's') {
      const i = +x, g = B[side + 'Team'][i]; if (!g) return '';
      if (y === '1') { f.hp = 0; bsfx('ko', side, null, 0.4); }
      if (i !== B[side + 'I']) { if (g.hp <= 0) g.hp = 1; swapIn(side, i, y === '1' ? '쓰러졌다!' : '교체!'); }
      drawTeam();
      return y === '1' ? `${f.name} 쓰러짐! 다음은 ${g.name}` : `${g.name}(으)로 교체!`;
    }
    return '';
  }
  // 지금 내 상태: 나온 자리:게이지:푼 퍼즐:콤보:체력 천분율들:남은 시간(0.1초):폭주 남은 시간(0.1초):각성한 자리+1:폭주·각성을 썼는지
  // (뒤의 넷은 도중에 들어온 구경꾼이 화면을 맞출 때 써요)
  const liveSnap = () => (B && B.live ? [B.meI, B.me.gauge, B.solved, B.combo, B.meTeam.map((f) => (f.hp <= 0 ? 0 : Math.max(1, Math.round(f.hp / f.max * 1000)))).join(','),
    Math.max(0, Math.round((B.end - Date.now()) / 100)), dmaxOn(B.me) ? Math.max(1, Math.round((B.me.fx.dmaxUntil - Date.now()) / 100)) : 0, B.meTeam.findIndex((f) => f.awOn) + 1, B.dmaxUsed.me ? 1 : 0].join(':') : '');
  function liveApply(s, side = 'foe') {
    if (!B || !B.live || B.over) return;
    const [i, g, sv, c, h] = String(s).split(':'), hs = (h || '').split(',').map(Number), T = B[side + 'Team'];
    if (hs.length !== T.length) return;
    let re = false;
    T.forEach((f, k) => { const v = hs[k] > 0 ? Math.max(1, Math.round(f.max * Math.min(1000, hs[k]) / 1000)) : k === B[side + 'I'] ? 1 : 0; if ((v > 0) !== (f.hp > 0)) re = true; f.hp = v; });
    if (+i !== B[side + 'I'] && T[+i] && T[+i].hp > 0) swapIn(side, +i, '교체!'); else if (re) drawTeam();
    B[side].gauge = Math.max(0, Math.min(100, +g || 0));
    if (side === 'foe') { B.live.solved = +sv || 0; B.live.combo = +c || 0; } else { B.solved = +sv || 0; B.combo = +c || 0; }
    drawBars();
  }
  // ---------- 구경 (12/28 2단계, 사용자 "구경구경 ㄱㄱ") : 왼쪽 = 신청한 사람, 오른쪽 = 받은 사람 ----------
  // o = { id, goAt, eq, a: { uid, tm, u }, b: { uid, tm, u }, mid 도중에 들어왔는지, snaps: { me, foe } 두 사람의 상태 글, end 끝나는 시각, link: { quit, build, result } }
  function liveWatch(o) {
    const bot = (p) => ({ ghost: true, live: true, uid: p.uid, u: p.u, name: nick(p.u), say: {} });
    let meT = liveRead(o.a.tm, o.a.uid, o.eq, bot(o.a)), foeT = liveRead(o.b.tm, o.b.uid, o.eq, bot(o.b));
    if (o.eq) { const n = Math.min(meT.length, foeT.length); meT = meT.slice(0, n); foeT = foeT.slice(0, n); }
    if (!meT.length || !foeT.length) return false;
    closeTutQuiet();
    start(-1, null, null, { id: o.id, goAt: o.goAt, link: o.link, meU: o.a.uid, foeU: o.b.uid, meT, foeT, n: 0, r: {}, combo: 0, solved: 0, watch: true, mid: o.mid, snaps: o.snaps });
    if (o.end) B.end = o.end;
    return true;
  }
  // 도중에 들어온 구경: 상태 글대로 앉히고(화면 만들기 전), 각성·폭주 모습 입히기(만든 뒤)
  function liveSeat(side, s) {
    const [i, g, sv, c, h, , dz, aw, us] = String(s || '').split(':'), hs = (h || '').split(',').map(Number), T = B[side + 'Team'];
    if (hs.length !== T.length || !T[+i]) return;
    const f = T[+i], q = T[+aw - 1]; B[side + 'I'] = +i; B[side] = f;
    if (q && q.aw) { q.base = q.type; q.type = q.aw; q.awOn = true; B.awUsed[side] = true; }
    if (+us) B.dmaxUsed[side] = true;
    if (+dz > 0) { f.fx.dmaxUntil = Date.now() + dz * 100; f.max = Math.round(f.max * DMAX.hp); }
    T.forEach((x, k) => { x.hp = hs[k] > 0 || k === +i ? Math.max(1, Math.round(x.max * Math.min(1000, hs[k]) / 1000)) : 0; });
    f.gauge = Math.max(0, Math.min(100, +g || 0));
    if (side === 'foe') { B.live.solved = +sv || 0; B.live.combo = +c || 0; } else { B.solved = +sv || 0; B.combo = +c || 0; }
  }
  function liveDress() {
    ['me', 'foe'].forEach((s) => {
      const f = B[s], box = $(s === 'me' ? 'arbMe' : 'arbFoe'); if (!box) return;
      if (f.awOn) { drawTypeIc(s); if (window.AppAwaken) window.AppAwaken.on(box, f.type, { rm: reduce(), ms: 0 }); }
      if (dmaxOn(f)) { box.classList.add('dmax'); $('arbStage').classList.add('arb__stage--dmax'); }
    });
  }
  // 남은 시간이 두 사람과 1초 넘게 다르면 맞춰요
  function liveClock(end) { if (B && B.live && !B.over && Math.abs(B.end - end) > 1000) B.end = end; }
  // 상대가 폭주·각성하면 무대 가운데 띠로 알려요
  function liveBan(t) { const st = $('arbStage'); if (!st) return; const old = st.querySelector('.arlv-ban'); if (old) old.remove(); const d = el('div', 'arlv-ban', t); st.appendChild(d); setTimeout(() => d.remove(), 2600); }
  // 내 판은 끝났고 상대 소식을 기다리는 중
  function liveWait(t) { B.goAt = Infinity; B.foe.nextAt = Infinity; drawBars(); if (t) liveBan(t); }
  // 끝: res = w 이김 · l 짐 · d 비김 · x 무효
  async function liveEnd(res, o) {
    if (!B || !B.live || B.over) return;
    const b = B, L = b.live; o = o || {};
    b.over = true; b.endAt = Date.now(); stop();
    if (res === 'w' && o.ko) b.foe.hp = 0; if (L.watch && res === 'l' && o.ko) b.me.hp = 0;
    drawBars(); drawTeam();
    if (b.st) ['me', 'foe'].forEach((k) => Object.values(b.st[k]).forEach((e) => e.remove()));
    if (window.AppTrait) ['arbMe', 'arbFoe'].forEach((id) => { if ($(id)) window.AppTrait.state($(id), { big: $(id).classList.contains('artr-big') }); });
    const quiet = o.quit || res === 'x';
    if (!quiet) koFx(b, res !== 'l', !!o.ko && res !== 'd');
    await new Promise((r) => setTimeout(r, quiet ? 0 : reduce() ? 700 : 1500));
    if (B !== b) return;
    bsfx(res === 'w' ? 'win' : 'over', '', null, 0.7);
    L.link.result($('arBattle'), b, res, o);
  }

  // ============ 배틀 화면 ============
  // 머리 위 작은 체력바 (노란 잔상이 늦게 따라 줄어요)
  function headBar(side) {
    const w = el('div', 'arb__hb'); const tr = el('em'); tr.id = 'arbTr-' + side; const i = el('i'); i.id = 'arbHb-' + side;
    w.appendChild(tr); w.appendChild(i); return w;
  }
  // 3 · 2 · 1 · FIGHT!
  function countdown() {
    const fx = $('arbFx'); if (!fx) return;
    const my = B, step = reduce() ? 500 : 750;
    ['3', '2', '1', 'FIGHT!'].forEach((t, i) => setTimeout(() => {
      if (B !== my || my.over) return;
      const d = el('div', 'arb__cd' + (i === 3 ? ' arb__cd--go' : ''), t); fx.appendChild(d); setTimeout(() => d.remove(), 900);
      if (i === 3) bsfx('gong', '', null, 0.3); else sfx('click');
      if (i === 3) { const a = $('arbMe'), b = $('arbFoe'); if (a) a.classList.remove('enter'); if (b) b.classList.remove('enter'); }
    }, i * step));
  }
  // 콤보 숫자 (판 오른쪽 위)
  function drawCombo() {
    const c = $('arbCombo'); if (!c || !B) return;
    if (B.combo < 2) { c.className = 'arb__combo'; c.textContent = ''; return; }
    c.textContent = `${B.combo} 콤보!`; c.className = 'arb__combo'; void c.offsetWidth; c.className = 'arb__combo on' + (B.combo >= 5 ? ' max' : '');
  }
  // 완성한 목표 타일이 판에서 내 몬스터에게 날아가요 → 그다음에 공격
  function flyTile() {
    return new Promise((done) => {
      const box = $('arbBoard'), me = $('arbMe');
      const t = box && box.querySelector('.arpz__t--goal');
      if (!t || !me || reduce() || !t.animate) { done(); return; }
      const a = t.getBoundingClientRect(), b = me.getBoundingClientRect();
      const f = el('div', 'arpz__fly', t.textContent); f.dataset.v = t.dataset.v;
      Object.assign(f.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
      document.body.appendChild(f);
      const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height * 0.55 - (a.top + a.height / 2);
      const an = f.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 60}px) scale(1.15)`, opacity: 1, offset: 0.55 }, { transform: `translate(${dx}px, ${dy}px) scale(.25)`, opacity: 0.3 }], { duration: 380, easing: 'ease-in' });
      an.onfinish = () => { f.remove(); me.classList.remove('charge'); void me.offsetWidth; me.classList.add('charge'); done(); };
    });
  }
  // 내가 맞았을 때: 판 흔들림 + 화면 가장자리 빨갛게
  function hitMe() {
    if (reduce()) return;
    const bd = $('arbBoard'), v = $('arbVig');
    if (bd) { bd.classList.remove('arpz--hit'); void bd.offsetWidth; bd.classList.add('arpz--hit'); }
    if (v) { v.classList.remove('on'); void v.offsetWidth; v.classList.add('on'); }
  }
  // 끝: K.O.! 또는 TIME UP! + 진 몬스터 쓰러짐
  function koFx(b, win, ko) {
    const fx = $('arbFx'), st = $('arbStage'); if (!fx) return;
    const loser = $(win ? 'arbFoe' : 'arbMe');
    if (loser && ko) { loser.classList.add('down'); loser.classList.remove('rv-aura'); const au = loser.querySelector('.arrv-aura'); if (au) au.remove(); }   // 각성 오라는 쓰러지면 꺼져요
    if (st) st.classList.add('arb__stage--end');
    fx.appendChild(el('div', 'arb__ko' + (ko ? '' : ' arb__ko--time'), ko ? 'K.O.!' : 'TIME UP!'));
    if (ko) bsfx('ko', win ? 'foe' : 'me', null, 0.6); else sfx('bell');
  }
  function buildBattle() {
    const box = $('arBattle'); box.textContent = ''; box.hidden = false;
    try { if (window.AppSound && window.AppSound.preload) window.AppSound.preload(); } catch (e) { /* 소리는 없어도 돼요 */ }
    if (!B.raid) { const pi = new Image(); pi.src = CRACK_IMG; if (window.AppWeather) window.AppWeather.preload(!!B.foe.bot.boss); rageLoad([...new Set((B.meTeam || []).concat(B.foeTeam || []).map((f) => f.type))]); sigLoad((B.meTeam || []).concat(B.foeTeam || [])); }   // 폭주 금 그림 미리
    fxWarm((B.meTeam || [B.me]).concat(B.foeTeam || [B.foe]));
    const bossBg = B.foe.bot.boss;
    box.classList.toggle('arb--boss', !!bossBg);
    box.classList.toggle('arb--raid', !!B.raid); box.classList.toggle('arb--dj', !!B.boss); box.classList.toggle('arb--wild', !!B.wild); if (B.wild) { box.style.setProperty('--wild', `url(${B.wild.bg})`); box.style.setProperty('--wildp', /scene-/.test(B.wild.bg) ? '50% 40%' : '50% 100%'); }
    box.classList.remove('arb--blood', 'arb--quake', 'arb--rvfreeze');
    const head = el('div', 'arb__head');
    head.appendChild(barEl('me')); head.appendChild(el('div', 'arb__vs', 'VS')); head.appendChild(barEl('foe'));
    box.appendChild(head);
    const stage = el('div', 'arb__stage' + (bossBg ? ' arb__stage--summit' : '')); stage.id = 'arbStage';
    const me = el('div', 'arb__mon arb__mon--me enter'); me.id = 'arbMe'; me.appendChild(headBar('me')); me.appendChild(M().sprite(B.me.m, B.me.stage, B.raid ? RAID.party[0] : 1.05, 'idle'));
    const foe = el('div', 'arb__mon arb__mon--foe enter'); foe.id = 'arbFoe'; foe.appendChild(headBar('foe')); foe.appendChild(el('b', 'arb__warn', '❗')); { const sp = M().sprite(B.foe.m, B.foe.stage, B.boss ? BOSS.N.scale : B.raid ? RAID.scale : 1.05, 'idle'); if (B.boss) M().sizeTo(sp, B.foe.m, B.foe.stage, 'raw'); foe.appendChild(sp); }   // 대장은 이미 화면 가득이라 더 안 키워요
    const face = faceEl(B.foe.bot, 'arb__face');
    const bub = el('div', 'arb__say'); bub.id = 'arbSay'; const W = watching(); box.classList.toggle('arb--watch', W);
    if (W) stage.appendChild(faceEl(B.me.bot, 'arb__face arlv-face'));
    if (B.raid) {   // 레이드: 폭주 몬스터는 위 가운데, 아래에 지금 같이 있는 친구 몬스터들이 줄지어 서요 (나는 가운데)
      const party = el('div', 'arb__party'); party.id = 'arbParty';
      me.appendChild(el('span', 'arb__tag arb__tag--me', '나')); party.appendChild(me);
      raidDeco(stage);
      stage.appendChild(face); stage.appendChild(bub); stage.appendChild(foe); stage.appendChild(party);
      if (window.AppRaidCall && !B.boss) stage.appendChild(window.AppRaidCall.button('arb__call'));
    } else { stage.appendChild(face); stage.appendChild(bub); stage.appendChild(me); stage.appendChild(foe); }
    if (B.wild) PALS.build(stage);
    const fx = el('div', 'arb__fx'); fx.id = 'arbFx'; stage.appendChild(fx);
    if (!B.raid && !W && !B.wild) {
      const dm = el('button', 'arb__dmax', '🔥 폭주'); dm.type = 'button'; dm.id = 'arbDmax';
      dm.addEventListener('click', () => { if (!B || B.over || Date.now() < B.goAt) return; if (B.me.hp <= 0) return; dynamax('me'); });
      const aw = el('button', 'arb__aw'); aw.type = 'button'; aw.id = 'arbAw';
      aw.addEventListener('click', () => { if (!B || B.over || Date.now() < B.goAt) return; if (B.me.hp <= 0) return; awaken('me'); });
      const bs = el('div', 'arb__btns'); bs.appendChild(dm); bs.appendChild(aw); stage.appendChild(bs);
    }
    box.appendChild(stage);
    if (B.raid) {
      const full = B.boss ? 222 : 180; if (!B.boss) raidSky(stage, B.foe.type);   // 대장은 커서 무대가 더 높아야 제 크기예요. 하늘도 전용 배경 그대로
      const fit = () => stage.style.setProperty('--sk', Math.min(1, stage.clientHeight / full).toFixed(3));   // 무대가 낮은 폰: 큰 폭주 몬스터가 위로 안 잘리게 같이 작아져요
      fit(); if (window.ResizeObserver) new ResizeObserver(fit).observe(stage);
    }
    if (W) B.live.link.build(stage, box);   // 구경: 판·기술 버튼 자리에 중계와 응원 (arena-live.js)
    if (!W) {
      const goal = el('div', 'arb__goal'); goal.id = 'arbGoal'; box.appendChild(goal);
      const board = el('div', 'arpz'); board.id = 'arbBoard';
      for (let i = 0; i < 16; i++) board.appendChild(el('i', 'arpz__cell'));
      const combo = el('div', 'arb__combo'); combo.id = 'arbCombo'; board.appendChild(combo);
      box.appendChild(board);
      const vig = el('div', 'arb__vig'); vig.id = 'arbVig'; box.appendChild(vig);
      const foot = el('div', 'arb__foot');
      const reset = el('button', 'btn btn--sub arb__reset', '↻ 다시'); reset.type = 'button'; reset.addEventListener('click', () => { if (B && !B.over && B.moves) resetPuzzle(false); });
      const skw = el('div', 'arb__skills'); skw.id = 'arbSkills';
      const quit = el('button', 'btn btn--sub arb__quit', B.raid ? '나가기' : B.wild ? '도망' : '포기'); quit.type = 'button';
      quit.addEventListener('click', () => { if (B && B.live && !B.over && !quit.dataset.sure) { quit.dataset.sure = '1'; quit.textContent = '정말?'; setTimeout(() => { delete quit.dataset.sure; quit.textContent = '포기'; }, 2500); } else if (B && B.live && !B.over) { B.live.link.quit(); liveEnd('l', { quit: true }); } else if (B && B.boss) BOSS.end('quit'); else if (B && B.raid) close(); else if (B && !B.over) finish(false); });
      const swap = el('button', 'btn btn--sub arb__swap', '🔀 바꾸기'); swap.type = 'button'; swap.addEventListener('click', swapPuzzle);
      const pzb = el('div', 'arb__pzbtns'); pzb.appendChild(reset); pzb.appendChild(swap);
      foot.appendChild(pzb); foot.appendChild(skw); foot.appendChild(quit);
      box.appendChild(foot);
      buildSkills();
      bindSwipe(board);
      if (B.boss) BOSS.build(stage);
      if (B.live) B.live.link.build(stage);
    }
    drawTeam(); drawBars(); drawTime(); drawDmax();
    ['me', 'foe'].forEach((x) => { if (B[x].tr === 'giant' && !(B.raid && x === 'foe')) tfx('giant', x, 450); });
    drawTr(Date.now());
    if (!B.raid) { const my = B; setTimeout(() => { if (B === my) monSay('me', B.me); }, Math.max(3300, B.goAt - Date.now() + 200)); }   // 내 몬스터 등장 대사 (상대 인사가 끝난 뒤)
    ['me', 'foe'].forEach((s) => {   // 파티 궁합: 체력 카드 아래 줄에 켜진 채로, 시작할 때 한 번 반짝
      const f = B[s], bar = head.querySelector('.arbar--' + s); if (!f.bd || !f.bd.on.length || !bar) return;
      bar.appendChild(window.AppBond.chips(B[s + 'Team'].map((x) => x.m.id), 'mbond__chips--bar'));
    });
    if (!B.aceFirst) setTimeout(() => say(B && B.foe.bot.say.hi), 350);   // 파트너 등장으로 시작하면 그 대사가 인사예요
    if (B.foeTeam && B.foeTeam.length === 1) { const my = B; setTimeout(() => { if (B === my) botDmax(); }, Math.max(3200, my.goAt - Date.now() + 200)); }
  }
  // 기술 버튼 (3단이면 두 개, 게이지 같이 씀). 몬스터를 바꾸면 다시 만들어요
  function buildSkills() {
    const skw = $('arbSkills'); if (!skw) return;
    skw.textContent = ''; skw.classList.remove('arb__skills--two');
    if (dmaxOn(B.me)) {   // 폭주 중: 폭주 기술 버튼 하나
      const rg = el('button', 'arb__skill arb__skill--rage'); rg.type = 'button'; rg.id = 'arbRage';
      rg.addEventListener('click', () => useRage(B.me)); skw.appendChild(rg);
      drawBars(); return;
    }
    const sk = el('button', 'arb__skill'); sk.type = 'button'; sk.id = 'arbSkill';
    sk.addEventListener('click', () => useSkill(B.me)); skw.appendChild(sk);
    if (B.me.skill2) {
      const sk2 = el('button', 'arb__skill arb__skill--2'); sk2.type = 'button'; sk2.id = 'arbSkill2';
      sk2.addEventListener('click', () => useSkill(B.me, 2)); skw.appendChild(sk2); skw.classList.add('arb__skills--two');
    }
  }
  function drawGrade(n, f) { const g = M().gradeOf(f.m.g); n.className = 'arbar__gr mg-' + g.id; n.textContent = g.name; }   // 체력 카드의 등급 딱지 (몬스터가 바뀌면 같이)
  function barEl(side) {
    const f = B[side], w = el('div', 'arbar arbar--' + side);
    const top = el('div', 'arbar__top');
    const ti = el('img', 'arbar__type'); ti.id = 'arbTy-' + side; ti.src = typeImg(f.type); ti.alt = TYPES[f.type].name; top.appendChild(ti);
    const nm = el('b', '', side === 'foe' || watching() ? f.bot.name : f.name); nm.id = 'arbNm-' + side; top.appendChild(nm);
    if (!(B.raid && side === 'foe')) { const tc = el('span', 'arbar__tr' + (trUp(f) ? ' arbar__tr--up' : ''), traitOf(f.m).name); tc.id = 'arbTrt-' + side; tc.title = traitOf(f.m, f.stage).desc; top.appendChild(tc); }
    w.appendChild(top);
    const hp = el('div', 'arbar__hp'); const tr = el('em'); tr.id = 'arbTr2-' + side; hp.appendChild(tr); const i = el('i'); i.id = 'arbHp-' + side; hp.appendChild(i); w.appendChild(hp);
    const low = el('div', 'arbar__low'), gr = el('span'), sub = el('div', 'arbar__sub'); gr.id = 'arbGr-' + side; drawGrade(gr, f); sub.id = 'arbSub-' + side; low.appendChild(gr); low.appendChild(sub); w.appendChild(low);
    const g = el('div', 'arbar__gauge'); const gi = el('i'); gi.id = 'arbG-' + side; g.appendChild(gi); w.appendChild(g);
    const tm = el('div', 'arbar__team'); tm.id = 'arbTeam-' + side; tm.hidden = true; w.appendChild(tm);
    return w;
  }
  function drawBars() {
    if (!B || !$('arBattle')) return;
    ['me', 'foe'].forEach((s) => {
      const f = B[s], hp = $('arbHp-' + s), g = $('arbG-' + s), sub = $('arbSub-' + s);
      if (!hp) return;
      const r = f.hp / f.max;
      hp.style.width = (r * 100) + '%'; hp.className = r < 0.25 ? 'lo' : r < 0.5 ? 'mid' : '';
      const hb = $('arbHb-' + s), tr = $('arbTr-' + s), tr2 = $('arbTr2-' + s), mon = $(s === 'me' ? 'arbMe' : 'arbFoe');
      if (hb) { hb.style.width = (r * 100) + '%'; hb.className = r < 0.25 ? 'lo' : r < 0.5 ? 'mid' : ''; }
      if (tr) tr.style.width = (r * 100) + '%';
      if (tr2) tr2.style.width = (r * 100) + '%';
      if (mon) mon.classList.toggle('pant', r > 0 && r < 0.3);
      g.style.width = (f.skill || dmaxOn(f) ? f.gauge : 0) + '%'; g.parentNode.classList.toggle('arbar__gauge--rage', dmaxOn(f));
      const fx = [];
      if (f.fx.shield) fx.push('💧방패'); if (f.fx.block) fx.push('⚡막기'); if (f.fx.double) fx.push('🔥×2'); if (f.fx.bless) fx.push('✨×1.5'); if (f.fx.vamp) fx.push('🌑흡혈'); if (f.fx.star) fx.push('🌌별자리');
      const nw = Date.now();
      if ((f.fx.mistUntil || 0) > nw) fx.push('💧안개'); if ((f.fx.heatUntil || 0) > nw) fx.push('🔥폭염'); if ((f.fx.thornUntil || 0) > nw) fx.push('🌵가시'); if ((f.fx.veilUntil || 0) > nw) fx.push('✨장막');
      if (wxFor(f, nw) && window.AppWeather) fx.push(window.AppWeather.LIST[f.type].icon + '+' + Math.round((WX.atk - 1) * 100) + '%');
      if (dmaxOn(f)) fx.push('🔥폭주');
      if (f.awOn) fx.push('💎각성');
      if (f.fx.rage) fx.push('🔥분노'); if (f.fx.decoy) fx.push('🌑분신'); if (f.fx.bubble > 0) fx.push('🫧거품'); if (f.fx.relay) fx.push('⚡×1.5'); if (f.fx.moon > 0 && (f.fx.moonUntil || 0) > nw) fx.push('🌙×' + f.fx.moon); if ((f.fx.pearlUntil || 0) > nw) fx.push('🐉게이지×2');
      [['stepUntil', '⚡회피'], ['flameUntil', '🔥방패'], ['rootUntil', '🌱뿌리'], ['songUntil', '🐋노래'], ['heavenUntil', '✨천국'], ['absUntil', '⬛흡수'], ['eclipseUntil', '🌑일식'], ['stormUntil', '🌪️폭풍'], ['throneUntil', '👑왕좌'], ['sunUntil', '☀️해돋이'],
        ['sealUntil', '🔒봉인'], ['whirlUntil', '🌀'], ['sporeUntil', '🍄포자'], ['fliesUntil', '🪰'], ['moonrUntil', '🌕붉은 달'], ['bloomUntil', '🌺홀림'], ['collarUntil', '⛓️목줄'], ['drunkUntil', '🍶취함'], ['yomiUntil', '💀황천'], ['dreamUntil', '🐙악몽'], ['blazeUntil', '🔥불꽃'], ['poisonUntil', '☠️독']].forEach(([k, t]) => { if ((f.fx[k] || 0) > nw) fx.push(t); });
      sub.textContent = `${nf(f.hp)} / ${nf(f.max)}` + (fx.length ? ' · ' + fx.join(' ') : '');
    });
    [['arbSkill', B.me.skill], ['arbSkill2', B.me.skill2]].forEach(([id, s]) => {
      const sk = $(id); if (!sk) return;
      sk.disabled = !s || B.me.gauge < 100 || B.over;
      const nm = s && s.id === 'duality' ? s.name + (B.me.face ? ' 🌑' : ' ☀️') : s && s.name;   // 양면 기사: 다음에 나올 면
      sk.textContent = s ? (B.me.gauge >= 100 ? `${nm}!` : `${nm} ${B.me.gauge}%`) : '기술은 2단부터';
      sk.style.setProperty('--tc', TYPES[baseT(B.me)].c);
      sk.classList.toggle('on', !!s && B.me.gauge >= 100);
    });
    drawRage();
    if (B.raid) drawRaidInfo();
  }
  function secTxt(ms) { const s = Math.round(ms / 1000), m = Math.floor(s / 60), r = s % 60; return m ? m + '분' + (r ? ' ' + r + '초' : '') : r + '초'; }
  function drawTime() {
    const g = $('arbTime'); if (!g || !B) return;
    if (B.raid) {   // 레이드는 시간 제한이 없어서 그 자리에: 보너스까지 몇 마리 · 이번 몬스터에게서 모은 경험치
      const n = Object.values(B.gain || {}).reduce((s, x) => s + x, 0), nx = $('arbNext'), t = '+' + nf(n);
      if (g.textContent !== t) g.textContent = t;
      if (nx) nx.textContent = B.boss ? '모은 경험치' : `보너스 ${(B.run || 0) % RAID.run}/${RAID.run} · 경험치`;
      return;
    }
    const left = Math.max(0, B.end - Date.now());
    const sec = Math.ceil(left / 1000);
    g.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    g.classList.toggle('lo', sec <= 10 && Date.now() >= B.goAt);
    const st = $('arbStage'); if (st) st.classList.toggle('arb__stage--last', sec <= 10 && Date.now() >= B.goAt);
    const nx = $('arbNext');
    if (nx) { const t = Math.max(0, B.foe.nextAt - Date.now()); if (B.live) { const c = $('arlvCombo'), n = B.live.combo; if (c && c.dataset.n !== String(n)) { c.dataset.n = n; c.hidden = n < 2; c.textContent = `${n}콤보!`; } } nx.textContent = B.live ? '남은 시간' : `다음 공격 ${(t / 1000).toFixed(1)}초`; }
  }
  function drawGoal() {
    const g = $('arbGoal'); if (!g || !B) return;
    g.textContent = '';
    const l = el('span', 'arb__goal-l');
    l.appendChild(document.createTextNode(`퍼즐 ${B.solved + 1} · `));
    l.appendChild(el('b', '', `${B.pz.T} 만들기`));
    l.appendChild(document.createTextNode(` (남은 수 ${Math.max(0, B.pz.limit - B.moves)})`));
    g.appendChild(l);
    const r = el('span', 'arb__goal-r'); const nx = el('small', '', ''); nx.id = 'arbNext'; r.appendChild(nx); const t = el('b', '', ''); t.id = 'arbTime'; r.appendChild(t);
    g.appendChild(r);
    drawTime();
  }
  // 판이 묶인 동안(수 초과·다시·덩굴): 타일을 흑백으로 + 가운데에 이유와 남은 초
  function drawLock(now) {
    const box = $('arbBoard'); if (!box || !B) return;
    const left = B.lockUntil - now, on = left > 0 && !B.over;
    box.classList.toggle('arpz--lock', on);
    let o = box.querySelector('.arpz__lock');
    if (!on) { if (o) o.remove(); return; }
    if (!o) { o = el('div', 'arpz__lock'); o.appendChild(el('small')); o.appendChild(el('b')); box.appendChild(o); }
    o.firstChild.textContent = (B.vined && now < B.vined ? '🌿 ' : '⏳ ') + (B.lockWhy || '잠깐!');
    o.lastChild.textContent = Math.ceil(left / 1000);
  }
  const pos = (i) => `translate(calc(${i % 4} * (100% + var(--gap))), calc(${Math.floor(i / 4)} * (100% + var(--gap))))`;
  function drawBoard(fresh, gone) {
    const box = $('arbBoard'); if (!box) return;
    if (fresh) { box.querySelectorAll('.arpz__t').forEach((e) => e.remove()); if (B.hx) hxBoard(false); if (B.bs) DBS.fresh(); }
    const live = new Set(), hk = B.hx && Date.now() < B.hx.until ? B.hx.k : '';
    B.board.forEach((t, i) => {
      if (!t) return;
      live.add(String(t.id));
      let e = box.querySelector(`.arpz__t[data-id="${t.id}"]`);
      if (!e) { e = el('div', 'arpz__t arpz__t--new'); e.dataset.id = t.id; box.appendChild(e); }
      e.textContent = t.rock ? '' : t.v; e.dataset.v = Math.min(t.v, 4096);
      e.style.transform = pos(i);
      e.classList.toggle('arpz__t--goal', t.v === B.pz.T);
      // 비기 표시: 돌·먹물·수정·조명 밖
      e.classList.toggle('arpz__t--rock', !!t.rock);
      e.classList.toggle('arpz__t--spore', !!B.bs && DBS.spore(t));
      e.classList.toggle('arpz__t--ink', hk === 'ink' && B.hx.ids.has(t.id));
      e.classList.toggle('arpz__t--crys', hk === 'crystal' && B.hx.ids.has(t.id));
      e.classList.toggle('arpz__t--dark', hk === 'spot' && ![5, 6, 9, 10].includes(i));
      if (t.merged) { e.classList.remove('arpz__t--pop'); void e.offsetWidth; e.classList.add('arpz__t--pop'); }
    });
    (gone || []).forEach((g) => { const e = box.querySelector(`.arpz__t[data-id="${g.t.id}"]`); if (e) { if (g.to >= 0) e.style.transform = pos(g.to); e.classList.add('arpz__t--gone'); live.add(String(g.t.id)); setTimeout(() => e.remove(), 130); } });
    box.querySelectorAll('.arpz__t').forEach((e) => { if (!live.has(e.dataset.id)) e.remove(); });
  }
  function bindSwipe(box) {
    let sx = 0, sy = 0, on = false;
    box.addEventListener('pointerdown', (e) => { on = true; sx = e.clientX; sy = e.clientY; try { box.setPointerCapture(e.pointerId); } catch (x) { /* 무시 */ } });
    box.addEventListener('pointerup', (e) => {
      if (!on) return; on = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      onMove(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 0 : 1) : (dy < 0 ? 2 : 3));
    });
    box.addEventListener('pointercancel', () => { on = false; });
  }
  document.addEventListener('keydown', (e) => {
    if (!B || B.over || $('arBattle').hidden) return;
    const d = { ArrowLeft: 0, ArrowRight: 1, ArrowUp: 2, ArrowDown: 3, a: 0, d: 1, w: 2, s: 3 }[e.key];
    if (d != null) { e.preventDefault(); onMove(d); }
    else if (e.key === ' ') { e.preventDefault(); useSkill(B.me); }
    else if (e.key === 'Enter') { e.preventDefault(); useSkill(B.me, B.me.skill2 ? 2 : 1); }
  });
  document.addEventListener('touchmove', (e) => { if (document.documentElement.classList.contains('arena-lock') && e.cancelable) e.preventDefault(); }, { passive: false });

  // 때리는 연출: 공격하는 쪽이 앞으로 → 타입 아이콘이 날아가고 → 맞는 쪽에 타입별 터짐(불티·물보라·잎·번개 번쩍·빛줄기·어둠 연기·무지개 별) + 숫자
  // strong(상성 유리·빠르게·2배)이면 무대가 흔들려요. 동작 줄이기면 날아가기·조각 없이 아이콘만 잠깐
  const PART = { fire: ['#ffd25a', '#ff7a2a', '#e8401e'], water: ['#bfe8ff', '#5ab4ff', '#2f7fd6'], grass: ['#b8f07a', '#5fc24a', '#2f8a2a'],
    elec: ['#fffbd0', '#ffe14a', '#f2b51c'], light: ['#fffef0', '#fff2a8', '#ffd86a'], dark: ['#c9a6ff', '#7a52b8', '#2a1440'],
    cosmic: ['#ff7ad9', '#7ad9ff', '#ffe27a', '#9bff8a', '#c08aff'] };
  function anim(from, to, t, dmg, tag, strong, mv, tv) {
    const a = $(from === 'me' ? 'arbMe' : 'arbFoe'), b = $(to === 'me' ? 'arbMe' : 'arbFoe'), fx = $('arbFx'), stage = fx && fx.parentNode;
    if (!a || !b || !fx) return 0;
    const rm = reduce();
    let own = null;   // 몬스터마다 다른 기본 공격 (12/23, arena-atk.js)
    if (mv && mv.m && window.AppAtk) { try { atkLoad([mv]); own = window.AppAtk.play({ id: mv.m.id, a, b, fx, from, rm, sa: mv.stage, sb: (B && B[to] || {}).stage, tint: (n) => fxTint(n, (TYPES[t] || TYPES.cosmic).c) }); } catch (e) { console.warn('공격 연출 실패', e); } }
    if (!own && !rm) {
      a.classList.remove('hit-go'); void a.offsetWidth; a.classList.add('hit-go');
      const shot = el('img', 'arb__shot arb__shot--' + from); shot.src = typeImg(t); shot.alt = ''; fx.appendChild(shot); setTimeout(() => shot.remove(), 420);
    }
    const hit = rm ? 0 : own ? own.hit : 330;
    setTimeout(() => {
      if (!rm) { b.classList.remove('hit-ow'); void b.offsetWidth; b.classList.add('hit-ow'); }
      stPing(to);
      if (dmg) burst(to, t, strong, rm, !!own || fx.classList.contains('fx-skill'));   // 기술 그림이 나오는 동안에도 아이콘은 작게
      // 강한 공격: 화면이 아주 잠깐 멈칫(히트스톱) 했다가 흔들려요 — 소리와 같은 순간
      if (strong && !rm && stage) { stage.classList.remove('shake'); stage.classList.add('hitstop'); setTimeout(() => { stage.classList.remove('hitstop'); void stage.offsetWidth; stage.classList.add('shake'); }, 70); }
      floatTxt(to, dmg ? '-' + dmg : tag, dmg ? (strong ? '#ff9a3a' : '#fff36b') : '#9fe6ff', true);
      if (dmg && tag) floatTxt(to, tag, '#ffcf4a');
      const crit = /급소|굉장|대박|역전/.test(tag || '');
      if (!dmg) bsfx('click', to); else if (crit) bsfx('crit', to, null, 0.55); else bsfx(strong ? 'hitHeavy' : 'hit', to, null, strong ? 0.4 : 0);
    }, hit);
    (tv || []).forEach(([id, side, at, ex]) => tfx(id, side, at ? hit : 0, Object.assign({ hit }, ex)));
    return hit;
  }
  // 이번 배틀 몬스터들의 공격 그림 미리 불러오기
  function atkLoad(list) {
    if (!window.AppAtk) return;
    window.AppAtk.arts((list || []).filter((f) => f && f.m).map((f) => f.m.id)).forEach((n) => { if (FX_IMG[n]) return; const im = new Image(); im.src = 'images/arena/fx/' + n + '.webp?v=1'; FX_IMG[n] = im; });
  }
  function burst(side, t, strong, rm, own) {   // own = 전용 공격 그림이 있으니 타입 아이콘은 작게 위로
    const fx = $('arbFx'); if (!fx) return;
    const box = el('div', `arx arx--${t} arx--${side}` + (strong ? ' arx--big' : '') + (own ? ' arx--own' : ''));
    const ic = el('img', 'arx__ic'); ic.src = typeImg(t); ic.alt = ''; box.appendChild(ic);
    if (!rm) {
      const cols = PART[t], n = strong ? 16 : 10;
      for (let i = 0; i < n; i++) {
        const p = el('i', 'arx__p');
        const ang = (i / n) * Math.PI * 2 + Math.random() * 0.5, dist = 30 + Math.random() * (strong ? 46 : 30);
        p.style.setProperty('--x', Math.round(Math.cos(ang) * dist) + 'px'); p.style.setProperty('--y', Math.round(Math.sin(ang) * dist * 0.8 - (t === 'fire' ? 18 : 0)) + 'px');
        p.style.setProperty('--r', Math.round(Math.random() * 360) + 'deg'); p.style.setProperty('--d', (380 + Math.random() * 320) + 'ms');
        p.style.background = cols[i % cols.length];
        box.appendChild(p);
      }
      box.appendChild(el('i', 'arx__ring'));
    }
    fx.appendChild(box); setTimeout(() => box.remove(), 900);
    if (!rm && (t === 'elec' || t === 'light' || t === 'dark' || strong)) {
      const fl = el('div', 'arx__flash arx__flash--' + t); fx.appendChild(fl); setTimeout(() => fl.remove(), 450);
    }
  }
  // ============ 기술 이펙트 (12/19) ============
  // 공용 그림 12장(images/arena/fx/<이름>.webp, 128×128 칸 8장, 흰·회색) 에 타입 색을 입혀(캔버스, 한 번 만들고 기억) 기술마다 1~3개를 나눠 써요
  // 원본 GPT 그림 6장(한 장에 2개)은 프로젝트 파일 monster/arena/fx/original. 그림을 바꾸면 같은 이름 webp 만 바꾸면 모든 기술에 반영
  // FX_A: 그림마다 [한 칸 ms, 자리] — ground = 발밑에 붙여요, mid = 몸 가운데, head = 머리 위, fly = 시전자에서 상대에게 날아가요
  const FX_A = { slash: [55, 'mid'], orb: [50, 'fly'], multi: [60, 'mid'], drop: [65, 'ground'], boom: [70, 'mid'], wave: [70, 'ground'],
    heal: [85, 'ground'], dome: [80, 'ground'], aura: [85, 'ground'], dot: [110, 'head'], bind: [75, 'mid'], drain: [75, 'mid'] };
  // 기술마다 [그림, 누구 쪽(s = 쓴 쪽, o = 상대), 몇 ms 뒤(없으면 0, 상대 쪽은 공격이 닿는 330ms 쯤)]
  const FX_OF = {
    heal: [['heal', 's']], splash: [['wave', 'o', 200], ['dome', 's', 350]], tide: [['wave', 'o', 120]], mist: [['dome', 's'], ['heal', 's', 250]],
    cannon: [['orb', 'o']], bubble: [['dome', 's'], ['heal', 's', 300]], whirl: [['wave', 'o', 120], ['dot', 'o', 600]], spring: [['heal', 's']],
    double: [['aura', 's']], burn: [['boom', 'o', 200], ['dot', 'o', 500]], heat: [['aura', 's'], ['slash', 'o', 260]], blast: [['boom', 'o', 220]],
    ember: [['orb', 'o'], ['dot', 'o', 450]], rage: [['aura', 's']], erupt: [['drop', 'o', 100], ['boom', 'o', 300], ['dot', 'o', 800]], flamesh: [['dome', 's'], ['aura', 's', 200]],
    vine: [['bind', 'o', 250]], photo: [['heal', 's']], pollen: [['heal', 's']], thorn: [['bind', 's'], ['slash', 'o', 260]],
    seed: [['orb', 'o'], ['boom', 'o', 3000]], root: [['heal', 's'], ['bind', 's', 150]], grove: [['heal', 's']], spore: [['dot', 'o', 250], ['bind', 'o', 250]],
    shock: [['multi', 'o', 220], ['dome', 's', 200]], haste: [['aura', 's']], chain: [['multi', 'o', 200], ['multi', 'o', 460], ['multi', 'o', 720]], charge: [['aura', 's']],
    static: [['multi', 'o', 220], ['drain', 's', 400]], step: [['aura', 's'], ['slash', 'o', 260]], bolt: [['drop', 'o', 1750]], relay: [['aura', 's', 300]],
    holy: [['orb', 'o']], bless: [['heal', 's'], ['aura', 's', 300]], purify: [['heal', 's']], veil: [['dome', 's'], ['heal', 's', 300]],
    flash: [['orb', 'o'], ['bind', 'o', 450]], hope: [['heal', 's']], judge: [['drop', 'o', 80], ['slash', 'o', 280]], revive: [['drop', 's'], ['heal', 's', 400]],
    curse: [['bind', 'o', 220]], vamp: [['slash', 'o', 260], ['drain', 's', 500]], shadow: [['slash', 'o', 260]], fear: [['drain', 's', 100]],
    night: [['bind', 'o', 200], ['drain', 's', 450]], decoy: [['aura', 's']], soul: [['boom', 'o', 250]], seal: [['bind', 'o', 220]],
    star: [['aura', 's']], hole: [['orb', 'o'], ['drain', 's', 450]], meteor: [['drop', 'o', 0], ['multi', 'o', 260], ['multi', 'o', 600]],
    warp: [['bind', 'o', 150], ['aura', 's']], grav: [['drop', 'o', 80], ['bind', 'o', 360]], comet: [['orb', 'o']], nova: [['drop', 'o', 50], ['boom', 'o', 280]],
    portal: [['aura', 's', 300]],
    // 전설 (크게 + 금빛 + 무대 잠깐 어둡게)
    song: [['heal', 's'], ['dome', 's', 350]], sunburst: [['drop', 'o', 40], ['boom', 'o', 290], ['dot', 'o', 800]], gattai: [['multi', 'o', 200], ['multi', 'o', 500], ['multi', 'o', 800], ['multi', 'o', 1100]],
    genesis: [['drop', 's'], ['heal', 's', 400]], flies: [['multi', 'o', 220], ['dot', 'o', 500]], heaven: [['drop', 's'], ['dome', 's', 300]],
    breath: [['orb', 'o'], ['boom', 'o', 330]], eight: [['multi', 'o', 150], ['multi', 'o', 450], ['multi', 'o', 750], ['multi', 'o', 1050]],
    eclipse: [['slash', 'o', 260], ['bind', 'o', 500], ['aura', 's', 200]], storm: [['aura', 's'], ['wave', 'o', 200]], pearl: [['heal', 's'], ['orb', 's', 0], ['aura', 's', 400]],
    wish: [['aura', 's', 120], ['aura', 's', 640], ['aura', 's', 1160]], gallop: [['aura', 's'], ['drop', 'o', 420], ['boom', 'o', 650], ['dot', 'o', 1100]], throne: [['dome', 's'], ['drain', 's', 400], ['slash', 'o', 260]],
    orbit: [['orb', 's'], ['dome', 's', 300]], tsunami: [['slash', 'o', 60], ['slash', 'o', 360], ['slash', 'o', 660], ['wave', 'o', 700]], reboot: [['bind', 'o', 200], ['multi', 'o', 260]],
    halo: [['wave', 'o', 100], ['bind', 'o', 400], ['aura', 's', 300], ['heal', 's', 600]], duality: [['drop', 'o', 60], ['slash', 'o', 300], ['drain', 's', 500]], chrono: [['bind', 'o', 150], ['heal', 's', 200], ['aura', 's', 450]],
    bloodmoon: [['slash', 'o', 100], ['boom', 'o', 350], ['drain', 's', 600]], swordspirit: [['slash', 'o', 60], ['slash', 'o', 360], ['multi', 'o', 660]],
    absorb: [['drain', 's'], ['dome', 's', 300]], thunderrun: [['drop', 'o', 60], ['drop', 'o', 360], ['boom', 'o', 660]], mountainlord: [['heal', 's'], ['slash', 'o', 260], ['boom', 'o', 450]], haetae: [['dome', 's'], ['orb', 'o', 200], ['boom', 'o', 500]],
    redbloom: [['bind', 'o'], ['aura', 'o', 300], ['boom', 'o', 600]], rainbow: [['multi', 'o', 60], ['slash', 'o', 400], ['wave', 'o', 900], ['boom', 'o', 1000]],
    collar: [['bind', 'o'], ['slash', 'o', 300], ['drain', 's', 550]],
    eightjars: [['wave', 'o'], ['slash', 'o', 300], ['slash', 'o', 600]], iwato: [['drop', 'o', 60], ['boom', 'o', 350], ['aura', 's', 500]], yomi: [['bind', 'o'], ['drain', 'o', 300], ['boom', 'o', 600]], rlyeh: [['wave', 'o'], ['bind', 'o', 300], ['boom', 'o', 600]],
    // 비급서 무속성 (은색)
    nfocus: [['aura', 's']], nendure: [['dome', 's']], npass: [['drain', 's'], ['bind', 'o', 320]], nmimic: [['aura', 's']], nhelp: [['orb', 'o']], ncoin: [['drop', 'o', 60], ['boom', 'o', 300]]
  };
  const NEU_C = '#dfe4ee';
  const skCol = (f, sk) => (sk.sig ? '#ffd54a' : sk.neu ? NEU_C : (TYPES[sk.far || baseT(f)] || TYPES.cosmic).c);
  const FX_IMG = {}, FX_TINT = {};
  function fxLoad() {
    Object.keys(FX_A).forEach((n) => { if (FX_IMG[n]) return; const im = new Image(); im.src = 'images/arena/fx/' + n + '.webp?v=1'; FX_IMG[n] = im; });
  }
  // 회색 그림에 색 입히기: 중간 회색 → 타입 색, 흰색 → 흰색, 어두운 곳 → 짙은 타입 색 (오버레이)
  function fxTint(n, hex) {
    const key = n + hex; if (FX_TINT[key]) return FX_TINT[key];
    const im = FX_IMG[n]; if (!im || !im.complete || !im.naturalWidth) return null;
    try {
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
      const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
      const ov = (cc, L) => (L < 0.5 ? cc * 2 * L : cc + (1 - cc) * (2 * L - 1)) * 255;
      for (let i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; const L = p[i] / 255; p[i] = ov(r, L); p[i + 1] = ov(g, L); p[i + 2] = ov(b, L); }
      x.putImageData(d, 0, 0);
      return (FX_TINT[key] = c.toDataURL());
    } catch (e) { return null; }
  }
  // 한 번 재생: side = 그림이 나올 쪽('me'|'foe'), from = 쓴 쪽, hex = 색, sig = 전설
  function fxPlay(n, side, from, hex, sig, tries) {
    const fx = $('arbFx'), url = fxTint(n, hex), my = B; if (!fx) return;
    if (!url) { if ((tries || 0) < 6) setTimeout(() => { if (B === my && !my.over) fxPlay(n, side, from, hex, sig, (tries || 0) + 1); }, 80); return; }   // 그림이 아직 안 왔으면 0.5초까지 기다려요 (예전엔 그냥 안 나왔음)
    const [ms, at] = FX_A[n], rm = reduce();
    const e = el('div', `arfx arfx--${at} arfx--${side}` + (sig ? ' arfx--sig' : '') + (from === 'foe' ? ' arfx--flip' : ''));
    e.style.backgroundImage = `url(${url})`; e.style.setProperty('--fd', (ms * 8) + 'ms');
    if (at === 'fly') { e.classList.add('arfx--from-' + from); if (side === from) e.classList.add('arfx--stay'); }
    fx.appendChild(e); setTimeout(() => e.remove(), rm ? 700 : ms * 8 + 120);
  }
  // 전설 고유 기술 전용 그림 (12/22, 사용자 GPT 그림 21장 — 원본 프로젝트 파일 monster/arena/fx/legend-original, 프롬프트 legend-prompts.md)
  // images/arena/sig/<기술 id>.webp = 가로 16칸(160px). 양면 전환은 빛 duality-l·어둠 duality-d. 그림이 없으면 공용 그림(FX_OF)
  // SIG_AT: 그림이 나올 쪽 (s = 쓴 쪽, o = 상대). 그림을 바꾸면 SIG_V 올리기
  const SIG_V = 1, SIG_MS = 1250, SIG_ART = {};
  const SIG_AT = { song: 's', sunburst: 'o', gattai: 'o', genesis: 's', flies: 'o', heaven: 's', breath: 'o', eight: 'o', eclipse: 'o', storm: 's',
    pearl: 's', wish: 's', gallop: 'o', throne: 's', orbit: 's', tsunami: 'o', reboot: 'o', halo: 'o', duality: 'o', chrono: 's', bloodmoon: 'o', swordspirit: 'o',
    absorb: 's', thunderrun: 'o', mountainlord: 'o', haetae: 's', redbloom: 'o', rainbow: 'o', collar: 'o', eightjars: 'o', iwato: 'o', yomi: 'o', rlyeh: 'o' };
  const sigArt = (sk, f) => (sk.id === 'duality' ? (f && f.face ? 'duality-d' : 'duality-l') : sk.id);
  function sigLoad(list) {
    (list || []).forEach((f) => {
      const sk = f && f.skill2; if (!sk || !sk.sig || !SIG_AT[sk.id]) return;
      (sk.id === 'duality' ? ['duality-l', 'duality-d'] : [sk.id]).forEach((n) => { if (SIG_ART[n]) return; const im = new Image(); im.onerror = () => { im.bad = true; }; im.src = 'images/arena/sig/' + n + '.webp?v=' + SIG_V; SIG_ART[n] = im; });
    });
  }
  function sigFx(f, sk, side, to) {   // to = 그림이 나올 쪽을 따로 정할 때 (전부 내 것: 모을 때는 나, 돌려줄 때는 상대)
    const fx = $('arbFx'), n = sigArt(sk, f), im = SIG_ART[n];
    if (!fx || !im || !im.complete || !im.naturalWidth || im.bad) return false;
    const rm = reduce(), who = to || SIG_AT[sk.id], at = who === 's' ? side : (side === 'me' ? 'foe' : 'me');
    const e = el('div', 'arsgfx arfx--' + at + (rm ? ' arsgfx--rm' : '') + (side === 'foe' ? ' arfx--flip' : '') + (who === 's' ? ' arsgfx--self' : ''));
    e.style.backgroundImage = `url(${im.src})`; e.style.setProperty('--fd', SIG_MS + 'ms');
    fx.appendChild(e); setTimeout(() => e.remove(), (rm ? 900 : SIG_MS) + 150);
    return true;
  }
  // 색 입히기는 첫 번에 오래 걸려서(폰에서 0.1~0.3초) 이펙트 앞부분이 안 보였어요 → 배틀 시작 신호 동안 이번에 쓸 그림을 조금씩 미리 만들어요 (12/23)
  function fxWarm(list) {
    const my = B, jobs = new Map(), add = (n, hex) => jobs.set(n + hex, [n, hex]);
    fxLoad(); atkLoad(list);
    (list || []).forEach((f) => {
      const c = (TYPES[f.type] || TYPES.cosmic).c;
      [f.skill, f.skill2].forEach((sk) => { if (sk) (FX_OF[sk.id] || []).forEach(([n]) => { add(n, skCol(f, sk)); if (sk.sig) add(n, c); }); });
      if (f.m && window.AppAtk) window.AppAtk.arts([f.m.id]).forEach((n) => (f.type === 'cosmic' ? SIX.map((t) => TYPES[t].c) : [c]).forEach((h) => add(n, h)));
    });
    if (window.AppTrait) (list || []).forEach((f) => window.AppTrait.arts(f.tr).forEach(([n, c]) => add(n, c)));   // 특성 그림도
    const q = [...jobs.values()]; let miss = 0;
    const step = () => {
      if (B !== my || my.over || !q.length) return;
      const [n, hex] = q[0], had = FX_TINT[n + hex], url = fxTint(n, hex);
      if (url) { q.shift(); if (!had) { const im = new Image(); im.src = url; if (im.decode) im.decode().catch(() => {}); (my.warm = my.warm || []).push(im); } }
      else if (++miss > 40) return; else q.push(q.shift());   // 아직 안 온 그림은 뒤로
      setTimeout(step, had ? 0 : 50);
    };
    setTimeout(step, 200);
  }
  function skillFx(f, sk) {
    const list = FX_OF[sk.id]; if (!list || !B) return;
    // 기술이 주인공: 막 나오던 기본 공격 그림은 흐려지고, 0.9초 동안 나오는 기본 공격 그림도 뒤에서 옅게 (arena.css .fx-skill)
    { const box = $('arbFx'), now = B; if (box) { box.classList.add('fx-skill'); clearTimeout(now.skT); now.skT = setTimeout(() => box.classList.remove('fx-skill'), 900); } }
    const side = f === B.me ? 'me' : 'foe', other = side === 'me' ? 'foe' : 'me', my = B;
    const hex = skCol(f, sk);
    fxLoad();
    if (sk.sig && !reduce()) { const fx = $('arbFx'); if (fx) { const d = el('div', 'arfx-dim'); fx.appendChild(d); setTimeout(() => d.remove(), 900); } }
    if (sk.sig) { sigLoad([f]); if (sigFx(f, sk, side)) return; }   // 전설: 전용 그림이 있으면 그것만
    list.forEach(([n, who, at]) => {
      const go = () => { if (B === my && !my.over) fxPlay(n, who === 's' ? side : other, side, sk.sig && n !== 'heal' && n !== 'dome' ? (TYPES[baseT(f)] || TYPES.cosmic).c : hex, !!sk.sig); };
      if (at) setTimeout(go, at); else go();
    });
  }

  // ============ 몸에 남는 상태 표시 (12/19) ============
  // 효과가 걸린 동안 몬스터에 그림이 붙어 있어요: 묶기(봉인·저주·덩굴) > 지속 피해(머리 위) > 방패 돔 > 힘 오라 순서로 한 몬스터에 최대 2개
  // 남은 시간 3초 아래면 깜빡, 방패가 사라지면 깨지듯 퍼지며 없어짐. loop(0.1초)에서 바뀐 것만 고쳐요
  const ST_END = 3000;
  function stOf(f, side, now) {
    const fx = f.fx, out = [], T = (k) => fx[k] || 0;
    const pick = (list) => { let best = null; list.forEach(([on, until, c]) => { if (on && (!best || until > best.until)) best = { until, c }; }); return best; };
    const bind = pick([[T('sealUntil') > now, T('sealUntil'), TYPES.dark.c], [T('curseUntil') > now, T('curseUntil'), '#9a5ad0'], [side === 'me' && B.vined > now, B.vined, TYPES.grass.c]]);
    if (bind) out.push(Object.assign({ n: 'bind' }, bind));
    const dot = pick([[T('burnUntil') > now, T('burnUntil'), TYPES.fire.c], [T('blazeUntil') > now, T('blazeUntil'), '#ff8a3a'], [T('poisonUntil') > now, T('poisonUntil'), '#b07fe0'],
      [T('sporeUntil') > now, T('sporeUntil'), '#b07fe0'], [T('fliesUntil') > now, T('fliesUntil'), '#a8a860'], [T('whirlUntil') > now, T('whirlUntil'), TYPES.water.c], [T('moonrUntil') > now, T('moonrUntil'), '#ff5a7a'], [T('bloomUntil') > now, T('bloomUntil'), '#ff3a4a'], [T('collarUntil') > now, T('collarUntil'), '#c9a24a'], [T('drunkUntil') > now, T('drunkUntil'), '#6fd8e0'], [T('yomiUntil') > now, T('yomiUntil'), '#5fe0b0'], [T('dreamUntil') > now, T('dreamUntil'), '#8fbf6a']]);
    if (dot) out.push(Object.assign({ n: 'dot' }, dot));
    const INF = now + 1e9;   // 횟수형(다음 공격 막기 등)은 끝나는 시각이 없어요
    const dome = pick([[T('heavenUntil') > now, T('heavenUntil'), '#ffd54a'], [T('absUntil') > now, T('absUntil'), '#ffb52a'], [T('endureUntil') > now, T('endureUntil'), NEU_C], [T('veilUntil') > now, T('veilUntil'), TYPES.light.c], [T('throneUntil') > now, T('throneUntil'), TYPES.dark.c],
      [T('songUntil') > now, T('songUntil'), TYPES.cosmic.c], [T('mistUntil') > now, T('mistUntil'), TYPES.water.c], [T('flameUntil') > now, T('flameUntil'), TYPES.fire.c],
      [T('thornUntil') > now, T('thornUntil'), TYPES.grass.c], [!!fx.shield, INF, TYPES.water.c], [fx.bubble > 0, INF, '#8fd0ff'], [fx.moon > 0 && T('moonUntil') > now, T('moonUntil'), '#cfe3ff'], [!!fx.block, INF, TYPES.elec.c], [!!fx.decoy, INF, TYPES.dark.c]]);
    if (dome) out.push(Object.assign({ n: 'dome' }, dome));
    const aura = pick([[T('sunUntil') > now, T('sunUntil'), '#ff9a3a'], [T('eclipseUntil') > now, T('eclipseUntil'), TYPES.dark.c], [T('stormUntil') > now, T('stormUntil'), TYPES.cosmic.c], [T('heatUntil') > now, T('heatUntil'), TYPES.fire.c],
      [T('stepUntil') > now, T('stepUntil'), TYPES.elec.c], [T('pearlUntil') > now, T('pearlUntil'), TYPES.water.c], [T('photoUntil') > now, T('photoUntil'), TYPES.grass.c], [T('rootUntil') > now, T('rootUntil'), TYPES.grass.c],
      [!!fx.rage, INF, '#ff5a3a'], [!!fx.double, INF, TYPES.fire.c], [!!fx.bless, INF, TYPES.light.c], [!!fx.star, INF, TYPES.cosmic.c], [!!fx.relay, INF, TYPES.elec.c]]);
    if (aura) out.push(Object.assign({ n: 'aura' }, aura));
    return out.slice(0, 2);
  }
  function drawSt(now) {
    const fx = $('arbFx'); if (!fx || !B) return;
    if (!B.st) B.st = { me: {}, foe: {} };
    fxLoad();
    ['me', 'foe'].forEach((side) => {
      const f = B[side], have = B.st[side], want = f && f.hp > 0 && !B.over ? stOf(f, side, now) : [], keep = {};
      want.forEach((w) => {
        keep[w.n] = 1;
        let e = have[w.n];
        if (e && e.dataset.c !== w.c) { e.remove(); e = null; }
        if (!e) {
          const url = fxTint(w.n, w.c); if (!url) return;
          e = el('div', `arst arst--${w.n} arfx--${side} arfx--${FX_A[w.n][1]}`); e.style.backgroundImage = `url(${url})`; e.dataset.c = w.c;
          fx.appendChild(e); have[w.n] = e;
        }
        e.classList.toggle('arst--end', w.until - now < ST_END);
      });
      Object.keys(have).forEach((n) => {
        if (keep[n]) return;
        const e = have[n]; delete have[n];
        e.classList.add('arst--gone'); setTimeout(() => e.remove(), 400);
      });
    });
  }
  // 방패가 있는 쪽이 맞으면 돔이 번쩍
  function stPing(side) { const e = B && B.st && B.st[side] && B.st[side].dome; if (e) { e.classList.remove('arst--ping'); void e.offsetWidth; e.classList.add('arst--ping'); setTimeout(() => e.classList.remove('arst--ping'), 180); } }

  // 기술 이름표: 쓴 쪽 체력 카드의 이름 줄 위에 잠깐 덮어요 (12/23 사용자: 무대 가운데 띠가 몬스터·이펙트를 가려서 무대 밖으로 옮김)
  const CUT_MS = 1700;
  function cutIn(f, sk) {
    const side = f === B.me ? 'me' : 'foe', top = $('arbNm-' + side), bar = top && top.closest('.arbar'); if (!bar) return;
    const old = bar.querySelector('.arcut'); if (old) old.remove();
    const c = el('div', 'arcut arcut--' + side + (sk.sig ? ' arcut--sig' : '') + (sk.rage ? ' arcut--rage' : '')); c.style.setProperty('--tc', skCol(f, sk)); c.style.setProperty('--cd', CUT_MS + 'ms');
    const ic = el('img'); ic.src = typeImg(sk.far || baseT(f)); ic.alt = ''; c.appendChild(ic);
    c.appendChild(el('b', '', sk.name + '!'));
    if (sk.sig || sk.rage) c.appendChild(el('small', '', sk.sig ? '전설' : '폭주'));
    bar.appendChild(c); setTimeout(() => c.remove(), CUT_MS);
  }
  // ============ 챔피언 파트너 비기 (12/18 사용자 아이디어) ============
  // 파트너(isAce)만, 한 판에 한 번: 나온 뒤 체력 60% 아래 또는 12초가 지나면 → 1.5초 금색 예고 띠(챔피언 얼굴·비기 이름) → 내 퍼즐 판을 방해
  // 판 방해 상태는 B.hx { k 종류, until, ids(먹물·수정 타일 id), ... } 하나. 새 퍼즐·다시 하기에도 남은 시간 동안 다시 걸려요(drawBoard fresh → hxBoard)
  // 동작 줄이기면 흔들림·돌기·흔들거림 없이 색과 글자로만
  const HID = {
    wolf: { k: 'volt', name: '번개 질주', desc: '예고 없이 연속 두 번 공격!' },
    skydragon: { k: 'flow', name: '폭포 역류', desc: '판이 위로 밀려 올라가요!' },
    gemturtle: { k: 'crystal', name: '수정 감옥', desc: '타일 하나가 8초 동안 수정에 갇혀요', ms: 8000 },
    manta: { k: 'rainbow', name: '무지개 물결', desc: '10초 동안 타일 색이 모두 같아져요', ms: 10000 },
    inkdragon: { k: 'ink', name: '먹물 뿌리기', desc: '타일 3개가 8초 동안 먹물에 가려져요', ms: 8000 },
    panda: { k: 'drunk', name: '취권 비틀걸음', desc: '8초 동안 좌우 밀기가 반대로!', ms: 8000 },
    dragon: { k: 'gust', name: '강철 돌풍', desc: '판이 시계 방향으로 돌아가요!' },
    peacock: { k: 'spot', name: '스포트라이트', desc: '8초 동안 가운데 4칸만 보여요', ms: 8000 },
    tiger: { k: 'tackle', name: '태클', desc: '이번 퍼즐 남은 수 -2!' },
    pegasus: { k: 'roar', name: '관중의 함성', desc: '10초 동안 공격이 두 배로 빨라져요', ms: 10000 },
    golem: { k: 'rock', name: '계산 방해', desc: '8초 동안 돌 타일이 빈칸을 막아요', ms: 8000 },
    fox: { k: 'clone', name: '그림자 분신', desc: '다음 공격 1번이 분신에 빗나가요' },
    whitedragon: { k: 'voice', name: '마음의 목소리', desc: '8초 동안 기술 봉인 + 게이지 절반', ms: 8000 },
    starwhale: { k: 'silence', name: '별의 침묵', desc: '판이 얼어붙고 별똥별이 떨어져요', ms: 4000 }
  };
  const HID_WARN = 1500, HID_AT = 0.6, HID_SEC = 12000;
  const hidOf = (f) => (f && f.bot && f.m && f.bot.mon === f.m.id ? HID[f.m.id] : null);
  const hxOn = (k) => !!(B && B.hx && B.hx.k === k && Date.now() < B.hx.until);
  // 판 안 벽: 수정에 갇힌 타일·돌 타일은 안 움직이고 안 합쳐져요
  const hxWall = (t) => !!(t && (t.rock || (hxOn('crystal') && B.hx.ids.has(t.id))));
  function hidTick(now) {
    if (B.hidUsed || !isAce(B.foe) || B.foe.hp <= 0) return;
    if (B.dmaxPend || now < B.goAt + 800 || now < (B.rvCalm || 0)) return;   // 폭주 변신이 곧 나오거나 방금 끝났으면 잠깐 기다렸다가 (연출이 겹치지 않게)  레드 부활 직후 2.5초(rvCalm)도
    const f = B.foe; if (!hidOf(f)) return;
    if (!f.fx.inAt) f.fx.inAt = now;
    if (f.hp / f.max < HID_AT || now - f.fx.inAt >= HID_SEC) hidden(f);
  }
  function hidden(f) {
    const h = hidOf(f); if (!h) return;
    B.hidUsed = true;
    const my = B, now = Date.now();
    B.foe.nextAt = Math.max(B.foe.nextAt, now + HID_WARN + 1800);   // 예고 동안 겹쳐 때리지 않게
    B.hidBusy = now + HID_WARN + 700;
    hidBanner(f, h);
    sfx('gauge', null, { pan: 0.45, wet: 0.3, duck: 0.3 });
    // 그사이 내가 폭주를 눌러 배틀이 멈췄으면 끝난 뒤에 걸어요
    const go = () => {
      if (B !== my || my.over) return;
      if (Date.now() < B.goAt) { B.hidBusy = B.goAt + 900; setTimeout(go, B.goAt - Date.now() + 300); return; }
      if (B.foe === f && f.hp > 0) hidApply(f, h);
    };
    setTimeout(go, HID_WARN);
  }
  // 금색 예고 띠: 무대와 판 사이를 가로질러요 (누를 수 없음)
  function hidBanner(f, h) {
    const box = $('arBattle'); if (!box) return;
    const rm = reduce();
    const b = el('div', 'arhid arhid--' + h.k + (rm ? ' arhid--rm' : '')); b.style.setProperty('--tc', TYPES[f.type].c);
    b.appendChild(faceEl(f.bot, 'arhid__face'));
    const t = el('div', 'arhid__t');
    t.appendChild(el('small', '', `챔피언 ${f.bot.name}의 비기`));
    t.appendChild(el('b', '', h.name + '!'));
    t.appendChild(el('em', '', h.desc));
    b.appendChild(t);
    if (!rm) b.appendChild(el('i', 'arhid__shine'));
    box.appendChild(b); setTimeout(() => b.remove(), 2300);
    const st = $('arbStage'); if (st && !rm) { st.classList.remove('shake'); void st.offsetWidth; st.classList.add('shake'); }
  }
  // 판 위 효과 층 (잠깐 보였다 사라지는 그림)
  function boardFx(cls, ms, kids) {
    const bd = $('arbBoard'); if (!bd) return null;
    const d = el('div', 'arhx ' + cls);
    for (let k = 0; k < (kids || 0); k++) { const i = el('i'); i.style.setProperty('--k', k); i.style.setProperty('--r', Math.random().toFixed(3)); d.appendChild(i); }
    bd.appendChild(d); setTimeout(() => d.remove(), ms); return d;
  }
  function shakeBoard() {
    if (reduce()) return;
    const bd = $('arbBoard'); if (bd) { bd.classList.remove('arpz--hit'); void bd.offsetWidth; bd.classList.add('arpz--hit'); }
  }
  function hidApply(f, h) {
    const now = Date.now(), rm = reduce(), my = B, bd = $('arbBoard');
    bsfx('skill', 'foe', f.type, 0.5);
    if (h.ms) B.hx = { k: h.k, until: now + h.ms, ids: new Set() };
    switch (h.k) {
      case 'volt':   // 예고 없이 두 번
        boardFx('arhx--volt', 900, 3);
        attack(f, B.me, 1); hitMe();
        setTimeout(() => { if (B === my && !my.over && B.foe === f && f.hp > 0) { boardFx('arhx--volt', 900, 3); attack(f, B.me, 1); hitMe(); } }, 650);
        break;
      case 'flow': {   // 판이 위로 한 번 (수는 안 셈)
        boardFx('arhx--flow', 1000, 6);
        const r = moveBoard(2);
        if (r) { B.board = r.nb; drawBoard(false, r.gone); B.board.forEach((t) => { if (t) delete t.merged; }); if (B.board.some((t) => t && t.v === B.pz.T)) { solved(); return; } }
        floatTxt('me', '판이 밀려 올라갔다!', '#9ad7ff', true); drawHint();
        break;
      }
      case 'crystal': case 'ink': case 'rock':
        hxBoard(true);
        if (h.k === 'ink') boardFx('arhx--ink', 1100, 7);
        if (h.k === 'rock') shakeBoard();
        drawBoard(false); drawHint();
        floatTxt('me', h.k === 'ink' ? '먹물을 뒤집어썼다!' : h.k === 'rock' ? '돌이 떨어졌다!' : '수정에 갇혔다!', '#e8e0ff', true);
        break;
      case 'rainbow': case 'drunk': case 'spot':
        if (bd) bd.classList.add('arpz--' + h.k);
        if (h.k === 'rainbow') boardFx('arhx--wave', 1100, 0);
        if (h.k === 'spot') boardFx('arhx--beam', h.ms, 0);
        if (h.k === 'drunk') { const tag = boardFx('arhx--tag', h.ms, 0); if (tag) tag.textContent = '↔ 좌우 반대!'; }
        drawBoard(false);
        floatTxt('me', h.k === 'drunk' ? '어질어질…' : h.k === 'spot' ? '조명이 꺼졌다!' : '색이 사라졌다!', '#fff2a8', true);
        break;
      case 'gust': {   // 시계 방향으로 90도
        const old = B.board; B.board = old.map((_, i) => old[(3 - (i % 4)) * 4 + Math.floor(i / 4)]);
        if (bd && !rm) { bd.classList.add('arpz--snap'); drawBoard(false); void bd.offsetWidth; bd.classList.remove('arpz--snap'); bd.classList.remove('arpz--spin'); void bd.offsetWidth; bd.classList.add('arpz--spin'); setTimeout(() => bd.classList.remove('arpz--spin'), 700); }
        else drawBoard(false);
        boardFx('arhx--gust', 900, 6);
        floatTxt('me', '판이 돌아갔다!', '#d8e4f0', true); drawHint();
        break;
      }
      case 'tackle':
        B.pz.limit = Math.max(B.moves + 1, B.pz.limit - 2); drawGoal(); shakeBoard();
        boardFx('arhx--tackle', 900, 0).textContent = '-2';
        floatTxt('me', '남은 수 -2!', '#ff9a6a', true);
        break;
      case 'roar': {
        // 관중석 카메라 플래시·함성 (무대 위 층)
        const st = $('arbStage');
        if (st) { const c = el('div', 'arroar'); for (let k = 0; k < 14; k++) { const i = el('i'); i.style.setProperty('--x', Math.round(Math.random() * 96) + '%'); i.style.setProperty('--y', Math.round(Math.random() * 40) + '%'); i.style.setProperty('--d', Math.round(Math.random() * 900) + 'ms'); c.appendChild(i); } st.appendChild(c); setTimeout(() => c.remove(), h.ms); }
        B.foe.nextAt = Math.min(B.foe.nextAt, now + 1800);
        floatTxt('foe', '와아아아!', '#ffb347', true);
        break;
      }
      case 'clone': {
        f.fx.decoy = true;
        const fb = $('arbFoe'); if (fb) fb.classList.add('arb__mon--clone');
        floatTxt('foe', '분신!', '#c9a6ff', true);
        break;
      }
      case 'voice':
        B.me.fx.sealUntil = now + h.ms; B.me.gauge = Math.floor(B.me.gauge / 2); drawBars();
        boardFx('arhx--ring', 1100, 3);
        floatTxt('me', '기술 봉인! 게이지 절반', '#c9a6ff', true);
        break;
      case 'silence':
        B.lockUntil = Math.max(B.lockUntil, now + h.ms); B.lockWhy = '별의 침묵'; drawLock(now);
        if (bd) bd.classList.add('arpz--frozen');
        boardFx('arhx--stars', h.ms, 12);
        setTimeout(() => {
          if (B !== my || my.over) return;
          if (bd) bd.classList.remove('arpz--frozen');
          if (B.foe !== f || f.hp <= 0) return;
          boardFx('arhx--meteor', 900, 0); shakeBoard();
          attack(f, B.me, 2.2); hitMe();
        }, h.ms);
        break;
    }
  }
  // 먹물·수정·돌: 지금 판에 걸기 (새 퍼즐이면 새 타일에 다시). force 면 처음 거는 것
  function hxBoard(force) {
    if (!B.hx || Date.now() >= B.hx.until) return;
    const k = B.hx.k; if (k !== 'ink' && k !== 'crystal' && k !== 'rock') return;
    const live = B.board.filter((t) => t && !t.rock);
    if (k === 'rock') {
      if (B.board.some((t) => t && t.rock)) return;
      const empty = B.board.map((t, i) => (t ? -1 : i)).filter((i) => i >= 0);
      if (!empty.length) return;
      // 가운데 칸 쪽을 먼저 (판을 더 귀찮게)
      empty.sort((a, b) => [5, 6, 9, 10].includes(b) - [5, 6, 9, 10].includes(a) || Math.random() - 0.5);
      B.board[empty[0]] = { id: ++tileSeq, v: 0, rock: true };
      return;
    }
    if (!force && live.some((t) => B.hx.ids.has(t.id))) return;
    B.hx.ids = new Set();
    const pick = live.filter((t) => t.v !== B.pz.T).sort(() => Math.random() - 0.5).slice(0, k === 'ink' ? 3 : 1);
    pick.forEach((t) => B.hx.ids.add(t.id));
  }
  // 끝: 돌 치우고 판 원래대로
  function hxEnd() {
    const h = B.hx; B.hx = null;
    const bd = $('arbBoard');
    if (bd) ['rainbow', 'drunk', 'spot'].forEach((k) => bd.classList.remove('arpz--' + k));
    if (h.k === 'rock') B.board = B.board.map((t) => (t && t.rock ? null : t));
    drawBoard(false); drawHint();
  }

  // ============ 챔피언 파트너 등장 (12/18 사용자) ============
  // 챔피언 로드에서 파트너(팀 마지막 = 챔피언마다 고정인 에이스)가 나올 때: 영화 띠 + 챔피언 얼굴 + 대사 한 글자씩 → 그림자 → 빛이 터지며 모습 공개 + 금색 이름판
  // 그동안 배틀은 멈춰요(hold: 시계·봇 공격·효과 시간을 뒤로 미룸). 화면을 누르면 넘기고, 남은 만큼 되돌려요.
  // 레드는 침묵 + 별똥별 + 하얀 섬광. 동작 줄이기(reduce)면 흔들림·빛줄기·별 없이 얼굴·대사·이름판만 부드럽게 (짧게)
  // 소리: start(징) → 공개 때 dmax + 타입 기술 소리. 앞 자리(파트너 한 마리)는 배틀 시작 전에 보여 주고 끝나면 3·2·1
  const ACE = { full: 3700, boss: 4300, rm: 2000 };
  const aceMs = (f) => (reduce() ? ACE.rm : f.bot && f.bot.boss ? ACE.boss : ACE.full);
  function isAce(f) { return !!(B && !B.ghost && !B.raid && !B.wild && !(B.npc >= 0) && f && f.bot && !f.bot.ghost && B.foeTeam && f === B.foeTeam[B.foeTeam.length - 1]); }
  // 배틀 시간을 d ms 미루기 (d 가 음수면 당기기). t0 도 같이 → 멈춘 시간은 방어 기록·경과 시간에 안 들어가요
  function shiftTime(d) {
    if (!B || !d) return;
    const now = Date.now();
    B.goAt += d; B.end += d; B.t0 += d; if (B.bs) DBS.shift(d);
    if (B.ghost) { B.g.base += d; ghostNext(); } else if (isFinite(B.foe.nextAt)) B.foe.nextAt += d;
    if (B.lockUntil > now) B.lockUntil += d;
    if (B.vined && B.vined > now) B.vined += d;
    if (B.wx && B.wx.until > now) B.wx.until += d;
    if (B.faceAt) B.faceAt += d;
    ['meTeam', 'foeTeam'].forEach((k) => (B[k] || []).forEach((f) => { for (const x in f.fx) if (/Until$/.test(x) && f.fx[x] > now) f.fx[x] += d; }));
  }
  // 지금부터 ms 동안 배틀 멈추기
  function hold(ms) {
    const now = Date.now(), from = Math.max(now, B.goAt);
    if (now + ms > from) shiftTime(now + ms - from);
    B.goAt = Math.max(B.goAt, now + ms);   // 시작 신호가 한참 전에 끝났으면 goAt 은 지나간 시각이라 미는 것만으론 모자라요
  }
  function aceShow(f, ms, done) {
    const box = $('arBattle'), my = B; if (!box || !f || !f.bot) { if (done) done(); return; }
    const rm = reduce(), bot = f.bot, boss = !!bot.boss, t0 = Date.now(), timers = [];
    const at = (t, fn) => timers.push(setTimeout(() => { if (B === my && !my.over) fn(); }, t));
    const ov = el('div', 'arace' + (boss ? ' arace--boss' : '') + (rm ? ' arace--rm' : ''));
    ov.style.setProperty('--tc', TYPES[f.type].c);
    ov.appendChild(el('i', 'arace__rays'));
    if (boss && !rm) for (let k = 0; k < 9; k++) { const st = el('i', 'arace__star'); st.style.setProperty('--x', (14 + k * 10 + Math.random() * 6).toFixed(1) + '%'); st.style.setProperty('--d', Math.round(Math.random() * 700) + 'ms'); ov.appendChild(st); }
    const mon = el('div', 'arace__mon'); mon.appendChild(M().sprite(f.m, f.stage, 1.9, 'idle')); ov.appendChild(mon);
    const plate = el('div', 'arace__plate');
    const wb = B.wild && B.wild.boss; plate.appendChild(el('small', '', wb ? DBS.info(f.m.id, B.wild.place).title : `챔피언 ${bot.name}의 파트너`)); plate.appendChild(el('b', '', f.name)); plate.appendChild(typeTag(f.type, true));
    ov.appendChild(plate);
    const who = el('div', 'arace__who'); if (!wb) who.appendChild(faceEl(bot, 'arace__face'));
    const tx = el('div', 'arace__tx'); tx.appendChild(el('small', '', wb ? f.name : '챔피언 ' + bot.name));
    const ln = el('b', 'arace__line'); tx.appendChild(ln);
    if (bot.aceAct) tx.appendChild(el('em', 'arace__act', bot.aceAct));
    who.appendChild(tx); ov.appendChild(who);
    ov.appendChild(el('i', 'arace__bar arace__bar--t')); ov.appendChild(el('i', 'arace__bar arace__bar--b'));
    ov.appendChild(el('span', 'arace__skip', '눌러서 넘기기 ▶'));
    box.appendChild(ov);
    // 시간표: in(띠·얼굴) → sil(그림자·레드는 별똥별) → rv(빛 터짐·공개·이름판) → out
    const T = rm ? { rv: 700 } : boss ? { sil: 1100, rv: 2300 } : { sil: 1300, rv: 2000 };
    const line = bot.ace || bot.say.hi || '';
    void ov.offsetWidth; ov.classList.add('in');
    bsfx('gong', '', null, 0.4);
    if (rm) ln.textContent = line;
    else {
      const per = Math.max(18, Math.min(45, 1250 / Math.max(1, line.length)));
      for (let k = 1; k <= line.length; k++) at(450 + k * per, () => { ln.textContent = line.slice(0, k); });
      at(T.sil, () => ov.classList.add('sil'));
    }
    at(T.rv, () => {
      ov.classList.add('rv'); ln.textContent = line;
      bsfx('dmax', 'foe', null, 0.6);
      at(140, () => bsfx('skill', 'foe', f.type, 0.3));
    });
    at(ms - 350, () => ov.classList.add('out'));
    let ended = false;
    const end = (skip) => {
      if (ended) return; ended = true;
      timers.forEach(clearTimeout);
      if (B !== my || my.over) { ov.remove(); return; }
      if (skip) { const left = t0 + ms - Date.now(); if (left > 0) shiftTime(-left); ov.classList.add('out'); }
      setTimeout(() => ov.remove(), skip ? 350 : 0);
      if (done) done();
    };
    timers.push(setTimeout(() => end(false), ms));
    // 판을 밀던 손가락으로 실수로 넘기지 않게 0.6초 뒤부터
    ov.addEventListener('click', () => { if (Date.now() - t0 > 600) end(true); });
  }

  // ============ 레드 마지막 몬스터 부활 (12/20 사용자: 추천 1~5 모두) ============
  // ① 쓰러진 순간 0.5초 정지·흑백 → 심장박동 세 번(빨간 실루엣) → 색이 돌아오며 ⑤ 결투장이 붉은 하늘로 + 배경음악 빠르게
  // ② 레드 컷인(화면을 가로지르는 빨간 띠 + 얼굴 + 대사 한 줄) ③ 바닥에 금 → 불기둥 → 체력 0에서 50%까지 차오름 → 「각성」 도장
  // ④ 부활한 몬스터는 쓰러질 때까지 빨간 오라 + 눈빛. 그동안 배틀은 멈춰요(hold), 0.6초 뒤부터 눌러서 넘기기
  // 동작 줄이기(reduce)면 흔들림·불티·맥박 없이 흑백 페이드 → 컷인 → 불빛 → 도장만 (짧게)
  const RV = { full: 6400, rm: 3000, hp: 0.5, line: '……아직 안 끝났어.', rate: 1.12 };
  const RV_T = {
    full: { gray: 0, beat: [650, 1350, 2050], color: 2350, cut: 2450, cutOut: 3650, crack: 3800, pillar: 4050, fill: [4300, 5200], stamp: 5400, out: 6000 },
    rm: { gray: 0, beat: [], color: 450, cut: 450, cutOut: 1350, crack: 1450, pillar: 1450, fill: [1550, 2250], stamp: 2300, out: 2650 }
  };
  const bgmRate = (r) => { try { if (window.AppSound && window.AppSound.music.rate) window.AppSound.music.rate(r); } catch (e) { /* 소리는 없어도 돼요 */ } };
  const bgmHush = (r, sec) => { try { if (window.AppSound && window.AppSound.music.hush) window.AppSound.music.hush(r, sec); } catch (e) { /* 소리는 없어도 돼요 */ } };
  function redRevive(f) {
    const box = $('arBattle'), st = $('arbStage'), mon = $('arbFoe'), my = B, rm = reduce(), T = RV_T[rm ? 'rm' : 'full'], ms = rm ? RV.rm : RV.full, t0 = Date.now();
    B.revived = true; B.rvUntil = t0 + ms + 1000;
    f.hp = 0; ['burnUntil', 'poisonUntil', 'whirlUntil', 'sporeUntil', 'fliesUntil', 'blazeUntil', 'moonrUntil', 'bloomUntil', 'collarUntil', 'drunkUntil', 'yomiUntil', 'sunUntil', 'dreamUntil'].forEach((k) => { f.fx[k] = 0; });
    hold(ms);
    drawBars();
    const goal = Math.max(1, Math.round(f.max * RV.hp)), timers = [];
    const at = (t, fn) => timers.push(setTimeout(() => { if (B === my && !my.over) fn(); }, t));
    if (!box || !st || !mon) { finishRv(f, goal); return; }
    const BR = box.getBoundingClientRect(), sp = mon.querySelector('.mspr'), sr = (sp || mon).getBoundingClientRect(), stR = st.getBoundingClientRect();
    // 화면 전체 덮개: 흑백(뒤를 흑백으로) + 빨간 실루엣 + 컷인 띠
    const ov = el('div', 'arrv' + (rm ? ' arrv--rm' : ''));
    ov.appendChild(el('i', 'arrv__gray'));
    const sil = el('div', 'arrv__sil'); sil.appendChild(M().sprite(f.m, f.stage, 1.05, 'idle'));
    Object.assign(sil.style, { left: (sr.left - BR.left) + 'px', top: (sr.top - BR.top) + 'px', width: sr.width + 'px', height: sr.height + 'px' });
    ov.appendChild(sil);
    ov.appendChild(el('i', 'arrv__pulse'));
    const cut = el('div', 'arrv__cut');
    cut.style.top = Math.round(stR.bottom - BR.top + 8) + 'px';
    cut.appendChild(el('i', 'arrv__lines'));
    cut.appendChild(faceEl(f.bot, 'arrv__face'));
    const tx = el('div', 'arrv__tx'); tx.appendChild(el('small', '', '최종 챔피언 ' + f.bot.name)); tx.appendChild(el('b', '', RV.line)); cut.appendChild(tx);
    ov.appendChild(cut);
    ov.appendChild(el('span', 'arrv__skip', '눌러서 넘기기 ▶'));
    box.appendChild(ov);
    // 무대 안: 붉은 하늘(⑤, 몬스터 뒤) · 바닥 금 · 불기둥 · 각성 도장
    const mx = stR.width ? ((sr.left + sr.width / 2 - stR.left) / stR.width) * 100 : 75;
    const sky = st.querySelector('.arrv-sky') || el('div', 'arrv-sky' + (rm ? ' arrv-sky--rm' : ''));
    if (!sky.parentNode) { sky.appendChild(el('i', 'arrv-sky__moon')); sky.appendChild(el('i', 'arrv-sky__cloud')); st.insertBefore(sky, st.firstChild); }
    const pil = el('div', 'arrv-pil' + (rm ? ' arrv-pil--rm' : '')); pil.style.setProperty('--mx', mx.toFixed(1) + '%');
    const ci = el('img', 'arrv-pil__crack'); ci.src = CRACK_IMG; ci.alt = ''; pil.appendChild(ci);
    pil.appendChild(el('i', 'arrv-pil__fire'));
    if (!rm) for (let k = 0; k < 16; k++) { const p = el('i', 'arrv-pil__p'); p.style.setProperty('--x', Math.round(Math.random() * 70 - 35) + 'px'); p.style.setProperty('--d', Math.round(Math.random() * 1100) + 'ms'); p.style.setProperty('--h', Math.round(60 + Math.random() * 90) + 'px'); pil.appendChild(p); }
    const stamp = el('b', 'arrv-stamp', '각성'); pil.appendChild(stamp);
    st.appendChild(pil);
    if (!rm) mon.classList.add('rv-hide');   // 실루엣이 대신 서요 (동작 줄이기는 실루엣 없이 흑백 몬스터 그대로)
    const shake = () => { if (rm) return; st.classList.remove('shake', 'shake--big'); void st.offsetWidth; st.classList.add('shake--big'); };
    box.classList.add('arb--rvfreeze');
    void ov.offsetWidth; ov.classList.add('in');
    // ① 정지·흑백 → 심장박동
    bsfx('ko', 'foe', null, 0.5);
    bgmHush(0.8, (T.color - T.gray) / 1000);
    T.beat.forEach((t, i) => at(t, () => { ov.classList.remove('beat'); void ov.offsetWidth; ov.classList.add('beat'); bsfx('heart', 'foe', i); }));
    // 색이 돌아오고 붉은 하늘·빠른 배경음악
    at(T.color, () => { box.classList.remove('arb--rvfreeze'); ov.classList.add('color'); mon.classList.remove('rv-hide'); box.classList.add('arb--blood'); my.rvBgm = true; bgmRate(RV.rate); });
    // ② 레드 컷인
    at(T.cut, () => { ov.classList.add('cut'); bsfx('rvCut', '', null, 0.4); });
    at(T.cutOut, () => ov.classList.add('cutout'));
    // ③ 금 → 불기둥 → 체력 차오름 → 각성 도장
    at(T.crack, () => { pil.classList.add('crack'); if (!rm) bsfx('dmaxStep', 'foe', 2, 0.4); shake(); });
    at(T.pillar, () => { pil.classList.add('fire'); mon.classList.add('rv-rise'); bsfx('pillar', 'foe', null, 0.5); });
    const [f0, f1] = T.fill, steps = rm ? 6 : 15;
    for (let k = 1; k <= steps; k++) at(f0 + ((f1 - f0) * k) / steps, () => { f.hp = Math.round((goal * k) / steps); drawBars(); });
    at(T.stamp, () => { pil.classList.add('stamp'); bsfx('awaken', 'foe', null, 0.6); shake(); say(f.bot.rev || '……'); });
    at(T.out, () => { ov.classList.add('out'); pil.classList.add('out'); mon.classList.remove('rv-rise'); auraOn(mon, rm); });
    let ended = false;
    const end = (skip) => {
      if (ended) return; ended = true;
      timers.forEach(clearTimeout);
      if (B !== my || my.over) { ov.remove(); pil.remove(); return; }
      if (skip) { const left = t0 + ms - Date.now(); if (left > 0) shiftTime(-left); }
      ov.classList.add('out'); pil.classList.add('out');
      setTimeout(() => { ov.remove(); pil.remove(); }, 400);
      mon.classList.remove('rv-hide', 'rv-rise'); box.classList.remove('arb--rvfreeze'); box.classList.add('arb--blood'); if (!my.rvBgm) { my.rvBgm = true; bgmRate(RV.rate); }
      auraOn(mon, rm);
      finishRv(f, goal);
    };
    timers.push(setTimeout(() => end(false), ms));
    ov.addEventListener('click', () => { if (Date.now() - t0 > 600) end(true); });
  }
  function finishRv(f, goal) {
    if (!B) return;
    B.rvUntil = 0; B.rvCalm = Date.now() + 2500; f.hp = goal; f.fx.awake = true;
    floatTxt('foe', '각성! 체력 ' + Math.round(RV.hp * 100) + '%', '#ff5a4a', true);
    drawBars(); checkEnd();
  }
  // ④ 각성 오라: 몸 뒤 빨간 불꽃 + 가끔 눈빛 반짝 (쓰러지면 koFx 에서 치워요)
  function auraOn(mon, rm) {
    if (!mon || mon.querySelector('.arrv-aura')) return;
    mon.classList.add('rv-aura');
    const a = el('i', 'arrv-aura' + (rm ? ' arrv-aura--rm' : '')); mon.insertBefore(a, mon.firstChild);
    mon.appendChild(el('i', 'arrv-eye' + (rm ? ' arrv-eye--rm' : '')));
  }

  // 챔피언 말풍선 (무대 오른쪽 위 얼굴 옆)
  let sayT = 0;
  function say(text) {
    const b = $('arbSay'); if (!b || !text) return;
    b.textContent = text; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
    clearTimeout(sayT); sayT = setTimeout(() => b.classList.remove('on'), 2800);
  }
  // 몬스터 등장 대사 (12/23, 글은 js/mondex-text.js — 도감과 같은 글). 나올 때만 잠깐, 몬스터 머리 위에
  function monSay(side, f) {
    const st = $('arbStage'), tx = window.AppMonText && window.AppMonText.of(f.m.id); if (!st || !tx || f.hp <= 0) return;
    const old = st.querySelector('.arb__mq--' + side); if (old) old.remove();
    const d = el('div', 'arb__mq arb__mq--' + side, tx.say); st.appendChild(d); setTimeout(() => d.remove(), 2300);
  }
  function floatTxt(side, txt, color, big) {
    const fx = $('arbFx'); if (!fx || !txt) return;
    const n = fx.querySelectorAll('.arb__num--' + side).length;
    const d = el('div', 'arb__num arb__num--' + side + (big ? ' arb__num--big' : ''), txt);
    d.style.color = color; d.style.setProperty('--dy', (n * 22) + 'px');
    fx.appendChild(d); setTimeout(() => d.remove(), 1100);
  }

  // 결과: 가운데 카드 (넓은 화면에서도 폭 420). 승리 = 빛줄기·색종이·별(남은 체력)·받침대 위 내 몬스터·보상 골드 세기, 패배 = 챔피언이 이긴 대사 + 한 줄 팁
  const TIPS = ['5초 안에 풀면 1.5배로 때려요', '막히지 않고 이어서 풀면 콤보가 쌓여요', '상성이 좋은 몬스터로 바꿔 보세요', '판을 더 해서 몬스터를 키우면 결투 전투력이 올라요', '기술 게이지가 차면 바로 눌러요'];
  function showResult(b, win, got) {
    const box = $('arBattle'); if (!box) return;
    const rm = reduce(), hpR = teamR(b, 'me'), stars = !win ? 0 : hpR >= 0.7 ? 3 : hpR >= 0.35 ? 2 : 1;
    const r = el('div', 'arres' + (win ? ' arres--win' : ' arres--lose'));
    if (win && !rm) {
      const cf = el('div', 'arres__conf'); cf.appendChild(el('div', 'arres__rays'));   // 빛줄기(900px)도 잘리는 층 안에: 결과 화면이 옆으로 밀리지 않게 (12/21)
      for (let i = 0; i < 26; i++) { const p = el('i'); p.style.left = (Math.random() * 100) + '%'; p.style.background = ['#ffcf4a', '#ff6a4a', '#6ad0ff', '#9be08b', '#ff8ad9'][i % 5]; p.style.animationDelay = (Math.random() * 0.9) + 's'; p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg'); cf.appendChild(p); }
      r.appendChild(cf);
    }
    const card = el('div', 'arres__card');
    const rib = el('div', 'arres__rib'); rib.appendChild(el('small', '', win ? 'VICTORY' : 'DEFEAT')); rib.appendChild(el('b', '', win ? '승리!' : '패배…')); card.appendChild(rib);
    if (win) { const st = el('div', 'arres__stars'); for (let i = 0; i < 3; i++) { const x = el('i', i < stars ? 'on' : '', '★'); x.style.animationDelay = (0.35 + i * 0.22) + 's'; st.appendChild(x); } card.appendChild(st); }
    // 받침대: 이긴 몬스터 크게, 진 몬스터 작게 회색
    const ped = el('div', 'arres__ped');
    const w = el('div', 'arres__hero'), l = el('div', 'arres__loser');
    w.appendChild(M().sprite(win ? b.me.m : b.foe.m, win ? b.me.stage : b.foe.stage, 1.3, 'happy'));
    l.appendChild(M().sprite(win ? b.foe.m : b.me.m, win ? b.foe.stage : b.me.stage, 0.7, 'idle'));
    if (win) { ped.appendChild(w); ped.appendChild(l); } else { ped.appendChild(l); ped.appendChild(w); w.classList.add('arres__hero--foe'); }
    card.appendChild(ped);
    // 챔피언 한마디
    const q = el('div', 'arres__quote');
    q.appendChild(faceEl(b.foe.bot, 'arres__face'));
    const qb = el('div', 'arres__qb'); qb.appendChild(el('small', '', b.foe.bot.name)); qb.appendChild(el('p', '', win ? b.foe.bot.say.lose : b.foe.bot.say.win)); q.appendChild(qb);
    card.appendChild(q);
    // 기록 칩
    const sec = Math.round((Math.min(Date.now(), b.end) - b.t0) / 1000);
    const chips = el('div', 'arres__chips');
    [['푼 퍼즐', b.solved + '개'], ['최고 콤보', '×' + b.maxCombo], ['남은 체력', Math.round(hpR * 100) + '%'], ['걸린 시간', sec + '초']].forEach(([k, v]) => { const c = el('div', 'arres__chip'); c.appendChild(el('small', '', k)); c.appendChild(el('b', '', v)); chips.appendChild(c); });
    card.appendChild(chips);
    if (b.ghost) card.appendChild(ghostReward(b, win, got, rm));
    else if (b.npc >= 0 && win) {
      const rw = el('div', 'arres__rw');
      if (got && got.err) rw.appendChild(el('p', '', got.err));
      else if (got && got.gold) { rw.appendChild(el('span', 'arres__coin', '🪙')); const num = el('b', '', '+0'); rw.appendChild(num); rw.appendChild(el('small', '', `오늘의 도전자 ${b.foe.bot.name} 격파!`)); countUp(num, got.gold, rm); }
      else rw.appendChild(el('p', '', '오늘 이 도전자 골드는 이미 받았어요'));
      card.appendChild(rw);
    } else if (win) {
      const rw = el('div', 'arres__rw');
      if (got && got.err) rw.appendChild(el('p', '', got.err));
      else if (got && got.gold) {
        const coin = el('span', 'arres__coin', '🪙'); rw.appendChild(coin);
        const num = el('b', '', '+0'); rw.appendChild(num); rw.appendChild(el('small', '', (got.first ? `${b.foe.bot.name} 첫 격파!` : '이번 주 진행 보상') + (b.foe.bot.rr && Math.abs(b.foe.bot.rr - 1) > 0.005 ? ` · 난이도 ×${b.foe.bot.rr.toFixed(2)}` : '')));
        countUp(num, got.gold, rm);
      } else { rw.appendChild(el('p', '', '이번 주 골드 보상은 이미 받았어요')); }
      if (got && got.stamp) { const bk = el('button', 'arres__book', `📖 안내서에 ${b.foe.bot.name}의 숨은 이야기가 열렸어요`); bk.type = 'button'; bk.addEventListener('click', () => { if (window.AppChampBook) window.AppChampBook.open(b.foe.bot.ci); }); rw.appendChild(bk); }
      card.appendChild(rw);
    } else card.appendChild(el('p', 'arres__tip', '💡 ' + (b.npc >= 0 ? npcTip(b.foe.bot) : TIPS[Math.floor(Math.random() * TIPS.length)])));
    if (win && got && !got.err && got.xp && b.xpPre && b.xpPre.length) card.appendChild(xpBoard(b.xpPre.map((p) => ({ m: p.m, xp: p.xp, add: xpAdd(got.xp), lead: p.lead })), rm, '⭐ 파티 모두 경험치'));
    if (b.defSaved) card.appendChild(el('p', 'arres__tip arres__tip--def', b.defSaved === 'new' ? '🛡 방어 기록이 생겼어요! 이제 친구가 도전하면 이 판의 내 움직임이 막아 줘요' : b.defSaved === 'party' ? '🛡 방어 기록의 파티를 지금 파티로 바꿨어요' : '🛡 이번 판이 더 잘해서 방어 기록을 바꿨어요'));
    const nx = b.ghost || b.npc >= 0 ? null : BOTS[b.idx + 1];
    if (win && !nx && !b.ghost && !(b.npc >= 0)) card.appendChild(el('p', 'arres__tip', '🏆 챔피언 로드를 끝까지 깼어요! 다음 주 월요일에 다시 열려요'));
    const btns = el('div', 'arres__btns');
    if (b.ghost) {
      const left = canFight(b.ghost.uid);
      if (left.ok) { const again = el('button', 'btn btn--sub', `다시 도전 (${left.per}번 남음)`); again.type = 'button'; again.addEventListener('click', () => challenge(b.ghost.uid)); btns.appendChild(again); }
    } else {
      const again = el('button', 'btn btn--sub', win ? '다시 하기' : '다시 도전'); again.type = 'button'; again.addEventListener('click', () => (b.npc >= 0 ? start(-1, null, b.npc) : start(b.idx)));
      btns.appendChild(again);
    }
    if (win && nx) { const go = el('button', 'btn', `다음: ${nx.name}`); go.type = 'button'; go.addEventListener('click', () => start(b.idx + 1)); btns.appendChild(go); }
    const out = el('button', 'btn btn--sub', '나가기'); out.type = 'button'; out.addEventListener('click', close); btns.appendChild(out);
    card.appendChild(btns);
    r.appendChild(card);
    box.appendChild(r);
    if (win) { renderLobby(); if (tab === 'npc') renderNpc(); }
  }
  function countUp(node, to, rm) {
    if (rm) { node.textContent = '+' + nf(to); return; }
    const t0 = performance.now() + 500, dur = 900;
    (function step(now) {
      const k = Math.max(0, Math.min(1, (now - t0) / dur));
      node.textContent = '+' + nf(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(step); else { node.parentNode.classList.add('done'); sfx('record'); }
    })(performance.now());
  }
  // 경험치 보드 (12/20): 몬스터마다 +N 이 튀어나오고 → 바가 차오르고 → '○단까지 N 남음'. 진화·전투력이 오르면 바가 끝까지 찼다가 번쩍하고 새 단계에서 다시 차요
  // 동작 줄이기(html[data-rm='1'])면 움직임 없이 처음부터 다 채운 모습: 이번에 받은 양은 밝은 색 칸으로만 보여요
  // 경험치는 monster.js 가 따로 저장해요(game2048:xp). 여기는 받기 바로 전 파티 모습(b.xpPre = xpSnap)으로 계산만 해요
  function xpSnap() {
    try { const A = M(), G0 = G(); if (!A || !G0 || !A.partyOf) return []; return A.partyOf(G0.ownedList()).filter((p) => p.m).map((p) => ({ m: p.m, xp: p.xp | 0, lead: p.lead })); } catch (e) { return []; }
  }
  const xpAdd = (n) => Math.min((M() && M().XP_CAP) || 50000, Math.max(0, Math.floor(n || 0)));
  const xman = (n) => (n >= 10000 ? (n % 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') : n / 10000) + '만' : nf(n));
  // 지금 칸: 1·2단은 다음 진화까지, 3단은 전투력 +1 까지 (TRAIN 마다 1)
  function xpSeg(m, x) {
    const A = M(), g = A.gradeOf(m.g), s = A.stageOf(m, x);
    if (s < 3) { const lo = s === 1 ? 0 : g.evo[0], hi = g.evo[s - 1]; return { s, lo, hi, k: (x - lo) / (hi - lo) }; }
    const T = A.TRAIN || 10000, lo = g.evo[1] + Math.floor((x - g.evo[1]) / T) * T;
    return { s, lo, hi: lo + T, k: (x - lo) / T, pow: A.powerOf(m, x) };
  }
  const pct = (k) => Math.max(0, Math.min(100, k * 100)).toFixed(1) + '%';
  function xpLeft(m, x) {
    const g = xpSeg(m, x);
    return g.s < 3 ? `${g.s + 1}단 진화까지 ${xman(g.hi - x)} 남음` : `⚔️ 전투력 ${nf(g.pow)} · 다음 +1까지 ${xman(g.hi - x)}`;
  }
  const faceSc = (s, mini) => [0.72, 0.52, 0.5][s - 1] * (mini ? 0.8 : 1);   // 얼굴 칸(44px)에 차게, 그래도 3단이 가장 크게
  function xpBoard(rows, rm, title, mini) {
    const A = M(), box = el('div', 'arxp' + (mini ? ' arxp--mini' : '') + (rm ? '' : ' arxp--run'));
    if (title) box.appendChild(el('div', 'arxp__h', title));
    let last = 0;
    rows.forEach((r, i) => {
      const x0 = r.xp, x1 = x0 + r.add, a = xpSeg(r.m, x0), z = xpSeg(r.m, x1), up = z.s > a.s || (z.s === 3 && z.pow > a.pow);
      const row = el('div', 'arxp__row mg-' + r.m.g + (r.lead ? ' arxp__row--lead' : ''));
      const face = el('div', 'arxp__face'); face.appendChild(A.sprite(r.m, a.s, faceSc(a.s, mini), 'idle')); row.appendChild(face);
      const col = el('div', 'arxp__col');
      const top = el('div', 'arxp__top');
      const nm = el('b', 'arxp__nm', (r.lead ? '👑 ' : '') + A.nameOf(r.m, a.s)); top.appendChild(nm);
      const st = el('span', 'arxp__st', a.s + '단'); top.appendChild(st);
      const plus = el('em', 'arxp__plus', '+' + xman(r.add)); top.appendChild(plus);
      col.appendChild(top);
      const bar = el('div', 'arxp__bar'), gain = el('i', 'arxp__gain'), old = el('i', 'arxp__old');
      bar.appendChild(gain); bar.appendChild(old); col.appendChild(bar);
      const left = el('small', 'arxp__left', xpLeft(r.m, x0)); col.appendChild(left);
      row.appendChild(col); box.appendChild(row);
      const done = () => {   // 다 찬 모습 (동작 줄이기는 처음부터 이것)
        if (z.s !== a.s) { const sp = face.querySelector('.mspr'); if (sp) sp.replaceWith(A.sprite(r.m, z.s, faceSc(z.s, mini), 'happy')); nm.textContent = (r.lead ? '👑 ' : '') + A.nameOf(r.m, z.s); st.textContent = z.s + '단'; }
        old.style.width = up ? '0%' : pct(a.k); gain.style.width = pct(z.k); left.textContent = xpLeft(r.m, x1);
        if (up) { row.classList.add('arxp__row--up'); const t = el('span', 'arxp__up', z.s > a.s ? `✨ ${z.s}단 진화!` : `⚔️ +${z.pow - a.pow}`); left.prepend(t, ' · '); }
      };
      if (rm) { done(); return; }
      old.style.width = pct(a.k); gain.style.width = pct(a.k);
      const d0 = mini ? 250 + i * 250 : 700 + i * 380;   // 한 줄씩 차례로
      setTimeout(() => {   // +N 튀어나옴 → 바가 차오르고 남은 양이 줄어요
        plus.classList.add('on');
        gain.classList.add('go'); gain.style.width = up ? '100%' : pct(z.k);
        const end = up ? a.hi : x1, t0 = performance.now(), dur = 900;
        (function step(now) {
          const k = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - k, 3);
          left.textContent = xpLeft(r.m, Math.min(end - (up ? 1 : 0), Math.round(x0 + (end - x0) * e)));
          if (k < 1 && box.isConnected) requestAnimationFrame(step);
        })(t0);
      }, d0);
      if (up) {
        setTimeout(() => { row.classList.add('arxp__row--flash'); sfx('gauge'); }, d0 + 950);
        setTimeout(() => { gain.classList.remove('go'); old.style.width = '0%'; gain.style.width = '0%'; }, d0 + 1150);
        setTimeout(() => { gain.classList.add('go'); done(); }, d0 + 1220);
      } else setTimeout(done, d0 + 950);
      last = d0 + (up ? 2100 : 1000);
    });
    if (!rm) setTimeout(() => box.classList.remove('arxp--run'), last + 200);   // 진화 연출(monster.js showEvo)은 이게 끝나고 나와요
    return box;
  }
  function closeWild() { stop(); B = null; const box = $('arBattle'); if (box) { box.hidden = true; box.textContent = ''; box.classList.remove('arb--wild'); } }
  function close() { if (B && B.raid) { presBeat(true); hitQ.then(() => raidFlush(false)); } stop(); B = null; const box = $('arBattle'); if (box) { box.hidden = true; box.textContent = ''; } renderLobby(); if (tab === 'fr') renderFriends(); if (tab === 'raid') { drawRaidCard(); BOSS.draw(); } }

  // ============ 2단계: 친구 고스트 결투 ============
  const DEF_COL = 'game2048_arena_def', LOG_COL = 'game2048_arena_logs';
  const FR = { day: 5, per: 2, win: 20, lose: 5, K: 24, start: 1000, minSec: 20, minHits: 3 };
  const REC_MAX = 80;   // 방어 기록에 남기는 공격 수 (규칙도 80)
  const PEND_KEY = 'game2048.arenaPend';   // 고스트 결투 중에 앱을 닫으면 다음에 패배로 적어요
  const GHOST_SAY = { hi: '내 기록, 따라올 수 있겠어?', low: '기록이 흔들린다…!', win: '방어 성공! 기록은 거짓말을 안 해.', lose: '내 기록이 깨졌다…' };
  let avatarFn = null;   // app.js 가 넘겨 주는 프로필 사진 만들기 (u) → 요소
  const fsx = () => firebase.firestore();
  const myUid = () => (window.AppCloud && window.AppCloud.uid) || '';
  const cloudOn = () => !!(window.AppCloud && window.AppCloud.enabled && window.AppCloud.loaded && myUid() && window.firebase && firebase.firestore);
  const dayOf = (ms) => new Date(ms + 3 * 3600e3).toISOString().slice(0, 10);   // 한국 시간 오전 6시에 하루가 바뀌어요 (+9시간 −6시간)
  const nick = (u) => (u && u.nickname) || '친구';

  // 얼굴: 챔피언은 타일 그림, 친구는 프로필 사진
  function faceEl(bot, cls) {
    if (bot.ghost) {
      const w = el('span', cls + ' arface--av');
      if (avatarFn) { try { w.appendChild(avatarFn(bot.u)); } catch (e) { w.textContent = nick(bot.u)[0]; } } else w.textContent = nick(bot.u)[0];
      return w;
    }
    const i = el('img', cls + (bot.npc ? ' arface--npc' : '')); i.src = botImg(bot); i.alt = ''; return i;
  }

  // 방어 기록 정리 (모자라거나 이상하면 null)
  function normDef(d) {
    if (!d || typeof d.m !== 'string' || !Array.isArray(d.a) || !Array.isArray(d.k) || d.a.length < 1 || d.a.length !== d.k.length) return null;
    const m = M() && M().monOf(d.m); if (!m) return null;
    const a = d.a.map((x) => Math.max(0, +x || 0)), k = d.k.map((x) => Math.max(50, Math.min(400, +x || 100)));
    const s = (Array.isArray(d.s) ? d.s : []).map((x) => Math.max(0, +x || 0)).sort((x, y) => x - y);
    const last = Math.max(a[a.length - 1], s.length ? s[s.length - 1] : 0);
    const q = (Array.isArray(d.q) ? d.q : []).slice(0, 4).map((x) => (/^[a-z0-9]{1,12}$/.test(String(x)) ? String(x) : ''));   // 12/21: 3단 기술 [대표, 파티1~3]
    const p = (Array.isArray(d.p) ? d.p : []).slice(0, 3).map((x, i) => [PARTY_RE.exec(String(x)), i]).filter(([r]) => r && M().monOf(r[1])).map(([r, i]) => ({ m: r[1], st: +r[2], pw: Math.max(1, +r[3]), sk: +r[4], q: q[i + 1] || '' }));
    const aw = AWR_RE.exec(String(d.w || '')), ids = [d.m].concat((Array.isArray(d.p) ? d.p : []).slice(0, 3).map((x) => String(x).split(':')[0]));   // 12/28: 방어 작전·각성 속성 (예전 기록은 '알아서'와 기본 속성)
    const aws = {}; ids.forEach((id, i) => { const t = aw && AWT[aw[3][i]]; aws[id] = t && t !== typeOf(id) ? t : awDef(id); });
    return { w: aw ? aw[0] : '', plan: aw ? aw[1] : 'a', awId: aw && aw[1] === 'w' ? ids[+aw[2]] || '' : '', aws, m: d.m, st: Math.max(1, Math.min(3, +d.st || 1)), pw: Math.max(1, +d.pw || 1), sk: +d.sk, a, k, s, d: Math.max(+d.d || 0, last + 15), r: +d.r || 0, p, q, praw: (Array.isArray(d.p) ? d.p : []).slice(0, 3).map(String) };
  }
  // 고스트 팀: 대표(def) + 방어 기록에 같이 남긴 파티(def.p 'id:단:전투력:기술')
  function ghostTeam(gh) {
    const A = M(), t = [gh.f];
    (gh.def.p || []).forEach((x) => {
      const m = A.monOf(x.m); if (!m) return;
      const ty = typeOf(x.m);
      t.push({ bot: gh.f.bot, idx: -1, m, stage: x.st, name: A.nameOf(m, x.st), type: ty, pow: x.pw, skill: x.st >= 2 && S2.includes(x.sk) ? SKILLS[ty][x.sk] : null, skill2: x.st >= 2 && S2.includes(x.sk) ? ghostSkill2(gh.uid, x.m, ty, x.st, x.q) : null });
    });
    return t.map((f) => Object.assign({}, f, { aw: (gh.def.aws || {})[f.m.id] || awDef(f.m.id), awT: f.m.id === gh.def.awId }));
  }
  const PARTY_RE = /^([a-z0-9]{1,12}):([1-3]):(\d{1,4}):(-1|[0-7])$/;
  const partyRec = (team) => team.slice(1, 4).map((f) => `${f.m.id}:${f.stage}:${Math.round(f.pow)}:${f.skill ? SKILLS[baseT(f)].indexOf(f.skill) : -1}`);
  const sk2Rec = (team) => team.slice(0, 4).map((f) => (f.skill2 ? f.skill2.id : ''));
  // 방어 기록 저장: w(각성·방어 작전)와 q(3단 기술)는 새 규칙이 필요해서, 아직 규칙을 안 올렸으면 q 없이 한 번 더
  async function putDef(uid, doc) {
    const put = (d) => fsx().collection(DEF_COL).doc(uid).set(d), cut = (d, k) => { const c = Object.assign({}, d); delete c[k]; return c; };
    try { await put(doc); }
    catch (e) { if (!doc.w) throw e; const d2 = cut(doc, 'w'); try { await put(d2); } catch (e2) { if (!doc.q) throw e2; await put(cut(d2, 'q')); } }
  }
  function ghostFighter(uid, u, def) {
    const A = M(), m = A.monOf(def.m), t = typeOf(def.m);
    const skill = def.st >= 2 && S2.includes(def.sk) ? SKILLS[t][def.sk] : null;
    const skill2 = skill ? ghostSkill2(uid, def.m, t, def.st, def.q && def.q[0]) : null;
    return { bot: { ghost: true, uid, u, name: nick(u), say: GHOST_SAY }, idx: -1, m, stage: def.st, name: A.nameOf(m, def.st), type: t, pow: def.pw, skill, skill2 };
  }

  // 고스트 진행: 기록이 끝나면 처음부터 다시 돌아요 (한 바퀴 = def.d)
  function ghostNext() {
    const g = B.g, d = B.ghost.def;
    B.foe.nextAt = g.base + d.a[g.i] * 100 + g.rep * d.d * 100;
  }
  function ghostSkillAt() {
    const g = B.g, d = B.ghost.def;
    return d.s.length ? g.base + d.s[g.si] * 100 + g.srep * d.d * 100 : Infinity;
  }
  function delayFoe(ms) {
    if (B.ghost) { B.g.base += ms; ghostNext(); } else B.foe.nextAt += ms;
  }
  function ghostTick(now) {
    const g = B.g, d = B.ghost.def;
    if (now >= B.foe.nextAt) {
      const k = d.k[g.i] / 100;
      attack(B.foe, B.me, k, { fast: k >= BAL.fastMul, basic: true });
      hitMe();
      if (B.over) return;
      g.i++; if (g.i >= d.a.length) { g.i = 0; g.rep++; }
      ghostNext();
    }
    if (B.foe.skill && d.s.length && !dmaxOn(B.foe)) {   // 폭주 중엔 폭주 기술 (기록된 기술은 쉬어요)
      const at = ghostSkillAt();
      if (now >= at) {
        g.sPrev = at; g.si++; if (g.si >= d.s.length) { g.si = 0; g.srep++; }
        B.foe.gauge = 100; useSkill(B.foe, botWhich(B.foe));
      } else {
        const gv = Math.floor(Math.max(0, Math.min(99, (now - g.sPrev) / Math.max(1, at - g.sPrev) * 100)));
        if (gv !== B.foe.gauge) { B.foe.gauge = gv; drawBars(); }
      }
    }
  }

  // 고스트 결투 시작 표시 (도중에 앱을 닫아도 패배로 남게)
  function markPend(gh) { try { localStorage.setItem(PEND_KEY, JSON.stringify({ b: gh.uid, bm: gh.def.m, at: Date.now() })); } catch (e) { /* 무시 */ } }
  function clearPend() { try { localStorage.removeItem(PEND_KEY); } catch (e) { /* 무시 */ } }

  // 결투 점수: 이번 시즌 결투 기록을 시간순으로 Elo 계산 (건 사람·막은 사람 둘 다 바뀌어요)
  function rankOf(logs) {
    const r = new Map(), get = (u) => { if (!r.has(u)) r.set(u, { r: FR.start, w: 0, l: 0 }); return r.get(u); };
    logs.forEach((l) => {
      const a = get(l.a), b = get(l.b), ea = 1 / (1 + Math.pow(10, (b.r - a.r) / 400)), sa = l.w ? 1 : 0;
      const dlt = FR.K * (sa - ea);
      a.r += dlt; b.r -= dlt;
      if (l.w) { a.w++; b.l++; } else { a.l++; b.w++; }
    });
    r.forEach((v) => { v.r = Math.round(v.r); });
    return r;
  }

  let FD = { t: 0, key: '', users: [], defs: {}, logs: [], rank: null, err: null }, frLoading = null;
  async function loadFriends(force) {
    if (!cloudOn()) return FD;
    const key = seasonKey();
    if (!force && FD.key === key && Date.now() - FD.t < 30000 && !FD.err) return FD;
    if (frLoading) return frLoading;
    frLoading = (async () => {
      try {
        const [users, dq, lq] = await Promise.all([window.AppCloud.loadAll(), fsx().collection(DEF_COL).get(), fsx().collection(LOG_COL).where('season', '==', key).get()]);
        const defs = {}; dq.docs.forEach((x) => { const d = normDef(x.data()); if (d) defs[x.id] = d; });
        const logs = lq.docs.map((x) => Object.assign({ id: x.id }, x.data())).filter((l) => typeof l.at === 'number' && l.a && l.b).sort((a, b) => a.at - b.at);
        FD = { t: Date.now(), key, users, defs, logs, rank: rankOf(logs), err: null };
        await settlePend();
      } catch (e) { console.warn('결투장 친구 결투 불러오기 실패', e); FD = Object.assign({}, FD, { t: 0, err: e }); }
      finally { frLoading = null; }
      try { window.dispatchEvent(new Event('arena:rank')); } catch (e) { /* 무시 */ }
      return FD;
    })();
    return frLoading;
  }
  // 고스트 결투 도중 앱을 닫았던 판 → 패배로 적어요 (골드 없음)
  async function settlePend() {
    let p = null; try { p = JSON.parse(localStorage.getItem(PEND_KEY) || 'null'); } catch (e) { p = null; }
    if (!p || !p.b || (B && B.ghost && !B.over) || Date.now() - p.at < BAL.time + 15000) return;
    clearPend();
    const me = myFighter(), doc = { a: myUid(), b: String(p.b).slice(0, 40), w: false, season: FD.key, at: Date.now(), ah: 0, bh: 100, am: me ? me.m.id : 'none', bm: String(p.bm || 'none').slice(0, 20) };
    if (doc.b === doc.a) return;
    await fsx().collection(LOG_COL).add(doc);
    FD.logs.push(doc); FD.rank = rankOf(FD.logs);
  }

  // ============ 결투 시즌 (12/24부터 일주일마다) ============
  // 한 시즌 = 월요일 오전 6시 ~ 다음 월요일 오전 6시 (weekly.js 와 같은 주). 이름은 'w' + 시작일 6자리 (예: w261221, 규칙의 season 7자 제한에 맞춤)
  // 12월까지는 달마다('2026-12')였어요. 첫 주간 시즌(FIRST_WK)의 지난 시즌 = 그 마지막 달 시즌
  const FIRST_WK = 'w261221', LAST_MONTH = '2026-12', WEEK_MS = 7 * 86400e3;
  const isWk = (k) => /^w\d{6}$/.test(k);
  const seasonKey = () => 'w' + wkKey().slice(2);
  // 시즌이 시작한 시각 (월요일 오전 6시). 날짜로 더하고 빼요
  function seasonAt(k, addDays) { return new Date(2000 + +k.slice(1, 3), +k.slice(3, 5) - 1, +k.slice(5, 7) + (addDays || 0), 6, 0, 0); }
  const wkOf = (d) => 'w' + [d.getFullYear() % 100, d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('');
  const prevSeason = (k) => (!isWk(k) || k < FIRST_WK ? '' : k === FIRST_WK ? LAST_MONTH : wkOf(seasonAt(k, -7)));
  // 시즌 이름: '12/21~12/27' 또는 '12월'
  function seasonName(k) {
    if (!isWk(k)) return `${Number(k.split('-')[1])}월`;
    const md = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
    return `${md(seasonAt(k))}~${md(seasonAt(k, 6))}`;
  }
  const seasonEnd = () => seasonAt(seasonKey(), 7);
  function seasonLeft() {
    const h = Math.max(0, seasonEnd() - Date.now()) / 3600e3;
    return h >= 24 ? `${Math.floor(h / 24)}일 ${Math.floor(h % 24)}시간 남음` : h >= 1 ? `${Math.floor(h)}시간 남음` : '곧 끝나요';
  }

  // ============ 지난 시즌 보상 (12/19, 12/24 주간 + 참가상) ============
  // 보상을 바꾸려면 여기 숫자만 고치면 돼요 (화면 글도 여기서 만들어요). 뽑기권 종류: e 알 · n 일반 · a 고급 · r 희귀 · h 영웅 · l 전설 (gold.js EGG_TK)
  // - join: 그 시즌에 결투를 한 판이라도 건 사람 모두 (1~3등도 같이 받아요)
  // - top: 1·2·3등이 더 받는 것. pick = 영웅까지 아직 없는 몬스터 1마리 고르기(다 있으면 전설 조각 1개), tk = 뽑기권
  // - 1~3등 자격: 결투를 min 판 이상 건 사람 (마지막 달 시즌은 안내했던 대로 10판). 결투 점수가 같으면 승수가 많은 사람이 위
  // - 결투 기록은 고칠 수 없어서 새 시즌(월요일 오전 6시)이 시작되면 바로 정해져요
  // - 관리자가 game2048_config/arenaPrev { k: 시즌, top: [1등 uid, 2등, 3등], old: { k, top } } 로 바꿀 수 있어요 ('' 칸은 자동 계산 순서로, old = 그 전 시즌에 정한 것)
  // - 시즌이 끝나고 keep 주 동안 받을 수 있어요. 받은 표시 owned 'mnr:<시즌 6자리>:<등수, 참가상은 0>' 는 monster.js(prizeTx)가 같이 저장해요
  const PRIZE = { min: 5, minMonth: 10, keep: 2, join: { e: 3 }, top: [{ pick: true }, { tk: { h: 1 } }, { tk: { r: 2 } }] }, PV_STORE = 'game2048.arenaPrev2';
  const minOf = (k) => (isWk(k) ? PRIZE.min : PRIZE.minMonth);
  const tkText = (tk) => Object.entries(tk || {}).map(([k, n]) => `${G().EGG_TK[k].replace('몬스터 ', '')} ${n}장`).join(' + ');
  // 등수만의 보상 글 (0 = 참가상)
  const prizeText = (place, long) => (!place ? tkText(PRIZE.join) : [PRIZE.top[place - 1].pick ? (long ? '영웅까지 원하는 몬스터 1마리 고르기' : '몬스터 고르기') : '', tkText(PRIZE.top[place - 1].tk)].filter(Boolean).join(' + '));
  let PVS = [], pvLoading = null;   // 받을 수 있는 지난 시즌들 [{ k, auto, join, fix, top }], 바로 지난 시즌이 맨 앞
  // 받을 수 있는 지난 시즌 이름들
  function prevKeys() { const out = []; let k = seasonKey(); for (let i = 0; i < PRIZE.keep; i++) { k = prevSeason(k); if (!k) break; out.push(k); } return out; }
  const pvOk = () => { const ks = prevKeys(); return PVS.length === ks.length && ks.every((k, i) => PVS[i].k === k); };
  // 지난 시즌 기록 → 자격 있는 사람 순위 [{ uid, r, w, l, n }]
  function prevAuto(logs, min) {
    const rk = rankOf(logs), n = {};
    logs.forEach((l) => { n[l.a] = (n[l.a] || 0) + 1; });
    return [...rk.entries()].map(([uid, v]) => ({ uid, r: v.r, w: v.w, l: v.l, n: n[uid] || 0 }))
      .filter((p) => p.n >= (min || PRIZE.min)).sort((a, b) => b.r - a.r || b.w - a.w);
  }
  // 관리자가 고른 칸 + 나머지는 자동 순서
  function prevTop(auto, fix) {
    const f = (fix || []).slice(0, 3), used = new Set(f.filter(Boolean)), rest = auto.map((p) => p.uid).filter((u) => !used.has(u));
    return [0, 1, 2].map((i) => f[i] || rest.shift() || '').filter(Boolean);
  }
  async function loadPrize(force) {
    if (!cloudOn()) return PVS[0] || null;
    if (!force && pvOk()) return PVS[0] || null;
    if (pvLoading) return pvLoading;
    pvLoading = (async () => {
      try {
        const keys = prevKeys();
        let store = {}; try { store = JSON.parse(localStorage.getItem(PV_STORE) || '{}') || {}; } catch (e) { store = {}; }
        const next = {}, base = await Promise.all(keys.map(async (k) => {
          const c = store[k];
          if (!force && c && Array.isArray(c.auto) && Array.isArray(c.join)) { next[k] = c; return c; }
          const lq = await fsx().collection(LOG_COL).where('season', '==', k).get();
          const logs = lq.docs.map((x) => x.data()).filter((l) => typeof l.at === 'number' && l.a && l.b).sort((a, b) => a.at - b.at);
          const r = { auto: prevAuto(logs, minOf(k)), join: [...new Set(logs.map((l) => l.a))] };
          // 끝나고 10분 넘게 지난 시즌은 이 기기에 저장해 두고 다시 읽지 않아요. 달 시즌은 옛 버전 앱이 더 적을 수 있어서 첫 주가 끝난 뒤부터
          const end = isWk(k) ? seasonAt(k, 7) : seasonAt(FIRST_WK, 7);
          if (Date.now() - end > 10 * 60e3) next[k] = r;
          return r;
        }));
        try { localStorage.setItem(PV_STORE, JSON.stringify(next)); } catch (e) { /* 무시 */ }
        let cfg = null;
        try { const s = await fsx().collection('game2048_config').doc('arenaPrev').get(); cfg = s.exists ? s.data() : null; } catch (e) { /* 못 읽으면 자동 계산대로 */ }
        PVS = keys.map((k, i) => {
          const d = [cfg, cfg && cfg.old].find((x) => x && x.k === k && Array.isArray(x.top) && x.top.some(Boolean));
          const fix = d ? d.top.map((u) => String(u || '')) : null;
          return { k, auto: base[i].auto, join: base[i].join, fix, top: prevTop(base[i].auto, fix) };
        });
      } catch (e) { console.warn('지난 결투 시즌 불러오기 실패', e); }
      finally { pvLoading = null; }
      try { window.dispatchEvent(new Event('arena:prize')); } catch (e) { /* 무시 */ }
      return PVS[0] || null;
    })();
    return pvLoading;
  }
  const prizeMark = (k) => 'mnr:' + String(k).replace(/\D/g, '') + ':';
  // 한 시즌의 내 보상: { k, name, place(1~3, 참가상만이면 0), pick, tk: { 종류: 장수 }, until, done, mark, keep } 또는 null (참가 안 함)
  function prizeOf(pv) {
    const place = pv.top.indexOf(myUid()) + 1;
    if (!place && !pv.join.includes(myUid())) return null;
    const own = place ? PRIZE.top[place - 1] : {}, tk = Object.assign({}, PRIZE.join), mk = prizeMark(pv.k);
    Object.entries(own.tk || {}).forEach(([k, n]) => { tk[k] = (tk[k] || 0) + n; });
    const owned = G() ? G().ownedList() : [], end = isWk(pv.k) ? seasonAt(pv.k, 7) : seasonAt(FIRST_WK);
    return { k: pv.k, name: seasonName(pv.k), place, pick: !!own.pick, tk, text: [own.tk, PRIZE.join].map(tkText).filter(Boolean).join(' + '),
      until: new Date(end.getFullYear(), end.getMonth(), end.getDate() + 7 * PRIZE.keep, 6), done: owned.some((x) => String(x).startsWith(mk)), mark: mk + place, keep: prevKeys().map(prizeMark) };
  }
  // 아직 안 받은 보상 (오래된 것부터). 없으면 null
  function myPrize() {
    if (!pvOk()) return null;
    return PVS.map(prizeOf).filter((p) => p && !p.done).pop() || null;
  }
  const prizeSoon = () => setTimeout(() => { if (window.ARENA_OPEN && window.ARENA_OPEN()) loadPrize(); }, 1500);
  window.addEventListener('cloud:ready', prizeSoon);
  if (cloudOn()) prizeSoon();   // 이 파일보다 로그인이 먼저 끝났을 때

  // 오늘 남은 도전 (하루 5번, 같은 친구 2번)
  function canFight(uid) {
    const today = dayOf(Date.now()), me = myUid();
    const mine = FD.logs.filter((l) => l.a === me && dayOf(l.at) === today);
    const day = FR.day - mine.length, per = FR.per - mine.filter((l) => l.b === uid).length;
    return { ok: day > 0 && per > 0, day: Math.max(0, day), per: Math.max(0, Math.min(per, day)) };
  }

  // 챔피언 로드 판이 끝나면: 지금 기록보다 잘했거나(초당 피해 배수) 몬스터가 바뀌었으면 방어 기록을 바꿔요
  async function saveDef(b) {
    if (!cloudOn() || !b.rec) return '';
    const r = b.rec, dur = Math.round((Math.min(Date.now(), b.end) - b.t0) / 100);
    if (dur < FR.minSec * 10 || r.a.length < FR.minHits) return '';
    const rate = Math.round(r.k.reduce((s, x) => s + x, 0) / (dur / 10));   // 초당 (배수 × 100)
    const uid = myUid();
    let cur = FD.key ? FD.defs[uid] : undefined;
    if (cur === undefined) { const x = await fsx().collection(DEF_COL).doc(uid).get(); cur = x.exists ? normDef(x.data()) : null; }
    const L = b.meTeam[0], p = partyRec(b.meTeam), q = sk2Rec(b.meTeam), w = awLine(b.meTeam);
    if (cur && cur.m === L.m.id && cur.r >= rate && cur.praw.join() === p.join() && cur.q.join() === q.join() && cur.w === w) return '';
    const keep = cur && cur.m === L.m.id && cur.r >= rate;   // 파티만 바뀌었으면 기록은 그대로 두고 파티만 바꿔요
    const doc = keep ? { m: cur.m, st: L.stage, pw: Math.round(L.pow), sk: L.skill ? SKILLS[baseT(L)].indexOf(L.skill) : -1, a: cur.a, k: cur.k, s: cur.s, d: Math.min(cur.d, 1200), r: cur.r, p, q, w, at: firebase.firestore.FieldValue.serverTimestamp() }
      : { m: L.m.id, st: L.stage, pw: Math.round(L.pow), sk: L.skill ? SKILLS[baseT(L)].indexOf(L.skill) : -1,
        a: r.a.slice(0, REC_MAX), k: r.k.slice(0, REC_MAX), s: r.s.slice(0, 20), d: Math.min(dur, 1200), r: rate, p, q, w, at: firebase.firestore.FieldValue.serverTimestamp() };
    await putDef(uid, doc);
    FD.defs[uid] = normDef(doc);
    return keep ? 'party' : cur ? 'better' : 'new';
  }
  // 내 몬스터가 자라거나 진화했으면 방어 기록의 전투력·단계·기술만 맞춰요 (같은 몬스터일 때, 화면 열 때 한 번)
  let synced = false;
  async function syncDef() {
    const uid = myUid(), d = FD.defs[uid], me = myFighter();
    if (synced || !d || !me || d.m !== me.m.id) return;
    synced = true;
    const sk = me.skill ? SKILLS[me.type].indexOf(me.skill) : -1, pw = Math.round(me.pow), tm = myTeam(), p = partyRec(tm), q = sk2Rec(tm), w = awLine(tm);
    if (d.pw === pw && d.st === me.stage && d.sk === sk && d.praw.join() === p.join() && d.q.join() === q.join() && d.w === w) return;
    try {
      await putDef(uid, { m: d.m, st: me.stage, pw, sk, a: d.a, k: d.k, s: d.s, d: Math.min(d.d, 1200), r: d.r, p, q, w, at: firebase.firestore.FieldValue.serverTimestamp() });
      Object.assign(d, normDef({ m: d.m, st: me.stage, pw, sk, a: d.a, k: d.k, s: d.s, d: d.d, r: d.r, p, q, w }));
    } catch (e) { console.warn('방어 기록 전투력 맞추기 실패', e); }
  }

  // 고스트 결투 한 판 기록 + 골드
  async function postLog(b, win) {
    clearPend();
    const uid = myUid(), before = (FD.rank && FD.rank.get(uid)) || { r: FR.start };
    const r0 = before.r;
    const doc = { a: uid, b: b.ghost.uid, w: !!win, season: seasonKey(), at: Date.now(), ah: Math.round(teamR(b, 'me') * 100), bh: Math.round(teamR(b, 'foe') * 100), am: b.meTeam[0].m.id, bm: b.foeTeam[0].m.id };
    await fsx().collection(LOG_COL).add(doc);
    if (doc.season === FD.key) { FD.logs.push(doc); FD.rank = rankOf(FD.logs); }
    const gold = win ? FR.win : FR.lose;
    let gErr = false;
    try { await G().monTx((cur) => { cur.gold += gold; return cur; }); } catch (e) { gErr = true; }
    const after = (FD.rank && FD.rank.get(uid)) || { r: r0 };
    return { gold: gErr ? 0 : gold, gErr, r0, r1: after.r };
  }
  function ghostReward(b, win, got, rm) {
    const rw = el('div', 'arres__rw arres__rw--fr');
    if (!got || got.err) { rw.appendChild(el('p', '', (got && got.err) || '기록을 저장하지 못했어요.')); return rw; }
    if (got.gold) {
      rw.appendChild(el('span', 'arres__coin', '🪙'));
      const num = el('b', '', '+0'); rw.appendChild(num); countUp(num, got.gold, rm);
    }
    const d = got.r1 - got.r0;
    rw.appendChild(el('small', '', `결투 점수 ${nf(got.r0)} → ${nf(got.r1)} (${d >= 0 ? '+' : ''}${d})` + (got.gErr ? ' · 골드는 받지 못했어요' : '')));
    return rw;
  }

  async function challenge(uid) {
    if (B && !B.over) return;
    await loadFriends(true);
    if (FD.err) { toast('친구 결투를 불러오지 못했어요'); return; }
    const def = FD.defs[uid], u = FD.users.find((x) => x.uid === uid);
    if (!def || !u) { toast('이 친구는 아직 방어 기록이 없어요'); return; }
    if (!myFighter()) { toast('함께하는 몬스터가 있어야 해요'); return; }
    const c = canFight(uid);
    if (!c.ok) { toast(c.day ? '이 친구에게는 오늘 2번 다 도전했어요' : '오늘 도전 5번을 다 썼어요'); return; }
    start(-1, { uid, u, def, f: ghostFighter(uid, u, def) });
  }

  // 친구 결투 탭
  function ago(ms) {
    const m = Math.floor((Date.now() - ms) / 60000);
    return m < 1 ? '방금' : m < 60 ? m + '분 전' : m < 1440 ? Math.floor(m / 60) + '시간 전' : Math.floor(m / 1440) + '일 전';
  }
  function avEl(u) { const w = el('span', 'arfr__av'); if (avatarFn) { try { w.appendChild(avatarFn(u)); } catch (e) { /* 사진 없어도 돼요 */ } } return w; }
  let frSeq = 0;
  async function renderFriends() {
    const box = $('arFr'); if (!box) return;
    const seq = ++frSeq;
    if (!cloudOn()) { box.replaceChildren(el('p', 'foot', '로그인하면 친구와 결투할 수 있어요.')); return; }
    if (!FD.t) box.replaceChildren(el('p', 'foot', '불러오는 중이에요...'));
    await Promise.all([loadFriends(), loadPrize().catch(() => null)]);
    if (seq !== frSeq) return;
    if (FD.err) { box.replaceChildren(el('p', 'foot', '친구 결투를 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.')); return; }
    syncDef();
    const uid = myUid(), me = myFighter(), users = new Map(FD.users.map((u) => [u.uid, u])), rk = FD.rank || new Map();
    const myR = rk.get(uid) || { r: FR.start, w: 0, l: 0 }, c0 = canFight('');
    box.textContent = '';
    // 내 결투 점수 + 오늘 남은 도전
    if (window.AppArenaLive) { const nb = window.AppArenaLive.nowBox(); if (nb) box.appendChild(nb); }   // 지금 하는 실시간 배틀 (구경)
    if (window.AppArenaPick) box.appendChild(window.AppArenaPick.freeBox());   // 오늘의 무료 몬스터 (픽창)
    const head = el('div', 'arfr__me');
    head.appendChild(el('b', 'arfr__elo', `⚔️ ${nf(myR.r)}`));
    head.appendChild(el('span', '', `이번 주 ${myR.w}승 ${myR.l}패`));
    head.appendChild(el('span', 'arfr__left', `오늘 남은 도전 ${c0.day} / ${FR.day}`));
    box.appendChild(head);
    box.appendChild(seasonBox(FD.logs.filter((l) => l.a === uid).length));
    // 내 방어 기록
    const md = FD.defs[uid], def = el('div', 'arfr__def');
    if (md) {
      const mg = ghostTeam({ f: ghostFighter(uid, users.get(uid) || {}, md), def: md });
      def.appendChild(partyPics(mg.slice(0, 1), { sc: 0.42, who: '내 방어 기록' }));
      const t = el('div', 'arfr__deft');
      t.appendChild(el('b', '', '🛡 내 방어 기록'));
      t.appendChild(el('small', '', `${M().nameOf(M().monOf(md.m), md.st)} · ⚔️ ${nf(md.pw)} · 공격 ${md.a.length}번 / ${Math.round(md.d / 10)}초 · 세기 ${(md.r / 100).toFixed(2)}`));
      t.appendChild(el('small', '', '챔피언 로드에서 더 잘하면 자동으로 바뀌어요'));
      if (mg.length > 1) t.appendChild(partyPics(mg, { cls: 'arfr__pics', sc: 0.3, crown: true, who: '내 방어 파티' }));
      const pb = el('button', 'btn btn--sub arfr__plan', '🛡 방어 작전: ' + PLAN_NM[planOf().m]); pb.type = 'button'; pb.addEventListener('click', openAw); t.appendChild(pb);
      def.appendChild(t);
    } else def.appendChild(el('p', '', '🛡 아직 방어 기록이 없어요. 챔피언 로드를 한 판(20초 넘게) 하면 내 움직임이 저절로 저장돼요.'));
    box.appendChild(def);
    // 받은 도전
    const got = FD.logs.filter((l) => l.b === uid).slice(-5).reverse();
    if (got.length) {
      const nw = el('div', 'arfr__news'); nw.appendChild(el('h3', '', '📮 받은 도전'));
      got.forEach((l) => {
        const row = el('div', 'arfr__nrow' + (l.w ? ' lose' : ' win'));
        const u = users.get(l.a); row.appendChild(avEl(u || {}));
        const nt = el('span', 'arfr__nt'); nt.appendChild(el('b', '', nick(u))); nt.appendChild(document.createTextNode(l.w ? ' 도전 · 방어 실패' : ' 도전 · 방어 성공!')); row.appendChild(nt);
        row.appendChild(el('small', '', ago(l.at)));
        const c = canFight(l.a);
        if (l.w && FD.defs[l.a] && u) { const bt = el('button', 'btn btn--sub arfr__rev', '복수전'); bt.type = 'button'; bt.disabled = !c.ok || !me; bt.addEventListener('click', () => challenge(l.a)); row.appendChild(bt); }
        nw.appendChild(row);
      });
      box.appendChild(nw);
    }
    // 도전할 친구
    const list = el('div', 'arfr__list'); list.appendChild(el('h3', '', '👥 도전할 친구'));
    const fr = FD.users.filter((u) => u.uid !== uid && FD.defs[u.uid]).sort((a, b) => ((rk.get(b.uid) || { r: FR.start }).r - (rk.get(a.uid) || { r: FR.start }).r));
    if (!fr.length) list.appendChild(el('p', 'foot', '아직 방어 기록을 만든 친구가 없어요. 친구가 챔피언 로드를 한 판 하면 여기에 나타나요.'));
    fr.forEach((u) => {
      const d = FD.defs[u.uid], t = typeOf(d.m), r = rk.get(u.uid) || { r: FR.start, w: 0, l: 0 }, c = canFight(u.uid);
      const row = el('div', 'arfr__row');
      row.appendChild(avEl(u));
      const info = el('div', 'arfr__info');
      const top = el('div', 'arfr__top'); top.appendChild(el('b', '', nick(u))); top.appendChild(el('small', '', `⚔️ ${nf(r.r)} · ${r.w}승 ${r.l}패`)); info.appendChild(top);
      const mn = el('div', 'arfr__mn'); mn.appendChild(typeTag(t, true)); mn.appendChild(el('span', '', `${M().nameOf(M().monOf(d.m), d.st)} · 전투력 ${nf(d.pw)}`)); info.appendChild(mn);
      const gt = ghostTeam({ f: ghostFighter(u.uid, u, d), def: d });
      info.appendChild(partyPics(gt, { cls: 'arfr__pics', sc: 0.3, crown: true, who: nick(u) + '의 파티' }));
      if (me) {
        const give = muTxt(me.type, t), take = muTxt(t, me.type);
        info.appendChild(el('small', 'arfr__mu', `상성 내 공격 ${give} · 받는 공격 ${take}`));
      }
      row.appendChild(info);
      const go = el('button', 'btn arfr__go', c.ok ? `도전 ${c.per}/${FR.per}` : '오늘 끝'); go.type = 'button'; go.disabled = !c.ok || !me;
      go.addEventListener('click', () => challenge(u.uid));
      const lb = window.AppArenaLive && window.AppArenaLive.button(u);
      if (lb) { const ac = el('div', 'arfr__acts'); ac.appendChild(go); ac.appendChild(lb); row.appendChild(ac); } else row.appendChild(go);
      list.appendChild(row);
    });
    // 방어 기록이 없어도 몬스터가 있으면 실시간 배틀은 할 수 있어요
    const only = window.AppArenaLive ? FD.users.filter((u) => u.uid !== uid && !FD.defs[u.uid] && M().compOf(u.owned || [])) : [];
    if (only.length) list.appendChild(el('h3', 'arfr__h3', '⚡ 실시간만 할 수 있는 친구'));
    only.forEach((u) => {
      const row = el('div', 'arfr__row'), info = el('div', 'arfr__info'), top = el('div', 'arfr__top');
      top.appendChild(el('b', '', nick(u))); info.appendChild(top); info.appendChild(el('small', 'arfr__mu', '아직 방어 기록이 없어요'));
      row.appendChild(avEl(u)); row.appendChild(info); row.appendChild(window.AppArenaLive.button(u)); list.appendChild(row);
    });
    box.appendChild(list);
    // 지난 시즌 결투왕 (12/19)
    const PV = pvOk() ? PVS[0] : null, mp = myPrize();
    if (PV && PV.top.length) {
      const pb = el('div', 'arfr__prev'); pb.appendChild(el('h3', '', `👑 지난 결투왕 · ${seasonName(PV.k)}`));
      const row = el('div', 'arfr__pod');
      PV.top.forEach((u, i) => {
        const c = el('div', 'arfr__podc arfr__podc--' + (i + 1) + (u === uid ? ' me' : ''));
        c.appendChild(el('i', '', ['🥇', '🥈', '🥉'][i])); c.appendChild(avEl(users.get(u) || {})); c.appendChild(el('b', '', nick(users.get(u)) + (u === uid ? ' (나)' : '')));
        c.appendChild(el('small', '', prizeText(i + 1)));
        row.appendChild(c);
      });
      pb.appendChild(row);
      const mine = prizeOf(PV);
      if (mine && mine.done) pb.appendChild(el('small', 'arfr__prizedone', '✓ 보상을 받았어요'));
      box.appendChild(pb);
    }
    // 이번 시즌 순위
    const rl = [...rk.entries()].filter(([u]) => users.has(u)).sort((a, b) => b[1].r - a[1].r);
    if (rl.length) {
      const rb = el('div', 'arfr__rank'); rb.appendChild(el('h3', '', `🏆 이번 주 결투 순위 · ${seasonName(seasonKey())}`));
      rl.forEach(([u, v], i) => {
        const row = el('div', 'arfr__rrow' + (u === uid ? ' me' : ''));
        row.appendChild(el('i', '', String(i + 1))); row.appendChild(avEl(users.get(u)));
        row.appendChild(el('b', '', nick(users.get(u)) + (u === uid ? ' (나)' : '')));
        row.appendChild(el('small', '', `${v.w}승 ${v.l}패`)); row.appendChild(el('em', '', nf(v.r)));
        rb.appendChild(row);
      });
      box.appendChild(rb);
    }
    if (window.AppArenaLive) box.appendChild(el('p', 'foot', '⚡ 실시간은 친구와 같은 시각에 3분 동안 직접 싸우는 친선전이에요. 결투 점수·골드·하루 5번과 상관없이 몇 번이든 할 수 있어요.'));
    box.appendChild(el('p', 'foot', `친구의 방어 기록(챔피언 로드에서 한 판의 공격 시간표)이 그대로 다시 재생되며 공격해 와요. 이기면 🪙${FR.win}, 지면 🪙${FR.lose}. 하루 ${FR.day}번, 같은 친구에게 하루 ${FR.per}번(오전 6시에 다시). 결투 점수는 매주 월요일 오전 6시에 ${nf(FR.start)}점부터 다시 시작해요.`));
  }
  // 이번 주 시즌 안내 + 보상표 (12/24). n = 이번 시즌에 내가 건 결투 수
  function seasonBox(n) {
    const box = el('div', 'arfr__ssn'), h = el('h3', '', '🎁 주간 결투 시즌 보상');
    h.appendChild(el('span', 'arfr__ssnleft', seasonLeft())); box.appendChild(h);
    const mp = myPrize();
    if (mp) { const go = el('button', 'btn btn--wide arfr__prizego', mp.place ? `🏆 ${mp.name} 시즌 ${mp.place}등 보상 받으러 가기` : `🎁 ${mp.name} 시즌 참가 보상 받으러 가기`); go.type = 'button'; go.dataset.go = 'mon'; box.appendChild(go); }
    const row = (cls, ic, name, text) => { const r = el('div', 'arfr__pz ' + cls); r.appendChild(el('i', '', ic)); r.appendChild(el('b', '', name)); r.appendChild(el('span', '', text)); box.appendChild(r); };
    row('arfr__pz--1', '🥇', '1등', prizeText(1, true));
    row('arfr__pz--2', '🥈', '2등', prizeText(2));
    row('arfr__pz--3', '🥉', '3등', prizeText(3));
    row('arfr__pz--0' + (n ? ' ok' : ''), n ? '✅' : '🥚', '참가한 모두', prizeText(0));
    box.appendChild(el('small', 'arfr__rnote', `결투를 한 판만 걸어도 참가예요. 1~3등도 참가 보상을 같이 받고, ${PRIZE.min}판 이상 걸어야 순위 보상을 받아요 (이번 주 ${n}판 걸었어요). 월요일 오전 6시에 끝나요.`));
    return box;
  }
  // 입구 탭: 챔피언 로드 / 친구 결투
  let tab = 'road';
  function setTab(t) {
    tab = t === 'fr' || t === 'raid' || t === 'npc' ? t : 'road';
    document.querySelectorAll('[data-artab]').forEach((b) => b.classList.toggle('on', b.dataset.artab === tab));
    const rc = $('arRoadCard'), fc = $('arFrCard');
    if (rc) rc.hidden = tab !== 'road';
    if (fc) fc.hidden = tab !== 'fr';
    const xc = $('arRaidCard'); if (xc) xc.hidden = tab !== 'raid';
    const nc = $('arNpcCard'); if (nc) nc.hidden = tab !== 'npc';
    BOSS.draw();
    if (tab === 'npc') renderNpc();
    if (tab === 'fr') renderFriends();
    if (tab === 'raid') { raidListen(); presListen(); BOSS.listen(); drawRaidCard(); } else { BOSS.stop(); if ($('arRaid')) $('arRaid').textContent = ''; if (!(B && B.raid)) raidStop(); }
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-artab]'); if (b) { setTab(b.dataset.artab); sfx('click'); } });

  // ============ 폭주 몬스터 (친구 모두가 함께 잠재우기) ============
  const RAID_COL = 'game2048_arena_raid', RAID_ID = 'cur';
  const RAID = { hp: 1500, cap: 600, sleepMs: 3000, scale: 2.4, killXp: 30000, hitXp: 10, palK: 1.2, palMs: 60000, run: 5, runXp: 30000, party: [0.62, 0.5], seenMs: 60000, beatMs: 20000 };   // party = 아래 줄 몬스터 크기(나·친구), seenMs 안에 신호가 온 친구만 보여요 · 경험치(12/25): 피해 1마다 hitXp, 막타 killXp, palMs 안에 친구도 때렸으면 둘 다 ×palK, 내가 때린 몬스터가 run 마리 잠들 때마다 runXp   // hp = 한 마리 체력(퍼즐 약 30개), cap = 한 번에 깎을 수 있는 최대 (규칙과 같아요)
  // 챔피언 응원 [CHAMPS 번호, 한마디] (이 게임에서 새로 쓴 대사)
  const CHEER = {
    any: [[9, '좋아, 그 기세야!'], [0, '야, 그것밖에 안 돼? 더 세게!'], [5, '하하! 힘내라, 젊은이!'], [7, '무대는 아직 안 끝났어!'], [8, '땀 흘린 만큼 강해져!'],
      [10, '계산은 정확하게, 천천히.'], [11, '…좋아.'], [12, '저 아이, 괴로워 보여. 얼른 재워 주자.'], [13, '……!'], [3, '우아하게 한 방!'], [4, '퍼즐 하나하나에 집중해.'], [2, '단단하게 밀어붙여!'], [1, '용의 기세로!']],
    combo: [[6, '콤보다! 대단해!'], [9, '이어서 간다! 멈추지 마!'], [8, '좋은 리듬이야!']],
    half: [[9, '절반 남았어! 다 같이!'], [5, '허허, 이제 반이다!']],
    kill: [[12, '편히 자렴…'], [9, '잠재웠다! 최고야!'], [6, '쿨쿨 잔다! 와아!']]
  };
  const RAID_SAY = { hi: '크아아앙!!', low: '크르르…', win: '', lose: '' };
  let RS = { d: null, unsub: null, err: null, names: null };
  const raidRef = () => fsx().collection(RAID_COL).doc(RAID_ID);
  // 몬스터 순서: 도감 순서를 고정된 수로 섞어서 차례로 (몬스터가 늘면 순서도 바뀌어요)
  function raidMon(i) {
    const ids = M().MONS.map((m) => m.id);
    const ord = ids.slice().sort((a, b) => hashOf(a) - hashOf(b));
    return M().monOf(ord[((i % ord.length) + ord.length) % ord.length]);
  }
  function hashOf(t) { let h = 2048; for (const ch of t) h = (h * 33 + ch.charCodeAt(0)) >>> 0; return h; }
  function raidFighter(d) {
    const m = raidMon(d.i), A = M(), t = typeOf(m.id);
    return { bot: { raid: true, tile: '1024', name: '폭주 ' + A.nameOf(m, 1), say: RAID_SAY }, idx: -1, m, stage: 1, name: '폭주 ' + A.nameOf(m, 1), type: t, pow: 100, skill: null };
  }
  function raidListen() {
    if (RS.unsub || !cloudOn()) return;
    if (!RS.names) window.AppCloud.loadAll().then((l) => { RS.names = new Map(l.map((u) => [u.uid, u])); drawRaidCard(); }).catch(() => { /* 이름은 없어도 돼요 */ });
    try {
      RS.unsub = raidRef().onSnapshot((x) => {
        const prev = RS.d; RS.err = null;
        if (!x.exists) { RS.d = null; raidCreate(); drawRaidCard(); return; }
        RS.d = x.data(); onRaidDoc(prev, RS.d);
      }, (e) => { console.warn('폭주 몬스터 불러오기 실패', e); RS.err = e; RS.unsub = null; drawRaidCard(); });
    } catch (e) { RS.err = e; }
  }
  function raidStop() {
    if (RS.unsub) { try { RS.unsub(); } catch (e) { /* 무시 */ } } RS.unsub = null;
    if (RS.punsub) { try { RS.punsub(); } catch (e) { /* 무시 */ } } RS.punsub = null;
  }
  // 같이 있는 친구: game2048_arena_raidp/{uid} { at, m, st } — 폭주 몬스터 화면에 있는 동안 20초마다 신호, 1분 안 신호만 보여요
  const PRES_COL = 'game2048_arena_raidp';
  function presListen() {
    if (RS.punsub || !cloudOn()) return;
    try {
      RS.punsub = fsx().collection(PRES_COL).onSnapshot((qs) => {
        const was = RS.pres && new Set(present().map((p) => p.uid));
        RS.pres = qs.docs.map((x) => Object.assign({ uid: x.id }, x.data()));
        if (was) present().filter((p) => !was.has(p.uid)).forEach(raidJoin);
        drawParty(); drawRaidCard(); if (B && B.boss) BOSS.info(); else BOSS.draw();
      }, (e) => { console.warn('폭주 몬스터 같이 있는 친구 불러오기 실패', e); RS.punsub = null; });
    } catch (e) { /* 없어도 돼요 */ }
  }
  const present = (boss) => (RS.pres || []).filter((p) => !!p.b === (boss == null ? !!(B && B.boss) : boss) && p.uid !== myUid() && typeof p.at === 'number' && Date.now() - p.at < RAID.seenMs);
  function presBeat(off) {
    if (!cloudOn()) return;
    const ref = fsx().collection(PRES_COL).doc(myUid());
    if (off) { ref.delete().catch(() => { /* 무시 */ }); return; }
    const me = B && B.raid && B.me ? B.me : myFighter(); if (!me) return;
    ref.set(Object.assign({ at: Date.now(), m: me.m.id, st: me.stage }, B && B.boss ? { b: 1 } : {})).catch((e) => console.warn('폭주 몬스터 신호 실패', e));
  }
  // 아래 줄: 나(가운데) 양옆으로 친구 몬스터 (최대 8)
  function drawParty() {
    const box = $('arbParty'); if (!box || !B || !B.raid) return;
    const list = present().slice(0, 8), have = new Map([...box.querySelectorAll('.arb__pal')].map((e) => [e.dataset.uid, e]));
    const want = new Set(list.map((p) => p.uid));
    have.forEach((e, u) => { if (!want.has(u)) e.remove(); });
    const meEl = $('arbMe');
    list.forEach((p, k) => {
      let e = have.get(p.uid);
      const key = p.m + ':' + p.st;
      if (!e || e.dataset.key !== key) {
        const m = M().monOf(p.m); if (!m) return;
        const ne = el('div', 'arb__pal'); ne.dataset.uid = p.uid; ne.dataset.key = key;
        ne.appendChild(M().sprite(m, Math.max(1, Math.min(3, +p.st || 1)), RAID.party[1], 'idle'));
        ne.appendChild(el('span', 'arb__tag', nick(RS.names && RS.names.get(p.uid))));
        ne.dataset.type = typeOf(p.m);
        if (e) e.replaceWith(ne); else if (k % 2 === 0) box.insertBefore(ne, meEl); else box.appendChild(ne);
      }
    });
  }
  // 친구가 때렸어요: 그 친구 몬스터가 뛰어오르고 타입 아이콘이 폭주 몬스터에게 날아가요
  function palHit(uid, dmg) {
    const e = document.querySelector(`#arbParty .arb__pal[data-uid="${CSS.escape(uid)}"]`), fx = $('arbFx'), foe = $('arbFoe');
    const t = (e && e.dataset.type) || 'cosmic';
    if (e && !reduce()) { e.classList.remove('hop'); void e.offsetWidth; e.classList.add('hop'); }
    if (fx && e && !reduce() && e.animate) {
      const fr = fx.getBoundingClientRect(), a = e.getBoundingClientRect(), b = foe ? foe.getBoundingClientRect() : fr;
      const shot = el('img', 'arb__palshot'); shot.src = typeImg(t); shot.alt = '';
      const x0 = a.left + a.width / 2 - fr.left - 12, y0 = a.top - fr.top, x1 = b.left + b.width / 2 - fr.left - 12, y1 = b.bottom - fr.top - b.height * 0.28;
      Object.assign(shot.style, { left: x0 + 'px', top: y0 + 'px' }); fx.appendChild(shot);
      shot.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `translate(${x1 - x0}px, ${y1 - y0}px) scale(1) rotate(360deg)`, opacity: 1 }], { duration: 380, easing: 'ease-in' }).onfinish = () => shot.remove();
    }
    setTimeout(() => { if (dmg) floatTxt('foe', '-' + dmg, '#ffb8e8'); const f = $('arbFoe'); if (f && !reduce()) { f.classList.remove('hit-ow'); void f.offsetWidth; f.classList.add('hit-ow'); } }, reduce() ? 0 : 360);
  }
  async function raidCreate() {
    try {
      await fsx().runTransaction(async (t) => {
        const x = await t.get(raidRef()); if (x.exists) return;
        t.set(raidRef(), { i: 0, hp: RAID.hp, max: RAID.hp, last: '', lastAt: 0, h: '' });
      });
    } catch (e) { console.warn('폭주 몬스터 만들기 실패', e); }
  }
  // 한 대 때리기: 트랜잭션으로 깎고, 0 이하면 내가 막타 → 다음 몬스터로
  // 여럿이 같은 문서를 한꺼번에 때리면, 읽고 쓰는 사이에 친구 공격이 먼저 들어가서 규칙이 막아요(permission-denied — 파이어베이스가 알아서 다시 해 주지 않는 오류).
  // 그땐 최신 체력으로 다시 계산해서 또 보내요. 잠깐 끊긴 인터넷도 여기서 버텨요 (모두 7초쯤). 그래도 안 되면 그때만 알려요
  const HIT_WAIT = [120, 300, 600, 1000, 1800, 3000];
  async function hitTx(fn) {
    for (let i = 0; ; i++) {
      try { return await fsx().runTransaction(fn); } catch (e) {
        if (i >= HIT_WAIT.length) throw e;
        await new Promise((r) => setTimeout(r, HIT_WAIT[i] * (0.6 + Math.random() * 0.8)));
      }
    }
  }
  let hitQ = Promise.resolve();
  const together = () => Date.now() - (RS.palAt || 0) < RAID.palMs;   // 친구도 방금 때렸어요
  // 경험치는 때릴 때마다 기기에 모으고(hold) 잠들거나 나갈 때 한 번에 저장해요. my.gain = { 몬스터 id: 이번 몬스터에게서 모은 양 } (보드·화면 글자용)
  function raidGain(my, id, n) {
    if (!id || !n) return;
    try { window.dispatchEvent(new CustomEvent('game2048:xp', { detail: { score: n, kind: 'raid', mon: id, hold: true } })); } catch (e) { /* 무시 */ }
    if (my && my.gain) my.gain[id] = (my.gain[id] || 0) + n;
  }
  const raidFlush = (quiet) => { try { window.dispatchEvent(new CustomEvent('game2048:xpflush', { detail: { quiet } })); } catch (e) { /* 무시 */ } };
  function raidHit(dmg) {
    if (B && B.boss) return BOSS.hit(dmg);
    dmg = Math.max(1, Math.min(RAID.cap, Math.round(dmg)));
    let killed = false, got = 0;
    const my = B && B.raid ? B : null, by = my && my.me ? { id: my.me.m.id, name: my.me.name } : null;   // 경험치는 때린 그 몬스터에게 (12/19)
    if (by) { my.lastBy = by.name; my.lastById = by.id; if (!my.gain) { my.gain = {}; my.xpPre = xpSnap(); } }   // 받기 전 파티 모습으로 경험치 보드
    hitQ = hitQ.then(() => hitTx(async (t) => {
      killed = false; got = 0;
      const x = await t.get(raidRef()); if (!x.exists) return;
      const d = x.data(), nhp = d.hp - dmg;
      killed = nhp <= 0; got = Math.min(dmg, d.hp);
      if (nhp > 0) t.update(raidRef(), { hp: nhp, h: myUid() });   // h = 방금 때린 사람 (친구 화면에서 그 몬스터가 공격하는 모습만, 기록은 안 남겨요)
      else t.update(raidRef(), { i: d.i + 1, hp: RAID.hp, max: RAID.hp, last: myUid(), lastAt: Date.now(), h: myUid() });
    })).then(() => {
      if (!by) return;
      const k = together() ? RAID.palK : 1; if (k > 1) my.palGot = true;
      raidGain(my, by.id, Math.round(got * RAID.hitXp * k));          // 때린 만큼
      if (killed) raidGain(my, by.id, Math.round(RAID.killXp * k));   // 막타
      if (B !== my || my.over) raidFlush(true); else drawTime();      // 때리고 바로 나갔으면 여기서 저장
    }).catch((e) => { console.warn('폭주 몬스터 때리기 실패', e); toast('공격이 전해지지 않았어요. 인터넷 연결을 확인해 주세요.'); });
    return hitQ;
  }
  // 모은 경험치를 몬스터마다 얼마씩 받는지 (마지막에 때린 몬스터가 맨 앞): 때린 몬스터 100%, 나머지 파티 SHARE (monster.js flushXp 와 같은 계산)
  function gainRows(my, g) {
    g = g || my.gain || {};
    const pre = my.xpPre || [], kid = my.lastById, sh = (M() && M().SHARE) || 0.3;
    const add = (id) => Object.keys(g).reduce((s, x) => s + (x === id ? g[x] : Math.floor(g[x] * sh)), 0);
    return pre.filter((p) => p.m.id === kid).concat(pre.filter((p) => p.m.id !== kid)).map((p) => ({ m: p.m, xp: p.xp, add: add(p.m.id), lead: p.m.id === kid }));
  }
  const nameOfUid = (uid) => (uid === myUid() ? '내가' : `${nick(RS.names && RS.names.get(uid))}님이`);
  function onRaidDoc(prev, d) {
    if (prev && d.h && d.h !== myUid() && (d.i !== prev.i || d.hp < prev.hp)) RS.palAt = Date.now();
    drawRaidCard();
    if (!B || !B.raid || B.boss || B.over) return;
    if (d.i !== B.raidI) { if (d.h && d.h !== myUid()) palHit(d.h, 0); raidSleep(d); return; }
    if (B.sleeping) return;
    const was = B.foe.hp;
    if (prev && prev.i === d.i && d.hp < prev.hp && d.h && d.h !== myUid()) palHit(d.h, prev.hp - d.hp);
    B.foe.hp = Math.max(0, d.hp); B.foe.max = d.max;
    if (was > d.hp && !B.saidHalf && d.hp / d.max <= 0.5) { B.saidHalf = true; cheer('half'); if (!B.sqHalf) { B.sqHalf = true; B.sqAt = Math.min(B.sqAt, Date.now() + 1500); } }
    drawBars();
  }
  // 잠들었어요: 💤 + 막타 친 사람 → 3초 뒤 다음 몬스터가 폭주하며 등장
  function raidSleep(d) {
    const my = B; B.raidI = d.i; B.sleeping = true; B.saidHalf = false;
    B.foe.hp = 0; drawTeam(); drawBars();   // 쓰러진 동안은 '유리' 표시도 내려요
    const foe = $('arbFoe'), fx = $('arbFx');
    if (foe) { const sp = foe.querySelector('.mspr'); if (sp) sp.replaceWith(M().sprite(B.foe.m, 1, RAID.scale, 'sleep')); foe.classList.add('asleep'); }
    raidMoodSet($('arbStage'), 'sleep');
    hitQ.then(() => {   // 보내던 마지막 한 대까지 더한 다음에 (체력 문서가 먼저 바뀌어 보일 수 있어요)
      const g = my.gain || {}, hit = Object.keys(g).length > 0, pal = my.palGot; my.gain = null; my.palGot = false;
      let bonus = false;
      if (hit) {   // 내가 한 대라도 때린 몬스터만 세요. 막타는 누가 쳐도 돼요
        my.run = (my.run || 0) + 1; bonus = my.run % RAID.run === 0;
        if (bonus) { const id = my.lastById; g[id] = (g[id] || 0) + RAID.runXp; raidGain(null, id, RAID.runXp); }
        raidFlush(true);
      }
      if (!fx || !fx.isConnected || B !== my || my.over) return;
      const k = el('div', 'arb__raidko');
      k.appendChild(el('b', '', '💤 잠재웠다!'));
      k.appendChild(el('span', '', [`${nameOfUid(d.last)} 막타!`, bonus ? `${my.run}마리째 보너스 +${xman(RAID.runXp)}` : hit && pal ? '같이 +20%' : ''].filter(Boolean).join(' · ')));
      if (hit) {
        const kid = my.lastById, rows = gainRows(my, g);
        if (rows.length && rows[0].m.id === kid) {   // 배틀 무대가 낮아서 마지막에 때린 몬스터 한 줄 + 나머지는 한 줄 글자로
          const bd = xpBoard(rows.slice(0, 1), reduce(), '', true), rest = rows.slice(1).map((r) => r.add), top = Math.max(0, ...rest);
          if (rest.length) bd.appendChild(el('small', 'arxp__mates', rest.every((n) => n === top) ? `파티 ${rest.length}마리도 +${xman(top)}씩` : `파티 ${rest.length}마리도 +${xman(Math.min(...rest))}~${xman(top)}`));
          k.appendChild(bd);
        }
        else k.appendChild(el('em', '', `⭐ ${my.lastBy || my.me.name} 경험치 +${nf(g[kid] || 0)}`));
      }
      fx.appendChild(k); setTimeout(() => k.remove(), RAID.sleepMs + (hit ? 700 : 0));   // 경험치 바가 다 찰 때까지 조금 더
      drawTime();
    });
    sfx(d.last === myUid() ? 'record' : 'bell');
    cheer('kill');
    B.lockUntil = Math.max(B.lockUntil, Date.now() + RAID.sleepMs); B.lockWhy = '다음 몬스터가 와요';
    setTimeout(() => {
      if (B !== my || my.over) return;
      const nd = RS.d || d;
      B.raidI = nd.i; B.sleeping = false;
      const f = raidFighter(nd);
      B.foe = Object.assign(fighterState(f), { hp: nd.hp, max: nd.max, nextAt: Infinity });
      const old = $('arbFoe');
      if (old) {
        const nf2 = el('div', 'arb__mon arb__mon--foe enter'); nf2.id = 'arbFoe'; nf2.appendChild(headBar('foe')); nf2.appendChild(M().sprite(f.m, 1, RAID.scale, 'idle'));
        old.replaceWith(nf2); setTimeout(() => nf2.classList.remove('enter'), 60);
      }
      const ob = document.querySelector('#arBattle .arbar--foe'); if (ob) ob.replaceWith(barEl('foe'));
      B.sqHalf = false; B.sqDone = false; B.sqAt = Math.max(B.sqAt, Date.now() + SQUAD.newMs);
      raidSky($('arbStage'), f.type); B.roarAt = Date.now() + ROAR.first;
      drawTeam(); drawBars(); say(RAID_SAY.hi); sfx('hype');   // 새 몬스터 타입에 맞춰 '유리' 표시 다시
    }, RAID.sleepMs);
  }
  // ---------- 폭주 느낌 (12/24): 기분 3단계 · 타입별 하늘 · 바닥 금·불티 · 포효 · 친구 합류 (css/raid.css) ----------
  // 보이는 것만이에요. 때리는 양·체력·보상은 그대로
  const MOODS = { rage: ['🔥', '폭주 중'], tired: ['💢', '지쳐 가요'], sleepy: ['💤', '꾸벅꾸벅'], sleep: ['💤', '쿨쿨'] };
  const raidMood = (d) => { const r = d.hp / Math.max(1, d.max); return r > 0.5 ? 'rage' : r > 0.2 ? 'tired' : 'sleepy'; };
  const ROAR = { first: 9000, every: [14000, 21000], say: { rage: ['크아아앙!!', '크르르르…!', '쿠오오오!'], tired: ['크으… 크르…', '크앙… 헥헥.', '그르르…'], sleepy: ['하아암…', '크르… 졸려…', '…음냐.'] } };
  function raidMoodSet(st, mood) { if (st && st.dataset.mood !== mood) st.dataset.mood = mood; }
  function raidDeco(st) {   // 몬스터 뒤: 마법진·빛기둥 / 앞: 떠오르는 불티와 돌조각
    const back = el('div', 'rdx rdx--back'), front = el('div', 'rdx rdx--front');
    ['rdx__pil', 'rdx__ring', 'rdx__ring rdx__ring--2'].forEach((c) => back.appendChild(el('i', c)));
    for (let k = 0; k < 16; k++) {
      const i = el('i', k % 4 === 3 ? 'rdx__rock' : 'rdx__em'), q = (n) => ((Math.sin((k + 1) * n) * 1e4) % 1 + 1) % 1;
      i.style.cssText = `--x:${(8 + q(12.9) * 84).toFixed(1)}%;--d:${(-q(78.2) * 4).toFixed(2)}s;--t:${(2.6 + q(37.7) * 2.2).toFixed(2)}s;--z:${4 + Math.floor(q(9.1) * 3)}px;--w:${((q(5.3) - 0.5) * 40).toFixed(0)}px`;
      front.appendChild(i);
    }
    ['Z', 'z', 'Z'].forEach((z, k) => { const e = el('b', 'rdx__z', z); e.style.setProperty('--d', (k * 0.7) + 's'); e.style.setProperty('--k', k); front.appendChild(e); });
    st.appendChild(back); st.appendChild(front);
  }
  // 하늘: 그 몬스터 타입의 날씨 그림을 빌려 와요 (공격 보너스는 없어요). 그려질 자리의 크기가 필요해서 화면에 붙은 다음에
  function raidSky(st, t) {
    if (!st || !window.AppWeather || st.dataset.sky === t) return;
    st.dataset.sky = t;
    requestAnimationFrame(() => { if (!st.isConnected || !st.clientWidth) { delete st.dataset.sky; return; } try { window.AppWeather.show(st, t, { from: 'foe', rm: reduce() }); } catch (e) { console.warn('레이드 하늘 그리기 실패', e); } });
  }
  // 포효: 14~21초마다. 반격은 아니고 무대만 흔들려요. 졸릴 땐 하품
  function raidRoar() {
    B.roarAt = Date.now() + ROAR.every[0] + Math.random() * (ROAR.every[1] - ROAR.every[0]);
    if (B.sleeping || B.sqOn || Date.now() - (B.lastCheer || 0) < 3000) { B.roarAt = Date.now() + 4000; return; }
    const md = raidMood({ hp: B.foe.hp, max: B.foe.max }), L = ROAR.say[md], st = $('arbStage'), foe = $('arbFoe'); if (!st || !foe) return;
    const b = el('div', 'rdx__say', L[Math.floor(Math.random() * L.length)]); foe.appendChild(b); setTimeout(() => b.remove(), 1900);
    if (md === 'sleepy') return;
    bsfx('dmaxStep', 'foe', md === 'rage' ? 1 : 0, 0.3);
    if (reduce()) return;
    st.classList.remove('rdroar', 'shake'); void st.offsetWidth; st.classList.add('rdroar'); if (md === 'rage') st.classList.add('shake');
    setTimeout(() => st.classList.remove('rdroar'), 1000);
  }
  // 친구가 들어왔어요 (신호가 새로 보인 사람)
  function raidJoin(p) {
    const st = $('arbStage'); if (!B || !B.raid || B.over || !st) return;
    const old = st.querySelectorAll('.rdjoin').length, m = M().monOf(p.m), e = el('div', 'rdjoin'); e.style.setProperty('--n', old);
    if (m) e.appendChild(M().sprite(m, Math.max(1, Math.min(3, +p.st || 1)), 0.3, 'happy'));
    e.appendChild(el('b', '', `${nick(RS.names && RS.names.get(p.uid))} 합류!`));
    st.appendChild(e); setTimeout(() => e.remove(), 2600); sfx('bell');
  }
  // 상대 체력 카드 아래: 기분 · 몇 번째 · 같이 있는 사람 수
  function drawRaidInfo() {
    const bar = document.querySelector('#arBattle .arbar--foe'), st = $('arbStage'); if (!bar || !B || !B.raid) return;
    if (B.boss) { BOSS.info(); return; }
    const md = B.sleeping ? 'sleep' : raidMood({ hp: B.foe.hp, max: B.foe.max }), n = present().length + 1, pal = together(), key = [md, B.raidI, n, pal].join();
    raidMoodSet(st, md);
    let w = bar.querySelector('.rdinfo'); if (w && w.dataset.k === key) return;
    if (!w) { w = el('div', 'rdinfo'); bar.appendChild(w); }
    w.dataset.k = key; w.textContent = '';
    w.appendChild(el('b', 'rdmood rdmood--' + md, MOODS[md].join(' ')));
    w.appendChild(el('span', '', pal ? '🤝 같이 +20%' : n > 1 ? `👥 ${n}명이 같이` : `${nf(B.raidI + (B.sleeping ? 0 : 1))}번째`));
  }
  // 챔피언 응원: 얼굴을 바꾸고 말풍선
  function cheer(kind) {
    if (!B || !B.raid) return;
    const now = Date.now();
    if (!kind && now < B.cheerAt) return;
    if (kind === 'combo' && now - (B.lastCheer || 0) < 6000) return;
    const list = CHEER[kind || 'any'], [bi, line] = list[Math.floor(Math.random() * list.length)];
    const face = $('arBattle') && $('arBattle').querySelector('.arb__face');
    if (face && face.tagName === 'IMG') { face.src = botImg(CHAMPS[bi]); face.classList.remove('pop'); void face.offsetWidth; face.classList.add('pop'); }
    say(`${CHAMPS[bi].name}: ${line}`);
    B.lastCheer = now; B.cheerAt = now + 18000 + Math.random() * 10000;
  }
  // ============ 챔피언 지원군 (12/19 사용자 아이디어) ============
  // 폭주 몬스터 화면에 있으면 가끔 챔피언 4~5명이 파트너와 같이 달려와 한 방씩 때려요. 막타는 언제나 플레이어 몫:
  // 체력이 stopHp 이하면 안 때리고 "마무리는 네 몫이야!", 때려도 체력은 1 아래로 안 내려가요 (규칙도 보통 공격은 hp > 0 만 받아요)
  // 누가 오나: 챔피언 로드에서 이긴 챔피언(mab 비트) 먼저, 모자라면 다른 챔피언으로 채움. 레드는 이긴 사람에게만 가끔.
  // 친구 화면엔 내 몬스터가 때린 것으로 보여요(raid 문서 h = 나). 기록은 안 남겨요
  const SQUAD = { firstMs: 25000, everyMs: [50000, 70000], newMs: 12000, n: [4, 5], hit: 60, stopHp: 200, stepMs: 650, redP: 0.35, scale: 0.55 };
  // 자리 (무대 안 % — 왼쪽·오른쪽 번갈아, 폭주 몬스터 양옆)
  const SQ_POS = [[10, 30], [90, 30], [23, 47], [77, 44], [8, 58]];
  // 지원 대사 [CHAMPS 번호 순서] (새로 쓴 대사)
  const SQ_SAY = ['나도 한 방 보탠다! 늦지 않았지?', '용의 숨결을 빌려주마.', '단단한 원석 한 방, 받아!', '물결처럼 우아하게!', '오늘의 협공, 기록해 둘게.',
    '허허, 늙은이도 한몫 거들지!', '나도 같이 할래! 간다!', '지원 무대, 막 올립니다!', '훈련의 성과다! 받아라!', '다 같이 가자! 이게 레이드지!',
    '약점은 계산해 뒀어. 여기야.', '…거든다.', '괜찮아, 금방 잠들게 해 줄게.', '……!'];
  const SQ_END = ['마무리는 네 몫이야!', '마지막 한 방은 네가 쳐!', '자, 막타는 네 차례야!'];
  function squadPick() {
    const mask = beatenMask(G() ? G().ownedList() : []), red = CHAMPS.length - 1;
    const shuf = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const all = CHAMPS.map((_, i) => i).filter((i) => i !== red);
    const won = shuf(all.filter((i) => mask & (1 << i))), rest = shuf(all.filter((i) => !(mask & (1 << i))));
    const n = SQUAD.n[0] + Math.floor(Math.random() * (SQUAD.n[1] - SQUAD.n[0] + 1));
    const out = won.concat(rest).slice(0, n);
    if ((mask & (1 << red)) && Math.random() < SQUAD.redP) out[out.length - 1] = red;
    return out;
  }
  // 한 대: 지금 몬스터(i)가 그대로고 체력이 stopHp 보다 많을 때만, 체력은 1 아래로 안 내려가요. 돌려주는 값 = 깎은 양 (0 = 안 때림)
  function squadHit(dmg, raidI) {
    let got = 0;
    hitQ = hitQ.then(() => hitTx(async (t) => {
      got = 0;
      const x = await t.get(raidRef()); if (!x.exists) return;
      const d = x.data(); if (d.i !== raidI || d.hp <= SQUAD.stopHp) return;
      const nhp = Math.max(1, d.hp - dmg); got = d.hp - nhp; if (got <= 0) return;
      t.update(raidRef(), { hp: nhp, h: myUid() });
    })).then(() => got).catch((e) => { console.warn('지원군 공격 실패', e); got = 0; return 0; });
    return hitQ;
  }
  function squad() {
    if (!B || !B.raid || B.over) return;
    const my = B, now = Date.now();
    B.sqAt = now + SQUAD.everyMs[0] + Math.random() * (SQUAD.everyMs[1] - SQUAD.everyMs[0]);
    if (B.sleeping || B.sqOn || now < B.goAt) { B.sqAt = now + 4000; return; }
    const stage = $('arbStage'); if (!stage || !M()) return;
    const finishLine = (ci) => { if (B.sqDone) return; B.sqDone = true; sqFace(ci); say(`${CHAMPS[ci].name}: ${SQ_END[Math.floor(Math.random() * SQ_END.length)]}`); };
    const list = squadPick();
    if (B.foe.hp <= SQUAD.stopHp) { finishLine(list[0]); return; }
    B.sqOn = true;
    const rm = reduce(), raidI = B.raidI, foeT = B.foe.type;
    const wrap = el('div', 'arsq' + (rm ? ' arsq--rm' : '')); wrap.id = 'arbSquad';
    const ban = el('div', 'arsq__ban'); ban.appendChild(el('b', '', '📣 챔피언 지원군!')); ban.appendChild(el('small', '', `${list.length}명이 달려왔어요 · 막타는 내 몫`)); wrap.appendChild(ban);
    const mates = list.map((ci, k) => {
      const c = CHAMPS[ci], m = M().monOf(c.mon); if (!m) return null;
      const [x, y] = SQ_POS[k % SQ_POS.length], t = typeOf(c.mon);
      const e = el('div', 'arsq__mate' + (x < 50 ? ' arsq__mate--l' : ' arsq__mate--r'));
      e.style.left = x + '%'; e.style.bottom = y + '%'; e.style.setProperty('--d', (k * 110) + 'ms'); e.style.setProperty('--tc', (TYPES[t] || TYPES.cosmic).c);
      e.appendChild(M().sprite(m, 3, SQUAD.scale, 'idle'));   // 지원군은 모두 3단 (12/19 사용자)
      const fc = faceEl(c, 'arsq__face'); e.appendChild(fc);
      wrap.appendChild(e);
      return { ci, c, t, e };
    }).filter(Boolean);
    stage.appendChild(wrap);
    void wrap.offsetWidth; wrap.classList.add('in');
    bsfx('gong', '', null, 0.35); sfx('hype');
    const T0 = rm ? 500 : 1300;
    let stopped = false;
    mates.forEach((q, k) => {
      setTimeout(() => {
        if (B !== my || my.over || stopped || B.raidI !== raidI) return;
        if (B.foe.hp <= SQUAD.stopHp) { stopped = true; finishLine(q.ci); return; }
        const dmg = Math.round(SQUAD.hit * mult(q.t, foeT));
        sqFace(q.ci); say(`${q.c.name}: ${SQ_SAY[q.ci]}`);
        sqShot(q);
        squadHit(dmg, raidI).then((got) => {
          if (B !== my || my.over) return;
          if (!got) { if (!stopped) { stopped = true; finishLine(q.ci); } return; }
          B.foe.hp = Math.max(1, B.foe.hp - got); drawBars();
          floatTxt('foe', '-' + got + (mult(q.t, foeT) > 1 ? ' 효과 굉장!' : ''), '#ffd54a');
          if (B.foe.hp <= SQUAD.stopHp && k === mates.length - 1) finishLine(q.ci);
        });
      }, T0 + k * SQUAD.stepMs);
    });
    setTimeout(() => {
      if (B === my) B.sqOn = false;
      wrap.classList.add('out'); setTimeout(() => wrap.remove(), rm ? 0 : 600);
    }, T0 + mates.length * SQUAD.stepMs + (rm ? 600 : 1100));
  }
  function sqFace(ci) {
    const face = $('arBattle') && $('arBattle').querySelector('.arb__face');
    if (face && face.tagName === 'IMG') { face.src = botImg(CHAMPS[ci]); face.classList.remove('pop'); void face.offsetWidth; face.classList.add('pop'); }
    if (B) { B.lastCheer = Date.now(); B.cheerAt = Math.max(B.cheerAt, Date.now() + 9000); }
  }
  // 지원 한 방 연출: 파트너가 뛰어오르고 타입 아이콘이 날아가 폭주 몬스터에서 터져요
  function sqShot(q) {
    const fx = $('arbFx'), foe = $('arbFoe'), e = q.e, hex = (TYPES[q.t] || TYPES.cosmic).c;
    e.classList.remove('hop'); void e.offsetWidth; e.classList.add('hop');
    bsfx('skill', 'foe', q.t, 0.25);
    if (!fx || reduce() || !e.animate) { fxLoad(); fxPlay('boom', 'foe', 'me', hex, false); return; }
    const fr = fx.getBoundingClientRect(), a = e.getBoundingClientRect(), b = foe ? foe.getBoundingClientRect() : fr;
    const shot = el('img', 'arb__palshot arsq__shot'); shot.src = typeImg(q.t); shot.alt = '';
    const x0 = a.left + a.width / 2 - fr.left - 12, y0 = a.top + a.height * 0.3 - fr.top, x1 = b.left + b.width / 2 - fr.left - 12, y1 = b.bottom - fr.top - b.height * 0.4;
    Object.assign(shot.style, { left: x0 + 'px', top: y0 + 'px' }); fx.appendChild(shot);
    shot.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `translate(${x1 - x0}px, ${y1 - y0}px) scale(1.15) rotate(360deg)`, opacity: 1 }], { duration: 340, easing: 'ease-in' }).onfinish = () => shot.remove();
    setTimeout(() => {
      fxLoad(); fxPlay('boom', 'foe', 'me', hex, false);
      const f = $('arbFoe'); if (f) { f.classList.remove('hit-ow'); void f.offsetWidth; f.classList.add('hit-ow'); }
    }, 330);
  }
  function startRaid(ev, bf, bhp, boss) {   // bf·bhp·boss = 대장 레이드 (boss.js 가 불러요)
    const me = myFighter(); if (!me) { toast('함께하는 몬스터가 있어야 해요'); return; }
    const d = boss ? Object.assign({ i: -1 }, bhp) : RS.d; if (!d) { toast('폭주 몬스터를 불러오는 중이에요'); return; }
    raidListen();
    const foe = boss ? bf : raidFighter(d);
    stop(); B = null;
    presListen(); if (!boss) presBeat();
    B = {
      idx: -1, meTeam: ((t, b) => t.map((f) => fighterState(f, b)))(...((t) => [t, bondOf(t)])(myTeam().length ? myTeam() : [me])), foe: Object.assign(fighterState(foe), { hp: d.hp, max: d.max }), meI: 0, foeI: 0, t0: Date.now(), end: Infinity, over: false, revived: false,
      combo: 0, solved: 0, maxCombo: 0, pz: null, pzAt: 0, moves: 0, easy: 0, lockUntil: 0, botN: 0, haste: 0, tick: 0, burnTick: { me: 0, foe: 0 },
      ghost: null, rec: null, raid: true, raidI: d.i, saidHalf: d.hp / d.max <= 0.5, boss: boss || null
    };
    if (boss) presBeat();
    B.me = B.meTeam[0];   // 레이드도 파티 교체 (12/19 사용자): 체력바 아래 얼굴을 눌러 바꿔요, 반격이 없어서 체력은 그대로
    const intro = boss ? BOSS.introMs() : reduce() ? 1500 : 3000;
    B.goAt = B.t0 + intro; B.t0 = B.goAt; B.foe.nextAt = Infinity; B.cheerAt = B.goAt + 6000; B.beatAt = Date.now() + RAID.beatMs; B.roarAt = B.goAt + ROAR.first;
    if (boss) { B.end = B.goAt + BOSS.N.ms; B.foe.nextAt = B.goAt + BOSS.N.iv; }
    B.sqAt = B.goAt + SQUAD.firstMs; B.sqHalf = B.saidHalf; B.sqDone = false;
    buildBattle(); drawParty(); drawRaidCard();
    nextPuzzle();
    if (boss) BOSS.intro(); else countdown();
    B.tick = setInterval(loop, 100);
    document.documentElement.classList.add('arena-lock');
  }
  // 대장 레이드 (boss.js): 배틀에서 필요한 것만 넘겨요
  // 미로 5층 주인의 필살기 (dungeon-boss.js)
  const DBS = window.DunBoss({ B: () => B, el, $, M, TYPES, RAGE_SK, rage: (t) => RAGE_SK[t] || RAGE_SK.cosmic, reduce, anim, hitMe, drawBars, checkEnd, hold, rageFx, fxPlay, boardFx, shakeBoard, drawBoard, floatTxt, bsfx, sfx, minMoves, typeIc: drawTypeIc, typeOf, botDmax, grow: growMe, rally: () => PALS.all() }), PALS = window.DunPals({ B: () => B, el, $, M, TYPES, typeOf, mult, reduce, fxPlay, floatTxt, bsfx, drawBars, checkEnd, botDmax });
  const BOSS = window.AppBoss({
    el, nf, $, M, G, toast, sfx, TYPES, typeOf, strongVs, typeTag, hashOf, dayOf, xman, xpBoard, cloudOn, reduce, floatTxt, say, hitMe, palHit, hitTx, present, drawBars,
    uid: myUid, B: () => B, tab: () => tab, ready: () => !!myFighter(), onScreen: () => !!document.querySelector('.screen--arena.active'),
    nameOf: (u) => nick(RS.names && RS.names.get(u)),
    start: (f, hp, boss) => startRaid(null, f, hp, boss), close,
    attack: (f) => attack(f, B.me, 1, { basic: true }),
    pure: (n) => pureHit(B.foe, B.me, n, B.foe.type),
    shake() { const st = $('arbStage'); if (!st || reduce()) return; st.classList.remove('shake'); void st.offsetWidth; st.classList.add('shake'); },
    fight(ms) {   // 등장 장면이 끝나면 (또는 눌러서 넘기면) 여기서부터 3분
      if (!B || !B.boss || B.over) return; const n = Date.now(), fx = $('arbFx'), a = $('arbMe');
      B.goAt = B.t0 = B.pzAt = n + ms; B.end = B.goAt + BOSS.N.ms; B.foe.nextAt = B.goAt + BOSS.N.iv; B.roarAt = B.goAt + ROAR.first; B.cheerAt = B.goAt + 6000;
      if (a) a.classList.remove('enter'); bsfx('gong', '', null, 0.3);
      if (fx) { const d = el('div', 'arb__cd arb__cd--go', 'FIGHT!'); fx.appendChild(d); setTimeout(() => d.remove(), 900); }
    },
    gainStart(my, by) { if (by) { my.lastBy = by.name; my.lastById = by.id; if (!my.gain) { my.gain = {}; my.xpPre = xpSnap(); } } },
    gain(my, id, n) { raidGain(my, id, n); if (B === my && !my.over) drawTime(); else raidFlush(true); },
    gainRows, flush: raidFlush, partyXp: (n) => { try { window.dispatchEvent(new CustomEvent('game2048:xp', { detail: { score: n, kind: 'raid' } })); } catch (e) { /* 무시 */ } },
    stop(why) { const b = B; stop(); presBeat(true); if (why !== 'quit') koFx(b, why === 'kill', why !== 'time'); }
  });
  // 입구 '💗 폭주 몬스터' 탭 카드
  let howOpen = false;
  function drawRaidCard() {
    const box = $('arRaid'); if (!box || tab !== 'raid') return;
    if (B && B.raid && !B.over) { box.textContent = ''; return; }   // 배틀 중엔 뒤에서 하늘 그림이 돌지 않게 비워 둬요 (나오면 다시 그려요)
    const keep = box.querySelector('.arraid__scene');
    [...box.childNodes].forEach((x) => { if (x !== keep) x.remove(); });
    if (keep && (!cloudOn() || RS.err || !RS.d)) keep.remove();
    if (!cloudOn()) { box.appendChild(el('p', 'foot', '로그인하면 함께할 수 있어요.')); return; }
    if (RS.err) { box.appendChild(el('p', 'foot', '폭주 몬스터를 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.')); return; }
    const d = RS.d; if (!d) { box.appendChild(el('p', 'foot', '불러오는 중이에요...')); return; }
    const m = raidMon(d.i), t = typeOf(m.id), me = myFighter(), tm = myTeam(), md = raidMood(d);
    // 무대: 뒤에 폭주 몬스터, 앞에 나 + 지금 때리는 친구들. 체력만 바뀌면 무대는 그대로 둬요 (하늘이 처음부터 다시 그려지지 않게)
    const pals = present().slice(0, 4), mine = tm.length ? tm.slice(0, 1) : me ? [me] : [];   // 내 쪽은 파티 1번만 (12/24 사용자: 파티 전부는 안 보여도 돼요)
    const key = [d.i, mine.map((f) => f.m.id + f.stage), pals.map((p) => p.uid + p.m + p.st + nick(RS.names && RS.names.get(p.uid)))].join('|');
    let sc = keep && keep.dataset.k === key ? keep : null;
    if (!sc) {
      sc = el('div', 'arraid__scene'); sc.dataset.k = key;
      raidDeco(sc);
      const mon = el('div', 'arraid__mon'); mon.appendChild(M().sprite(m, 1, 2.2, 'idle')); sc.appendChild(mon);
      sc.appendChild(el('b', 'arraid__no', `${nf(d.i + 1)}번째`));
      const g = el('div', 'arraid__g'); g.appendChild(el('i', 'arbar__gr mg-' + M().gradeOf(m.g).id, M().gradeOf(m.g).name)); g.appendChild(typeTag(t, true)); sc.appendChild(g);
      const row = el('div', 'arraid__row');
      const put = (x, st, sz, name, cls) => { const w = el('div', 'arraid__p' + (cls || '')); w.appendChild(M().sprite(x, st, sz, 'idle')); if (name) w.appendChild(el('span', 'arb__tag' + (cls ? ' arb__tag--me' : ''), name)); return w; };
      const L = pals.map((p) => { const x = M().monOf(p.m); return x && put(x, Math.max(1, Math.min(3, +p.st || 1)), 0.5, nick(RS.names && RS.names.get(p.uid))); }).filter(Boolean);
      L.forEach((e, k) => { if (k % 2) row.appendChild(e); else row.insertBefore(e, row.firstChild); });
      if (mine[0]) row.insertBefore(put(mine[0].m, mine[0].stage, 0.6, '나', ' arraid__p--me'), row.children[Math.ceil(L.length / 2)] || null);
      sc.appendChild(row);
    }
    raidMoodSet(sc, md);
    if (sc !== keep) { if (keep) keep.remove(); box.appendChild(sc); }
    raidSky(sc, t);
    const nm = el('div', 'arraid__name'); nm.appendChild(el('b', '', '폭주 ' + M().nameOf(m, 1))); nm.appendChild(el('span', 'rdmood rdmood--' + md, MOODS[md].join(' '))); box.appendChild(nm);
    const hp = el('div', 'arraid__hp arraid__hp--' + md); const hi = el('i'); hi.style.width = Math.max(0, d.hp / d.max * 100) + '%'; hp.appendChild(hi); hp.appendChild(el('em', '', `${nf(Math.max(0, d.hp))} / ${nf(d.max)}`)); box.appendChild(hp);
    const np = present().length;
    box.appendChild(el('p', 'arraid__now' + (np ? ' on' : ''), np ? `🔥 지금 친구 ${np}명이 때리는 중!` : '지금은 아무도 없어요. 친구를 불러 같이 때려요'));
    const go = el('button', 'btn arraid__go', '💗 잠재우러 가기'); go.type = 'button'; go.disabled = !me;
    go.addEventListener('click', startRaid);
    const bs = el('div', 'arraid__btns'); bs.appendChild(go); if (window.AppRaidCall) bs.appendChild(window.AppRaidCall.button('btn btn--sub')); box.appendChild(bs);
    // 숫자 세 칸
    const next = (Math.floor(d.i / 50) + 1) * 50, inf = el('div', 'arraid__inf');
    [['내 공격', me ? muTxt(me.type, t) : '-', me ? me.name : '몬스터가 필요해요'], ['경험치', '최대 ' + xman(RAID.killXp + RAID.hp * RAID.hitXp), `막타 ${xman(RAID.killXp)} 포함`], ['잠재운 몬스터', nf(d.i) + '마리', `${nf(next)}까지 ${next - d.i}마리`]].forEach(([a, b, c]) => {
      const x = el('div'); x.appendChild(el('small', '', a)); x.appendChild(el('b', '', b)); x.appendChild(el('span', '', c)); inf.appendChild(x);
    });
    box.appendChild(inf);
    if (d.last) box.appendChild(el('p', 'arraid__stat', `👑 마지막 막타 · ${d.last === myUid() ? '나' : nick(RS.names && RS.names.get(d.last))}`));
    // 다음에 올 몬스터 (순서가 정해져 있어요)
    const nx = el('div', 'arraid__next'); nx.appendChild(el('small', '', '다음에 폭주할 몬스터'));
    const nr = el('div', 'arraid__nr');
    for (let k = 1; k <= 4; k++) {
      const x = raidMon(d.i + k), ty = typeOf(x.id), c = el('div', 'arraid__nc'); c.style.setProperty('--tc', TYPES[ty].c);
      c.appendChild(M().sprite(x, 1, 0.85, 'idle')); const ic = el('img'); ic.src = typeImg(ty); ic.alt = TYPES[ty].name; c.appendChild(ic); c.appendChild(el('span', '', M().nameOf(x, 1))); nr.appendChild(c);
    }
    nx.appendChild(nr); box.appendChild(nx);
    const how = el('details', 'arraid__how'); how.open = howOpen; how.addEventListener('toggle', () => { if (how.isConnected) howOpen = how.open; });
    how.appendChild(el('summary', '', '어떻게 하나요?'));
    const ul = el('ul');
    ['퍼즐을 풀면 때려요. 반격도 시간 제한도 없어요.', `때린 만큼 경험치를 받아요. 한 마리를 혼자 다 때리면 ${nf(RAID.hp * RAID.hitXp)}이에요.`, `막타를 치면 ${nf(RAID.killXp)}을 더 받아요.`, '친구도 1분 안에 같이 때렸으면 둘 다 경험치 +20%!', `나가지 않고 ${RAID.run}마리를 재울 때마다 보너스 ${nf(RAID.runXp)}. 막타는 친구가 쳐도 괜찮아요.`, '파티의 나머지 몬스터도 30%씩 같이 자라요.', '체력바 아래 얼굴을 누르면 파티 몬스터를 바꿔요.', `가끔 챔피언 ${SQUAD.n[0]}~${SQUAD.n[1]}명이 도와주러 와요. 막타는 언제나 내 몫!`, '📣 친구 부르기를 누르면 알림을 켠 친구 폰으로 알림이 가요.'].forEach((x) => ul.appendChild(el('li', '', x)));
    how.appendChild(ul); box.appendChild(how);
  }

  // ============ 입구 화면 ============
  let pickIdx = -1;
  // 파티 얼굴 줄 (누르면 그 몬스터 정보 카드)
  function partyPics(team, opts) {
    opts = opts || {};
    const pics = el('div', 'armine__pics' + (opts.cls ? ' ' + opts.cls : ''));
    team.forEach((f, k) => {
      const c = el('button', 'armine__pm armine__pm--gr mg-' + f.m.g + (k === 0 && opts.crown ? ' on' : '')); c.type = 'button'; c.setAttribute('aria-label', f.name + ' 정보');
      c.style.setProperty('--tc', TYPES[f.type].c);
      c.appendChild(M().sprite(f.m, f.stage, opts.sc || 0.42, 'idle'));
      const ty = el('img', 'armine__pmty'); ty.src = typeImg(f.type); ty.alt = ''; c.appendChild(ty);
      c.appendChild(el('i', 'armine__pmgr', M().gradeOf(f.m.g).name));
      c.addEventListener('click', (e) => { e.stopPropagation(); monPop(f, opts.who); });
      pics.appendChild(c);
    });
    return pics;
  }
  // 기술 고르기 상자 (몬스터 상세에서, 12/18 무료). 2단 기술 4개 중 1개, 3단 기술 4개 중 1개 (전설은 3단이 고유 기술)
  function skillBox(m, stage, redraw) {
    const t = typeOf(m.id), uid = myUid(), cur = skillsOf(uid, m.id, 3), box = el('div', 'arsk');
    box.style.setProperty('--tc', TYPES[t].c);
    const save = async (a, b) => {
      if (busySk) return; busySk = true;
      try {
        await G().monTx((c) => { c.owned = c.owned.filter((x) => { const r = MNS_RE.exec(String(x)) || MNB_RE.exec(String(x)); return !(r && r[1] === m.id); }); c.owned.push(`mns:${m.id}:${a}:${b}`); return c; });   // 3단 기술을 고르면 끼운 비급서는 빼요
        synced = false; sfx('click'); toast('기술을 바꿨어요');
      } catch (e) { toast('기술을 못 바꿨어요. 다시 해 주세요'); }
      busySk = false; if (redraw) redraw();
    };
    const sec = (title, idx, on, lock, pickFn) => {
      const h = el('div', 'arsk__h'); h.appendChild(el('span', '', title)); h.appendChild(el('small', '', lock ? '' : '눌러서 바꾸기 · 무료')); box.appendChild(h);
      const g = el('div', 'arsk__g');
      idx.forEach((i) => { const sk = SKILLS[t][i], c = el('button', 'arsk__c' + (i === on ? ' on' : '')); c.type = 'button'; c.appendChild(el('b', '', sk.name)); c.appendChild(elN('small', '', sk.desc)); c.disabled = !!lock; if (!lock && i !== on) c.addEventListener('click', () => pickFn(i)); g.appendChild(c); });
      box.appendChild(g);
      if (lock) box.appendChild(el('p', 'arsk__lock', lock));
    };
    sec('⚔️ 결투장 기술 (2단)', S2, cur.a, stage < 2 ? '2단이 되면 쓸 수 있어요' : '', (i) => save(i, cur.b));
    if (SIG[m.id]) {
      const s = el(cur.book ? 'button' : 'div', 'arsk__sig' + (cur.book ? ' arsk__sig--off' : '')); s.appendChild(el('b', '', `👑 전설 기술 「${SIG[m.id].name}」` + (stage < 3 ? ' · 3단이 되면' : '') + (cur.book ? ' · 눌러서 다시 쓰기' : ''))); s.appendChild(elN('small', '', SIG[m.id].desc)); box.appendChild(s);
      if (cur.book) { s.type = 'button'; s.addEventListener('click', () => save(cur.a, cur.b)); }
    } else sec('🌟 3단 기술', S3, cur.book ? -1 : cur.b, stage < 3 ? '3단이 되면 하나 더 생겨요' : '', (i) => save(cur.a, i));
    box.appendChild(bookBox(m, stage, cur, redraw));
    return box;
  }
  // 비급서 상자 (12/21): 무속성 + 다른 타입 6개 칩. 처음 누르면 '한 번 더 누르면 사기', 가진 건 누르면 이 몬스터 3단 칸에 끼우기(다른 몬스터에서 빠져요)
  let bookTab = 'neu';
  function bookBox(m, stage, cur, redraw) {
    const t = typeOf(m.id), A = M(), list = (G() && G().ownedList()) || [], own = booksOwned(list), wrap = el('div', 'arbk');
    const h = el('div', 'arsk__h'); h.appendChild(el('span', '', '📜 비급서')); h.appendChild(el('small', '', `골드 ${nf((G() && G().gold) || 0)}`)); wrap.appendChild(h);
    wrap.appendChild(el('p', 'arbk__info', SIG[m.id] ? '골드로 배워서 전설 기술 대신 3단 칸에 끼워요. 한 번 사면 계속 내 것, 다른 몬스터로 옮기기는 무료!' : '골드로 배워서 3단 칸에 끼워요. 한 번 사면 계속 내 것, 다른 몬스터로 옮기기는 무료!'));
    const chips = el('div', 'arbk__chips');
    const tabs = ['neu'].concat(Object.keys(TYPES).filter((x) => x !== t && SKILLS[x]));
    if (!tabs.includes(bookTab)) bookTab = 'neu';
    tabs.forEach((k) => {
      const c = el('button', 'arbk__chip' + (k === bookTab ? ' on' : '')); c.type = 'button';
      if (k === 'neu') c.textContent = '무속성'; else { c.style.setProperty('--tc', TYPES[k].c); const im = el('img'); im.src = typeImg(k); im.alt = ''; c.appendChild(im); c.appendChild(document.createTextNode(TYPES[k].name)); }
      c.addEventListener('click', () => { bookTab = k; wrap.replaceWith(bookBox(m, stage, cur, redraw)); });
      chips.appendChild(c);
    });
    wrap.appendChild(chips);
    if (bookTab !== 'neu') wrap.appendChild(el('p', 'arbk__info arbk__info--far', `다른 타입 기술은 서툴러서 쓰고 나면 기술 게이지가 ${FAR_DEBT}만큼 늦게 차요. 2단 기술 ${nf(BOOK_PRICE.s2)} · 3단 기술 ${nf(BOOK_PRICE.s3)}골드`));
    const g = el('div', 'arsk__g arbk__g');
    const items = bookTab === 'neu' ? NEU : SKILLS[bookTab];
    items.forEach((k) => {
      const id = k.id, have = !!own[id], on = cur.book === id, user = have ? bookUser(id, list) : '', price = bookPrice(id);
      const c = el('button', 'arsk__c arbk__c' + (on ? ' on' : '') + (have ? ' arbk__c--have' : '')); c.type = 'button';
      c.style.setProperty('--tc', bookTab === 'neu' ? NEU_C : TYPES[bookTab].c);
      c.appendChild(el('b', '', k.name)); c.appendChild(elN('small', '', k.desc));
      const um = user && user !== m.id ? A.monOf(user) : null;
      const foot = el('em', 'arbk__foot', on ? (stage < 3 ? '끼움 · 3단이 되면 써요' : '이 몬스터가 쓰는 중') : have ? (um ? `${A.nameOf(um, 3)}가 쓰는 중 · 눌러서 가져오기` : '가진 비급서 · 눌러서 끼우기') : `🪙 ${nf(price)}`);
      c.appendChild(foot);
      c.addEventListener('click', async () => {
        if (on || busySk) return;
        if (!have && !c.classList.contains('arm')) {
          wrap.querySelectorAll('.arbk__c.arm').forEach((x) => { x.classList.remove('arm'); x.querySelector('.arbk__foot').textContent = x.dataset.foot; });
          c.dataset.foot = foot.textContent; c.classList.add('arm'); foot.textContent = `한 번 더 누르면 ${nf(price)}골드로 사요`; sfx('click');
          setTimeout(() => { if (c.isConnected && c.classList.contains('arm')) { c.classList.remove('arm'); foot.textContent = c.dataset.foot; } }, 4000);
          return;
        }
        busySk = true;
        try {
          await G().monTx((x) => {
            const o = x.owned;
            if (!have) { if (o.includes('mnq:' + id)) throw new Error('have'); if (x.gold < price) throw Object.assign(new Error('골드가 모자라요.'), { user: true }); x.gold -= price; o.push('mnq:' + id); }
            x.owned = o.filter((v) => { const r = MNB_RE.exec(String(v)); return !(r && (r[1] === m.id || r[2] === id)); });
            x.owned.push(`mnb:${m.id}:${id}`);
            return x;
          });
          synced = false; sfx(have ? 'click' : 'coin'); toast(have ? `「${k.name}」 비급서를 끼웠어요` : `「${k.name}」 비급서를 배웠어요!`);
        } catch (e) { toast(e && e.user ? e.message : (e && /모자/.test(String(e.message)) ? '골드가 모자라요' : '비급서를 못 바꿨어요. 다시 해 주세요')); }
        busySk = false; if (redraw) redraw();
      });
      g.appendChild(c);
    });
    wrap.appendChild(g);
    return wrap;
  }
  let busySk = false;
  // 몬스터 정보 카드 (가운데 작은 창, 아무 데나 누르면 닫혀요)
  function monPop(f, who) {
    const old = document.querySelector('.armonpop'); if (old) old.remove();
    const A = M(), g = A.gradeOf(f.m.g), ov = el('div', 'armonpop'), card = el('div', 'armonpop__card mg-' + g.id);
    card.style.setProperty('--tc', TYPES[f.type].c);
    card.appendChild(A.gradeBar(f.m, 'armonpop__gr'));
    if (who) card.appendChild(el('small', 'armonpop__who', who));
    const spr = el('div', 'armonpop__spr'); spr.appendChild(A.sprite(f.m, f.stage, 1.2, 'idle')); card.appendChild(spr);
    const nm = el('div', 'armonpop__nm'); nm.appendChild(el('b', '', f.name)); card.appendChild(nm);
    const tl = el('div', 'armonpop__ty'); tl.appendChild(typeTag(f.type)); tl.appendChild(el('span', '', `${f.stage}단`)); card.appendChild(tl);
    const st = el('div', 'armonpop__st');
    [['⚔️ 전투력', nf(Math.round(f.pow))], ['❤️ 체력', nf(Math.round(f.pow * BAL.hp))], ['💥 공격', nf(Math.round(f.pow * BAL.atk))]].forEach(([k, v]) => { const c = el('div'); c.appendChild(el('small', '', k)); c.appendChild(el('b', '', v)); st.appendChild(c); });
    card.appendChild(st);
    { const tr = traitOf(f.m, f.stage), p = el('p', 'armonpop__sk armonpop__tr'); p.appendChild(el('b', '', `✨ 특성 「${tr.name}」${trUp(f) ? ' 3단 강화' : ''}`)); p.appendChild(elN('span', '', tr.desc)); card.appendChild(p); }
    [[f.skill, '기술'], [f.skill2, '3단 기술']].forEach(([sk, lab]) => { if (sk) { const p = el('p', 'armonpop__sk'); p.appendChild(el('b', '', `${lab} 「${sk.name}」`)); p.appendChild(elN('span', '', sk.desc)); card.appendChild(p); } });
    if (!f.skill) card.appendChild(el('p', 'armonpop__sk armonpop__sk--no', '기술은 2단부터 생겨요'));
    const me = myFighter();
    if (me && !f.xp && f.xp !== 0) {   // 상대 몬스터면 내 파티 1번과 상성
      const give = muTxt(me.type, f.type), take = muTxt(f.type, me.type);
      card.appendChild(el('p', 'armonpop__mu', `내 ${me.name} 공격 ${give} · 받는 공격 ${take}`));
    }
    card.appendChild(el('small', 'armonpop__x', '아무 데나 누르면 닫혀요'));
    ov.appendChild(card);
    ov.addEventListener('click', () => ov.remove());
    document.body.appendChild(ov);
    sfx('click');
  }
  function renderLobby() {
    if (!$('arenaScreen')) return;
    const me = myFighter(), mine = $('arMine');
    mine.textContent = '';
    if (!me) {
      mine.appendChild(el('p', 'foot', '함께하는 몬스터가 있어야 결투장에 들어갈 수 있어요.'));
      const b = el('button', 'btn', '🥚 알뽑기 하러 가기'); b.type = 'button'; b.dataset.go = 'mon'; mine.appendChild(b);
    } else {
      // 12/24: 챔피언 정보 칸과 같은 모양 (무대 → 숫자 세 칸 → 기술 → 파티)
      const s = el('button', 'armine__scene'); s.type = 'button'; s.setAttribute('aria-label', me.name + ' 정보');
      s.appendChild(M().monScene(me.m, me.stage, { lab: '⚔️ 파티 1번', bg: './images/arena/stage.webp' })); s.addEventListener('click', () => monPop(me, '내 파티 1번 몬스터')); mine.appendChild(s);
      const info = el('div', 'armine__info'), st = el('div', 'ardet__st');
      [['⚔️ 전투력', nf(me.pow), me.stage < 3 ? `${me.stage}단이라 ×${STAGE_MUL[me.stage - 1]}` : ''], ['❤️ 체력', nf(Math.round(me.pow * BAL.hp))], ['💥 공격', nf(Math.round(me.pow * BAL.atk))]]
        .forEach(([k, v, sub]) => { const c = el('div'); c.appendChild(el('small', '', k)); c.appendChild(el('b', '', v)); if (sub) c.appendChild(el('em', '', sub)); st.appendChild(c); });
      info.appendChild(st);
      const sk = (lab, k, sig) => { const c = el('div', 'armine__sk' + (sig ? ' sig' : '')), h = el('div'); h.appendChild(el('small', '', lab)); h.appendChild(el('b', '', k.name)); c.appendChild(h); c.appendChild(elN('p', '', k.desc)); info.appendChild(c); };
      if (me.skill) sk('기술', me.skill);
      if (me.skill2) sk(me.skill2.sig ? '👑 전설 기술' : '3단 기술', me.skill2, me.skill2.sig);
      if (!me.skill2) info.appendChild(el('p', 'armine__next', me.skill ? '3단으로 진화하면 기술이 하나 더 생겨요' : '기술은 2단으로 진화하면 생겨요'));
      mine.appendChild(info);
      // 같이 나가는 파티
      const team = myTeam(), row = el('div', 'armine__team'), th = el('div', 'ardet__h');
      th.appendChild(el('b', '', `내 파티 ${team.length}마리`)); th.appendChild(el('small', '', team.length > 1 ? '앞에서부터 차례로 싸워요' : '4마리까지 같이 싸울 수 있어요')); row.appendChild(th);
      row.appendChild(partyPics(team, { crown: true, who: '내 파티' }));
      const bc = window.AppBond && window.AppBond.chips(team.map((f) => f.m.id)); if (bc) row.appendChild(bc);
      const g = el('button', 'btn btn--sub armine__go', team.length < 4 ? '✏️ 파티 꾸리기' : '✏️ 파티 바꾸기'); g.type = 'button'; g.addEventListener('click', () => openPartyEd()); row.appendChild(g);
      const ab = el('button', 'btn btn--sub armine__go', '💎 속성 각성·방어 작전'); ab.type = 'button'; ab.addEventListener('click', openAw); row.appendChild(ab);
      mine.appendChild(row);
    }
    const p = progress(G() ? G().ownedList() : []);
    weekBots();
    $('arWeek').textContent = `이번 주 ${p.week} / ${BOTS.length}`;
    const road = $('arRoad'); road.textContent = '';
    BOTS.forEach((b, i) => {
      const n = i + 1, st = n <= p.week ? 'ok' : n === p.week + 1 ? 'now' : 'lock';
      const c = el('button', 'arroad__b arroad__b--' + st + (pickIdx === i ? ' on' : '')); c.type = 'button';
      const im = el('img'); im.src = botImg(b); im.alt = b.name; c.appendChild(im);
      const t = el('img', 'arroad__ty'); t.src = typeImg(typeOf(b.mon)); t.alt = ''; c.appendChild(t);
      c.appendChild(el('span', '', st === 'ok' ? '✓ ' + b.name : st === 'now' ? b.name : '🔒 ' + b.name));   // 12/18: 안 깬 챔피언도 이름·팀을 볼 수 있어요 (도전만 막혀요)
      c.addEventListener('click', () => { pickIdx = i; renderLobby(); });
      road.appendChild(c);
    });
    if (pickIdx < 0 || pickIdx >= BOTS.length) pickIdx = Math.min(p.week, BOTS.length - 1);
    road.children[pickIdx] && road.children[pickIdx].classList.add('on');
    renderDetail(me, p);
    if (window.AppChampBook) window.AppChampBook.refreshBtn();
  }
  function renderDetail(me, p) {
    const box = $('arDet'); box.textContent = '';
    const i = pickIdx, b = tunedBot(i), f = botFighter(i, b), open = i <= p.week;
    // 12/24 사용자 "좀 안 예쁜 것 같아": 결투 무대 위에 챔피언·파트너 → 숫자 세 칸 → 기술 → 팀 → 상성 순서로 한 줄씩
    const sc = el('div', 'ardet__scene' + (b.boss ? ' ardet__scene--boss' : ''));
    const who = el('div', 'ardet__who'); who.appendChild(el('small', '', b.boss ? '최종 챔피언' : '챔피언')); who.appendChild(el('b', '', b.name)); sc.appendChild(who);
    const rd = el('button', 'ardet__book', '📖 소개 읽기'); rd.type = 'button';   // 챔피언 안내서의 이 챔피언 쪽 (champbook.js)
    rd.addEventListener('click', () => { if (window.AppChampBook) window.AppChampBook.open(b.ci); });
    sc.appendChild(rd);
    const face = el('img', 'ardet__face'); face.src = botImg(b); face.alt = ''; sc.appendChild(face);
    const s = el('button', 'ardet__spr'); s.type = 'button'; s.setAttribute('aria-label', f.name + ' 정보'); s.appendChild(M().sprite(f.m, f.stage, 1.1, 'idle')); s.addEventListener('click', () => monPop(f, '챔피언 ' + b.name)); sc.appendChild(s);
    box.appendChild(sc);
    const ml = el('div', 'ardet__mon'); ml.appendChild(M().gradeTag(M().gradeOf(f.m.g))); ml.appendChild(el('b', '', f.name)); ml.appendChild(typeTag(f.type, true)); box.appendChild(ml);
    const pct = Math.round(b.rr * 100), st = el('div', 'ardet__st');
    [['⚔️ 전투력', nf(b.pw), b.basePw && b.basePw !== b.pw ? `원래 ${nf(b.basePw)}` : '원래 그대로'], ['⏱️ 상대 공격', (b.iv / 1000).toFixed(1) + '초', '마다 한 번'], ['🎁 보상', '×' + b.rr.toFixed(2), pct > 100 ? '더 받아요' : pct < 100 ? '덜 받아요' : '그대로']]
      .forEach(([k, v, sub], j) => { const c = el('div', j === 2 ? (pct > 100 ? 'up' : pct < 100 ? 'dn' : '') : ''); c.appendChild(el('small', '', k)); c.appendChild(el('b', '', v)); c.appendChild(el('em', '', sub)); st.appendChild(c); });
    box.appendChild(st);
    box.appendChild(tuneLine(b));
    const sks = [[f.skill, '기술'], [f.skill2, f.skill2 && f.skill2.sig ? '👑 전설 기술' : '3단 기술']].filter((x) => x[0]);
    if (sks.length) {
      const sk = el('div', 'ardet__sk');
      sks.forEach(([k, lab]) => { const c = el('div', k.sig ? 'sig' : ''); c.appendChild(el('small', '', lab)); c.appendChild(el('b', '', k.name)); sk.appendChild(c); });
      box.appendChild(sk);
    }
    if (b.boss) box.appendChild(el('p', 'ardet__note', '🔥 마지막 몬스터는 쓰러져도 한 번 다시 일어나요'));
    const team = botTeam(i);
    if (team.length > 1) {
      const row = el('div', 'ardet__team'), h = el('div', 'ardet__h'); h.appendChild(el('b', '', `팀 ${team.length}마리 · ${secTxt(BAL.time + TEAM_SEC * (team.length - 1))}`)); h.appendChild(el('small', '', '파트너 빼고 매일 바뀌어요')); row.appendChild(h);
      row.appendChild(partyPics(team, { who: '챔피언 ' + b.name })); box.appendChild(row);
    }
    if (me) {
      const vsb = el('div', 'ardet__vs'), h = el('div', 'ardet__h'); h.appendChild(el('b', '', '상성')); h.appendChild(el('small', '', `내 ${me.name} vs ${f.name}`)); vsb.appendChild(h);
      const mu = el('div', 'ardet__mus');
      [['내 공격', me.type, f.type, 1], ['받는 공격', f.type, me.type, -1]].forEach(([k, x, y, good]) => {
        const v = x === 'cosmic' ? 0 : (mult(x, y) - 1) * good, c = el('div', v > 0 ? 'up' : v < 0 ? 'dn' : ''); c.appendChild(el('small', '', k)); c.appendChild(el('b', '', muTxt(x, y))); mu.appendChild(c);
      });
      vsb.appendChild(mu);
      // 내 파티 전체가 이 챔피언 팀에 유리한지 (12/19)
      const vs = team.map((x) => x.type), mt = myTeam(), sum = mt.reduce((a, x) => { const v = vsOne(x.type, vs); if (v > 0) a.up++; else if (v < 0) a.dn++; return a; }, { up: 0, dn: 0 });
      const pr = el('div', 'ardet__party');
      pr.appendChild(el('span', '', `내 파티 ${mt.length}마리: ` + (sum.up || sum.dn ? [sum.up ? `유리 ${sum.up}` : '', sum.dn ? `불리 ${sum.dn}` : ''].filter(Boolean).join(' · ') : '상성 보통')));
      const eb = el('button', 'btn btn--sub', '✏️ 맞춰 바꾸기'); eb.type = 'button'; eb.addEventListener('click', () => openPartyEd()); pr.appendChild(eb);
      vsb.appendChild(pr); box.appendChild(vsb);
    }
    const n = i + 1;
    const rw = n > p.best ? `첫 격파 🪙 ${b.first}` : n === p.week + 1 ? `이번 주 🪙 ${b.week}` : '이번 주 보상 받음';
    box.appendChild(el('p', 'ardet__rw', rw));
    const go = el('button', 'btn btn--wide ardet__go', open ? (n <= p.week ? '다시 싸우기' : '⚔️ 도전!') : '앞 챔피언을 먼저 이겨요'); go.type = 'button';
    go.disabled = !open || !me;
    go.addEventListener('click', () => start(i));
    box.appendChild(go);
  }
  // 난이도 맞춤 안내 한 줄 (12/21): 내 파티 평균 → 이 챔피언 세기 (보상 배율은 위 숫자 칸)
  function tuneLine(b) {
    const how = b.pw <= Math.round(b.basePw * (b.boss ? TUNE.bossFloor : TUNE.floor)) ? ' (가장 약하게)' : b.pw >= Math.round(b.basePw * TUNE.cap) ? ' (가장 세게)' : '';
    return el('p', 'ardet__tune', `🎯 내 파티 평균 ${nf(Math.round(myAvgPow()))}에 맞춘 세기${how}`);
  }
  // '🧢 오늘의 도전자' 탭
  function renderNpc() {
    const box = $('arNpc'); if (!box) return;
    box.textContent = '';
    const me = myFighter(), list = npcToday(), done = npcBeaten(G() ? G().ownedList() : []);
    list.forEach((b, k) => {
      const T = NPC_TIER[b.tier], team = me ? npcTeam(k) : [], won = !!(done & (1 << k));
      const c = el('div', 'arnpc__c arnpc__c--t' + b.tier + (won ? ' arnpc__c--won' : ''));
      const fw = el('div', 'arnpc__fw'); const im = el('img', 'arnpc__face'); im.src = b.img; im.alt = b.name; fw.appendChild(im);
      fw.appendChild(el('span', 'arnpc__tier', T.name)); c.appendChild(fw);
      const info = el('div', 'arnpc__info');
      const nm = el('div', 'arnpc__nm'); nm.appendChild(el('b', '', b.name)); nm.appendChild(el('small', '', b.role)); info.appendChild(nm);
      const ty = el('div', 'arnpc__ty');
      if (b.mix) ty.appendChild(el('span', 'arnpc__mix', '여러 타입')); else ty.appendChild(typeTag(b.t, true));
      ty.appendChild(el('span', '', `몬스터 ${team.length || T.n}마리 · ${T.st}단`)); info.appendChild(ty);
      if (team.length) info.appendChild(partyPics(team, { who: b.role + ' ' + b.name, cls: 'arnpc__team' }));
      info.appendChild(el('p', 'arnpc__tip', '💡 ' + npcTip(b)));
      info.appendChild(el('p', 'arnpc__rw', won ? `✓ 오늘 이겼어요 · 다시 이기면 경험치 ${nf(T.xp / 2)}` : `🪙 ${T.gold} · ⭐ 파티 경험치 ${nf(T.xp)}`));
      const go = el('button', 'btn arnpc__go' + (won ? ' btn--sub' : ''), won ? '다시 싸우기' : '⚔️ 도전!'); go.type = 'button'; go.disabled = !me;
      go.addEventListener('click', () => start(-1, null, k));
      info.appendChild(go);
      c.appendChild(info);
      box.appendChild(c);
    });
    box.appendChild(el('p', 'foot', '매일 오전 6시에 새 도전자 3명이 와요. 도전자는 내 파티 힘에 맞춰 강해져요. 일요일엔 상급 자리에 수상한 손님이 와요.'));
  }
  function renderChart() {
    const box = $('arChart'); if (!box || box.childElementCount) return;
    const ring = el('div', 'archart__ring');
    ['water', 'fire', 'grass', 'elec', 'water'].forEach((t, k) => { if (k) ring.appendChild(el('span', 'archart__arr', '→')); ring.appendChild(typeTag(t, true)); });
    box.appendChild(ring);
    const ld = el('div', 'archart__ring'); ld.appendChild(typeTag('light', true)); ld.appendChild(el('span', 'archart__arr', '⇄')); ld.appendChild(typeTag('dark', true)); ld.appendChild(el('small', '', '서로 강함'));
    box.appendChild(ld);
    const co = el('div', 'archart__ring'); co.appendChild(typeTag('cosmic', true)); co.appendChild(el('small', '', '공격마다 6타입 중 하나로 · 받을 땐 상성 없음'));
    box.appendChild(co);
    box.appendChild(el('p', 'foot', '화살표 쪽을 이겨요: 강함 ×1.5 · 약함 ×0.75'));
  }

  // ============ 단델의 설명 ============
  // 처음 들어오면 한 번 저절로 (localStorage game2048.arenaTut = '1'), 입구의 '단델에게 설명 듣기'로 언제든 다시
  const TUT_KEY = 'game2048.arenaTut';
  const TUT = [
    { t: '어서 와! 여기는 몬스터 결투장이야. 나는 안내를 맡은 챔피언 단델. 파티 몬스터들과 같이 챔피언들에게 도전하는 곳이지!', v: 'gate' },
    { t: '파티는 최대 4마리! 앞 몬스터가 쓰러지면 다음 몬스터가 나와. 체력바 아래 작은 얼굴을 누르면 바로 교체할 수 있는데, 1.5초 동안 판이 묶이니까 상성을 보고 바꿔! 그리고 한 판에 한 번, 🔥폭주나 💎각성 중 하나를 쓸 수 있어. 🔥폭주를 누르면 20초 동안 몬스터가 거대해져서 체력 1.5배·공격 1.3배야! 폭주 기술을 쓰면 하늘이 그 몬스터 속성의 날씨로 바뀌어서, 30초 동안 같은 속성 공격이 10% 세져!', v: 'team' },
    { t: '배틀이 시작되면 아래에 숫자 판이 나와. 새 타일은 안 나오니까, 있는 타일만 밀어서 목표 숫자를 만들면 네 몬스터가 공격해!', v: 'board' },
    { t: '남은 수를 다 쓰면 판이 처음으로 돌아가고 3초 동안 못 움직여. 길을 잘못 들었으면 ↻ 다시를 눌러도 돼.', v: 'limit' },
    { t: '5초 안에 풀면 1.5배! 막히지 않고 이어서 풀면 콤보가 쌓여서 한 번에 10%씩, 최대 50%까지 세져.', v: 'bonus' },
    { t: '몬스터마다 타입이 있어. 화살표 쪽을 이기면 1.5배, 지면 0.75배. 코스믹은 공격할 때마다 무슨 타입이 될지 몰라!', v: 'types' },
    { t: '타일을 합칠 때마다 기술 게이지가 차. 가득 차면 기술 버튼을 눌러! 기술은 2단으로 진화하면 생기고, 3단이 되면 하나 더! 게이지는 같이 쓰니까 상황 보고 골라. 어떤 기술을 쓸지는 도감에서 몬스터를 누르면 공짜로 바꿀 수 있어. 전설 몬스터는 3단이 되면 자기만의 전설 기술이 생겨! 골드로 「비급서」를 사면 무속성 기술이나 다른 타입 기술도 3단 칸에 끼울 수 있어. 챔피언이랑 친구 고스트도 3단 기술을 번갈아 쓰니까 조심!', v: 'skill' },
    { t: '몬스터마다 특성도 하나씩 있어! 단단하거나, 재빠르거나, 쓰러져도 버티거나. 응원·수호 특성은 파티에서 기다릴 때 앞 동료를 도와줘. 몬스터 얼굴을 누르면 볼 수 있고, 3단이 되면 더 강해져! 음식 친구들이나 고양이들처럼 어울리는 몬스터를 2마리 넘게 넣으면 파티 궁합도 켜져.', v: 'trait' },
    { t: '체력과 공격력은 결투 전투력으로 정해져. 1단은 등급 기본값의 0.6배, 2단은 0.8배, 3단은 키운 만큼이야. 판을 많이 할수록 몬스터가 강해지지.', v: 'power' },
    { t: '챔피언은 14명! 앞의 12명은 매주 월요일 오전 6시에 순서가 섞이고(뒤로 갈수록 강해져), N과 레드는 언제나 마지막이야. 처음 이기면 첫 격파 골드, 매주 다시 열리면 주간 골드를 줄게. 그럼, 최고의 승부를 보여 줘!', v: 'road' }
  ];
  let tutI = 0;
  function tutVisual(v) {
    const w = el('div', 'artut__v artut__v--' + v);
    if (v === 'gate') { w.appendChild(el('span', '', '⚔️ 몬스터 결투장')); }
    else if (v === 'board' || v === 'limit') {
      const g = el('div', 'artut__board');
      const cells = v === 'board' ? [0, 0, 0, 0, 16, 16, 0, 0, 0, 0, 4, 0, 32, 0, 0, 2] : [8, 0, 4, 0, 0, 0, 0, 0, 4, 8, 0, 2, 0, 0, 0, 0];
      cells.forEach((x) => { const c = el('i', x ? 'v' + x : '', x ? String(x) : ''); g.appendChild(c); });
      w.appendChild(g);
      w.appendChild(el('p', '', v === 'board' ? '16 + 16 → 32, 32 + 32 → 🎯 64 만들기!' : '남은 수 0 → ↻ 처음으로 (3초)'));
    } else if (v === 'bonus') {
      [['⚡ 빠르게', '5초 안 ×1.5'], ['🔗 콤보', '+10%씩 (최대 +50%)'], ['🛡 상성', '×1.5 / ×0.75']].forEach(([a, b]) => { const c = el('div', 'artut__chip'); c.appendChild(el('b', '', a)); c.appendChild(el('small', '', b)); w.appendChild(c); });
    } else if (v === 'types') {
      const ring = el('div', 'archart__ring');
      ['water', 'fire', 'grass', 'elec', 'water'].forEach((t, k) => { if (k) ring.appendChild(el('span', 'archart__arr', '→')); ring.appendChild(typeTag(t, true)); });
      w.appendChild(ring);
      const ld = el('div', 'archart__ring'); ld.appendChild(typeTag('light', true)); ld.appendChild(el('span', 'archart__arr', '⇄')); ld.appendChild(typeTag('dark', true)); ld.appendChild(typeTag('cosmic', true)); ld.appendChild(el('small', '', '무작위'));
      w.appendChild(ld);
    } else if (v === 'skill') {
      const me = myFighter(), t = me ? me.type : 'elec';
      const g = el('div', 'artut__gauge'); g.style.setProperty('--tc', TYPES[t].c); g.appendChild(el('i')); w.appendChild(g);
      const chip = (k, tag) => { const c = el('div', 'artut__chip'); c.appendChild(typeTag(t, true)); c.appendChild(el('b', '', k.name)); c.appendChild(el('small', '', (tag ? tag + ' · ' : '') + k.desc)); w.appendChild(c); };
      if (me && me.skill) { chip(me.skill, '2단'); chip(me.skill2 || SKILLS[t][skillIdx2((window.AppCloud && window.AppCloud.uid) || '', me.m.id)], me.skill2 ? '3단' : '3단이 되면'); }
      else SKILLS[t].slice(0, 2).forEach((k) => chip(k, '2단'));
    } else if (v === 'power') {
      const me = myFighter();
      if (me) { const sp = el('div', 'artut__mon'); sp.appendChild(M().sprite(me.m, me.stage, 0.7, 'happy')); w.appendChild(sp); w.appendChild(el('p', '', `${me.name} · 결투 전투력 ${nf(me.pow)}\n체력 ${nf(Math.round(me.pow * BAL.hp))} · 공격 ${nf(Math.round(me.pow * BAL.atk))}`)); }
      else w.appendChild(el('p', '', '먼저 알뽑기로 몬스터를 데려와!'));
    } else if (v === 'trait') {
      const team = myTeam();
      (team.length ? team : []).slice(0, 4).forEach((f) => { const tr = traitOf(f.m, f.stage), c = el('div', 'artut__chip'); c.appendChild(typeTag(f.type, true)); c.appendChild(el('b', '', tr.name)); c.appendChild(el('small', '', f.name + ' · ' + tr.desc)); w.appendChild(c); });
      if (!team.length) w.appendChild(el('p', '', '먼저 알뽑기로 몬스터를 데려와!'));
    } else if (v === 'team') {
      const team = myTeam(), pics = el('div', 'armine__pics artut__team');
      (team.length ? team : []).forEach((f, k) => { const c = el('span', 'armine__pm' + (k ? '' : ' on')); c.style.setProperty('--tc', TYPES[f.type].c); c.appendChild(M().sprite(f.m, f.stage, 0.5, 'idle')); pics.appendChild(c); });
      w.appendChild(pics);
      w.appendChild(el('p', '', '⇄ 교체 1.5초 · 한 마리 더마다 +30초'));
    } else if (v === 'road') {
      const r = el('div', 'artut__road');
      BOTS.forEach((b) => { const i = el('img'); i.src = botImg(b); i.alt = b.name; r.appendChild(i); });
      w.appendChild(r);
    }
    return w;
  }
  function drawTut() {
    const box = $('arTut'); if (!box) return;
    box.textContent = '';
    const card = el('div', 'artut__card');
    const x = el('button', 'artut__x', '✕'); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.addEventListener('click', closeTut); card.appendChild(x);
    card.appendChild(tutVisual(TUT[tutI].v));
    const talk = el('div', 'artut__talk');
    const face = el('img', 'artut__face'); face.src = botImg(CHAMPS[9]); face.alt = '단델'; talk.appendChild(face);
    const bub = el('div', 'artut__bub'); bub.appendChild(el('small', '', '챔피언 단델')); bub.appendChild(el('p', '', TUT[tutI].t)); talk.appendChild(bub);
    card.appendChild(talk);
    const dots = el('div', 'artut__dots'); TUT.forEach((_, i) => dots.appendChild(el('i', i === tutI ? 'on' : ''))); card.appendChild(dots);
    const nav = el('div', 'artut__nav');
    const pv = el('button', 'btn btn--sub', '이전'); pv.type = 'button'; pv.disabled = tutI === 0; pv.addEventListener('click', () => { tutI = Math.max(0, tutI - 1); drawTut(); });
    const last = tutI === TUT.length - 1;
    const nx = el('button', 'btn', last ? '알겠어!' : '다음'); nx.type = 'button'; nx.addEventListener('click', () => { if (last) closeTut(); else { tutI++; drawTut(); } });
    nav.appendChild(pv); nav.appendChild(nx); card.appendChild(nav);
    box.appendChild(card);
  }
  function openTut() { const box = $('arTut'); if (!box) return; tutI = 0; box.hidden = false; drawTut(); }
  function closeTut() { const box = $('arTut'); if (box) { box.hidden = true; box.textContent = ''; } try { localStorage.setItem(TUT_KEY, '1'); } catch (e) { /* 무시 */ } }

  // opts.avatar = 프로필 사진 만들기 (app.js avatarEl)
  function open(opts) {
    fxLoad();   // 기술 이펙트 그림 미리 받기
    if (opts && opts.avatar) avatarFn = opts.avatar;
    if (B && !B.over) return;
    if ($('arBattle')) { $('arBattle').hidden = true; $('arBattle').textContent = ''; }
    B = null;
    renderChart(); renderLobby(); setTab(tab); hadMon = !!myFighter();
    let seen = '1'; try { seen = localStorage.getItem(TUT_KEY); } catch (e) { /* 무시 */ }
    if (seen !== '1') setTimeout(() => { if (document.querySelector('.screen--arena.active') && !B) openTut(); }, 450);
    else closeTutQuiet();
  }
  function closeTutQuiet() { const box = $('arTut'); if (box) { box.hidden = true; box.textContent = ''; } }

  // 알림을 눌러 앱이 이 화면으로 바로 열리면 내 몬스터 기록이 늦게 와요 → 오면 다시 그려요 (안 그러면 '잠재우러 가기'가 잠긴 채 남아요)
  let hadMon = false;
  window.addEventListener('gold:change', () => {
    if ((B && !B.over) || !document.querySelector('.screen--arena.active')) return;
    const has = !!myFighter(); if (has && !hadMon) { renderLobby(); if (tab === 'raid') drawRaidCard(); } hadMon = has;
  });

  window.addEventListener('screenchange', (e) => { if (e.detail !== 'arena') { closeTutQuiet(); BOSS.stop(); if (B && B.raid) { presBeat(true); hitQ.then(() => raidFlush(false)); } raidStop(); if ($('arRaid')) $('arRaid').textContent = ''; } if (e.detail !== 'arena' && B) { stop(); B = null; const box = $('arBattle'); if (box) { box.hidden = true; box.textContent = ''; } } });
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#arTutBtn')) openTut(); });
  document.addEventListener('click', (e) => { if (e.target.id === 'arReset') resetMine().then(() => { toast('결투장 진행을 지웠어요'); renderLobby(); }); });

  window.AppArena = {
    atkOf: (id) => (window.AppAtk ? window.AppAtk.of(id) : null),   // 도감용 기본 공격 { k, kind: '던지기', name: '패티 던지기' }
    wild: { start: (o) => start(-1, null, -1, null, o), stop: () => { if (B && B.wild) closeWild(); }, on: () => !!(B && B.wild), fighter: (id, sg) => { const A = M(), m = A.monOf(id); let xp = sg ? 0 : A.parse(G().ownedList()).mons[id]; if (m && sg) while (A.stageOf(m, xp) < sg && xp < 2e6) xp += 1000; return m && xp != null ? fighterOf({ m, stage: A.stageOf(m, xp), xp }) : null; } },   // 미로 탐험 (dungeon.js)
    open, TYPES, MON_TYPE, SKILLS, SIG, BAL, typeOf, mult, traitOf, CHAMPS, typeTag, botImg,
    beaten() { return beatenMask(G() ? G().ownedList() : []); },   // 챔피언 안내서: 처음 이긴 챔피언 (CHAMPS 번호 비트)
    get BOTS() { return weekBots(); },   // 이번 주 순서 (자리 번호 = 배열 번호)
    skillBox,   // 몬스터 상세(monster.js)의 기술 고르기 상자: skillBox(몬스터, 단계, 다시 그리기)
    openTut, live: { rec: liveRec, pool: livePool, free: freeToday, skills: liveSkills, hash: hashOf, traitOf, start: liveStart, play: livePlay, snap: liveSnap, apply: liveApply, end: liveEnd, watch: liveWatch, clock: liveClock, state: () => B, time: drawTime, pct: (b, s) => Math.round(teamR(b, s) * 100), ratio: () => (B ? teamR(B, 'me') : 0), foeRatio: () => (B ? teamR(B, 'foe') : 0), busy: () => !B || B.over || Date.now() < B.goAt, on: () => !!(B && B.live), close, setTab, inBattle: () => !!(B && !B.over), ban: liveBan, faceEl, team: myTeam, read: liveRead, typeImg },   // arena-live.js 가 써요
    openRaid() { if (B && B.raid && !B.over) return; setTab('raid'); const c = $('arBossCard') && !$('arBossCard').hidden && !(window.AppRaidCall && window.AppRaidCall.forRaid()) ? $('arBossCard') : $('arRaidCard'); if (c) setTimeout(() => c.scrollIntoView({ block: 'start', behavior: reduce() ? 'auto' : 'smooth' }), 60); },   // 알림·홈 카드에서 바로 폭주 몬스터 탭으로
    raidInfo: () => (RS.d ? { i: RS.d.i, name: '폭주 ' + M().nameOf(raidMon(RS.d.i), 1) } : null),
    raidMonOf: raidMon, bossInfo: () => BOSS.info2(),
    // 광장 게시판 '⚔️ 결투왕' 탭(monster.js): 이번 시즌 결투 점수 Map(uid → { r, w, l }) 또는 아직 안 불러왔으면 null
    npcToday, NPCS, NPC_BOSS,
    // 지난 시즌 결투왕 보상 (12/19): prize() → 아직 안 받은 내 보상(prizeOf) 또는 null, loadPrize(새로) → 불러오면 'arena:prize' 이벤트, prizeBoard() → 바로 지난 시즌 { k, auto, join, fix, top }
    prize: myPrize, loadPrize, prizeBoard: () => PVS[0] || null, PRIZE, prizeText, seasonName, minOf, prevAuto, prevTop,
    rank: () => (FD.t && !FD.err && FD.key === seasonKey() ? FD.rank : null), loadRank: () => loadFriends(),
    _debug: { AW, awaken, awOf, awDef, awLine, planOf, awFlip, openAw, putDef, BOSS, setWx, WX, seasonKey, prevSeason, prevKeys, seasonEnd, PVS: () => PVS, tfx, TR, TR3, drawTr, tunedBot, myAvgPow, botWhich, skEffect, bookSkill, NEU, normDef, ghostFighter, ghostTeam, useRage, rageHit, RAGE, RAGE_SK, xpBoard, xpSnap, redRevive, hidden: () => B && hidden(B.foe), npcTeam, claimNpc, renderNpc, dynamax, endDmax, dmaxShow, checkEnd, swapIn, botTeam, traitOf, attack: (a, b, k, o) => attack(a, b, k, o), useSkill, makePuzzle, nextPuzzle, minMoves, slideVals, hintDir, swapPuzzle, progress, claimWin, start, finish: (w) => B && finish(w), state: () => B, myFighter, botFighter, startRaid, raidHit, raidMon, squad, squadPick, RS: () => RS, loadFriends, rankOf, canFight, challenge, FD: () => FD }
  };
})();
