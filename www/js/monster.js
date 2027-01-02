// 내 방 몬스터 키우기 — 1단계: 알뽑기 + 도감 (css/monster.css, 화면 #mon). 도감은 화면 #mondex (css/mondex.css)
// - 12/14 공개 (app.js MON_PUBLIC). '내 몬스터 기록 지우기'는 관리자에게만 보여요
// - 확률은 사람마다 같고 몬스터 등급으로만 정해요. 30번 안에 영웅 이상이 안 나오면 30번째는 영웅 이상 확정 (영웅 이상이 나오면 다시 0부터)
// - 첫 알은 무료, 그 뒤로 한 번에 500골드
// - 계정에 저장 (규칙 변경 없음, game2048_users 의 owned 안에 짧은 표시로):
//     'mn:<몬스터 id>:<경험치>'  가진 몬스터 (경험치로 1·2·3단이 정해져요)
//     'mnp:<천장 횟수>:<뽑은 횟수>' 뽑기 기록
//     'mnl:<몬스터 id>'          대표 몬스터 (12/26 사용자: 파티와 따로 골라요. 광장·방·듀얼 카드에 보이고 판 경험치 100%). 없으면 파티 1번이 대표, 한 번 저장하면 그때 대표로 굳어요
//     'mnc:<몬스터 id>'          파티 1번 칸 (결투에서 먼저 나가요. 12/26 전에는 대표이기도 했어요)
//     'mnt:<2~4>:<몬스터 id>'    파티 2~4번 칸 (12/17, 결투장에 같이 데려가고 방에 같이 서 있어요)
//     'mnf:<등급>:<개수>'         중복 조각 (12/17, 같은 등급 FRAG.need 개 → 한 등급 위 알, 전설은 FRAG.pick 개 → 고르는 전설)
//     'mnr:<시즌 6자리>:<등수>'      지난 결투 시즌 보상을 받은 표시 (12/19, arena.js prize, 참가 보상만이면 등수 0). 아직 받을 수 있는 시즌 것만 남겨요
//     'mne:<종류>:<장수>'           관리자나 결투 시즌 보상으로 받은 뽑기권 (12/23, 종류 e = 알 뽑기권·n~l = 등급 뽑기권, gold.js EGG_TK · 여기 eggTkTx)
//     'mnj:<칸>:<파견지>:<시간>:<떠난 분>:<대성공 %>' 파견 간 곳, 'mnh:<칸>:<몬스터 id>' 거기 간 몬스터, 'mno:3' 파견 3번 칸 열림, 'mny:<날짜>:<횟수>' 오늘 보낸 횟수 (12/24, 쓰고 지우는 건 dispatch.js, 여기선 읽기만)
//     'mnk:<칸>:<몬스터 id>:<맡긴 분>' 키우미집에 맡긴 몬스터 (12/17, 분 = Date.now()/60000), 'mnu:2' 키우미집 2번 칸 열림
// - 그림: images/monsters/<그림 id>-<단계>.webp (dot-rig 로 구운 시트, 칸 112×112, 발 = 칸 바닥 가운데, 줄 = idle·walk·happy·sleep)
//   새 몬스터 그림이 생기면 아래 MONS 에서 art 를 그 이름으로 바꾸면 돼요. art 가 없으면 '그림 준비 중' 알로 보여요
(() => {
  'use strict';

  // ============ 설정 ============
  const PRICE = 500;
  const PITY = 30;
  const XP_CAP = 50000;   // 한 판에서 받을 수 있는 경험치 최대
  // 등급: w = 확률(%), evo = [2단, 3단] 진화 누적 점수, dup = 중복 경험치, pw = 3단이 됐을 때 기본 전투력
  const GRADES = [   // 12/14 출시 직후 진화 점수·중복 경험치를 2배로 (2만 점 판 기준 일반 3단 약 30판, 전설 약 90판)
    { id: 'n', name: '일반', w: 55, evo: [100000, 600000], dup: 20000, pw: 100 },
    { id: 'a', name: '고급', w: 27, evo: [120000, 720000], dup: 30000, pw: 110 },
    { id: 'r', name: '희귀', w: 12, evo: [150000, 900000], dup: 40000, pw: 120 },
    { id: 'h', name: '영웅', w: 5, evo: [200000, 1200000], dup: 80000, pw: 135 },
    { id: 'l', name: '전설', w: 1, evo: [300000, 1800000], dup: 160000, pw: 150 }
  ];
  // 전투력 (12/14): 3단이 되면 생겨요. 전투력 = 등급 기본값(pw) + 훈련치 (3단 뒤에 받은 경험치 TRAIN 점마다 +1)
  // 등급 차이는 작게 두고 많이 키운 몬스터가 강해지게. 3단에서 또 뽑으면(중복) 골드 대신 전투력 +DUP_POW (경험치로 넣어요)
  // 따로 저장하지 않고 'mn:<id>:<경험치>' 에서 계산해요 (규칙 변경 없음). 나중에 배틀은 이 숫자 + 성향·운으로
  const TRAIN = 10000, DUP_POW = 20;
  const ELIXIR = 2000, ELIXIR1 = 1000;   // 성장의 영약(2단→3단) · 작은 영약(1단→2단, 12/18)
  const XFER = { rate: 70, min: 1000 };   // 내 몬스터끼리 경험치 옮기기 (12/23): 보낸 것의 rate% 가 도착, 한 번에 min 부터 (창은 monster-xp.js)
  const SHARE = 0.3;   // 파티 나머지 몬스터가 받는 경험치 비율 (12/18, 대표는 그대로 100%)
  // 키우미집 (12/17): 맡긴 동안 시간마다 경험치, 최대 CARE.max 시간까지만 쌓여요. 기본 1칸, 2번 칸은 CARE.slot2 골드로 열기. 맡긴 몬스터는 파티에서 빠져요
  const CARE = { perH: 5000, max: 12, slot2: 1000 };
  // 중복 조각 (12/17): 중복이 나오면 경험치 대신 조각으로 모을 수 있어요 (이 기기 설정 game2048.monDup = 'frag')
  const FRAG = { need: 5, pick: 3 }, DUP_KEY = 'game2048.monDup';   // 성장의 영약 (12/17): 2단 몬스터를 바로 3단으로 (경험치를 3단 기준까지 채워요), 등급 상관없이 같은 값
  // 특성 (12/18): 몬스터마다 하나(MONS 의 tr), 결투장 배틀에서 늘 켜져 있어요. 효과는 arena.js(TR·TR3), 보이는 건 arena-trait.js. up = 3단이 됐을 때 (12/23)
  // 새 몬스터를 넣을 때 tr 을 같이 적어요. 안 적으면 결투장이 타입 기본 특성을 붙여요(arena.js DEF_TRAIT)
  const TRAITS = {
    tough: { name: '단단함', desc: '받는 피해 -15%', up: '받는 피해 -20%' },
    giant: { name: '거대함', desc: '체력 +25%, 공격 -10%', up: '체력 +32%, 공격 -10%' },
    mighty: { name: '괴력', desc: '공격 +15%, 체력 -10%', up: '공격 +23%, 체력 -10%' },
    agile: { name: '재빠름', desc: '받는 공격을 15% 확률로 피해요', up: '받는 공격을 20% 확률로 피해요' },
    first: { name: '선공', desc: '나올 때마다 첫 공격 1.5배', up: '나올 때마다 첫 공격 2.2배' },
    crit: { name: '급소', desc: '공격이 20% 확률로 1.6배', up: '공격이 25% 확률로 1.8배' },
    passion: { name: '열정', desc: '10초마다 공격 +4% (최대 +20%)', up: '10초마다 공격 +5% (최대 +30%)' },
    comeback: { name: '역전', desc: '체력 30% 아래면 공격 +35%', up: '체력 35% 아래면 공격 +50%' },
    guts: { name: '근성', desc: '쓰러질 피해를 한 번 체력 1로 버텨요', up: '쓰러질 피해를 한 번 체력 1로 버티고, 다음 공격 1.7배' },
    regen: { name: '재생', desc: '5초마다 체력 3% 회복', up: '4초마다 체력 3% 회복' },
    drain: { name: '흡수', desc: '준 피해의 15% 회복', up: '준 피해의 20% 회복' },
    spiky: { name: '가시', desc: '받은 피해의 15% 되돌려 줘요', up: '받은 피해의 21% 되돌려 줘요' },
    poison: { name: '독', desc: '공격이 25% 확률로 4초 독', up: '공격이 35% 확률로 5초 독' },
    slow: { name: '둔화', desc: '공격이 25% 확률로 상대 다음 공격 1초 늦춤', up: '공격이 35% 확률로 상대 다음 공격 1.5초 늦춤' },
    awe: { name: '위압', desc: '나와 있는 동안 상대 공격 -10%', up: '나와 있는 동안 상대 공격 -15%' },
    trick: { name: '장난꾸러기', desc: '기술을 쓰면 상대 다음 공격 1.5초 늦춤', up: '기술을 쓰면 상대 다음 공격 3초 늦춤' },
    focus: { name: '집중', desc: '기술 게이지가 25% 빨리 차요', up: '기술 게이지가 40% 빨리 차요' },
    thief: { name: '도둑', desc: '공격할 때 상대 기술 게이지 8 훔치기', up: '공격할 때 상대 기술 게이지 10 훔치기' },
    ambush: { name: '기습', desc: '교체로 들어올 때 상대에게 한 방 (12초에 한 번)', up: '교체로 들어올 때 상대에게 2배 한 방 (12초에 한 번)' },
    swarm: { name: '무리', desc: '콤보 보너스 2배', up: '콤보 보너스 2.5배' },
    cheer: { name: '응원', desc: '대기 중이면 싸우는 동료 공격 +6%', up: '대기 중이면 싸우는 동료 공격 +10%' },
    guard: { name: '수호', desc: '대기 중이면 싸우는 동료 받는 피해 -6%', up: '대기 중이면 싸우는 동료 받는 피해 -9%' },
    puzzle: { name: '퍼즐 도사', desc: '내 퍼즐 남은 수 +1', up: '내 퍼즐 남은 수 +1, 빠른 풀이 기준 6.5초' },
    gamble: { name: '도박', desc: '공격 피해가 0.5배~2배 무작위', up: '공격 피해가 0.65배~2배 무작위' },
    rebirth: { name: '부활', desc: '한 판에 한 번, 쓰러지면 체력 35%로 일어나요', up: '한 판에 한 번, 쓰러지면 체력 40%로 일어나요' }
  };
  const HIGH = ['h', 'l'];   // 천장에서 확정되는 등급
  // id 는 꼭 12자 안쪽 소문자·숫자 (넘으면 저장·결투가 안 돼요: MN_RE, 규칙, 함수)
  // 몬스터 목록 245마리 (일반 50 · 고급 54 · 희귀 59 · 영웅 49 · 전설 33, 12/15 14마리 · 12/17 98마리 · 12/18 15+11마리 · 12/19 7마리 · 12/21 13마리 · 12/24 16마리 · 12/29 18마리 · 12/30 6마리 · 12/31 2+12+6+5마리 · 1/2 한정 1마리 추가). names = 1·2·3단 이름, art = 그림 이름
  // 그림: 직접 뽑은 3단 진화 그림(한 장에 1·2·3단) → 단계별로 잘라 도트로 줄이고(1단 키 40·2단 70·3단 최대 95, 폭 104 이하) dot-rig v2.6 whole 로 구움
  // 시트는 모두 오른쪽을 보게 맞춰 둠(걸을 때 왼쪽으로 가면 CSS 가 뒤집어요). 왼쪽을 보던 그림(퍼프 1~3단, 펭귄 1단, 불새 1단, 해골 2단, 버섯 2단, 임프 1~3단, 드래곤 1~3단, 수호자 2단, 은하 고래, 메카 3단, 애벌레, 떠돌이 무사 1단)은 칸마다 좌우 반전
  // 그림이 왼쪽을 보고 있으면 여기서 CSS 로 뒤집지 말고 node tools/monster-flip.js <그림>-<단계> 로 그림 자체를 뒤집을 것 (12/24 묵룡 3단 등 6장)
  // id 는 계정에 저장돼요: 한 번 정하면 바꾸지 말 것 (목록에서 빠진 id 는 계정에서 조용히 사라져요)
  const MONS = [
    { id: 'slime64', g: 'n', tr: 'regen', names: ['민트 64 슬라임', '망토 64 슬라임', '왕관 64 슬라임'] },
    { id: 'puff', g: 'n', tr: 'drain', names: ['핑크 퍼프', '별빛 퍼프', '별의 왕 퍼프'] },
    { id: 'cupcat', g: 'n', tr: 'cheer', names: ['찻잔 고양이', '바리스타 냥', '라떼 기사 냥'] },
    { id: 'skull', g: 'n', tr: 'guts', names: ['꼬마 해골', '해골 병사', '푸른불 해골 기사'] },
    { id: 'droplet', g: 'n', tr: 'agile', names: ['물방울 올챙이', '물장구 개구리', '폭풍 해룡'] },
    { id: 'acorn', g: 'n', tr: 'tough', names: ['도토리 꼬마', '새싹 도토리', '숲의 거인'] },
    { id: 'mushroom', g: 'n', tr: 'poison', names: ['버섯 꼬마', '잎사귀 버섯', '버섯 용사'] },
    { id: 'firemonkey', g: 'a', tr: 'passion', names: ['불씨 원숭이', '불꽃 원숭이', '화염 대원숭이'] },
    { id: 'ghostdoll', g: 'a', tr: 'trick', names: ['헝겊 유령 인형', '마녀 모자 유령', '등불 망령'] },
    { id: 'penguin', g: 'a', tr: 'slow', names: ['얼음 펭귄', '서리 펭귄', '서리 장군 펭귄'] },
    { id: 'wolf', g: 'a', tr: 'first', names: ['번개 새끼 늑대', '번개 늑대', '천둥 늑대왕'] },
    { id: 'bee', g: 'a', tr: 'swarm', names: ['꼬마 꿀벌 기사', '꿀벌 창기사', '여왕벌 대기사'] },
    { id: 'robot', g: 'a', tr: 'tough', names: ['꼬마 로봇', '포탄 로봇', '강철 기사 메카'] },
    { id: 'imp', g: 'r', tr: 'trick', names: ['보라 임프', '그림자 임프', '검은 날개 마왕'] },
    { id: 'dragon', g: 'r', tr: 'mighty', names: ['오렌지 드래곤', '기계 날개 드래곤', '강철 용왕'] },
    { id: 'golem', g: 'r', tr: 'puzzle', names: ['꼬마 타일 골렘', '128 골렘', '2048 타일 골렘'] },
    { id: 'fox', g: 'r', tr: 'agile', names: ['그림자 여우', '구미 닌자 여우', '그림자 닌자 여우'] },
    { id: 'seraph', g: 'h', tr: 'guard', names: ['아기 날개 수호자', '천상 날개 수호자', '대천사 수호자'] },
    { id: 'princess', g: 'h', tr: 'cheer', names: ['꼬마 공주', '별 지팡이 공주', '검의 여왕'] },
    { id: 'starwhale', g: 'l', tr: 'giant', names: ['아기 별똥별', '별빛 해파리', '은하 고래'] },
    { id: 'phoenix', g: 'l', tr: 'rebirth', names: ['아기 불새', '태양 불새', '태양불꽃 피닉스'] },
    // 12/15 추가 14마리 (그림 원본 /mnt/project-files/monster/split/, 프롬프트 monster/prompts/pet-11-ideas.md)
    { id: 'mud', g: 'n', tr: 'regen', names: ['질퍽이', '첨벙 질퍽이', '늪의 진흙 거인'] },
    { id: 'butterfly', g: 'n', tr: 'agile', names: ['꼬물 애벌레', '무지개 번데기', '무지개 나비'] },
    { id: 'mermaid', g: 'n', tr: 'cheer', names: ['못난이 물고기', '꽃단장 물고기', '진주 인어 공주'] },
    { id: 'bunny', g: 'a', tr: 'crit', names: ['꼬마 토끼 복서', '깡총펀치', '챔피언 깡총펀치'] },
    { id: 'grandpa', g: 'a', tr: 'guts', names: ['꼬부랑 할배', '리어카 할배', '1호선 빌런 할배'] },
    { id: 'gangster', g: 'a', tr: 'awe', names: ['꼬마 갱스터', '골목 갱스터', '성공한 보스'] },
    { id: 'wildboy', g: 'r', tr: 'comeback', names: ['들꼬마', '야생 소년', '각성한 들사나이'] },
    { id: 'ronin', g: 'r', tr: 'crit', names: ['떠돌이 무사', '팔검 방랑무사', '사이버 검객'] },
    { id: 'succubus', g: 'r', tr: 'drain', names: ['꼬마 몽마', '매혹 서큐버스', '꿈의 여왕'] },
    { id: 'pierrot', g: 'r', tr: 'trick', names: ['꼬마 어릿광대', '사신 광대', '광대 마왕'] },
    { id: 'sage', g: 'h', tr: 'focus', names: ['견습 흑마법사', '별빛 흑마법사', '우주의 대현자'] },
    { id: 'ranger', g: 'l', tr: 'cheer', names: ['다섯빛 레드', '다섯빛 전대', '합체 거대로봇'] },
    { id: 'creator', g: 'l', tr: 'regen', names: ['아기 빛방울', '하늘님', '창조의 빛'] },
    { id: 'flylord', g: 'l', tr: 'poison', names: ['꼬마 파리', '파리 악마', '파리 대왕 벨제'] },
    // 12/17 추가 98마리 (사용자 그림 pet\2, dot-rig v2.8 로 구움, 원본 /mnt/project-files/monster/split2/). t = 결투장 타입 (arena.js 가 MON_TYPE 에 없으면 이걸 봐요)
    { id: 'blackcat', g: 'r', tr: 'crit', t: 'dark', names: ['꼬마 흑묘', '마법사 흑묘', '보랏빛 마묘'] },
    { id: 'tiresnail', g: 'n', tr: 'tough', t: 'elec', names: ['타이어 달팽이', '레이싱 달팽이', '터보 휠 달팽이'] },
    { id: 'lazysword', g: 'r', tr: 'comeback', t: 'elec', names: ['졸린 꼬마 검사', '낮잠 검사', '누워서 이기는 검성'] },
    { id: 'chonkcat', g: 'n', tr: 'giant', t: 'light', names: ['뚱냥', '리본 뚱냥', '방석 위 고양이 왕'] },
    { id: 'cloudmonkey', g: 'a', tr: 'agile', t: 'water', names: ['솜구름 원숭이', '구름 타는 원숭이', '구름 신선 대원숭이'] },
    { id: 'tarslime', g: 'n', tr: 'slow', t: 'dark', names: ['타르 방울', '끈적 타르', '타르 혓바닥 괴물'] },
    { id: 'yarnling', g: 'n', tr: 'guard', t: 'grass', names: ['털실 뭉치', '털실 인형', '뜨개 거인'] },
    { id: 'swallow', g: 'a', tr: 'first', t: 'dark', names: ['그림자 아기 제비', '그림자 제비', '칼바람 제비왕'] },
    { id: 'fallknight', g: 'h', tr: 'comeback', t: 'dark', names: ['꼬마 견습 기사', '타락한 기사', '붉은 날개 타락 군주'] },
    { id: 'skewer', g: 'n', tr: 'crit', t: 'fire', names: ['꼬치 꼬마', '꼬치 사무라이', '불꽃 꼬치 장군'] },
    { id: 'mantis', g: 'r', tr: 'first', t: 'grass', names: ['꽃 사마귀', '벚꽃 사마귀', '꽃폭풍 사마귀 여왕'] },
    { id: 'neonhound', g: 'r', tr: 'agile', t: 'elec', names: ['네온 강아지', '네온 하운드', '네온 그림자 마견'] },
    { id: 'snowking', g: 'n', tr: 'slow', t: 'water', names: ['꼬마 눈사람', '목도리 눈사람', '눈보라 얼음왕'] },
    { id: 'speakermoth', g: 'r', tr: 'awe', t: 'elec', names: ['스피커 꼬마 나방', '우퍼 나방', '메가 스피커 나방'] },
    { id: 'dokkaebi', g: 'r', tr: 'mighty', t: 'fire', names: ['꼬마 도깨비', '방망이 도깨비', '대왕 도깨비'] },
    { id: 'thiefant', g: 'n', tr: 'thief', t: 'grass', names: ['좀도둑 개미', '보따리 개미', '보물 털이 대장개미'] },
    { id: 'citygolem', g: 'r', tr: 'giant', t: 'elec', names: ['꼬마 집 골렘', '마을 골렘', '대도시 골렘'] },
    { id: 'toad', g: 'a', tr: 'poison', t: 'grass', names: ['독 두꺼비', '늪지 두꺼비', '독강의 두꺼비 폭군'] },
    { id: 'virus', g: 'r', tr: 'poison', t: 'dark', names: ['꼬마 바이러스', '변이 바이러스', '재앙 바이러스'] },
    { id: 'dullahan', g: 'h', tr: 'guts', t: 'dark', names: ['머리 없는 꼬마 기사', '듀라한', '유령마 듀라한'] },
    { id: 'cake', g: 'n', tr: 'regen', t: 'light', names: ['딸기 조각 케이크', '딸기 쇼트케이크', '3단 딸기 케이크 성'] },
    { id: 'matcha', g: 'n', tr: 'focus', t: 'grass', names: ['말차 가루 꼬마', '말차 찻잔 정령', '말차 산신'] },
    { id: 'inkdragon', g: 'h', tr: 'focus', t: 'water', names: ['붓령', '먹 도사', '묵룡'] },
    { id: 'sandmuscle', g: 'a', tr: 'mighty', t: 'fire', names: ['모래 꼬마', '모래 역사', '모래 근육 거인'] },
    { id: 'mochi', g: 'n', tr: 'giant', t: 'light', names: ['찹쌀 모찌', '모찌 스모', '모찌 요코즈나'] },
    { id: 'mannequin', g: 'a', tr: 'ambush', t: 'dark', names: ['목각 인형', '발차기 마네킹', '꼭두각시 마네킹'] },
    { id: 'dreammoth', g: 'r', tr: 'trick', t: 'cosmic', names: ['꿈 애벌레', '꿈 고치', '몽환 나방'] },
    { id: 'peacock', g: 'r', tr: 'awe', t: 'light', names: ['아기 공작', '무기 장인 공작', '천 개 칼날 공작왕'] },
    { id: 'manta', g: 'h', tr: 'guard', t: 'water', names: ['꼬마 물고기', '산호 가오리', '무지개 산호 여왕 만타'] },
    { id: 'octomech', g: 'r', tr: 'tough', t: 'water', names: ['꼬마 문어', '대포 문어 메카', '요새 문어 메카'] },
    { id: 'gateangel', g: 'l', tr: 'guard', t: 'light', names: ['열쇠 꼬마 천사', '문지기 천사', '대문 수호천사'] },
    { id: 'gorilla', g: 'r', tr: 'mighty', t: 'elec', names: ['아기 고릴라', '염주 고릴라', '바즈라 대고릴라'] },
    { id: 'batmask', g: 'r', tr: 'drain', t: 'dark', names: ['박쥐 꼬마', '박쥐 가면 전사', '박쥐 마왕'] },
    { id: 'whitedragon', g: 'l', tr: 'awe', t: 'light', names: ['아기 백룡', '백룡', '천상 백룡'] },
    { id: 'ostrich', g: 'n', tr: 'first', t: 'elec', names: ['번개 병아리', '번개 타조', '천둥 질주 타조'] },
    { id: 'starfish', g: 'n', tr: 'regen', t: 'water', names: ['별가사리', '별가사리 오형제', '산호 별가사리 왕'] },
    { id: 'cursedsword', g: 'r', tr: 'drain', t: 'dark', names: ['녹슨 단검', '저주받은 칼', '보랏빛 마검'] },
    { id: 'dragonqueen', g: 'h', tr: 'passion', t: 'fire', names: ['꼬마 용 기사', '용 기사 소녀', '드래곤 퀸'] },
    { id: 'mimic', g: 'a', tr: 'ambush', t: 'dark', names: ['보물상자', '이빨 상자', '황금 미믹 왕'] },
    { id: 'gemturtle', g: 'a', tr: 'tough', t: 'cosmic', names: ['돌 거북', '보석 거북', '수정산 대거북'] },
    { id: 'flamingo', g: 'a', tr: 'agile', t: 'fire', names: ['불꽃 아기 플라밍고', '플라밍고 전사', '불깃털 플라밍고 검무'] },
    { id: 'pigeon', g: 'n', tr: 'swarm', t: 'light', names: ['광장 비둘기', '비둘기 석상', '비둘기 대석상'] },
    { id: 'appledragon', g: 'a', tr: 'regen', t: 'grass', names: ['사과 꼬마', '사과 뱀', '사과 드래곤'] },
    { id: 'cybercrow', g: 'r', tr: 'thief', t: 'elec', names: ['사이버 꼬마 까마귀', '사이버 까마귀', '강철 날개 까마귀'] },
    { id: 'maze', g: 'h', tr: 'puzzle', t: 'cosmic', names: ['미로 상자', '미로 큐브', '살아있는 미궁'] },
    { id: 'wolfhunter', g: 'r', tr: 'crit', t: 'fire', names: ['꼬마 늑대 카우보이', '늑대 현상금 사냥꾼', '대포 늑대 사냥꾼'] },
    { id: 'cactus', g: 'a', tr: 'spiky', t: 'grass', names: ['꼬마 선인장', '선인장 건맨', '선인장 보안관'] },
    { id: 'gumiho', g: 'h', tr: 'drain', t: 'fire', names: ['아기 여우', '다섯 꼬리 여우', '구미호'] },
    { id: 'orochi', g: 'l', tr: 'guts', t: 'dark', names: ['보라 뱀', '쌍두 뱀', '여덟 머리 오로치'] },
    { id: 'zebra', g: 'a', tr: 'trick', t: 'cosmic', names: ['얼룩말 꼬마', '쿵후 얼룩말', '사이키델릭 얼룩말'] },
    { id: 'zombieshark', g: 'r', tr: 'guts', t: 'water', names: ['좀비 아기 상어', '좀비 상어', '뼈 상어 대왕'] },
    { id: 'hotrodrat', g: 'a', tr: 'first', t: 'fire', names: ['쥐 레이서', '핫로드 쥐', '화염 머신 쥐두목'] },
    { id: 'jewelqueen', g: 'r', tr: 'spiky', t: 'grass', names: ['보석 딱정벌레', '보석 벌레 기사', '보석 곤충 여왕'] },
    { id: 'panda', g: 'n', tr: 'comeback', t: 'grass', names: ['아기 판다', '취권 판다', '술통 판다 대사부'] },
    { id: 'sukiyaki', g: 'n', tr: 'regen', t: 'fire', names: ['꼬마 냄비', '스키야키 냄비', '전골 대왕'] },
    { id: 'stickman', g: 'a', tr: 'passion', t: 'light', names: ['막대 인간', '파워업 막대 인간', '각성 막대 인간'] },
    { id: 'raccoon', g: 'n', tr: 'thief', t: 'dark', names: ['쓰레기통 너구리', '방패 너구리', '고철 갑옷 너구리'] },
    { id: 'asura', g: 'h', tr: 'mighty', t: 'fire', names: ['꼬마 아수라', '네 팔 아수라', '화염 아수라 왕'] },
    { id: 'icebear', g: 'n', tr: 'slow', t: 'water', names: ['아이스크림 곰', '빙수 곰', '극지 아이스크림 곰'] },
    { id: 'lotus', g: 'a', tr: 'crit', t: 'grass', names: ['연꽃 꼬마', '연꽃 저격수', '연꽃 대저격수'] },
    { id: 'gravgoat', g: 'r', tr: 'slow', t: 'cosmic', names: ['아기 염소', '중력 염소', '중력 대산양'] },
    { id: 'yokaigran', g: 'a', tr: 'ambush', t: 'dark', names: ['꼬마 요괴 할멈', '요괴 할멈', '백발 대요괴'] },
    { id: 'lavadino', g: 'r', tr: 'passion', t: 'fire', names: ['용암 아기 공룡', '용암 공룡', '화산 폭군 공룡'] },
    { id: 'darkness', g: 'l', tr: 'awe', t: 'dark', names: ['어둠 방울', '어둠의 눈', '원초적 어둠'] },
    { id: 'sneaker', g: 'n', tr: 'agile', t: 'dark', names: ['유령 운동화', '쌍둥이 유령 운동화', '운동화 거미 망령'] },
    { id: 'hauntroom', g: 'a', tr: 'ambush', t: 'cosmic', names: ['유령 의자', '유령 서재', '유령의 방'] },
    { id: 'mossknight', g: 'n', tr: 'guts', t: 'grass', names: ['이끼 해골 꼬마', '이끼 해골 기사', '이끼 무덤 기사'] },
    { id: 'emberdeer', g: 'r', tr: 'spiky', t: 'fire', names: ['잿불 아기 사슴', '잿불 사슴', '잿불 대록'] },
    { id: 'chimera', g: 'l', tr: 'mighty', t: 'cosmic', names: ['꼬마 회오리', '회오리 키메라', '폭풍의 키메라'] },
    { id: 'paperbird', g: 'n', tr: 'agile', t: 'light', names: ['종이 별', '종이학', '종이바람 정령'] },
    { id: 'drillmole', g: 'a', tr: 'ambush', t: 'elec', names: ['꼬마 광부 두더지', '증기 두더지', '굴착 두더지 전차'] },
    { id: 'bear', g: 'a', tr: 'comeback', t: 'fire', names: ['이불 쓴 곰', '사냥꾼 곰', '광폭 붉은 곰'] },
    { id: 'bamboo', g: 'a', tr: 'regen', t: 'grass', names: ['대나무 꼬마', '대나무 무사', '대나무 골렘 장군'] },
    { id: 'beetle', g: 'a', tr: 'tough', t: 'elec', names: ['꼬마 풍뎅이', '장수풍뎅이', '강철 뿔 풍뎅이'] },
    { id: 'assassin', g: 'h', tr: 'crit', t: 'dark', names: ['꼬마 그림자', '언데드 암살자', '사신 암살자'] },
    { id: 'icegolem', g: 'a', tr: 'slow', t: 'water', names: ['얼음 큐브', '얼음 물고기 수호자', '빙하 골렘'] },
    { id: 'skydragon', g: 'l', tr: 'guard', t: 'water', names: ['잎사귀 애벌레', '아기 청룡', '진주룡'] },
    { id: 'sparrows', g: 'n', tr: 'swarm', t: 'light', names: ['꼬마 참새 병사', '참새 소대', '참새 대군단'] },
    { id: 'sonicdragon', g: 'h', tr: 'awe', t: 'elec', names: ['아기 음파룡', '음파룡', '청색 폭음룡'] },
    { id: 'tengu', g: 'a', tr: 'agile', t: 'light', names: ['초밥 꼬마', '초밥 텐구', '대텐구'] },
    { id: 'soccerlizard', g: 'a', tr: 'first', t: 'fire', names: ['꼬마 축구 도마뱀', '축구 도마뱀', '슈퍼 슛 리자드'] },
    { id: 'curry', g: 'n', tr: 'giant', t: 'fire', names: ['카레 냄비', '카레 덮밥 몬스터', '카레 골렘'] },
    { id: 'coconut', g: 'n', tr: 'tough', t: 'grass', names: ['코코넛 새싹', '코코넛 나무', '코코넛 대야수'] },
    { id: 'talmask', g: 'r', tr: 'trick', t: 'dark', names: ['탈 꼬마', '탈춤 귀신', '백 개 탈 귀신'] },
    { id: 'sunyoyo', g: 'r', tr: 'focus', t: 'light', names: ['해님 요요', '요요 곡예사', '태양 요요 마스터'] },
    { id: 'windrhino', g: 'a', tr: 'passion', t: 'elec', names: ['태엽 코뿔소', '깃발 태엽 코뿔소', '황금 태엽 전차'] },
    { id: 'rabbitcop', g: 'r', tr: 'guard', t: 'elec', names: ['꼬마 토끼 순경', '토끼 경찰', '사이버 토끼 특공대'] },
    { id: 'casinobunny', g: 'h', tr: 'gamble', t: 'cosmic', names: ['꼬마 토끼 마술사', '카지노 토끼', '카지노 여왕 토끼'] },
    { id: 'pianogator', g: 'a', tr: 'cheer', t: 'water', names: ['아기 악어', '노래하는 악어', '피아노 악어'] },
    { id: 'jellydragon', g: 'a', tr: 'cheer', t: 'light', names: ['젤리 아기 용', '리본 젤리 용', '선물 젤리 드래곤'] },
    { id: 'bonedog', g: 'r', tr: 'awe', t: 'dark', names: ['뼈다구 멍멍', '해골 개', '지옥불 헬하운드'] },
    { id: 'sunlion', g: 'n', tr: 'regen', t: 'grass', names: ['해바라기 아기 사자', '해바라기 사자', '해바라기 사자왕'] },
    { id: 'pirate', g: 'h', tr: 'thief', t: 'water', names: ['꼬마 해적', '해적 선장', '유령 선장'] },
    { id: 'burger', g: 'n', tr: 'giant', t: 'fire', names: ['햄버거 꼬마', '햄버거 사장', '햄버거 재벌 회장'] },
    { id: 'perfume', g: 'r', tr: 'focus', t: 'light', names: ['향수병', '향수 정령', '향기의 여신'] },
    { id: 'scarecrow', g: 'n', tr: 'awe', t: 'grass', names: ['허수아비 소녀', '낫 든 허수아비', '수확의 허수아비'] },
    { id: 'tiger', g: 'a', tr: 'mighty', t: 'fire', names: ['아기 호랑이', '호랑이 레슬러', '챔피언 호랑이'] },
    { id: 'rooster', g: 'a', tr: 'first', t: 'fire', names: ['병아리 무사', '창 든 수탉', '수탉 대장군'] },
    // 12/18 3차 15마리 (사용자 그림)
    { id: 'hopebringer', g: 'h', tr: 'comeback', t: 'light', names: ['꼬마 망토', '희망 견습 영웅', '무지개 희망브링어'] },
    { id: 'scorpion', g: 'r', tr: 'thief', t: 'fire', names: ['꼬마 전갈 행상', '사막 전갈 상인', '대상단 전갈왕'] },
    { id: 'wishbell', g: 'l', tr: 'cheer', t: 'light', names: ['소원 방울', '소원의 종', '천 소원 신종'] },
    { id: 'brickman', g: 'a', tr: 'puzzle', t: 'grass', names: ['블록 꼬마', '블록 파이터', '브릭 마스터'] },
    { id: 'bonefish', g: 'r', tr: 'spiky', t: 'water', names: ['뼈복이', '가시 뼈복어', '망령 뼈복어왕'] },
    { id: 'sawshark', g: 'h', tr: 'crit', t: 'water', names: ['톱니 아기 상어', '체인톱 상어', '체인톱 메갈로돈'] },
    { id: 'genie', g: 'h', tr: 'trick', t: 'dark', names: ['꼬마 지니', '자수정 지니', '초승달 대지니'] },
    { id: 'waffle', g: 'a', tr: 'regen', t: 'light', names: ['하트 와플', '와플 소녀', '황금 와플 공주'] },
    { id: 'ramen', g: 'a', tr: 'passion', t: 'fire', names: ['라멘 꼬마', '면발 무사', '라멘 대마왕'] },
    { id: 'ladybug', g: 'r', tr: 'guts', t: 'grass', names: ['무당 꼬마', '무당 복서', '무당 권왕'] },
    { id: 'glider', g: 'r', tr: 'agile', t: 'elec', names: ['찌릿 날다람쥐', '번개 활공 다람쥐', '천둥 글라이더'] },
    { id: 'pegasus', g: 'l', tr: 'first', t: 'fire', names: ['불꽃 망아지', '화염 천마', '폭렬 흑페가수스'] },
    { id: 'ironlord', g: 'l', tr: 'focus', t: 'dark', names: ['철가면 꼬마', '철의 마도사', '철의 마도군주'] },
    { id: 'remotedog', g: 'n', tr: 'slow', t: 'elec', names: ['리모컨 멍', '채널 닥스', '일시정지 닥스훈트'] },
    { id: 'yamsanta', g: 'n', tr: 'swarm', t: 'fire', names: ['고구마 꼬마', '군고구마 산타', '군고구마 썰매왕'] },
    // 12/18 4차 11마리 (사용자 그림)
    { id: 'boba', g: 'n', tr: 'regen', t: 'water', names: ['보바 꼬마', '보바 마법사', '버블티 대마법사'] },
    { id: 'ironbrella', g: 'a', tr: 'guard', t: 'elec', names: ['우산 꼬마', '강철 우산', '폭풍 요새 우산'] },
    { id: 'pinkgoblin', g: 'r', tr: 'mighty', t: 'fire', names: ['망치 꼬마 고블린', '별망치 고블린', '로켓 해머 고블린'] },
    { id: 'scrapgenius', g: 'r', tr: 'puzzle', t: 'elec', names: ['고물 꼬마', '고철 발명가', '스크랩 거신'] },
    { id: 'frostarm', g: 'r', tr: 'ambush', t: 'water', names: ['눈모자 꼬마', '의수 사냥꾼', '빙결 의수 집행자'] },
    { id: 'maid', g: 'h', tr: 'crit', t: 'light', names: ['견습 메이드', '은쟁반 메이드', '무기고 메이드장'] },
    { id: 'obsidcrab', g: 'h', tr: 'tough', t: 'dark', names: ['흑요석 꼬마게', '흑요석 집게', '흑요석 황제 왕게'] },
    { id: 'hellmage', g: 'h', tr: 'gamble', t: 'fire', names: ['꼬마 마술사', '불꽃 카드 마술사', '지옥 포털 대마술사'] },
    { id: 'earth', g: 'l', tr: 'guard', t: 'cosmic', names: ['아기 지구', '푸른 지구', '달의 수호 지구신'] },
    { id: 'seagod', g: 'l', tr: 'awe', t: 'water', names: ['산호 꼬마', '삼지창 해룡전사', '황금 산호 해신'] },
    { id: 'analogpc', g: 'l', tr: 'focus', t: 'elec', names: ['꼬마 386', '걸어 다니는 메인프레임', '아날로그 컴퓨터 신'] },
    // 12/19 5차 7마리 (사용자 그림)
    { id: 'tissue', g: 'n', tr: 'guts', t: 'water', names: ['두루마리 꼬마', '휴지 권법가', '두루마리 대장군'] },
    { id: 'jailgorilla', g: 'a', tr: 'giant', t: 'dark', names: ['게으른 꼬마 죄수', '쇠공 고릴라', '감옥왕 고릴라'] },
    { id: 'camel', g: 'r', tr: 'regen', t: 'grass', names: ['새싹 아기 낙타', '야자수 낙타', '오아시스 대낙타'] },
    { id: 'filmghost', g: 'r', tr: 'trick', t: 'dark', names: ['잉크 꼬마', '필름 사회자', '필름 유령 감독'] },
    { id: 'chandelier', g: 'h', tr: 'drain', t: 'fire', names: ['촛불 정령', '촛대 귀부인', '유령 샹들리에'] },
    { id: 'maskghost', g: 'h', tr: 'ambush', t: 'dark', names: ['가면 꼬마', '가면 자객', '천의 가면 유령'] },
    { id: 'seraphant', g: 'l', tr: 'cheer', t: 'light', names: ['아기 천사 코끼리', '구름 날개 코끼리', '세라판트'] },
    // 12/21 6차 13마리 (사용자 그림)
    { id: 'paladin', g: 'l', tr: 'guard', t: 'light', names: ['꼬마 성기사', '맹세의 성기사', '빛과 어둠의 양면 기사'] },
    { id: 'timecat', g: 'l', tr: 'focus', t: 'cosmic', names: ['회중시계 냥', '모래시계 냥', '시간신 고양이'] },
    { id: 'crtghost', g: 'h', tr: 'trick', t: 'elec', names: ['꼬마 브라운관', '브라운관 귀신', '지지직 귀신 여왕'] },
    { id: 'stagsamurai', g: 'h', tr: 'crit', t: 'grass', names: ['흑철 사슴벌레', '사슴벌레 무사', '흑철 쌍검 사무라이'] },
    { id: 'leviathan', g: 'h', tr: 'giant', t: 'water', names: ['아기 해룡', '산호뿔 해룡', '심해 레비아탄'] },
    { id: 'opalflame', g: 'r', tr: 'passion', t: 'fire', names: ['모닥불 꼬마', '푸른 도깨비불', '오팔 날개 불꽃'] },
    { id: 'emotion', g: 'r', tr: 'cheer', t: 'light', names: ['기분 방울 셋', '감정 소용돌이', '다섯 감정의 정령'] },
    { id: 'peachdevil', g: 'r', tr: 'drain', t: 'dark', names: ['복숭아 꼬마 악마', '복숭아 마녀', '복숭아 대악마'] },
    { id: 'spaceclimber', g: 'a', tr: 'agile', t: 'cosmic', names: ['꼬마 우주 등반가', '운석 산악인', '은하 정상 정복자'] },
    { id: 'steamdino', g: 'a', tr: 'first', t: 'fire', names: ['증기 꼬마 공룡', '증기 박치기 공룡', '증기기관 박치기 대룡'] },
    { id: 'guitarape', g: 'a', tr: 'slow', t: 'elec', names: ['우쿨렐레 꼬마', '기타 오랑우탄', '록스타 오랑우탄'] },
    { id: 'banana', g: 'n', tr: 'poison', t: 'grass', names: ['바나나 봉투', '쓰레기 봉투 괴물', '쓰레기산 거인'] },
    { id: 'coingent', g: 'n', tr: 'gamble', t: 'light', names: ['동전 꼬마', '금화 신사', '황금 코인 백작'] },
    { id: 'dumpling', g: 'n', tr: 'swarm', t: 'water', names: ['꼬마 만두', '만두 형제', '만두 무림 사형제'] },
    { id: 'scrubtowel', g: 'n', tr: 'spiky', t: 'water', names: ['때수건 꼬마', '때밀이 수련생', '때밀이 대왕'] },
    { id: 'roo', g: 'n', tr: 'ambush', t: 'cosmic', names: ['아기 캥거루', '별주머니 캥거루', '별자리 캥거루'] },
    { id: 'clawking', g: 'a', tr: 'thief', t: 'elec', names: ['꼬마 뽑기 기계', '뽑기 로봇', '뽑기 대왕 UFO'] },
    { id: 'muaythai', g: 'a', tr: 'crit', t: 'elec', names: ['꼬마 꿩 수련생', '무에타이 꿩', '천둥 무릎 꿩왕'] },
    { id: 'invisible', g: 'a', tr: 'agile', t: 'cosmic', names: ['꼬마 실험체', '탈출한 실험체', '투명 거인'] },
    { id: 'stonefoot', g: 'r', tr: 'giant', t: 'grass', names: ['꼬마 바위 거인', '구름 위 거인', '하늘에서 온 발'] },
    { id: 'pearlshell', g: 'r', tr: 'guard', t: 'water', names: ['진주 아기 조개', '진주 궤도 조개', '천상의 진주 왕관'] },
    { id: 'eaglepilot', g: 'r', tr: 'first', t: 'fire', names: ['복엽기 독수리', '상어 전투기 독수리', '초음속 독수리'] },
    { id: 'mudang', g: 'h', tr: 'cheer', t: 'light', names: ['꼬마 무녀', '부채춤 무녀', '오방색 대무녀'] },
    { id: 'blackkoi', g: 'h', tr: 'focus', t: 'water', names: ['흑진주 잉어', '흑진주 비단잉어', '흑진주 수룡'] },
    { id: 'gravqueen', g: 'h', tr: 'slow', t: 'cosmic', names: ['수정 지팡이 소녀', '중력 마녀', '보랏빛 중력 여제'] },
    { id: 'bonerider', g: 'h', tr: 'passion', t: 'elec', names: ['꼬마 해골 라이더', '체인 해골 라이더', '초록불 라이더'] },
    { id: 'mummy', g: 'h', tr: 'rebirth', t: 'dark', names: ['붕대 꼬마', '황금 관을 진 미라', '저주받은 미라왕'] },
    { id: 'bloodfiend', g: 'l', tr: 'drain', t: 'water', names: ['핏방울 꼬마 악마', '핏빛 칼날 악마', '붉은 달의 마왕'] },
    { id: 'cheonma', g: 'l', tr: 'awe', t: 'grass', names: ['꼬마 천마', '흑의 천마', '비취 검령의 천마'] },
    // 12/29 8차 18마리 (사용자 그림, 원본 monster/split8/)
    { id: 'hamsterdoc', g: 'n', tr: 'regen', t: 'light', names: ['햄스터 인턴', '햄스터 주치의', '햄스터 병원장'] },
    { id: 'jangseung', g: 'n', tr: 'guard', t: 'grass', names: ['꼬마 장승', '장승 부부', '장승 대장군'] },
    { id: 'fleshwall', g: 'n', tr: 'giant', t: 'dark', names: ['외눈 살점 벽', '여러 눈 살점 벽', '살점 아가리 문'] },
    { id: 'shrimp', g: 'a', tr: 'guts', t: 'water', names: ['양동이 새우', '호스 새우 대원', '새우 소방대장'] },
    { id: 'stitchgiant', g: 'a', tr: 'spiky', t: 'elec', names: ['조각 신사', '배터리 조각 거인', '번개 코일 거인'] },
    { id: 'techgoblin', g: 'a', tr: 'thief', t: 'cosmic', names: ['꼬마 고블린 기사', '스패너 고블린', '모니터 왕좌 고블린'] },
    { id: 'dokfire', g: 'r', tr: 'trick', t: 'dark', names: ['길 잃은 불씨', '감투 도깨비불', '도깨비불 대장'] },
    { id: 'tigersage', g: 'r', tr: 'focus', t: 'water', names: ['곰방대 아기 범', '곰방대 도사 범', '안개산 범 현자'] },
    { id: 'featherwar', g: 'r', tr: 'cheer', t: 'light', names: ['깃털 창 꼬마', '깃털 창 전사', '조상혼 대전사'] },
    { id: 'hotpot', g: 'h', tr: 'passion', t: 'fire', names: ['홍탕 아기 용', '반반 냄비 용', '홍백탕 쌍두룡'] },
    { id: 'soldier', g: 'h', tr: 'comeback', t: 'grass', names: ['기합 이등병', '빡센 상병', '말년병장'] },
    { id: 'eclipsequeen', g: 'h', tr: 'ambush', t: 'cosmic', names: ['월식 자객', '월식 추적자', '이클립스 퀸'] },
    { id: 'redmoon', g: 'h', tr: 'awe', t: 'cosmic', names: ['하얀 털뭉치', '백발 요괴', '붉은 달 요괴'] },
    { id: 'blacktiger', g: 'h', tr: 'agile', t: 'dark', names: ['아기 흑호', '바람 탄 흑호', '흑풍호'] },
    { id: 'absorber', g: 'l', tr: 'drain', t: 'elec', names: ['텅 빈 소년', '삼키는 청년', '만물을 삼킨 자'] },
    { id: 'kirin', g: 'l', tr: 'first', t: 'elec', names: ['아기 기린', '번개 갈기 기린', '천둥 기린'] },
    { id: 'sansin', g: 'l', tr: 'regen', t: 'grass', names: ['꼬마 산신', '지팡이 산신', '백호 탄 산신'] },
    { id: 'haetae', g: 'l', tr: 'guard', t: 'water', names: ['아기 해태', '푸른 갈기 해태', '백옥 해태'] },
    // 12/30 9차 6마리 (사용자 그림, 원본 monster/split9/)
    { id: 'redlily', g: 'l', tr: 'awe', t: 'dark', names: ['붉은 연기 혼', '홍화 귀녀', '붉은 꽃의 여신'] },
    { id: 'gemdragon', g: 'l', tr: 'focus', t: 'fire', names: ['외톨이 아기 용', '세 빛깔 용', '일곱 빛깔 용'] },
    { id: 'deathknight', g: 'h', tr: 'rebirth', t: 'elec', names: ['고철 좀비 종자', '반기계 좀비 기사', '사이보그 나이트'] },
    { id: 'poisonking', g: 'h', tr: 'poison', t: 'grass', names: ['독초 캐는 아이', '웃는 독술사', '만독의 왕'] },
    { id: 'boarbandit', g: 'r', tr: 'thief', t: 'fire', names: ['꼬마 멧돼지 졸개', '도끼 산적', '산채 두목'] },
    { id: 'chilibomber', g: 'a', tr: 'first', t: 'fire', names: ['꼬마 고추잠자리', '고추 투하병', '잠자리 폭격기'] },
    // 12/31 10차 2마리 (탐험대 2부의 악당, 사용자 그림, 원본 monster/split10/)
    { id: 'blacklion', g: 'l', tr: 'awe', t: 'dark', names: ['꼬마 흑사자', '흑사자 길드장', '일곱 빛깔의 패왕'] },
    { id: 'hyena', g: 'h', tr: 'thief', t: 'fire', names: ['좀도둑 하이에나', '회수꾼 하이에나', '웃는 처형인'] },
    // 12/31 11차 12마리: 오로치 신화 세트 (사용자 그림, 원본 monster/split11/)
    { id: 'susanoo', g: 'l', tr: 'mighty', t: 'water', names: ['쫓겨난 꼬마 신', '폭풍의 검객', '폭풍신 스사노오'] },
    { id: 'amaterasu', g: 'l', tr: 'cheer', t: 'fire', names: ['동굴 속 불씨', '거울의 무녀', '태양신 아마테라스'] },
    { id: 'izanami', g: 'l', tr: 'slow', t: 'dark', names: ['흰 옷의 신부', '썩어 가는 여왕', '황천신 이자나미'] },
    { id: 'kushinada', g: 'h', tr: 'guard', t: 'grass', names: ['벼 이삭 소녀', '빗의 무녀', '황금 들판의 여신'] },
    { id: 'tsukuyomi', g: 'h', tr: 'crit', t: 'cosmic', names: ['초승달 소년', '달의 궁사', '밤의 신 츠쿠요미'] },
    { id: 'raijin', g: 'h', tr: 'swarm', t: 'elec', names: ['북 치는 꼬마', '북 네 개의 뇌귀', '천둥신 라이진'] },
    { id: 'shuten', g: 'h', tr: 'gamble', t: 'fire', names: ['술병 든 꼬마', '붉은 뿔 두목', '오니왕 슈텐도지'] },
    { id: 'kusanagi', g: 'r', tr: 'first', t: 'elec', names: ['녹슨 검 조각', '뱀 비늘 검', '신검 쿠사나기'] },
    { id: 'gashadokuro', g: 'r', tr: 'giant', t: 'dark', names: ['뼛조각', '해골 무더기', '가샤도쿠로'] },
    { id: 'yukionna', g: 'r', tr: 'slow', t: 'water', names: ['눈송이 아이', '눈길의 여인', '눈보라의 신부'] },
    { id: 'yatagarasu', g: 'a', tr: 'puzzle', t: 'fire', names: ['세 발 까마귀', '길잡이 까마귀', '야타가라스'] },
    { id: 'kappa', g: 'n', tr: 'mighty', t: 'water', names: ['오이 꼬마 갓파', '접시 갓파', '폭포 대장 갓파'] },
    // 12/31 12차 6마리: 크툴루 신화 세트 (사용자 그림, 원본 monster/split12/)
    { id: 'cthulhu', g: 'l', tr: 'rebirth', t: 'water', names: ['꿈꾸는 석상', '가라앉은 사제', '깨어난 크툴루'] },
    { id: 'yogsothoth', g: 'h', tr: 'puzzle', t: 'cosmic', names: ['눈 뜬 거품', '문턱의 구체', '요그소토스'] },
    { id: 'shubnig', g: 'h', tr: 'swarm', t: 'grass', names: ['검은 새끼 염소', '숲의 어미', '슈브니구라스'] },
    { id: 'nyarla', g: 'h', tr: 'trick', t: 'elec', names: ['낯선 전학생', '검은 파라오', '니알라토텝'] },
    { id: 'hastur', g: 'r', tr: 'drain', t: 'light', names: ['노란 누더기', '가면 쓴 사절', '황색왕 하스터'] },
    { id: 'tindalos', g: 'r', tr: 'ambush', t: 'cosmic', names: ['모서리 강아지', '각진 추적자', '틴달로스 사냥개'] },
    // 12/31 13차 5마리: 정통 기사·저승사자·체스·수달·멀티탭 (사용자 그림, 원본 monster/split13/)
    { id: 'trueknight', g: 'h', tr: 'tough', t: 'light', names: ['방패지기 꼬마', '은빛 갑옷 기사', '왕국 기사단장'] },
    { id: 'reaper', g: 'h', tr: 'ambush', t: 'dark', names: ['명부 든 아이', '저승사자', '저승 대차사'] },
    { id: 'chess', g: 'r', tr: 'puzzle', t: 'cosmic', names: ['꼬마 폰', '돌격하는 룩', '체크메이트 퀸'] },
    { id: 'otter', g: 'a', tr: 'thief', t: 'water', names: ['조약돌 수달', '낚시꾼 수달', '월척 수달 선장'] },
    { id: 'powerstrip', g: 'n', tr: 'swarm', t: 'elec', names: ['외톨이 플러그', '3구 멀티탭', '문어발 콘센트왕'] },
    // 1/2 붉은 양의 해(2027) 기념 1마리 (사용자 그림, 원본 monster/split14/). only = 선물로만 주는 한정 몬스터: 알·뽑기권·조각·시즌 보상·탐험대·대장에서 안 나와요 (아래 WILD)
    { id: 'redsheep', g: 'h', tr: 'guard', t: 'fire', only: '2027 붉은 양의 해 한정', names: ['불씨 아기 양', '붉은 뿔 숫양', '정미년의 붉은 양'] }
  ].map((m) => Object.assign({ art: m.id }, m));
  const WILD = MONS.filter((m) => !m.only);   // 무작위로 나올 수 있는 몬스터 (한정 빼고). 새로 무작위로 고르는 곳은 MONS 말고 이걸 쓰기
  // 시트 정보 (dot-rig bake cell 112): 줄 번호와 칸 수
  // 4단계: 몬스터 방 배경 (그림 images/monsters/rooms/<id>.webp, 고르기 칸은 <id>-s.webp). 사면 owned 'mrb:<id>', 쓰는 배경 'mrs:<id>' (없으면 기본 방)
  // 방 빛 (12/18): fl = 그림에서 바닥이 시작하는 높이(위에서 0~1, 안개 띠·뒷줄 몬스터 자리), lc = 방 빛 색(몬스터 테두리 빛·바닥 웅덩이·안개), fx = 떠다니는 입자(roomFx)
  //   새 배경을 넣을 때 셋 다 적어요. 안 적으면 기본 방 값(ROOM_BASIC)을 써요
  const ROOMS = [
    { id: 'meadow', name: '모험의 시골길', price: 500, fl: .76, lc: '#fff0a8', fx: 'seed' },
    { id: 'mushroom', name: '버섯 마을', price: 500, fl: .83, lc: '#ffe2a0', fx: 'leaf' },
    { id: 'cottage', name: '바람 부는 툇마루', price: 500, fl: .70, lc: '#ffe6b0', fx: 'dust' },
    { id: 'tavern', name: '모험가 여관', price: 1000, fl: .66, lc: '#ffaa50', fx: 'ember' },
    { id: 'candy', name: '과자 나라', price: 1000, fl: .76, lc: '#ffb8e6', fx: 'spark' },
    { id: 'digital', name: '디지털 숲', price: 1000, fl: .72, lc: '#4dffbe', fx: 'bit' },
    { id: 'ocean', name: '해저 왕국', price: 1000, fl: .76, lc: '#80e4ff', fx: 'bubble' },
    { id: 'space', name: '별빛 우주 정거장', price: 1500, fl: .74, lc: '#b8dcff', fx: 'spark' },
    { id: 'castle', name: '불꽃놀이 성 정원', price: 1500, fl: .73, lc: '#ffcf80', fx: 'spark' },
    { id: 'ruins', name: '고대 석판 유적', price: 1500, fl: .68, lc: '#ffa040', fx: 'magic' },
    // 12/17 추가 5장 (사용자 그림, 원본 /mnt/project-files/monster/bg/master/<id>-original.png)
    { id: 'shrine', name: '요괴 신사 축제', price: 1000, fl: .70, lc: '#ffa0c0', fx: 'petal' },
    { id: 'neon', name: '네온 비 옥상', price: 1000, fl: .69, lc: '#ff50d8', fx: 'rain' },
    { id: 'library', name: '달빛 유령 서재', price: 1000, fl: .85, lc: '#b8a0ff', fx: 'wisp' },
    { id: 'lava', name: '용암 수정 동굴', price: 1500, fl: .67, lc: '#ff6420', fx: 'ember' },
    { id: 'icepalace', name: '오로라 얼음 궁전', price: 1500, fl: .73, lc: '#90e8ff', fx: 'snow' },
    // 12/26 파견지 그림 8장: trip = 그림이 images/monsters/trip/ 에 있어요 (dispatch.js PLACES 와 같은 그림을 같이 써요)
    { id: 'treasure', trip: 1, name: '보물섬 항구', price: 1000, fl: .66, lc: '#ffe9a8', fx: 'spark' },
    { id: 'ninja', trip: 1, name: '바람골 닌자 마을', price: 1000, fl: .65, lc: '#fff0a8', fx: 'leaf' },
    { id: 'wall', trip: 1, name: '거대한 벽의 마을', price: 1000, fl: .69, lc: '#ffb070', fx: 'dust' },
    { id: 'canyon', trip: 1, name: '별구슬 황무지', price: 1000, fl: .61, lc: '#ffd8a0', fx: 'dust' },
    { id: 'wisteria', trip: 1, name: '등꽃 피는 밤산', price: 1500, fl: .71, lc: '#c8a0ff', fx: 'petal' },
    { id: 'alchemy', trip: 1, name: '태엽 연금술 도시', price: 1500, fl: .60, lc: '#ffc070', fx: 'ember' },
    { id: 'moonlight', trip: 1, name: '달빛 변신 거리', price: 1500, fl: .70, lc: '#ffb8f0', fx: 'spark' },
    { id: 'skyisle', trip: 1, name: '구름 위 떠 있는 섬', price: 1500, fl: .67, lc: '#e8ffc0', fx: 'seed' },
  ];
  const ROOM_BASIC = { fl: .63, lc: '#ffe0a0', fx: 'dust' };
  const roomOf = (id) => ROOMS.find((r) => r.id === id);
  const roomSrc = (id, small) => `./images/monsters/${(roomOf(id) || {}).trip ? 'trip' : 'rooms'}/${id}${small ? '-s' : ''}.webp`;
  const MRB_RE = /^mrb:([a-z0-9]{1,12})$/, MRS_RE = /^mrs:([a-z0-9]{1,12})$/;
  const isRoomX = (x) => MRB_RE.test(String(x)) || MRS_RE.test(String(x));
  // owned → { have: { id: true }, use: '' (기본 방) | id }
  function roomsOf(owned) {
    const out = { have: {}, use: '' }; let r;
    (owned || []).forEach((x) => { const s = String(x); if ((r = MRB_RE.exec(s)) && roomOf(r[1])) out.have[r[1]] = true; else if ((r = MRS_RE.exec(s))) out.use = r[1]; });
    if (!out.have[out.use]) out.use = '';
    return out;
  }
  // 배경 사기(사면서 바로 써요) / 쓰기 ('' = 기본 방)
  async function roomBuy(id) {
    const r = roomOf(id); if (!r) return;
    await G().monTx((cur) => {
      const st = roomsOf(cur.owned);
      if (st.have[id]) throw Object.assign(new Error('이미 산 배경이에요.'), { user: true });
      if ((cur.gold || 0) < r.price) throw Object.assign(new Error(`골드가 모자라요. ${nf(r.price)}골드예요.`), { user: true });
      cur.gold = (cur.gold || 0) - r.price;
      cur.owned = [...cur.owned.filter((x) => !MRS_RE.test(String(x))), 'mrb:' + id, 'mrs:' + id];
      return cur;
    });
  }
  async function roomUse(id) {
    await G().monTx((cur) => {
      if (id && !roomsOf(cur.owned).have[id]) throw Object.assign(new Error('아직 안 산 배경이에요.'), { user: true });
      cur.owned = [...cur.owned.filter((x) => !MRS_RE.test(String(x))), ...(id ? ['mrs:' + id] : [])];
      return cur;
    });
  }

  const CELL = 112;
  const ART_V = 6;   // 몬스터 그림을 고치면 올리기 (아이폰 앱이 옛 그림을 계속 쓰지 않게)
  const ART_FIX = { 'wildboy-3': 'b', 'sneaker-1': 'c', 'sneaker-2': 'c', 'redsheep-1': 'b', 'redsheep-2': 'b', 'redsheep-3': 'b' };   // 한두 장만 고쳤을 때: 그 그림 번호 뒤에만 글자를 붙여 그것만 새로 받게 (12/31 들꼬마 3단 머리끝까지 나온 그림, 1/1 운동화 1·2단 흰 바탕 지움, 1/2 붉은 양·운동화 dot-rig 로 다시 구움)
  const artV = (v, m, stage) => v + (ART_FIX[m.art + '-' + stage] || '');
  const ROWS = { idle: [0, 6, 170], walk: [1, 8, 100], happy: [2, 8, 90], sleep: [3, 4, 380] };
  // 서 있는 동작만 따로 구운 그림 (12/23, 부위마다 따로 숨 쉬고 흔들려요): images/monsters/live/<그림>-<단계>.webp, 칸 128 × 24장.
  //   이 단계의 그림만 있어요. 화면에 보일 때 받아 오고, 받기 전이나 못 받으면 예전 그림 그대로
  const LIVE = [1, 2, 3], LIVE_V = 3;   // 그림을 고치면 LIVE_V 올리기
  // 서 있는 그림만 다시 구운 것 (1/2 불꽃이 타오르고 무릎·주먹이 움직이게, 이름-단계들): 걷기 그림은 그대로 두고 이것만 새로 받게 번호 뒤에 'f'
  const LIVE_FIX = 'amaterasu-123 blacklion-3 bonedog-123 bonerider-23 chandelier-123 clawking-2 curry-3 cybercrow-2 darkness-1 dokfire-123 dullahan-123 eaglepilot-23 fallknight-2 firemonkey-23 gorilla-2 haetae-23 hellmage-2 hotpot-23 hotrodrat-3 izanami-12 jangseung-3 kirin-3 lavadino-3 muaythai-12 mummy-13 opalflame-123 phoenix-123 pinkgoblin-23 poisonking-23 rabbitcop-2 redlily-123 redsheep-13 sandmuscle-2 shuten-123 skull-123 sneaker-12 stagsamurai-2 stickman-2 stitchgiant-2 tigersage-123 wildboy-23 yatagarasu-123'.split(' ').reduce((o, q) => { const i = q.lastIndexOf('-'); for (const st of q.slice(i + 1)) o[q.slice(0, i + 1) + st] = 'f'; return o; }, {});
  // 3단이 2단보다 커 보이게 (12/28 사용자 "3단 갈 때 크기가 작아지는 게 별로"): 몬스터마다 3단을 키우는 배율 ×100. 손으로 고치지 말고 node tools/monster-size.js
  const GROW_T = 'absorber:120 acorn:122 amaterasu:118 analogpc:140 appledragon:124 assassin:130 asura:107 bamboo:128 banana:101 batmask:140 bear:122 bee:124 beetle:130 blackcat:122 blackkoi:115 blacklion:115 blacktiger:110 bloodfiend:113 boarbandit:120 boba:119 bonedog:120 bonefish:110 bonerider:100 brickman:106 bunny:100 burger:132 butterfly:100 cactus:109 cake:109 camel:102 casinobunny:110 chandelier:103 cheonma:105 chess:120 chilibomber:105 chimera:109 chonkcat:126 citygolem:117 clawking:110 cloudmonkey:128 coconut:134 coingent:112 creator:118 crtghost:116 cthulhu:123 cupcat:100 curry:122 cursedsword:110 cybercrow:139 darkness:126 deathknight:128 dokfire:124 dokkaebi:117 dragon:100 dragonqueen:120 dreammoth:140 drillmole:120 droplet:115 dullahan:113 dumpling:102 eaglepilot:111 earth:123 eclipsequeen:124 emberdeer:128 emotion:117 fallknight:109 featherwar:124 filmghost:117 firemonkey:100 flamingo:118 fleshwall:127 flylord:120 fox:114 frostarm:126 gangster:102 gashadokuro:110 gateangel:118 gemdragon:122 gemturtle:118 genie:118 ghostdoll:100 glider:119 golem:115 gorilla:107 grandpa:115 gravgoat:120 gravqueen:102 guitarape:110 gumiho:126 haetae:139 hamsterdoc:117 hastur:124 hauntroom:122 hellmage:120 hopebringer:108 hotpot:122 hotrodrat:126 hyena:112 icebear:122 icegolem:124 imp:102 inkdragon:115 invisible:105 ironbrella:103 ironlord:118 izanami:126 jailgorilla:128 jangseung:120 jellydragon:113 jewelqueen:109 kappa:128 kirin:126 kusanagi:102 kushinada:128 ladybug:134 lavadino:124 lazysword:128 leviathan:115 lotus:128 maid:132 mannequin:128 manta:140 mantis:137 maskghost:105 matcha:110 maze:128 mermaid:107 mimic:113 mochi:117 mossknight:126 muaythai:117 mud:100 mudang:110 mummy:102 mushroom:100 neonhound:117 nyarla:122 obsidcrab:104 octomech:122 opalflame:130 orochi:126 ostrich:128 otter:115 paladin:124 panda:118 paperbird:128 peachdevil:113 peacock:130 pearlshell:118 pegasus:126 penguin:117 perfume:130 phoenix:128 pianogator:120 pierrot:106 pigeon:132 pinkgoblin:109 pirate:117 poisonking:122 powerstrip:113 princess:105 puff:103 rabbitcop:118 raccoon:117 raijin:118 ramen:118 ranger:109 reaper:118 redlily:128 redmoon:115 redsheep:102 remotedog:108 robot:117 ronin:101 roo:100 rooster:118 sage:103 sandmuscle:110 sansin:126 sawshark:114 scarecrow:128 scorpion:110 scrapgenius:113 scrubtowel:110 seagod:100 seraph:109 seraphant:102 shrimp:100 shubnig:130 shuten:120 skewer:118 skull:107 skydragon:126 slime64:100 sneaker:122 snowking:118 soccerlizard:140 soldier:122 sonicdragon:128 spaceclimber:124 sparrows:140 speakermoth:140 stagsamurai:102 starfish:106 starwhale:132 steamdino:140 stickman:105 stitchgiant:118 stonefoot:109 succubus:106 sukiyaki:120 sunlion:123 sunyoyo:120 susanoo:117 swallow:127 talmask:113 tarslime:108 techgoblin:113 tengu:136 thiefant:117 tiger:122 tigersage:124 timecat:117 tindalos:100 tiresnail:124 tissue:111 toad:115 trueknight:109 tsukuyomi:118 virus:136 waffle:124 whitedragon:130 wildboy:100 windrhino:119 wishbell:140 wolf:120 wolfhunter:136 yamsanta:140 yarnling:132 yatagarasu:128 yogsothoth:126 yokaigran:126 yukionna:126 zebra:128 zombieshark:128';
  const GROW = Object.fromEntries(GROW_T.split(' ').map((x) => { const [id, k] = x.split(':'); return [id, k / 100]; }));
  // 크기 맞추는 법 how: 'big' 3단을 키워요(넓은 화면) · 'fit' 3단은 그대로 두고 2단을 줄여요(좁은 칸, 3단이 잘리지 않게) · 'raw' 그림 그대로
  const growOf = (m, stage, how) => { const k = GROW[m.art] || 1.15; return how === 'big' && stage === 3 ? k : how === 'fit' && stage === 2 ? 1 / k : 1; };
  const sizeTo = (spr, m, stage, how) => { spr.style.setProperty('--e', growOf(m, stage, how).toFixed(3)); return spr; };

  // ============ 도우미 ============
  const $ = (id) => document.getElementById(id);
  const G = () => window.AppGold;
  const gradeOf = (id) => GRADES.find((g) => g.id === id) || GRADES[0];
  const monOf = (id) => MONS.find((m) => m.id === id);
  const nf = (n) => Number(n || 0).toLocaleString('ko-KR');
  const man = (n) => (n >= 10000 ? (n % 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') : n / 10000) + '만' : nf(n));
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  const sfx = (n, a) => { try { if (window.AppSound) window.AppSound.play(n, a); } catch (e) { /* 소리는 없어도 돼요 */ } };
  // 등급 표시 (12/24 사용자 "등급이 뭔지 잘 안 보임"): 색만으로는 헷갈려서 늘 글자·별과 같이. 칸 맨 위 띠 = gradeBar, 이름 옆 딱지 = gradeTag
  const STARS = { n: 1, a: 2, r: 3, h: 4, l: 5 };
  function gradeBar(m, cls) { const p = el('div', cls || 'mgb', gradeOf(m.g).name); p.appendChild(el('i', '', '★'.repeat(STARS[m.g] || 1))); return p; }
  function gradeTag(g) { const t = el('span', 'mgrade mgrade--st mg-' + g.id, g.name); t.appendChild(el('i', '', '★'.repeat(STARS[g.id] || 1))); return t; }
  const eggSrc = (g) => `./images/monsters/egg-${g}.webp`;   // 등급별 알 그림 (원본 /mnt/project-files/monster/eggs)
  let toastTimer = null;
  function toast(msg) {
    const t = $('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  // owned → { mons: { id: xp }, pity, pulls, comp }
  const MN_RE = /^mn:([a-z0-9]{1,12}):(\d{1,9})$/, MNP_RE = /^mnp:(\d{1,3}):(\d{1,6})$/, MNC_RE = /^mnc:([a-z0-9]{1,12})$/, MNL_RE = /^mnl:([a-z0-9]{1,12})$/, MNT_RE = /^mnt:([2-4]):([a-z0-9]{1,12})$/,
    MNK_RE = /^mnk:([12]):([a-z0-9]{1,12}):(\d{1,9})$/, MNU_RE = /^mnu:2$/, MNF_RE = /^mnf:([narhl]):(\d{1,4})$/;
  // 교환소 표시 (12/23, 서버 함수 g2048Trade 가 적어요 — pack 은 건드리지 않아요): mnd 친구에게 보낸 몬스터(도감에 '만난 적 있음'), mnw 누구에게서 왔는지
  const MND_RE = /^mnd:([a-z0-9]{1,12}):(\d{1,9})$/, MNW_RE = /^mnw:([a-z0-9]{1,12}):([A-Za-z0-9]{1,40})$/, isTr = (x) => /^mn[dwx]:/.test(String(x));
  // 파견 표시 (12/24, dispatch.js 가 적어요 — pack 은 건드리지 않아요)
  const MNJ_RE = /^mnj:([1-3]):([a-z0-9]{1,9}):(\d{1,2}):(\d{1,9}):(\d{1,3})$/, MNH_RE = /^mnh:([1-3]):([a-z0-9]{1,12})$/, isTrip = (x) => /^mn[jhoy]:/.test(String(x));
  const PARTY = 4;
  const isMon = (x) => MN_RE.test(String(x)) || MNP_RE.test(String(x)) || MNC_RE.test(String(x)) || MNL_RE.test(String(x)) || MNT_RE.test(String(x)) || MNK_RE.test(String(x)) || MNU_RE.test(String(x)) || MNF_RE.test(String(x));
  // party = [1번, 2번, 3번, 4번] (빈 칸 없이 앞으로 모아요), comp = 대표 (파티에 없어도 돼요)
  function parse(owned) {
    const out = { mons: {}, pity: 0, pulls: 0, comp: '', party: [], care: {}, careN: 1, frag: {}, met: {}, from: {}, away: {}, trips: {}, tripN: 2 }, slots = {}, went = []; let lead = '';   // trips = { 칸: { place, h, t: 떠난 분, c: 대성공 %, ids } }, away = { 몬스터: 칸 }
    (owned || []).forEach((x) => {
      const s = String(x); let r;
      if ((r = MN_RE.exec(s)) && monOf(r[1])) out.mons[r[1]] = Math.max(out.mons[r[1]] || 0, +r[2]);
      else if ((r = MNP_RE.exec(s))) { out.pity = +r[1]; out.pulls = +r[2]; }
      else if ((r = MNC_RE.exec(s)) && monOf(r[1])) slots[1] = r[1];
      else if ((r = MNL_RE.exec(s))) lead = r[1];
      else if ((r = MNT_RE.exec(s)) && monOf(r[2])) slots[r[1]] = r[2];
      else if ((r = MNK_RE.exec(s)) && monOf(r[2])) out.care[r[1]] = { id: r[2], t: +r[3] };
      else if ((r = MND_RE.exec(s)) && monOf(r[1])) out.met[r[1]] = +r[2];
      else if ((r = MNW_RE.exec(s))) out.from[r[1]] = r[2];
      else if (MNU_RE.test(s)) out.careN = 2;
      else if ((r = MNJ_RE.exec(s))) out.trips[r[1]] = { place: r[2], h: +r[3], t: +r[4], c: +r[5], ids: [] };
      else if ((r = MNH_RE.exec(s))) went.push([r[1], r[2]]);
      else if (s === 'mno:3') out.tripN = 3;
      else if ((r = MNF_RE.exec(s))) out.frag[r[1]] = (out.frag[r[1]] || 0) + +r[2];
    });
    Object.keys(out.care).forEach((k) => { if (!(out.care[k].id in out.mons) || (k === '2' && out.careN < 2)) delete out.care[k]; });
    went.forEach(([k, id]) => { if (out.trips[k] && id in out.mons && !(id in out.away)) { out.trips[k].ids.push(id); out.away[id] = k; } });
    const caring = Object.values(out.care).map((c) => c.id);   // 파견 간 몬스터는 파티·대표로 같이 쓸 수 있어요 (12/31 사용자 결정)
    [slots[1], slots[2], slots[3], slots[4]].forEach((id) => { if (id && id in out.mons && !out.party.includes(id) && !caring.includes(id)) out.party.push(id); });
    out.comp = lead in out.mons && !caring.includes(lead) ? lead : out.party[0] || '';
    return out;
  }
  function pack(st) {
    const list = Object.keys(st.mons).map((id) => `mn:${id}:${Math.min(999999999, Math.floor(st.mons[id]))}`);
    list.push(`mnp:${Math.min(999, st.pity)}:${Math.min(999999, st.pulls)}`);
    const party = (st.party || []).filter((id, i, a) => id in st.mons && a.indexOf(id) === i).slice(0, PARTY);
    if (st.comp && st.comp in st.mons) list.push('mnl:' + st.comp);
    party.forEach((id, i) => list.push(i ? `mnt:${i + 1}:${id}` : 'mnc:' + id));
    Object.keys(st.care || {}).forEach((k) => list.push(`mnk:${k}:${st.care[k].id}:${Math.floor(st.care[k].t)}`));
    if (st.careN >= 2) list.push('mnu:2');
    Object.keys(st.frag || {}).forEach((g) => { if (st.frag[g] > 0) list.push(`mnf:${g}:${Math.min(9999, st.frag[g])}`); });
    return list;
  }
  const stageOf = (m, xp) => { const g = gradeOf(m.g); return xp >= g.evo[1] ? 3 : xp >= g.evo[0] ? 2 : 1; };
  // 전투력 (3단 전이면 0)
  const powerOf = (m, xp) => { const g = gradeOf(m.g); return xp >= g.evo[1] ? g.pw + Math.floor((xp - g.evo[1]) / TRAIN) : 0; };
  const powTxt = (m, xp) => { const p = powerOf(m, xp); return p ? ` · ⚔️ ${nf(p)}` : ''; };
  const nameOf = (m, stage) => m.names[Math.min(stage, m.names.length) - 1] || m.names[0];
  const mine = () => parse(G() ? G().ownedList() : []);

  // 한 번 굴리기: pity = 지금까지 영웅 이상 없이 뽑은 횟수
  function roll(pity) {
    const pool = pity + 1 >= PITY ? GRADES.filter((g) => HIGH.includes(g.id)) : GRADES;
    const sum = pool.reduce((a, g) => a + g.w, 0);
    let r = Math.random() * sum, g = pool[pool.length - 1];
    for (const x of pool) { if (r < x.w) { g = x; break; } r -= x.w; }
    const list = WILD.filter((m) => m.g === g.id);
    return { m: list[Math.floor(Math.random() * list.length)], g, pityHit: pool !== GRADES };
  }

  const fragMode = () => { try { return localStorage.getItem(DUP_KEY) === 'frag'; } catch (e) { return false; } };
  // 몬스터 한 마리 넣기 (뽑기·조각 합치기 같이 써요). frag = 중복이면 조각으로
  function give(st, m, frag) {
    const id = m.id, g = gradeOf(m.g), had = id in st.mons;
    let pow = 0, add = 0, fragG = '';
    const before = had ? stageOf(m, st.mons[id]) : 0;
    if (!had) st.mons[id] = 0;
    else if (frag) { fragG = g.id; st.frag[g.id] = (st.frag[g.id] || 0) + 1; }
    else if (before === 3) { pow = DUP_POW; st.mons[id] = Math.min(999999999, st.mons[id] + DUP_POW * TRAIN); }
    else { add = g.dup; st.mons[id] += add; }
    let comp = false;
    if (!st.comp) { st.comp = id; st.party = [id]; comp = true; }   // 처음 뽑은 몬스터가 자동으로 함께해요
    return { id, xp: st.mons[id], m, g, isNew: !had, pow, add, frag: fragG, before, after: stageOf(m, st.mons[id]), comp };
  }
  // 조각 합치기: gid 등급 조각 → 한 등급 위 알 (전설은 pickId 전설). 나온 몬스터가 중복이면 경험치로 (조각으로 다시 돌지 않게)
  async function fragFuse(gid, pickId) {
    let res = null;
    await G().monTx((cur) => {
      const st = parse(cur.owned), gi = GRADES.findIndex((g) => g.id === gid);
      const top = gid === 'l', need = top ? FRAG.pick : FRAG.need;
      if (gi < 0 || (st.frag[gid] || 0) < need) throw Object.assign(new Error('조각이 모자라요.'), { user: true });
      let m;
      if (top) { m = monOf(pickId); if (!m || m.g !== 'l') throw Object.assign(new Error('전설 몬스터를 골라 주세요.'), { user: true }); }
      else { const list = WILD.filter((x) => x.g === GRADES[gi + 1].id); m = list[Math.floor(Math.random() * list.length)]; }
      st.frag[gid] -= need;
      res = Object.assign(give(st, m, false), { fuse: gid });
      cur.owned = [...cur.owned.filter((x) => !isMon(x)), ...pack(st)];
      return cur;
    });
    return res;
  }
  // 결투 시즌 보상 (12/19): p.pick 이면 영웅까지 아직 없는 몬스터 1마리(pickId), 다 있으면 전설 조각 1개 + p.tk 뽑기권 (12/24, 참가 보상 포함)
  // 받은 표시 'mnr:<시즌>:<등수>' 를 몬스터와 같이 저장해서 두 번 못 받아요. 고른 몬스터 결과(없으면 null)를 돌려줘요
  const PRIZE_G = ['n', 'a', 'r', 'h'];
  const prizeLeft = (st) => WILD.filter((m) => PRIZE_G.includes(m.g) && !(m.id in st.mons));
  async function prizeTx(p, pickId) {
    let out = null;
    await G().monTx((cur) => {
      out = null;
      const mk = p.mark.replace(/\d+$/, '');
      if (cur.owned.some((x) => String(x).startsWith(mk))) throw monErr('이미 받은 보상이에요.');
      const st = parse(cur.owned);
      if (p.pick) {
        if (!prizeLeft(st).length) st.frag.l = (st.frag.l || 0) + 1;
        else {
          const m = monOf(pickId);
          if (!m || m.only || !PRIZE_G.includes(m.g)) throw monErr('영웅까지의 몬스터 중에서 골라 주세요.');
          if (m.id in st.mons) throw monErr('이미 있는 몬스터예요. 다른 몬스터를 골라 주세요.');
          out = Object.assign(give(st, m, false), { prize: p.place });
        }
      }
      let owned = cur.owned.filter((x) => !isMon(x) && (!/^mnr:/.test(String(x)) || p.keep.some((k) => String(x).startsWith(k))));
      Object.entries(p.tk).forEach(([k, n]) => { owned = G().withEggTk(owned, k, n); });
      cur.owned = [...owned, ...pack(st), p.mark];
      return cur;
    });
    return out;
  }
  // 전설 몬스터 선택권 (12/21 생일 선물, gift.js item 'mon:l'): owned 'mnv:l:<선물id>' 한 장 = 전설 1마리 골라 받기
  // 이미 있는 전설을 고르면 중복과 같아요 (경험치, 3단이면 전투력 +20). 쓰면 그 표시를 지워요 (천장·뽑은 횟수는 그대로)
  const MNV_RE = /^mnv:l:[a-z0-9]{1,20}$/;
  const tickets = (owned) => (owned || []).filter((x) => MNV_RE.test(String(x)));
  async function ticketTx(pickId) {
    let res = null;
    await G().monTx((cur) => {
      const tk = tickets(cur.owned)[0];
      if (!tk) throw monErr('이미 쓴 선택권이에요.');
      const m = monOf(pickId);
      if (!m || m.g !== 'l') throw monErr('전설 몬스터를 골라 주세요.');
      const st = parse(cur.owned);
      res = Object.assign(give(st, m, false), { ticket: true });
      cur.owned = [...cur.owned.filter((x) => !isMon(x) && x !== tk), ...pack(st)];
      return cur;
    });
    return res;
  }
  // 한정 몬스터 선물 (1/2, gift.js item 'mon:<id>'): owned 에 1단으로 바로 넣은 새 owned 를 돌려줘요 (저장은 gold.js claimGift). 교환으로 이미 있으면 중복과 같아요
  function giftMon(owned, id) {
    const m = monOf(id);
    if (!m || !m.only) throw monErr('받을 수 없는 선물이에요.');
    const st = parse(owned); give(st, m, false);
    return [...owned.filter((x) => !isMon(x)), ...pack(st)];
  }
  // 뽑기권 쓰기 (12/23, owned 'mne:<종류>:<장수>' — gold.js EGG_TK): n 장을 한 번에 저장하고 결과 배열을 돌려줘요
  // e = 확률 그대로 (천장도 세고 천장 확정도 돼요), 등급 = 그 등급에서 무작위 (천장은 그대로). 뽑은 횟수·첫 알 무료는 안 건드려요
  const EGG_ONCE = 10;   // 한 번에 이어서 깔 수 있는 장수
  async function eggTkTx(kind, n) {
    let out = [];
    await G().monTx((cur) => {
      out = [];
      if (!(n >= 1 && n <= EGG_ONCE) || (G().eggTkOf(cur.owned)[kind] || 0) < n) throw monErr('뽑기권이 모자라요.');
      const st = parse(cur.owned), list = WILD.filter((m) => m.g === kind);
      for (let i = 0; i < n; i++) {
        let m, pityHit = false;
        if (kind === 'e') { const r = roll(st.pity); st.pity = HIGH.includes(r.g.id) ? 0 : st.pity + 1; m = r.m; pityHit = r.pityHit; }
        else m = list[Math.floor(Math.random() * list.length)];
        out.push(Object.assign(give(st, m, fragMode()), { pityHit, eggTk: kind }));
      }
      cur.owned = [...G().withEggTk(cur.owned, kind, -n).filter((x) => !isMon(x)), ...pack(st)];
      return cur;
    });
    return out;
  }
  // 알 뽑기 (골드 빼기와 몬스터 넣기를 한 번에 저장해요)
  async function pull() {
    let res = null;
    await G().monTx((cur) => {
      const st = parse(cur.owned), free = st.pulls === 0;
      if (!free && (cur.gold || 0) < PRICE) throw Object.assign(new Error('골드가 모자라요. 한 번에 ' + PRICE + '골드예요.'), { user: true });
      const r = roll(st.pity);
      st.pity = HIGH.includes(r.g.id) ? 0 : st.pity + 1;
      st.pulls += 1;
      cur.gold = (cur.gold || 0) - (free ? 0 : PRICE);
      res = Object.assign(give(st, r.m, fragMode()), { free, pityHit: r.pityHit });
      res.comp = res.comp && st.pulls === 1;
      cur.owned = [...cur.owned.filter((x) => !isMon(x)), ...pack(st)];
      return cur;
    });
    return res;
  }
  // 파티 바꾸기: fn(party 배열) 이 새 배열을 돌려줘요
  async function partyTx(id, fn) {
    let out = null;
    await G().monTx((cur) => {
      const st = parse(cur.owned);
      if (!(id in st.mons)) throw Object.assign(new Error('아직 없는 몬스터예요.'), { user: true });
      st.party = fn(st.party.slice()).filter(Boolean).slice(0, PARTY); if (!st.comp) st.comp = st.party[0] || '';   // 파티를 바꿔도 대표는 그대로
      out = st.party;
      cur.owned = [...cur.owned.filter((x) => !isMon(x)), ...pack(st)];
      return cur;
    });
    return out;
  }
  // 성장의 영약: 골드 빼기와 경험치 채우기를 한 번에. 1단은 작은 영약(→2단), 2단은 성장의 영약(→3단)
  const elixirPrice = (s) => (s === 1 ? ELIXIR1 : ELIXIR);
  async function elixir(id) {
    let out = null;
    await G().monTx((cur) => {
      const st = parse(cur.owned), m = monOf(id);
      if (!m || !(id in st.mons)) throw Object.assign(new Error('아직 없는 몬스터예요.'), { user: true });
      const s = stageOf(m, st.mons[id]), price = elixirPrice(s);
      if (s > 2) throw Object.assign(new Error('이미 3단이에요.'), { user: true });
      if ((cur.gold || 0) < price) throw Object.assign(new Error(`골드가 모자라요. 영약은 ${nf(price)}골드예요.`), { user: true });
      st.mons[id] = gradeOf(m.g).evo[s - 1];
      cur.gold = (cur.gold || 0) - price;
      cur.owned = [...cur.owned.filter((x) => !isMon(x)), ...pack(st)];
      out = { m, from: s, to: s + 1 };
      return cur;
    });
    return out;
  }
  // ---- 경험치 옮기기 (12/23) ----
  // 지금 단계에 필요한 경험치는 남겨요. 다 옮길 수 있으면 영약으로 3단을 만들고 빼기를 되풀이해 골드만으로 끝없이 강해져요
  const spareXp = (m, xp) => { const s = stageOf(m, xp); return Math.floor(xp - (s > 1 ? gradeOf(m.g).evo[s - 2] : 0)); };
  const xferGet = (n) => Math.floor(n * XFER.rate / 100);
  async function moveXp(from, to, n) {
    let out = null;
    await G().monTx((cur) => {
      const st = parse(cur.owned), a = monOf(from), b = monOf(to);
      if (!a || !b || from === to || !(from in st.mons) || !(to in st.mons)) throw monErr('지금은 옮길 수 없는 몬스터예요.');
      if (!Number.isInteger(n) || n < XFER.min) throw monErr(`경험치는 ${nf(XFER.min)}부터 옮길 수 있어요.`);
      if (n > spareXp(a, st.mons[from])) throw monErr('그사이 경험치가 바뀌었어요. 다시 골라 주세요.');
      const s0 = stageOf(b, st.mons[to]);
      st.mons[from] -= n; st.mons[to] += xferGet(n);
      cur.owned = [...cur.owned.filter((x) => !isMon(x)), ...pack(st)];
      out = { a, b, sent: n, got: xferGet(n), from: s0, to: stageOf(b, st.mons[to]) };
      return cur;
    });
    if (out.to > out.from) { const q = lsGet(EVO_KEY) || []; q.push({ uid: uidNow(), id: to, from: out.from, to: out.to }); lsSet(EVO_KEY, q); }
    return out;
  }
  // ---- 키우미집 ----
  const nowMin = () => Math.floor(Date.now() / 60000);
  const careXp = (c) => Math.floor(Math.min(CARE.max * 60, Math.max(0, nowMin() - c.t)) / 60 * CARE.perH);
  const AWAY_MSG = '파견 간 몬스터예요. 돌아오면 맡길 수 있어요.';
  const monErr = (msg) => Object.assign(new Error(msg), { user: true });
  async function careTx(fn) {
    let out = null;
    await G().monTx((cur) => {
      const st = parse(cur.owned);
      out = fn(st, cur) || {};
      if (!st.comp) st.comp = st.party[0] || '';
      cur.owned = [...cur.owned.filter((x) => !isMon(x)), ...pack(st)];
      return cur;
    });
    return out;
  }
  const careLeave = (id) => careTx((st) => {
    if (!(id in st.mons)) throw monErr('아직 없는 몬스터예요.');
    if (Object.values(st.care).some((c) => c.id === id)) throw monErr('이미 맡긴 몬스터예요.');
    if (id in st.away) throw monErr(AWAY_MSG);
    if (id === st.comp) throw monErr('대표 몬스터는 맡길 수 없어요. 다른 몬스터를 대표로 먼저 골라 주세요.');
    const k = ['1', '2'].slice(0, st.careN).find((x) => !st.care[x]);
    if (!k) throw monErr(st.careN < 2 ? '키우미집이 꽉 찼어요. 2번 칸을 열거나 먼저 데려와 주세요.' : '키우미집이 꽉 찼어요. 먼저 한 마리를 데려와 주세요.');
    if (st.party.length === 1 && st.party[0] === id) throw monErr('파티에 한 마리뿐이라 맡길 수 없어요. 다른 몬스터를 먼저 파티에 넣어 주세요.');
    st.party = st.party.filter((x) => x !== id);
    st.care[k] = { id, t: nowMin() };
  });
  // 받기(again=true: 경험치만 받고 계속 맡기기) / 데려오기
  const careTake = (k, again) => careTx((st) => {
    const c = st.care[k]; if (!c) throw monErr('맡긴 몬스터가 없어요.');
    const m = monOf(c.id), add = careXp(c), before = stageOf(m, st.mons[c.id]);
    st.mons[c.id] = Math.min(999999999, st.mons[c.id] + add);
    if (again) c.t = nowMin(); else { delete st.care[k]; if (st.party.length < PARTY && !st.party.includes(c.id)) st.party.push(c.id); }
    return { m, add, before, after: stageOf(m, st.mons[c.id]) };
  });
  const careOpen = () => careTx((st, cur) => {
    if (st.careN >= 2) return;
    if ((cur.gold || 0) < CARE.slot2) throw monErr(`골드가 모자라요. ${nf(CARE.slot2)}골드예요.`);
    cur.gold -= CARE.slot2; st.careN = 2;
  });
  // 대표로 (12/26): 파티와 결투 순서는 그대로 두고 대표만 바꿔요
  const setComp = (id) => careTx((st) => {
    if (!(id in st.mons)) throw monErr('아직 없는 몬스터예요.');
    if (Object.values(st.care).some((c) => c.id === id)) throw monErr('키우미집에 맡긴 몬스터예요. 먼저 데려와 주세요.');
    if (window.AppTrade && window.AppTrade.posted(id)) throw monErr('교환소에 올려 둔 몬스터예요. 교환 글을 먼저 내려 주세요.');
    st.comp = id;
  });
  const partyAdd = (id) => partyTx(id, (p) => {
    if (p.includes(id)) return p;
    if (Object.values(mine().care).some((c) => c.id === id)) throw Object.assign(new Error('키우미집에 맡긴 몬스터예요. 먼저 데려와 주세요.'), { user: true });
    if (p.length >= PARTY) throw Object.assign(new Error('파티가 꽉 찼어요. 먼저 한 마리를 빼 주세요.'), { user: true });
    return [...p, id];
  });
  const partyDel = (id) => partyTx(id, (p) => {
    if (p.length === 1 && p[0] === id) throw monErr('파티에는 한 마리가 꼭 있어야 해요. 다른 몬스터를 먼저 넣어 주세요.');
    return p.filter((x) => x !== id);
  });
  // i 번 칸에 id 넣기 (파티에 이미 있으면 두 칸 자리 바꾸기, 빈 칸이면 맨 뒤에)
  const partySet = (i, id) => partyTx(id, (p) => {
    if (Object.values(mine().care).some((c) => c.id === id)) throw Object.assign(new Error('키우미집에 맡긴 몬스터예요. 먼저 데려와 주세요.'), { user: true });
    const j = p.indexOf(id);
    if (j >= 0) { if (i < p.length) { p[j] = p[i]; p[i] = id; } return p; }
    if (i < p.length) p[i] = id; else p.push(id);
    return p;
  });
  const partyUp = (id) => partyTx(id, (p) => { const i = p.indexOf(id); if (i > 0) { p[i] = p[i - 1]; p[i - 1] = id; } return p; });
  // (관리자 시험용) 내 몬스터 기록 지우기
  async function resetAll() { await G().monTx((cur) => { cur.owned = cur.owned.filter((x) => !isMon(x) && !isRoomX(x) && !isTr(x) && !isTrip(x) && !MNG_RE.test(String(x))); return cur; }); }   // 산 배경도 지워요 (골드는 안 돌려줘요)

  // ============ 그림 ============
  // 움직이는 몬스터 한 마리 (CSS steps 애니메이션). sc = 배율(정수), act = 동작
  // lazy = true (몬스터가 많이 나오는 목록): 화면에 들어올 때 그림을 받고, 화면 밖에서는 움직임을 멈춰요 (179마리를 한꺼번에 받고 움직이면 폰이 버벅여요)
  const artSrc = (m, stage) => `./images/monsters/${m.art}-${stage}.webp?v=${artV(ART_V, m, stage)}`;
  const liveSrc = (m, stage) => `./images/monsters/live/${m.art}-${stage}.webp?v=${artV(LIVE_V, m, stage)}${LIVE_FIX[m.art + '-' + stage] || ''}`;   // 숨 쉬는 그림 (128 × 24장)
  function sprite(m, stage, sc, act, lazy) {
    const box = el('div', 'mspr');
    box.style.setProperty('--s', sc || 1); sizeTo(box, m, stage, sc > 1 ? 'big' : 'fit');   // 크게 그리면 3단을 키우고, 1배 이하(목록·작은 칸)면 2단을 줄여요
    if (!m.art) { box.classList.add('mspr--none'); const e = el('span', 'mspr__egg'); e.style.backgroundImage = `url(${eggSrc(m.g)})`; box.appendChild(e); box.appendChild(el('small', '', '그림 준비 중')); return box; }
    const a = ROWS[act || 'idle'];
    const i = el('div', 'mspr__img');
    actImg(i, a);
    box.appendChild(i);
    const src = artSrc(m, stage);
    const show = () => {
      i.style.backgroundImage = `url(${src})`;
      if (LIVE.includes(stage)) { i._lv = liveSrc(m, stage); if (liveOn[i._lv]) liveSet(i); else if (liveIO) liveIO.observe(i); else liveLoad(i); }
    };
    if (lazy && nearIO) { if (near.has(src)) show(); else i._show = show; i._src = src; nearIO.observe(i); }   // 방금까지 보이던 그림은 바로 (목록을 다시 그릴 때 깜빡이지 않게)
    else show();
    return box;
  }
  const near = new Set();   // 지금 화면에 보이는 목록 그림 주소
  const nearIO = window.IntersectionObserver ? new IntersectionObserver((es) => es.forEach((e) => {
    const i = e.target;
    if (e.isIntersecting) { near.add(i._src); if (i._show) { i._show(); i._show = null; } } else near.delete(i._src);
    i.classList.toggle('mspr__img--off', !e.isIntersecting);
    if (!i.isConnected) nearIO.unobserve(i);
  }), { rootMargin: '120px', scrollMargin: '120px' }) : null;
  // 그림 한 장의 동작 바꾸기: a = [줄, 칸 수, 칸마다 ms]. 서 있는 동작(0번 줄)이고 새 그림이 있으면 그걸로 (css .mspr__img--live)
  function actImg(i, a) {
    i.style.setProperty('--row', a[0]); i.style.setProperty('--n', a[1]); i.style.setProperty('--dur', (a[1] * a[2]) + 'ms');
    i._row = a[0]; i.classList.toggle('mspr__img--live', !!i._live && a[0] === 0);
  }
  const liveOn = {};   // 다 받은 그림 주소
  function liveSet(i) { i._live = true; i.style.setProperty('--li', `url(${new URL(i._lv, document.baseURI).href})`); i.classList.toggle('mspr__img--live', i._row === 0); }   // 변수 안의 주소는 CSS 파일 기준으로 읽힐 수 있어서 전체 주소로
  function liveLoad(i) {
    const im = new Image();
    im.onload = () => { const go = () => { liveOn[i._lv] = 1; liveSet(i); }; if (im.decode) im.decode().then(go, go); else go(); };
    im.src = i._lv;
  }
  const liveIO = window.IntersectionObserver ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { liveIO.unobserve(e.target); liveLoad(e.target); } }), { rootMargin: '80px' }) : null;

  // ============ 화면 ============
  let busy = false, pick = '';
  function draw() {
    if (!$('monScreen')) return;
    const st = mine(), free = st.pulls === 0, gold = G() ? G().gold : 0;
    $('monGold').textContent = nf(gold);
    const btn = $('monPullBtn');
    btn.textContent = free ? '🥚 첫 알 무료로 깨기' : `🥚 알 깨기 · ${PRICE}골드`;
    btn.disabled = busy || (!free && gold < PRICE);
    const left = PITY - st.pity;
    $('monPity').textContent = left <= 1 ? '다음 알은 영웅 이상 확정!' : `영웅 이상 확정까지 ${left}번 · 지금까지 ${nf(st.pulls)}번 뽑았어요`;
    $('monPityBar').style.width = Math.round(st.pity / PITY * 100) + '%';
    drawTicket(st);
    drawEggTk();
    drawPrize(st);
    drawJourney(st);
    drawRates();
    drawFrag(st);
    drawComp(st);
    drawCare(st);
    drawMine(st);
    if (dexOn()) drawDex(st);
    drawBook(st);
    drawDetail(st);
    document.documentElement.classList.toggle('mdet-open', !!(dexId || !$('monDetail').hidden));
    drawRooms();
  }
  function drawRates() {
    const box = $('monRates'); if (box.childElementCount) return;
    GRADES.forEach((g) => {
      const n = WILD.filter((m) => m.g === g.id).length;
      const row = el('div', 'mrate mg-' + g.id);
      row.appendChild(el('b', '', g.name)); row.appendChild(el('span', '', g.w + '%'));
      row.appendChild(el('small', '', `${n}마리 · 한 마리 ${(g.w / n).toFixed(g.w / n < 1 ? 2 : 1)}%`));
      box.appendChild(row);
    });
  }
  // 몬스터 소개 무대 (12/24 사용자 "전체적으로 몬스터 UI 손보자"): 배경 앞에 그림은 오른쪽, 이름·등급·타입은 왼쪽. 대표 카드·상세 창·결투장이 같이 써요
  // opts: lab 이름 위 작은 글, bg 배경 그림 주소(없으면 도감에 적힌 사는 곳), cls
  function monScene(m, s, opts) {
    opts = opts || {};
    const tx = textOf(m.id), room = tx && roomOf(tx.room), sc = el('div', 'mscn mg-' + m.g + (opts.cls ? ' ' + opts.cls : ''));
    const bg = opts.bg || (room ? roomSrc(room.id) : ''); if (bg) sc.style.setProperty('--bg', `url("${new URL(bg, document.baseURI).href}")`);
    sc.appendChild(sprite(m, s, 1.25, 'idle'));
    const t = el('div', 'mscn__t'); t.appendChild(el('small', '', (opts.lab ? opts.lab + ' · ' : '') + `${s}단`)); t.appendChild(el('b', '', nameOf(m, s))); sc.appendChild(t);
    const g = el('div', 'mscn__g'); g.appendChild(gradeTag(gradeOf(m.g))); g.appendChild(typeChip(m)); sc.appendChild(g);
    return sc;
  }
  // 대표 크게 (12/26 부터 파티와 따로) + 결투 파티 1~4번 칸 (12/17)
  function drawComp(st) {
    const box = $('monComp'); box.textContent = '';
    const m = st.comp && monOf(st.comp);
    if (!m) { box.appendChild(el('p', 'mcomp__none', '아직 함께하는 몬스터가 없어요. 알을 깨 보세요!')); return; }
    const head = el('div', 'mparty__head'); head.appendChild(el('b', '', '👑 내 대표')); head.appendChild(el('small', '', '광장·방·듀얼에 보여요 · 경험치 100%')); box.appendChild(head);
    const lead = el('div', 'mparty__lead');
    const xp = st.mons[m.id], s = stageOf(m, xp);
    lead.appendChild(monScene(m, s, { lab: st.party.includes(m.id) ? `파티 ${st.party.indexOf(m.id) + 1}번` : '파티 밖' }));
    lead.appendChild(xpBar(m, xp));
    const ln = el('div', 'mparty__ln'); ln.appendChild(el('span', '', `경험치 ${man(xp)}`)); if (TRAITS[m.tr]) ln.appendChild(el('span', 'mparty__tr', `✨ 특성 ${TRAITS[m.tr].name}`)); lead.appendChild(ln);
    lead.addEventListener('click', () => openPick(m.id));
    box.appendChild(lead);
    const chg = el('button', 'btn btn--sub btn--wide mparty__chg', '👑 대표 바꾸기'); chg.type = 'button'; chg.addEventListener('click', openLead); box.appendChild(chg);
    const h2 = el('div', 'mparty__head mparty__head--team'); h2.appendChild(el('b', '', '⚔️ 결투 파티')); h2.appendChild(el('small', '', `1번부터 싸워요 · 경험치 ${Math.round(SHARE * 100)}%`)); box.appendChild(h2);
    const row = el('div', 'mparty__row');
    for (let i = 0; i < PARTY; i++) {
      const id = st.party[i], pm = id && monOf(id), c = el('button', 'mparty__slot' + (pm ? ' mg-' + pm.g : ' mparty__slot--empty')); c.type = 'button';
      c.appendChild(el('i', 'mparty__no', (i + 1) + (id && id === st.comp ? '👑' : '')));
      if (pm) {
        const ps = stageOf(pm, st.mons[id]);
        c.appendChild(gradeBar(pm));
        c.appendChild(sprite(pm, ps, 1, 'idle'));
        c.appendChild(el('small', '', nameOf(pm, ps)));
        c.appendChild(typeIc(pm, 'mtyic--corner'));
        c.addEventListener('click', () => openSlot(i));
      } else {
        c.appendChild(el('span', 'mparty__plus', '+'));
        c.appendChild(el('small', '', '눌러서 넣기'));
        c.addEventListener('click', () => openSlot(i));
      }
      row.appendChild(c);
    }
    box.appendChild(row);
  }
  // 지난 결투 시즌 보상 카드 (12/19, 맨 위). 뽑기권은 받으면 아래 '내 뽑기권'에 들어가요. 1등은 등급 칩 → 아직 없는 몬스터 → 한 번 더 눌러 받기
  let przG = 'h', przPick = '';
  const AR = () => window.AppArena;
  function drawPrize(st) {
    const box = $('monPrize'); if (!box) return;
    const p = AR() && AR().prize ? AR().prize() : null;
    box.hidden = !p || p.done;
    box.textContent = '';
    if (box.hidden) return;
    const endTxt = `${p.until.getMonth() + 1}월 ${p.until.getDate()}일 오전 6시까지`;
    // 뽑기권(+ 전설 조각) 받기: 알 연출 없이 바로 저장
    const claim = async (msg) => { busy = true; draw(); try { await prizeTx(p); toast(msg); sfx('record'); } catch (e) { toast(e.user ? e.message : '인터넷 연결이 필요해요. 잠시 뒤에 다시 눌러 주세요.'); } busy = false; draw(); };
    const head = el('div', 'mprize__head');
    head.appendChild(el('span', 'mprize__medal', ['🎁', '🥇', '🥈', '🥉'][p.place]));
    const ht = el('div', 'mprize__t'); ht.appendChild(el('b', '', p.place ? `${p.name} 결투 시즌 ${p.place}등!` : `${p.name} 결투 시즌 참가 보상`));
    ht.appendChild(el('small', '', (p.pick ? `영웅까지, 아직 없는 몬스터 1마리 고르기 + ${p.text}` : p.text) + ` · ${endTxt}`));
    head.appendChild(ht); box.appendChild(head);
    if (!p.pick) {
      const b = el('button', 'btn btn--wide mprize__go', '🎟️ 뽑기권 받기'); b.type = 'button'; b.disabled = busy;
      b.addEventListener('click', () => claim(`🎟️ ${p.text}을 받았어요!`));
      box.appendChild(b); return;
    }
    const left = prizeLeft(st);
    if (!left.length) {
      const b = el('button', 'btn btn--wide mprize__go', `🧩 전설 조각 1개 + ${p.text} 받기`); b.type = 'button'; b.disabled = busy;
      box.appendChild(el('p', 'mprize__note', '영웅까지의 몬스터를 모두 가지고 있어서 대신 전설 조각을 드려요.'));
      b.addEventListener('click', () => claim(`🧩 전설 조각 1개 + ${p.text}을 받았어요!`));
      box.appendChild(b); return;
    }
    const chips = el('div', 'mprize__chips');
    PRIZE_G.slice().reverse().forEach((gid) => {
      const n = left.filter((m) => m.g === gid).length, c = el('button', 'chip mg-' + gid + (przG === gid ? ' on' : ''), `${gradeOf(gid).name} ${n}`); c.type = 'button'; c.disabled = !n;
      c.addEventListener('click', () => { przG = gid; przPick = ''; draw(); });
      chips.appendChild(c);
    });
    box.appendChild(chips);
    if (!left.some((m) => m.g === przG)) przG = (PRIZE_G.slice().reverse().find((g) => left.some((m) => m.g === g))) || 'n';
    const grid = el('div', 'mprize__grid');
    left.filter((m) => m.g === przG).forEach((m) => {
      const b = el('button', 'mdex mg-' + m.g + (przPick === m.id ? ' mprize__on' : '')); b.type = 'button';
      b.appendChild(sprite(m, 1, 1, 'idle', true)); b.appendChild(el('small', '', nameOf(m, 1)));
      b.addEventListener('click', () => { przPick = przPick === m.id ? '' : m.id; draw(); });
      grid.appendChild(b);
    });
    box.appendChild(grid);
    const pm = przPick && monOf(przPick);
    if (pm) {
      const AA = AR(), t = AA && AA.typeOf ? AA.typeOf(pm.id) : null, tr = AA && AA.traitOf ? AA.traitOf(pm) : null;
      box.appendChild(el('p', 'mprize__note', `${nameOf(pm, 1)} → ${nameOf(pm, 2)} → ${nameOf(pm, 3)}` + (t && AA.TYPES && AA.TYPES[t] ? ` · ${AA.TYPES[t].name}` : '') + (tr && tr.name ? ` · 특성 ${tr.name}` : '')));
    }
    const go = el('button', 'btn btn--wide mprize__go', pm ? `🏆 ${nameOf(pm, 1)} + ${p.text} 받기` : '받고 싶은 몬스터를 눌러 주세요'); go.type = 'button'; go.disabled = busy || !pm;
    go.addEventListener('click', () => { const id = przPick; przPick = ''; doPull(() => prizeTx(p, id), pm.g, () => { pick = id; draw(); }); });   // 확인을 누르면 받은 몬스터 상세
    box.appendChild(go);
  }
  // 전설 몬스터 선택권 카드 (몬스터 화면 맨 위)
  let tkPick = '';
  function drawTicket(st) {
    const box = $('monTicket'); if (!box) return;
    const n = tickets(G() ? G().ownedList() : []).length;
    box.hidden = !n; box.textContent = '';
    if (!n) { tkPick = ''; return; }
    const head = el('div', 'mprize__head');
    head.appendChild(el('span', 'mprize__medal', '🎂'));
    const ht = el('div', 'mprize__t'); ht.appendChild(el('b', '', '전설 몬스터 선택권' + (n > 1 ? ` ×${n}` : '')));
    ht.appendChild(el('small', '', '전설 몬스터 중 원하는 1마리를 골라 바로 받아요 · 기한 없음'));
    head.appendChild(ht); box.appendChild(head);
    const legs = MONS.filter((m) => m.g === 'l').sort((a, b) => (a.id in st.mons) - (b.id in st.mons));   // 아직 없는 것 먼저
    const grid = el('div', 'mprize__grid');
    legs.forEach((m) => {
      const had = m.id in st.mons;
      const b = el('button', 'mdex mg-l mtk' + (tkPick === m.id ? ' mprize__on' : '') + (had ? ' mtk--had' : '')); b.type = 'button';
      b.appendChild(sprite(m, 1, 1, 'idle', true)); b.appendChild(el('small', '', nameOf(m, 1)));
      if (had) b.appendChild(el('i', 'mtk__had', '있음'));
      b.addEventListener('click', () => { tkPick = tkPick === m.id ? '' : m.id; draw(); });
      grid.appendChild(b);
    });
    box.appendChild(grid);
    const pm = tkPick && monOf(tkPick);
    if (pm) {
      const AA = AR(), t = AA && AA.typeOf ? AA.typeOf(pm.id) : null, tr = AA && AA.traitOf ? AA.traitOf(pm) : null;
      box.appendChild(el('p', 'mprize__note', `${nameOf(pm, 1)} → ${nameOf(pm, 2)} → ${nameOf(pm, 3)}` + (t && AA.TYPES && AA.TYPES[t] ? ` · ${AA.TYPES[t].name}` : '') + (tr && tr.name ? ` · 특성 ${tr.name}` : '')));
      if (pm.id in st.mons) box.appendChild(el('p', 'mprize__note mtk__warn', stageOf(pm, st.mons[pm.id]) === 3 ? `이미 3단이라 전투력 +${DUP_POW} 으로 들어가요.` : `이미 있어서 경험치 +${man(gradeOf('l').dup)} 으로 들어가요.`));
    }
    const go = el('button', 'btn btn--wide mprize__go', pm ? `🐉 ${nameOf(pm, 1)} 받기` : '받고 싶은 전설 몬스터를 눌러 주세요'); go.type = 'button'; go.disabled = busy || !pm;
    go.addEventListener('click', () => { const id = tkPick; tkPick = ''; doPull(() => ticketTx(id), 'l', () => { pick = id; draw(); }); });
    box.appendChild(go);
  }
  // 알 여러 개를 한 번에 저장하고 하나씩 깨는 연출 (make → 결과 배열)
  function eggChain(make, eggG) {
    let rest = null;
    const next = () => { if (rest && rest.length) doPull(() => Promise.resolve(rest.shift()), eggG, next); else hatchAuto = false; };
    doPull(() => make().then((l) => { rest = l.slice(1); return l[0]; }), eggG, next);
  }
  // 내 뽑기권 카드 (선택권 아래). 종류마다 한 줄, 2장부터는 이어서 까기
  function drawEggTk() {
    const box = $('monEggTk'); if (!box) return;
    const have = G() ? G().eggTkOf(G().ownedList()) : {}, kinds = Object.keys(have).filter((k) => have[k] > 0);
    box.hidden = !kinds.length; box.textContent = '';
    if (!kinds.length) return;
    const head = el('div', 'mprize__head'); head.appendChild(el('span', 'mprize__medal', '🎟️'));
    const ht = el('div', 'mprize__t'); ht.appendChild(el('b', '', '내 뽑기권')); ht.appendChild(el('small', '', '골드 없이 알을 깰 수 있어요 · 기한 없음'));
    head.appendChild(ht); box.appendChild(head);
    kinds.forEach((k) => {
      const n = have[k], egg = k === 'e', row = el('div', 'meggtk__row' + (egg ? '' : ' mg-' + k));
      const ic = el('i', 'meggtk__egg'); ic.style.backgroundImage = `url(${eggSrc(egg ? 'n' : k)})`; row.appendChild(ic);
      const t = el('div', 'meggtk__t'); t.appendChild(el('b', '', `${G().EGG_TK[k]} ×${n}`));
      t.appendChild(el('small', '', egg ? '확률은 그대로, 확정 횟수도 올라가요' : `${gradeOf(k).name} 몬스터 중 무작위 1마리`)); row.appendChild(t);
      const add = (label, cnt, sub) => {
        const b = el('button', 'btn' + (sub ? ' btn--sub' : ''), label); b.type = 'button'; b.disabled = busy;
        b.addEventListener('click', () => { if (cnt === 1) doPull(() => eggTkTx(k, 1).then((l) => l[0]), egg ? '' : k); else eggChain(() => eggTkTx(k, cnt), egg ? '' : k); });
        row.appendChild(b);
      };
      const many = Math.min(EGG_ONCE, n);
      if (many > 1) add(`${many}장`, many, true);
      add('깨기', 1);
      box.appendChild(row);
    });
  }
  // 중복 조각 (알뽑기 카드 안)
  let fragLeg = false;
  function drawFrag(st) {
    const box = $('monFrag'); if (!box) return;
    box.textContent = '';
    const lab = el('label', 'mfrag__opt'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = fragMode();
    cb.addEventListener('change', () => { try { localStorage.setItem(DUP_KEY, cb.checked ? 'frag' : 'xp'); } catch (e) {} draw(); });
    lab.appendChild(cb); lab.appendChild(document.createTextNode(' 중복은 🧩 조각으로 모으기 (끄면 경험치)'));
    box.appendChild(lab);
    const row = el('div', 'mfrag__row');
    GRADES.forEach((g, i) => {
      const n = st.frag[g.id] || 0, top = g.id === 'l', need = top ? FRAG.pick : FRAG.need;
      const c = el('button', 'mfrag mg-' + g.id + (n >= need ? ' mfrag--ok' : '')); c.type = 'button'; c.disabled = busy || n < need;
      c.appendChild(el('b', '', `${g.name} ${n}/${need}`));
      c.appendChild(el('small', '', top ? '전설 고르기' : `→ ${GRADES[i + 1].name} 알`));
      c.addEventListener('click', () => {
        if (top) { fragLeg = !fragLeg; draw(); return; }
        doPull(() => fragFuse(g.id), GRADES[i + 1].id);
      });
      row.appendChild(c);
    });
    box.appendChild(row);
    if (fragLeg && (st.frag.l || 0) >= FRAG.pick) {
      const pk = el('div', 'mfrag__pick'); pk.appendChild(el('small', '', '받고 싶은 전설을 골라요 (이미 있으면 경험치로)'));
      const grid = el('div', 'mfrag__legs');
      MONS.filter((m) => m.g === 'l').forEach((m) => {
        const has = m.id in st.mons, b = el('button', 'mdex mg-l' + (has ? ' mdex--got' : '')); b.type = 'button';
        b.appendChild(sprite(m, 1, 1, 'idle', true)); b.appendChild(el('small', '', nameOf(m, 1) + (has ? ' ✓' : '')));
        b.addEventListener('click', () => { fragLeg = false; doPull(() => fragFuse('l', m.id), 'l'); });
        grid.appendChild(b);
      });
      pk.appendChild(grid); box.appendChild(pk);
    }
  }
  // 키우미집 카드
  let careTimer = 0, careArm = false;
  function drawCare(st) {
    const box = $('monCare'); if (!box) return;
    box.textContent = '';
    clearTimeout(careTimer);
    careTimer = setTimeout(() => { if (document.querySelector('.screen--mon.active')) drawCare(mine()); }, 60000);
    const head = el('div', 'mcare__head'); head.appendChild(el('b', '', '🏡 키우미집'));
    head.appendChild(el('small', '', `맡기면 1시간에 경험치 ${nf(CARE.perH)} · 최대 ${CARE.max}시간`)); box.appendChild(head);
    const row = el('div', 'mcare__row');
    ['1', '2'].forEach((k) => {
      const slot = el('div', 'mcare__slot'), c = st.care[k];
      if (k === '2' && st.careN < 2) {
        slot.classList.add('mcare__slot--lock');
        slot.appendChild(el('span', 'mcare__lock', '🔒'));
        const gold = G() ? G().gold : 0;
        const b = el('button', 'btn btn--sub', careArm ? '한 번 더 누르면 열어요' : `${nf(CARE.slot2)}골드로 열기`); b.type = 'button'; b.disabled = busy || gold < CARE.slot2;
        b.addEventListener('click', () => careDo(b, async () => {
          if (!careArm) { careArm = true; setTimeout(() => { careArm = false; draw(); }, 4000); return; }
          careArm = false; await careOpen(); sfx('bell'); toast('🏡 키우미집 2번 칸을 열었어요!');
        }));
        slot.appendChild(b);
      } else if (!c) {
        slot.classList.add('mcare__slot--empty');
        slot.appendChild(el('span', 'mcare__plus', '+'));
        slot.appendChild(el('small', '', '내 몬스터에서 골라 맡겨요'));
      } else {
        const m = monOf(c.id), xp = st.mons[c.id], sg = stageOf(m, xp), add = careXp(c), full = add >= CARE.perH * CARE.max;
        const spr = sprite(m, sg, 1, KST_H() < 6 ? 'sleep' : 'idle'); slot.appendChild(spr);
        slot.appendChild(el('b', '', nameOf(m, sg)));
        const bar = el('div', 'mxp'); const bi = el('i'); bi.style.width = Math.round(add / (CARE.perH * CARE.max) * 100) + '%'; bar.appendChild(bi);
        bar.appendChild(el('em', '', full ? `가득! +${nf(add)}` : `+${nf(add)}`)); slot.appendChild(bar);
        const mins = Math.max(0, nowMin() - c.t);
        slot.appendChild(el('small', '', full ? '더 쌓이지 않아요. 받아 가세요!' : `맡긴 지 ${Math.floor(mins / 60)}시간 ${mins % 60}분`));
        const acts = el('div', 'mcare__acts');
        const take = (again) => careDo(null, async () => {
          const r = await careTake(k, again); sfx(r.add ? 'record' : 'click');
          toast(r.add ? `${nameOf(r.m, r.after)} 경험치 +${nf(r.add)}${again ? ' · 계속 맡겨 둘게요' : ' · 데려왔어요'}` : again ? '아직 쌓인 경험치가 없어요' : '데려왔어요');
          if (r.after > r.before) { const q = lsGet(EVO_KEY) || []; q.push({ uid: uidNow(), id: r.m.id, from: r.before, to: r.after }); lsSet(EVO_KEY, q); setTimeout(showEvo, 300); }
        });
        const b1 = el('button', 'btn', '받기'); b1.type = 'button'; b1.disabled = busy || !add; b1.addEventListener('click', () => take(true));
        const b2 = el('button', 'btn btn--sub', '데려오기'); b2.type = 'button'; b2.disabled = busy; b2.addEventListener('click', () => take(false));
        acts.appendChild(b1); acts.appendChild(b2); slot.appendChild(acts);
      }
      row.appendChild(slot);
    });
    box.appendChild(row);
  }
  async function careDo(btn, fn) {
    if (busy) return;
    busy = true; if (btn) btn.disabled = true;
    try { await fn(); } catch (e) { toast(e && e.user ? e.message : '저장하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
    busy = false; draw();
  }
  // ============ 파티 바꾸기 창 (12/19 사용자 "파티 바꾸는 게 복잡해") ============
  // 한 창에서 4칸을 다 바꿔요: 칸을 고르고 아래 몬스터를 누르면 넣기(창은 안 닫히고 다음 빈 칸으로),
  // 칸을 고른 채 다른 칸을 누르면 두 칸 자리 바꾸기. 몬스터마다 단계·결투 전투력·타입, 타입 칩으로 거르기.
  // 결투장에서 열면(AppMonster.openParty) 상대 타입(vs)을 받아 유리·불리 표시, 닫으면 onClose (결투장 다시 그리기)
  let slotI = -1, ed = null;
  function openSlot(i, opts) {
    ed = Object.assign({ vs: [], vsName: '', onClose: null, tf: '' }, opts || {});
    slotI = i; drawSlot();
  }
  function closeSlot() {
    const cb = ed && ed.onClose; slotI = -1; ed = null; drawSlot();
    if (cb) try { cb(); } catch (e) { /* 무시 */ }
  }
  const STAGE_MUL = [0.6, 0.8];
  const bPow = (m, xp) => { const s = stageOf(m, xp); return s === 3 ? powerOf(m, xp) : Math.round(gradeOf(m.g).pw * STAGE_MUL[s - 1]); };   // 결투 전투력 (arena.js battlePow 와 같아요)
  // 상대 타입 목록과 비교: 1 유리, -1 불리, 0 보통
  function vsOf(m) {
    const A = window.AppArena; if (!ed || !ed.vs.length || !A || !A.mult) return 0;
    const t = typeOfM(m); if (t === 'cosmic') return 0;
    let good = 0, bad = 0;
    ed.vs.forEach((f) => { if (f === 'cosmic') return; if (A.mult(t, f) > 1) good++; if (A.mult(f, t) > 1) bad++; });
    return good > bad ? 1 : bad > good ? -1 : 0;
  }
  function vsTag(m) { const v = vsOf(m); return v ? el('span', 'mped__vs mped__vs--' + (v > 0 ? 'up' : 'dn'), v > 0 ? '유리' : '불리') : null; }
  function drawSlot() {
    let ov = $('monSlot');
    if (!ed) { if (ov) ov.remove(); return; }
    if (!ov) { ov = el('div', 'mslot'); ov.id = 'monSlot'; ov.addEventListener('click', (e) => { if (e.target === ov) closeSlot(); }); document.body.appendChild(ov); }
    const keepScroll = ov.querySelector('.mslot__box') ? ov.querySelector('.mslot__box').scrollTop : 0;
    ov.textContent = '';
    const st = mine(), box = el('div', 'mslot__box mped');
    const head = el('div', 'mslot__head'); head.appendChild(el('b', '', '✏️ 파티 바꾸기'));
    const x = el('button', 'mdet__x', '✕'); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.addEventListener('click', closeSlot); head.appendChild(x);
    box.appendChild(head);
    if (ed.vs.length) {
      const v = el('div', 'mped__vsline'); v.appendChild(el('span', '', `상대 ${ed.vsName || ''}`));
      [...new Set(ed.vs)].forEach((t) => { const i = el('img'); i.src = `./images/arena/type-${t}.webp`; i.alt = typeInfo(t).name; i.title = typeInfo(t).name; v.appendChild(i); });
      v.appendChild(el('small', '', '· 유리 = 상대 타입을 더 많이 이겨요'));
      box.appendChild(v);
    }
    // 파티 4칸 (1번 = 결투에서 먼저 나가요, 👑 = 대표)
    const row = el('div', 'mped__row');
    for (let k = 0; k < PARTY; k++) {
      const id = st.party[k], m = id && monOf(id), c = el('button', 'mped__slot' + (k === slotI ? ' on' : '') + (m ? ' mg-' + m.g : ' mped__slot--empty')); c.type = 'button';
      c.appendChild(el('i', 'mped__no', (k + 1) + (id && id === st.comp ? '👑' : '')));
      if (m) {
        const sg = stageOf(m, st.mons[id]);
        c.appendChild(gradeBar(m));
        c.appendChild(sprite(m, sg, 1, 'idle'));
        c.appendChild(el('small', '', nameOf(m, sg)));
        c.appendChild(el('em', '', `${sg}단 ⚔️${nf(bPow(m, st.mons[id]))}`));
        c.appendChild(typeIc(m, 'mtyic--corner'));
        const vt = vsTag(m); if (vt) c.appendChild(vt);
      } else { c.appendChild(el('span', 'mparty__plus', '+')); c.appendChild(el('small', '', '빈 칸')); }
      c.addEventListener('click', () => {
        if (busy) return;
        if (slotI >= 0 && slotI !== k && st.party[slotI] && m) {   // 두 칸 자리 바꾸기
          const a = slotI; edDo(() => partySet(k, st.party[a]), '자리를 바꿨어요', -1);
          return;
        }
        slotI = slotI === k ? -1 : (m || k <= st.party.length ? Math.min(k, st.party.length) : st.party.length); drawSlot();
      });
      row.appendChild(c);
    }
    box.appendChild(row);
    const cur = slotI >= 0 && st.party[slotI];
    const hint = el('div', 'mped__hint');
    hint.appendChild(el('small', '', slotI < 0 ? (st.party.length < PARTY ? '아래 몬스터를 누르면 빈 칸에 들어가요 · 칸을 누르면 그 칸을 바꿔요' : '바꿀 칸을 먼저 눌러요')
      : cur ? `${slotI + 1}번 칸${slotI ? '' : '(먼저 싸워요)'}: 아래 몬스터로 바꾸거나, 다른 칸을 눌러 자리 바꾸기` : '이 칸에 넣을 몬스터를 아래에서 눌러요'));
    if (cur) {
      const info = el('button', 'btn btn--sub', '자세히'); info.type = 'button'; info.addEventListener('click', () => { const id = cur; closeSlot(); openPick(id); }); hint.appendChild(info);
      if (st.party.length > 1) { const out = el('button', 'btn btn--sub', '빼기'); out.type = 'button'; out.addEventListener('click', () => edDo(() => partyDel(cur), '파티에서 뺐어요', -1)); hint.appendChild(out); }
    }
    box.appendChild(hint);
    // 파티 궁합 (mon-bond.js): 켜진 것 + 한 마리만 더 있으면 되는 것 (누르면 아래 목록이 그 무리만 보여요)
    const BD = window.AppBond, caringIds = Object.values(st.care).map((c) => c.id);
    if (BD) box.appendChild(BD.panel({
      ids: st.party, have: Object.keys(st.mons).filter((id) => monOf(id) && !caringIds.includes(id)), sel: ed.bf || '',
      pick: (id) => { ed.bf = id; ed.tf = ''; drawSlot(); }, face: (id) => sprite(monOf(id), stageOf(monOf(id), st.mons[id]), .3, 'idle')
    }));
    // 타입 거르기
    const caring = Object.values(st.care).map((c) => c.id);
    const all = Object.keys(st.mons).map(monOf).filter((m) => m && !caring.includes(m.id));
    const have = new Set(all.map(typeOfM));
    const chips = el('div', 'mped__chips');
    const chip = (t, label) => { const c = el('button', 'chip' + (ed.tf === t && !ed.bf ? ' on' : '')); c.type = 'button'; if (t) { c.style.setProperty('--tc', typeInfo(t).c); const i = el('img'); i.src = `./images/arena/type-${t}.webp`; i.alt = ''; c.appendChild(i); } c.appendChild(document.createTextNode(label)); c.addEventListener('click', () => { ed.tf = t; ed.bf = ''; drawSlot(); }); chips.appendChild(c); };
    chip('', '전체');
    TYPE_ORDER.forEach((t) => { if (have.has(t)) chip(t, typeInfo(t).name); });
    box.appendChild(chips);
    // 몬스터 목록: 유리 먼저(상대가 있을 때), 그다음 결투 전투력 높은 순
    const bfm = BD && ed.bf ? (BD.LIST.find((b) => b.id === ed.bf) || { ms: [] }).ms : null;
    const list = all.filter((m) => (!ed.tf || typeOfM(m) === ed.tf) && (!bfm || bfm.includes(m.id)))
      .sort((a, b) => vsOf(b) - vsOf(a) || bPow(b, st.mons[b.id]) - bPow(a, st.mons[a.id]) || st.mons[b.id] - st.mons[a.id]);
    const grid = el('div', 'mdexgrid mslot__grid');
    list.forEach((m) => {
      const sg = stageOf(m, st.mons[m.id]), at = st.party.indexOf(m.id), b = el('button', 'mdex mdex--got mdex--gb mg-' + m.g + (at >= 0 ? ' mped__in' : '')); b.type = 'button';
      b.appendChild(gradeBar(m));
      b.appendChild(sprite(m, sg, 1, 'idle', true)); b.appendChild(el('small', '', nameOf(m, sg))); b.appendChild(el('em', 'mped__pw', `${m.id in st.away ? '🎒' : ''}${sg}단 ⚔️${nf(bPow(m, st.mons[m.id]))}`)); b.appendChild(typeIc(m, 'mtyic--corner'));
      if (at >= 0) b.appendChild(el('span', 'mdex__tag mdex__tag--on', `✓${at + 1}번`));
      const vt = vsTag(m); if (vt) b.appendChild(vt);
      b.addEventListener('click', () => {
        if (busy) return;
        let k = slotI;
        if (k < 0) { if (st.party.length >= PARTY) { toast('바꿀 칸을 먼저 눌러요'); row.classList.remove('mped__row--ask'); void row.offsetWidth; row.classList.add('mped__row--ask'); return; } k = st.party.length; }
        if (k === at) return;
        edDo(() => partySet(k, m.id), at >= 0 ? '자리를 바꿨어요' : `${nameOf(m, sg)}을(를) ${k + 1}번 칸에 넣었어요`, 'next');
      });
      grid.appendChild(b);
    });
    if (!list.length) grid.appendChild(el('p', 'mdex__none', '넣을 수 있는 몬스터가 없어요'));
    box.appendChild(grid);
    const done = el('button', 'btn btn--wide mped__done', '완료'); done.type = 'button'; done.addEventListener('click', closeSlot);
    box.appendChild(done);
    ov.appendChild(box);
    box.scrollTop = keepScroll;
  }
  // ============ 대표 고르기 창 (12/26 사용자 "대표몬스터는 따로 설정하고 싶어") ============
  // 누르면 바로 바뀌고 닫혀요. 결투 파티와 순서는 그대로
  function openLead() {
    let tf = '';
    const ov = el('div', 'mslot'), box = el('div', 'mslot__box mped'), close = () => ov.remove();
    ov.id = 'monLead'; ov.addEventListener('click', (e) => { if (e.target === ov) close(); }); ov.appendChild(box);
    const paint = () => {
      const st = mine(), out = Object.values(st.care).map((c) => c.id), keep = box.scrollTop;
      const all = Object.keys(st.mons).map(monOf).filter((m) => m && !out.includes(m.id)), have = new Set(all.map(typeOfM));
      box.textContent = '';
      const head = el('div', 'mslot__head'); head.appendChild(el('b', '', '👑 대표 바꾸기'));
      const x = el('button', 'mdet__x', '✕'); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.addEventListener('click', close); head.appendChild(x); box.appendChild(head);
      box.appendChild(el('small', 'mslot__hint', '광장·내 방·듀얼에 보이고 판 경험치를 100% 받아요. 결투 파티와 순서는 바뀌지 않아요.'));
      const chips = el('div', 'mped__chips');
      const chip = (t, label) => { const c = el('button', 'chip' + (tf === t ? ' on' : '')); c.type = 'button'; if (t) { c.style.setProperty('--tc', typeInfo(t).c); const i = el('img'); i.src = `./images/arena/type-${t}.webp`; i.alt = ''; c.appendChild(i); } c.appendChild(document.createTextNode(label)); c.addEventListener('click', () => { tf = t; paint(); }); chips.appendChild(c); };
      chip('', '전체'); TYPE_ORDER.forEach((t) => { if (have.has(t)) chip(t, typeInfo(t).name); }); box.appendChild(chips);
      const gi = (m) => GRADES.findIndex((g) => g.id === m.g), grid = el('div', 'mdexgrid mslot__grid');
      all.filter((m) => !tf || typeOfM(m) === tf).sort((a, b) => (b.id === st.comp) - (a.id === st.comp) || gi(b) - gi(a) || st.mons[b.id] - st.mons[a.id]).forEach((m) => {
        const s = stageOf(m, st.mons[m.id]), on = m.id === st.comp, at = st.party.indexOf(m.id), b = el('button', 'mdex mdex--got mdex--gb mg-' + m.g + (on ? ' mped__in' : '')); b.type = 'button';
        b.appendChild(gradeBar(m)); b.appendChild(sprite(m, s, 1, 'idle', true)); b.appendChild(el('small', '', nameOf(m, s))); b.appendChild(el('em', 'mped__pw', `${s}단`)); b.appendChild(typeIc(m, 'mtyic--corner'));
        if (on || at >= 0) b.appendChild(el('span', 'mdex__tag' + (on ? ' mdex__tag--on' : ''), on ? '✓대표' : `파티${at + 1}`));
        b.addEventListener('click', async () => {
          if (busy) return; if (on) { close(); return; }
          busy = true;
          try { await setComp(m.id); toast(`👑 ${josa(nameOf(m, s), '이', '가')} 대표가 됐어요!`); sfx('click'); close(); } catch (e) { toast(e && e.user ? e.message : '저장하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
          busy = false; draw();
        });
        grid.appendChild(b);
      });
      box.appendChild(grid); box.scrollTop = keep;
    };
    paint(); document.body.appendChild(ov);
  }
  // 창은 열어 둔 채 저장하고 다시 그려요. sel = 다음에 고를 칸 (-1 없음, 'next' 다음 빈 칸)
  async function edDo(fn, msg, sel) {
    if (busy) return;
    busy = true;
    try {
      await fn(); toast(msg); sfx('click');
      const p = mine().party;
      slotI = sel === 'next' ? (p.length < PARTY ? p.length : -1) : sel;
    } catch (e) { toast(e && e.user ? e.message : '저장하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
    busy = false; drawSlot(); draw();
  }
  function openPick(id) { pick = id; draw(); }
  function closePick() { pick = ''; draw(); }
  function xpBar(m, xp) {
    const g = gradeOf(m.g), s = stageOf(m, xp), wrap = el('div', 'mxp');
    const lo = s === 1 ? 0 : g.evo[s - 2], hi = s === 3 ? g.evo[1] : g.evo[s - 1];
    if (s === 3) {   // 3단: 다음 전투력 +1 까지 (훈련)
      wrap.classList.add('mxp--pow');
      const t = (xp - g.evo[1]) % TRAIN;
      const bar = el('i'); bar.style.width = Math.round(t / TRAIN * 100) + '%'; wrap.appendChild(bar);
      wrap.appendChild(el('em', '', `⚔️ ${nf(powerOf(m, xp))} · +1까지 ${man(TRAIN - t)}`));
      return wrap;
    }
    const bar = el('i'); bar.style.width = Math.round((xp - lo) / (hi - lo) * 100) + '%'; wrap.appendChild(bar);
    wrap.appendChild(el('em', '', `${s + 1}단까지 ${man(hi - xp)}점`));
    return wrap;
  }
  // 도감 거르기: 기본은 전체, 등급·타입 칩 (화면 #mondex)
  let dexAll = true, dexG = '', dexT = '', dexId = '';   // dexId = 펼쳐 둔 도감 쪽의 몬스터
  const dexOn = () => !!document.querySelector('.screen--mondex.active');
  // 타입 (12/18): 결투장 타입을 도감·파티에도 보여요. 타입 이름·색은 arena.js TYPES, 그림 images/arena/type-<타입>.webp
  const TYPE_ORDER = ['water', 'fire', 'grass', 'elec', 'light', 'dark', 'cosmic'];
  const typeOfM = (m) => (window.AppArena && window.AppArena.typeOf ? window.AppArena.typeOf(m.id) : m.t) || 'cosmic';
  const typeInfo = (t) => (window.AppArena && window.AppArena.TYPES && window.AppArena.TYPES[t]) || { name: t, c: '#999' };
  function typeIc(m, cls) { const t = typeOfM(m), i = el('img', 'mtyic' + (cls ? ' ' + cls : '')); i.src = `./images/arena/type-${t}.webp`; i.alt = typeInfo(t).name; i.title = typeInfo(t).name; i.loading = 'lazy'; return i; }
  function typeChip(m) { const t = typeOfM(m), c = el('span', 'mtytag'); c.style.setProperty('--tc', typeInfo(t).c); c.appendChild(typeIc(m)); c.appendChild(el('b', '', typeInfo(t).name)); return c; }
  // 종이 도감 (12/23): 번호 = MONS 순서(새 몬스터는 뒤에 붙어 번호가 안 바뀌어요), 한 쪽 DEX_PER 마리, 글은 js/mondex-text.js, 모양은 css/mondex.css
  const DEX_PER = 12;
  let dexP = 0, dexS = 0, dexFlip = '', detId = '';   // dexP 지금 쪽, dexS 상세에서 보고 있는 단계(0 = 지금 단계), dexFlip 넘기는 방향
  const noOf = (m) => 'No.' + String(MONS.indexOf(m) + 1).padStart(3, '0');
  const textOf = (id) => (window.AppMonText && window.AppMonText.of(id)) || null;
  const cmTxt = (n) => (n >= 9999 ? '잴 수 없음' : n >= 100 ? (n / 100).toFixed(1).replace(/\.0$/, '') + 'm' : n + 'cm');
  // 도감은 누구나 다 볼 수 있어요 (12/24): 못 만난 몬스터는 칸 색·점선·'못 만남' 글자로만 구분. 보유 기록과 모은 수는 그대로
  const dexList = (st) => MONS.filter((m) => (dexAll || m.id in st.mons) && (!dexG || m.g === dexG) && (!dexT || typeOfM(m) === dexT));
  // 옆으로 밀어 쪽 넘기기 (위아래로 움직이면 그냥 스크롤)
  function swipeTurn(box, turn) {
    let x = 0, y = 0;
    box.addEventListener('touchstart', (e) => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
    box.addEventListener('touchend', (e) => { const t = e.changedTouches[0], dx = t.clientX - x, dy = t.clientY - y; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) turn(dx < 0 ? 1 : -1); }, { passive: true });
  }
  function turnPage(d) { dexP += d; dexFlip = d > 0 ? 'next' : 'prev'; sfx('click'); draw(); }
  function drawDex(st) {
    const box = $('monDex'); box.textContent = '';
    const have = Object.keys(st.mons).length, pct = Math.floor(have / MONS.length * 100);
    const tabs = $('monDexTabs'); tabs.textContent = '';
    [[`전체 ${MONS.length}`, true], [`가진 것 ${have}`, false]].forEach(([label, all]) => {
      const b = el('button', 'mbk__tab' + (dexAll === all ? ' on' : ''), label); b.type = 'button';
      b.addEventListener('click', () => { dexAll = all; dexP = 0; draw(); }); tabs.appendChild(b);
    });
    $('monDexBarFill').style.width = pct + '%';
    $('monDexCount').textContent = `${have} / ${MONS.length}마리 발견 · ${pct}%`;
    const cnt = $('monDexCnt'); cnt.textContent = '';
    GRADES.forEach((g) => { const all = MONS.filter((m) => m.g === g.id), c = el('div', 'mg-' + g.id); c.appendChild(el('b', '', g.name)); c.appendChild(el('span', '', `${all.filter((m) => m.id in st.mons).length}/${all.length}`)); cnt.appendChild(c); });
    const bar = $('monDexBar'); bar.textContent = '';
    const chip = (row, label, on, fn, t) => {
      const c = el('button', 'mbk__chip' + (on ? ' on' : '') + (t ? ' mbk__chip--ty' : ''), t ? null : label); c.type = 'button';
      if (t) { const i = el('img'); i.src = `./images/arena/type-${t}.webp`; i.alt = label; c.appendChild(i); c.title = label; c.style.setProperty('--tc', typeInfo(t).c); }
      c.addEventListener('click', () => { fn(); dexP = 0; draw(); }); row.appendChild(c);
    };
    const r1 = el('div', 'mbk__chips'), r2 = el('div', 'mbk__chips'); bar.appendChild(r1); bar.appendChild(r2);
    chip(r1, '전체', !dexG, () => { dexG = ''; });
    GRADES.forEach((g) => chip(r1, g.name, dexG === g.id, () => { dexG = dexG === g.id ? '' : g.id; }));
    chip(r2, '전체', !dexT, () => { dexT = ''; });
    TYPE_ORDER.forEach((t) => chip(r2, typeInfo(t).name, dexT === t, () => { dexT = dexT === t ? '' : t; }, t));
    const list = dexList(st), pages = Math.max(1, Math.ceil(list.length / DEX_PER));
    dexP = Math.min(Math.max(0, dexP), pages - 1);
    box.classList.remove('mbk--next', 'mbk--prev');
    if (dexFlip) { void box.offsetWidth; box.classList.add('mbk--' + dexFlip); dexFlip = ''; }
    list.slice(dexP * DEX_PER, (dexP + 1) * DEX_PER).forEach((m) => {
      const own = m.id in st.mons, got = own || m.id in st.met, s = got ? stageOf(m, own ? st.mons[m.id] : st.met[m.id]) : 1, inP = st.party.includes(m.id);
      const b = el('button', 'mbk__cd mg-' + m.g + (got ? '' : ' mbk__cd--no')); b.type = 'button';
      b.appendChild(el('span', 'mbk__no', noOf(m)));
      b.appendChild(typeIc(m, 'mbk__ty'));
      const pic = el('div', 'mbk__pic'); pic.appendChild(sprite(m, s, 1, 'idle')); b.appendChild(pic);
      b.appendChild(el('b', '', nameOf(m, s)));
      b.appendChild(el('small', '', got ? '●'.repeat(s) + '○'.repeat(3 - s) : '못 만남'));
      if (got && !own) b.appendChild(el('span', 'mbk__tag mbk__tag--met', '보냄'));
      if (inP || st.comp === m.id) b.appendChild(el('span', 'mbk__tag', (st.comp === m.id ? '대표' : '파티') + (m.id in st.away ? ' 🎒' : '')));
      else if (Object.values(st.care).some((c) => c.id === m.id)) b.appendChild(el('span', 'mbk__tag mbk__tag--care', '🏡'));
      else if (m.id in st.away) b.appendChild(el('span', 'mbk__tag', '파견'));
      b.addEventListener('click', () => openBook(m.id));
      box.appendChild(b);
    });
    if (!list.length) box.appendChild(el('p', 'mbk__none', dexAll || have ? '이 조건의 몬스터가 없어요' : '아직 없어요. 알을 깨 보세요!'));
    const turn = $('monDexTurn'); turn.textContent = '';
    const tb = (label, d, off, aria) => { const b = el('button', 'mbk__btn', label); b.type = 'button'; b.disabled = off; b.setAttribute('aria-label', aria); b.addEventListener('click', () => turnPage(d)); turn.appendChild(b); };
    tb('◀', -1, dexP === 0, '앞 쪽');
    const sel = el('select', 'mbk__sel'); sel.setAttribute('aria-label', '쪽 고르기');   // 눌러서 원하는 쪽으로 바로
    for (let i = 0; i < pages; i++) { const o = el('option', '', `${i + 1}쪽 / ${pages}쪽`); o.value = i; sel.appendChild(o); }
    sel.value = dexP; sel.addEventListener('change', () => { turnPage(Number(sel.value) - dexP); }); turn.appendChild(sel);
    tb('▶', 1, dexP >= pages - 1, '다음 쪽');
  }
  // 내 몬스터 (12/23, 몬스터 화면): 가진 몬스터만 모은 칸. 누르면 관리 창(drawDetail). 대표 → 파티 → 등급 높은 순 → 많이 키운 순
  let myG = '', myT = '';
  function drawMine(st) {
    const box = $('monMine'), bar = $('monMineBar'), have = MONS.filter((m) => m.id in st.mons);
    $('monMineCount').textContent = `${have.length}마리`;
    $('monDexGo').textContent = `📖 몬스터 도감 · ${have.length} / ${MONS.length}`;
    box.textContent = ''; bar.textContent = '';
    const row = () => { const r = el('div', 'mmy__chips'); bar.appendChild(r); return r; };
    const chip = (r, label, on, fn, t) => {
      const c = el('button', 'mbk__chip' + (on ? ' on' : '') + (t ? ' mbk__chip--ty' : ''), t ? null : label); c.type = 'button';
      if (t) { const i = el('img'); i.src = `./images/arena/type-${t}.webp`; i.alt = label; c.appendChild(i); c.title = label; c.style.setProperty('--tc', typeInfo(t).c); }
      c.addEventListener('click', () => { fn(); draw(); }); r.appendChild(c);
    };
    if (have.length > 5) {   // 몇 마리 없을 땐 거르기가 필요 없어요
      const r1 = row(), r2 = row();
      chip(r1, '전체', !myG, () => { myG = ''; }); GRADES.forEach((g) => chip(r1, g.name, myG === g.id, () => { myG = myG === g.id ? '' : g.id; }));
      chip(r2, '전체', !myT, () => { myT = ''; }); TYPE_ORDER.forEach((t) => chip(r2, typeInfo(t).name, myT === t, () => { myT = myT === t ? '' : t; }, t));
    } else { myG = ''; myT = ''; }
    const pi = (m) => { if (m.id === st.comp) return -1; const i = st.party.indexOf(m.id); return i < 0 ? 9 : i; }, gi = (m) => GRADES.findIndex((g) => g.id === m.g);
    const list = have.filter((m) => (!myG || m.g === myG) && (!myT || typeOfM(m) === myT)).sort((a, b) => pi(a) - pi(b) || gi(b) - gi(a) || st.mons[b.id] - st.mons[a.id]);
    list.forEach((m) => {
      const s = stageOf(m, st.mons[m.id]), inP = st.party.includes(m.id), b = el('button', 'mdex mdex--got mdex--gb mg-' + m.g); b.type = 'button';
      b.appendChild(gradeBar(m));
      b.appendChild(sprite(m, s, 1, 'idle', true));
      b.appendChild(el('small', '', nameOf(m, s)));
      b.appendChild(typeIc(m, 'mtyic--corner'));
      if (inP || m.id === st.comp) b.appendChild(el('span', 'mdex__tag', (m.id === st.comp ? '대표' : '파티') + (m.id in st.away ? ' 🎒' : '')));
      else if (Object.values(st.care).some((c) => c.id === m.id)) b.appendChild(el('span', 'mdex__tag mdex__tag--care', '🏡'));
      else if (m.id in st.away) b.appendChild(el('span', 'mdex__tag', '파견'));
      b.addEventListener('click', () => openPick(m.id));
      box.appendChild(b);
    });
    if (!list.length) box.appendChild(el('p', 'mdex__none', have.length ? '이 조건의 몬스터가 없어요' : '아직 없어요. 알을 깨 보세요!'));
  }
  // 도감 쪽에서 앞뒤 몬스터로 (지금 고른 조건 안에서, 조건에 없는 몬스터를 열었으면 전체에서)
  function dexNear(st, m) {
    let list = dexList(st); if (!list.includes(m)) list = MONS;
    const i = list.indexOf(m); return [list[i - 1], list[i + 1]];
  }
  // 도감 한 쪽 (읽기만 해요). 화면 위에 떠서 도감 말고도 알에서 처음 만났을 때·관리 창의 '도감에서 보기'로 열려요
  function openBook(id) { dexId = id; draw(); }
  function closeBook() { dexId = ''; draw(); }
  function drawBook(st) {
    const box = $('dexDetail'), m = monOf(dexId);
    if (!m) { box.hidden = true; detId = ''; return; }
    const top = detId === m.id && !box.hidden ? box.scrollTop : 0;   // 다시 그려도 보던 자리 그대로, 다른 몬스터면 맨 위로
    if (detId !== m.id) { detId = m.id; dexS = 0; }
    box.textContent = ''; box.hidden = false;
    const own = m.id in st.mons, met = own || m.id in st.met, xp = own ? st.mons[m.id] : met ? st.met[m.id] : 0, s = met ? stageOf(m, xp) : 1;
    const v = dexS || s, g = gradeOf(m.g), tx = textOf(m.id);
    const tabs = el('div', 'mbk__tabs'), back = el('button', 'mbk__tab on', dexOn() ? '◀ 도감' : '◀ 닫기'); back.type = 'button'; back.addEventListener('click', closeBook); tabs.appendChild(back);
    const x = el('button', 'mbk__x', '✕'); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.addEventListener('click', closeBook); tabs.appendChild(x); box.appendChild(tabs);
    const pg = el('div', 'mbk__pg'); box.appendChild(pg);
    const h2 = (t) => pg.appendChild(el('h3', 'mbk__h', t));
    const table = (rows) => { const d = el('dl', 'mbk__tb'); rows.forEach(([k, b, t]) => { d.appendChild(el('dt', '', k)); const c = el('dd'); if (b) c.appendChild(el('b', '', b)); if (t) c.appendChild(document.createTextNode((b ? ' ' : '') + t)); d.appendChild(c); }); pg.appendChild(d); };
    const head = el('div', 'mbk__hd');
    head.appendChild(el('span', 'mbk__no', noOf(m)));
    head.appendChild(el('span', 'mgrade mg-' + g.id, g.name));
    head.appendChild(typeChip(m));
    pg.appendChild(head);
    pg.appendChild(el('h2', 'mbk__nm', nameOf(m, v)));
    // 그림: 사는 곳(방 배경) 앞에 2배 크기
    const room = tx && ROOMS.find((r) => r.id === tx.room), sc = el('div', 'mbk__scene');
    if (room) { sc.style.backgroundImage = `url(${roomSrc(room.id)})`; sc.appendChild(el('span', 'mbk__home', room.name)); }
    sc.appendChild(sprite(m, v, 2, 'idle'));
    if (tx) sc.appendChild(el('q', 'mbk__say', tx.say));
    pg.appendChild(sc);
    if (!met) pg.appendChild(el('p', 'mbk__intro mbk__yet', m.only ? `아직 못 만났어요 · ${m.only}, 선물로만 받을 수 있어요` : `아직 못 만났어요 · ${g.name} 알에서 나와요`));
    else if (met && !own) pg.appendChild(el('p', 'mbk__intro', '만난 적 있어요 · 지금은 친구에게 가 있어요.'));
    else if (own && st.from[m.id] && window.AppTrade) pg.appendChild(window.AppTrade.fromLine(st.from[m.id], 'mbk__intro'));
    const [pv, nx] = dexNear(st, m), foot = el('div', 'mbk__turn');
    const go = (t) => { if (!t) return; sfx('click'); openBook(t.id); };
    const nb = (t, label) => { const b = el('button', 'mbk__btn', label); b.type = 'button'; if (!t) b.style.visibility = 'hidden'; b.addEventListener('click', () => go(t)); foot.appendChild(b); };
    nb(pv, pv ? '◀ ' + noOf(pv) : ''); nb(nx, nx ? noOf(nx) + ' ▶' : '');
    if (tx) {
      pg.appendChild(el('p', 'mbk__intro', tx.intro));
      const sp = el('div', 'mbk__spec'); [['키', cmTxt(tx.cm[v - 1])], ['몸무게', tx.kg], ['좋아하는 것', tx.like]].forEach(([k, t]) => { const d = el('div'); d.appendChild(el('small', '', k)); d.appendChild(el('b', '', t)); sp.appendChild(d); }); pg.appendChild(sp);
    }
    h2('자라는 모습');
    const evo = el('div', 'mbk__evo');   // 단계를 누르면 위 그림이 그 모습으로
    [1, 2, 3].forEach((k) => {
      const c = el('button', 'mbk__st' + (k === v ? ' on' : '')); c.type = 'button';
      c.appendChild(sprite(m, k, 1, 'idle'));
      c.appendChild(el('small', '', nameOf(m, k)));
      if (k > s) c.appendChild(el('small', 'mbk__need', `${man(g.evo[k - 2])}점`));   // 아직 안 자란 단계는 필요한 경험치도
      c.addEventListener('click', () => { dexS = k; draw(); });
      evo.appendChild(c);
    });
    pg.appendChild(evo);
    const tr = TRAITS[m.tr], atk = window.AppArena && window.AppArena.atkOf ? window.AppArena.atkOf(m.id) : null;   // 공격 방식은 arena.js 가 알려 줄 때만
    h2('싸우는 법');
    table([...(tr ? [['특성', tr.name, `${tr.desc} · 3단이 되면 ${tr.up}`]] : []), ...(atk ? [['공격', atk.name, atk.kind]] : []),
      ...(window.AppBond ? window.AppBond.of(m.id).map((b) => ['궁합', b.name, window.AppBond.bonusTxt(b, 1) + ' ~']) : [])]);
    const grow = el('button', 'btn btn--wide mbk__grow', '🐾 키우러 가기'); grow.type = 'button';   // 파티·영약·기술은 몬스터 화면의 관리 창에서
    if (dexOn()) grow.dataset.go = 'mon';   // 화면 이동은 app.js 가 data-go 로 하고, 도착하면 고른 몬스터의 관리 창이 열려요
    grow.addEventListener('click', () => { pick = m.id; if (!dexOn()) closeBook(); });
    if (own) pg.appendChild(grow);
    pg.appendChild(foot); box.scrollTop = top;
  }
  // 관리 창: 내 몬스터 하나를 키우는 곳 (경험치·대표·파티·키우미집·영약·기술). 화면 아래에서 올라와요
  let shId = '';
  function drawDetail(st) {
    const box = $('monDetail'), m = monOf(pick);
    if (!m || !(m.id in st.mons)) { box.hidden = true; shId = ''; return; }
    const top = shId === m.id && !box.hidden ? box.scrollTop : 0; shId = m.id;
    box.textContent = ''; box.hidden = false;
    const xp = st.mons[m.id], s = stageOf(m, xp), tr = TRAITS[m.tr];
    const x = el('button', 'mdet__x', '✕'); x.type = 'button'; x.setAttribute('aria-label', '닫기'); x.addEventListener('click', closePick); box.appendChild(x);
    box.appendChild(monScene(m, s, { lab: noOf(m), cls: 'mscn--det' }));
    box.appendChild(xpBar(m, xp));
    const info = el('div', 'mdet__info');
    if (tr) info.appendChild(el('small', 'mdet__tr', `✨ ${tr.name} · ` + (s === 3 ? tr.up : `${tr.desc} · 3단이 되면 ${tr.up}`)));
    if (st.from[m.id] && window.AppTrade) info.appendChild(window.AppTrade.fromLine(st.from[m.id], 'mdet__tr'));
    const bk = el('button', 'mdet__book', '📖 도감에서 보기'); bk.type = 'button'; bk.addEventListener('click', () => openBook(m.id)); info.appendChild(bk);
    box.appendChild(info);
    box.appendChild(el('p', 'mdet__hint', '👑 대표 몬스터는 판마다 얻은 점수만큼, 파티 몬스터는 그 ' + Math.round(SHARE * 100) + '%만큼 자라요 (모든 판 · 듀얼·토너먼트 · 오늘의 도전 · 피라미드, 한 판 최대 ' + man(XP_CAP) + ')'
      + (s === 3 ? ` · 3단 뒤로는 ${man(TRAIN)}점마다 전투력 +1, 또 뽑으면 +${DUP_POW}` : ` · 3단이 되면 전투력 ${gradeOf(m.g).pw}부터 시작해요`)));
    const at = st.party.indexOf(m.id), acts = el('div', 'mdet__acts');
    const act = (label, fn, msg, sub) => {
      const b = el('button', 'btn' + (sub ? ' btn--sub' : ''), label); b.type = 'button';
      b.addEventListener('click', async () => {
        b.disabled = true;
        try { await fn(m.id); toast(msg); } catch (e) { toast(e.user ? e.message : '저장하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
        draw();
      });
      acts.appendChild(b);
    };
    const nm = nameOf(m, s), careK = Object.keys(st.care).find((k) => st.care[k].id === m.id);
    if (careK) {
      box.appendChild(el('p', 'mdet__on', `🏡 키우미집 ${careK}번 칸에 맡겼어요 · 쌓인 경험치 +${nf(careXp(st.care[careK]))}`));
    } else {
      if (m.id in st.away) box.appendChild(el('p', 'mdet__on', '🎒 파견 가 있어요. 그동안에도 결투와 레이드에 쓸 수 있어요'));
      const lead = m.id === st.comp, where = [lead ? '👑 지금 대표예요' : '', at >= 0 ? `결투 파티 ${at + 1}번 칸이에요` : ''].filter(Boolean).join(' · ');
      if (where) box.appendChild(el('p', 'mdet__on', where));
      if (!lead) act('👑 대표로', setComp, `${josa(nm, '이', '가')} 대표가 됐어요!`);
      if (at < 0) act('＋ 파티에 넣기', partyAdd, `${nm}을(를) 파티에 넣었어요`, true);
      if (at > 0) act('▲ 한 칸 앞으로', partyUp, '순서를 바꿨어요', true);
      if (at >= 0 && st.party.length > 1) act('파티에서 빼기', partyDel, `${nm}을(를) 파티에서 뺐어요`, true);
    }
    if (!careK && !(m.id in st.away) && m.id !== st.comp && !(at === 0 && st.party.length === 1)) act('🏡 키우미집에 맡기기', careLeave, `${nm}을(를) 키우미집에 맡겼어요`, true);
    if (window.AppMonsterXp && Object.keys(st.mons).length > 1) {
      const b = el('button', 'btn btn--sub', '✨ 경험치 옮기기'); b.type = 'button';
      b.addEventListener('click', () => window.AppMonsterXp.open(m.id, () => { draw(); if (lsGet(EVO_KEY)) setTimeout(showEvo, 200); }));
      acts.appendChild(b);
    }
    if (acts.childElementCount) box.appendChild(acts);
    if (s < 3) {   // 작은 영약(1단) · 성장의 영약(2단) (두 번 눌러 사기)
      const gold = G() ? G().gold : 0, price = elixirPrice(s), lx = el('div', 'mdet__elx' + (s === 1 ? ' mdet__elx--small' : ''));
      lx.appendChild(el('span', 'mdet__elx-i', s === 1 ? '🧃' : '🧪'));
      const t = el('div', 'mdet__elx-t'); t.appendChild(el('b', '', s === 1 ? '작은 영약' : '성장의 영약')); t.appendChild(el('small', '', `바로 ${s + 1}단으로 진화! · ${nf(price)}골드 (내 골드 ${nf(gold)})`)); lx.appendChild(t);
      const b = el('button', 'btn', elxArm === m.id ? '한 번 더!' : '마시기'); b.type = 'button'; b.disabled = busy || gold < price;
      b.addEventListener('click', async () => {
        if (elxArm !== m.id) { elxArm = m.id; draw(); setTimeout(() => { if (elxArm === m.id) { elxArm = ''; draw(); } }, 4000); return; }
        elxArm = ''; busy = true; b.disabled = true;
        try {
          const r = await elixir(m.id); sfx('bell');
          const q = lsGet(EVO_KEY) || []; q.push({ uid: uidNow(), id: m.id, from: r.from, to: r.to }); lsSet(EVO_KEY, q);
          setTimeout(showEvo, 200);
        } catch (e) { toast(e.user ? e.message : '저장하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
        busy = false; draw();
      });
      lx.appendChild(b);
      box.appendChild(lx);
    }
    if (window.AppArena && window.AppArena.skillBox) { try { box.appendChild(window.AppArena.skillBox(m, s, () => draw())); } catch (e) { console.warn('기술 상자', e); } }
    box.scrollTop = top;
  }

  let elxArm = '';
  // ============ 알 깨기 연출 (12/20) ============
  // 톡톡 두드려 깨기(등급이 높을수록 많이) → 금 사이로 새는 빛 색으로 등급 예고(전설은 보라 → 금 '승급!', 영웅도 가끔 파랑 → 보라)
  // → 등급별 깨짐(일반·고급 껍질만 / 희귀 빛 고리 / 영웅 빛기둥 / 전설 번쩍 + 금가루) + 등급 도장 → 처음이면 NEW! 실루엣 → 색, 중복이면 +경험치
  // 동작 줄이기(html[data-rm='1'])면 흔들림·번쩍임·입자는 빼고 빛 색 변화와 도장만 (CSS 에서 막아요)
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const TAPS = { n: 3, a: 3, r: 4, h: 5, l: 5 };
  // 금(192×192 알 그림 기준): 1~4는 두드릴 때마다 늘고, 5는 알을 가르는 마지막 줄
  const CRACKS = [
    'M96 62 L102 76 L94 88 L100 98',
    'M100 98 L88 104 L80 98 L70 106',
    'M100 98 L112 106 L122 98 L130 108',
    'M70 106 L60 100 L52 110 M130 108 L140 102 M94 88 L84 80',
    'M48 104 L58 96 L70 106 L80 98 L90 108 L100 98 L112 106 L122 98 L132 108 L144 100'
  ];
  const HALF_T = 'polygon(0 0, 100% 0, 100% 52%, 75% 56%, 69% 51%, 63% 55%, 58% 51%, 52% 56%, 47% 51%, 42% 55%, 36% 51%, 30% 55%, 25% 50%, 0 54%)';
  const HALF_B = 'polygon(0 54%, 25% 50%, 30% 55%, 36% 51%, 42% 55%, 47% 51%, 52% 56%, 58% 51%, 63% 55%, 69% 51%, 75% 56%, 100% 52%, 100% 100%, 0 100%)';
  let hatchAuto = false, bgPre = null;   // '바로 깨기'를 누르면 이어지는 알(뽑기권 여러 장)도 바로
  function svgCracks() {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 192 192'); svg.setAttribute('class', 'monres__crk');
    ['lk', 'ln'].forEach((cls) => CRACKS.forEach((d, i) => { const p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); p.setAttribute('class', `${cls} k${i + 1}`); svg.appendChild(p); }));
    return svg;
  }
  function hatchFx(ov, g) {   // 깨질 때 입자·빛 (동작 줄이기면 CSS 가 숨겨요)
    const fx = $('monResFx'); fx.textContent = '';
    for (let i = 0; i < 10; i++) {   // 껍질 조각
      const s = el('i', 'mfx-shard'); const a = (i / 10) * Math.PI * 2 + Math.random() * .4, d = 70 + Math.random() * 60;
      s.style.setProperty('--dx', Math.round(Math.cos(a) * d) + 'px'); s.style.setProperty('--dy', Math.round(Math.sin(a) * d - 30) + 'px'); s.style.setProperty('--r', Math.round(Math.random() * 540 - 270) + 'deg');
      fx.appendChild(s);
    }
    if (g === 'r' || g === 'h' || g === 'l') fx.appendChild(el('i', 'mfx-ring'));
    if (g === 'h' || g === 'l') fx.appendChild(el('i', 'mfx-pillar'));
    if (g === 'l') {
      for (let i = 0; i < 28; i++) {   // 금가루
        const d = el('i', 'mfx-dust'); d.style.left = Math.round(Math.random() * 100) + '%';
        d.style.animationDelay = Math.round(Math.random() * 1400) + 'ms'; d.style.animationDuration = Math.round(1800 + Math.random() * 1600) + 'ms';
        d.style.setProperty('--sz', (3 + Math.round(Math.random() * 4)) + 'px'); ov.appendChild(d);
      }
      ov.classList.add('monres--flash');
    }
  }
  async function doPull(make, eggG, then) {
    if (busy) return;
    busy = true; draw();
    const ov = $('monRes'), stage = $('monResHatch'), out = $('monResOut'), hint = $('monResHint'), skip = $('monResSkip'), stamp = $('monResStamp');
    let res = null, err = null;
    const job = (typeof make === 'function' ? make() : pull()).then((r) => { res = r; }, (e) => { err = e; });
    ov.querySelectorAll('.mfx-dust').forEach((x) => x.remove());
    ov.hidden = false; ov.className = 'monres';
    out.textContent = ''; $('monResInfo').textContent = ''; stamp.textContent = ''; stamp.className = 'monres__stamp'; $('monResFx').textContent = '';
    stage.textContent = '';
    const eg = eggG || 'n', egg = el('div', 'monres__egg lk-' + eg);
    egg.style.backgroundImage = `url(${eggSrc(eg)})`; egg.setAttribute('role', 'button'); egg.setAttribute('aria-label', '알 두드리기');
    egg.appendChild(svgCracks()); stage.appendChild(egg);
    hint.textContent = '알을 톡톡 눌러서 깨 보세요!'; hint.className = 'monres__hint';
    skip.hidden = false;
    // 두드리기: 결과가 오기 전엔 2번까지만 금이 가요 (등급마다 횟수가 달라서)
    let n = 0, need = 0, wake = null, idle = 0, fake = '', real = '';
    const lkOf = (k) => (eggG ? eggG : k <= 1 ? 'n' : (need && k >= need) ? real : (fake || real || 'n'));
    const show = (k) => {
      const tot = need || 5, st = Math.min(4, Math.ceil(k * 4 / tot));
      egg.querySelectorAll('path').forEach((p) => { const i = +p.getAttribute('class').slice(-1); p.style.opacity = i <= st && i < 5 ? 1 : 0; });
      egg.className = 'monres__egg lk-' + lkOf(k); egg.style.setProperty('--lv', st);
      void egg.offsetWidth; egg.classList.add('monres__egg--tap');
    };
    const tap = (auto) => {
      if (!res && !err && n >= 2) { egg.classList.remove('monres__egg--tap'); void egg.offsetWidth; egg.classList.add('monres__egg--tap'); sfx('tok', 0); return; }
      if (need && n >= need) return;
      n++; show(n); sfx('tok', n); clearTimeout(idle);
      hint.textContent = ['톡!', '톡톡!', '조금만 더!', '거의 다 됐어요!', '빛이 새어 나와요…'][Math.min(4, n - 1)];
      if (!auto) idle = setTimeout(() => { hint.textContent = '계속 눌러 주세요!'; hint.classList.add('monres__hint--poke'); }, 3500);
      if (wake) { const w = wake; wake = null; w(); }
    };
    egg.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(false); });
    skip.onclick = () => { hatchAuto = true; skip.hidden = true; if (wake) { const w = wake; wake = null; w(); } };
    await job;
    if (err) { clearTimeout(idle); ov.hidden = true; busy = false; skip.onclick = null; toast(err.user ? err.message : '인터넷 연결이 필요해요. 잠시 뒤에 다시 눌러 주세요.'); draw(); return; }
    real = res.g.id; need = TAPS[real] || 3;
    if (!eggG) fake = real === 'l' ? 'h' : (real === 'h' && Math.random() < .35) ? 'r' : '';   // 승급 깜짝 연출
    if (n >= 2) show(n);   // 결과 전에 두 번 눌렀으면 그때 빛 색을 맞춰요
    while (n < need) {
      if (hatchAuto) { skip.hidden = true; await wait(n ? 260 : 450); tap(true); continue; }
      await new Promise((r) => { wake = r; });
    }
    clearTimeout(idle); skip.hidden = true; skip.onclick = null; hint.classList.remove('monres__hint--poke');
    ov.classList.add('mg-' + real);
    if (fake) {   // 승급: 멈칫 → 빛이 한 단계 위 색으로 확
      egg.className = 'monres__egg monres__egg--hold lk-' + fake; egg.style.setProperty('--lv', 4);
      hint.textContent = '…어?'; await wait(750);
      egg.className = 'monres__egg monres__egg--hold monres__egg--up lk-' + real; ov.classList.add('monres--up');
      hint.textContent = '승급!'; hint.classList.add('monres__hint--up'); sfx('gauge'); await wait(real === 'l' ? 1100 : 850);
    } else await wait(HIGH.includes(real) ? 420 : 200);
    // 깨짐: 마지막 줄 금 → 두 쪽으로 갈라져요
    egg.querySelectorAll('.k5').forEach((p) => { p.style.opacity = 1; });
    await wait(160);
    const top = el('div', 'monres__half monres__half--t lk-' + real), bot = el('div', 'monres__half monres__half--b lk-' + real);
    [top, bot].forEach((h, i) => { h.style.backgroundImage = egg.style.backgroundImage; h.style.clipPath = i ? HALF_B : HALF_T; h.style.webkitClipPath = h.style.clipPath; stage.appendChild(h); });
    egg.remove(); hint.textContent = '';
    hatchFx(ov, real); ov.classList.add('monres--brk');
    sfx(real === 'l' ? 'boom' : 'hatch');
    await wait(real === 'l' ? 650 : real === 'h' ? 480 : 300);
    // 등급 도장 (전설은 이름까지)
    stamp.className = 'monres__stamp mg-' + real + (real === 'l' ? ' monres__stamp--big' : '');
    stamp.appendChild(el('b', '', res.g.name + '!'));
    if (real === 'l') stamp.appendChild(el('span', '', nameOf(res.m, res.after)));
    const tags = [res.pityHit ? '확정!' : '', res.fuse ? '🧩 조각 합치기' : '', res.eggTk ? `🎟️ ${G().EGG_TK[res.eggTk]}` : '', res.prize ? `${['🥇', '🥈', '🥉'][res.prize - 1]} 결투왕 보상` : ''].filter(Boolean);
    if (tags.length) stamp.appendChild(el('small', '', tags.join(' · ')));
    stamp.classList.add('monres__stamp--on');
    if (HIGH.includes(real) || real === 'r') sfx('stamp');
    await wait(260);
    // 몬스터 등장: 처음이면 NEW! + 실루엣 → 색, 중복이면 +경험치
    ov.classList.add('monres--open');
    const mon = el('div', 'monres__mon' + (res.isNew ? ' monres__mon--sil' : ''));
    mon.appendChild(sprite(res.m, res.after, 2, 'happy'));
    out.appendChild(mon);
    const info = el('div', 'monres__info');
    info.appendChild(el('b', 'monres__name', nameOf(res.m, res.after)));
    info.appendChild(el('p', 'monres__sub', res.isNew ? '새 몬스터! 도감에 올렸어요' + (res.comp ? ' · 함께하는 몬스터가 됐어요' : '')
      : res.frag ? `중복! 🧩 ${gradeOf(res.frag).name} 조각 +1 (지금 ${mine().frag[res.frag] || 0}개)`
      : res.pow ? `이미 3단이라 전투력 +${res.pow}! (⚔️ ${powerOf(res.m, res.xp)})`
        : `중복! 경험치 +${man(res.add)}` + (res.after > res.before ? ` → ${res.after}단으로 진화!` : '')));
    const hi = res.isNew && textOf(res.m.id); if (hi) info.appendChild(el('p', 'monres__sub', `“${hi.say}”`));   // 첫인사
    const ok = el('button', 'btn btn--wide', '확인'); ok.type = 'button';
    ok.addEventListener('click', () => { ov.hidden = true; if (typeof then === 'function') then(); else { hatchAuto = false; if (res.isNew) openBook(res.id); } });   // 처음 만난 몬스터는 도감 쪽을 펼쳐 줘요
    info.appendChild(ok);
    if (res.isNew) {
      out.appendChild(el('span', 'monres__new', 'NEW!'));
      sfx('record');
      await wait(900);
      mon.classList.remove('monres__mon--sil'); mon.classList.add('monres__mon--fill');
      await wait(350);
    } else {
      const plus = res.frag ? '🧩 +1' : res.pow ? `⚔️ +${res.pow}` : `+${man(res.add)} EXP`;
      out.appendChild(el('span', 'monres__plus', plus));
      sfx(HIGH.includes(real) ? 'hype' : 'click');
      await wait(300);
    }
    $('monResInfo').appendChild(info); void info.offsetWidth; info.classList.add('monres__info--on');
    busy = false; pick = ''; draw();
  }

  function bind() {
    if (!$('monScreen')) return;
    const det = $('monDetail'); if (det) { det.classList.add('card'); document.body.appendChild(det); document.body.appendChild($('dexDetail')); }   // 상세 창은 화면 위에 떠요
    window.addEventListener('screenchange', () => { if (!document.querySelector('.screen--mon.active')) { pick = ''; $('monDetail').hidden = true; } dexId = ''; $('dexDetail').hidden = true; if ($('monDetail').hidden) document.documentElement.classList.remove('mdet-open'); if (ed) { slotI = -1; ed = null; drawSlot(); } });
    $('monPullBtn').addEventListener('click', doPull);
    const isAdm = () => !!(window.AppAdmin && window.AppAdmin.isAdmin());
    swipeTurn($('monDex'), (d) => { const n = Math.ceil(dexList(mine()).length / DEX_PER); if (dexP + d >= 0 && dexP + d < n) turnPage(d); });
    swipeTurn($('dexDetail'), (d) => { const m = monOf(dexId), t = m && dexNear(mine(), m)[d > 0 ? 1 : 0]; if (t) { sfx('click'); openBook(t.id); } });
    window.addEventListener('screenchange', (e) => { if (e.detail === 'mondex') draw(); });
    if ($('monBgBtn')) $('monBgBtn').addEventListener('click', bgAct);
    $('monRes').addEventListener('click', (e) => { if (e.target === $('monRes') && !busy) $('monRes').hidden = true; });
    let armed = 0;
    $('monReset').addEventListener('click', async () => {
      if (!isAdm()) return;
      if (Date.now() - armed > 4000) { armed = Date.now(); toast('한 번 더 누르면 내 몬스터·뽑기 기록을 모두 지워요 (시험용)'); return; }
      armed = 0;
      try { await resetAll(); pick = ''; toast('몬스터 기록을 지웠어요. 첫 알은 다시 무료예요'); } catch (e) { toast('지우지 못했어요.'); }
      draw();
    });
    window.addEventListener('screenchange', (e) => { if (e.detail === 'mon' && !guideSeen()) setTimeout(openGuide, 400); });   // 처음 들어오면 한 장 안내도 한 번
    if ($('plazaGuideBtn')) $('plazaGuideBtn').addEventListener('click', openGuide);
    document.querySelectorAll('#plazaNav [data-town]').forEach((b) => b.addEventListener('click', () => { if (reTown) { reTown(b.dataset.town); window.scrollTo({ top: 0, behavior: 'smooth' }); } }));
    window.addEventListener('screenchange', (e) => { if (e.detail === 'mon') { $('monRes').hidden = true; hatchAuto = false; if (!bgPre) { bgPre = new Image(); bgPre.src = './images/monsters/hatch-bg.webp'; new Image().src = './images/monsters/hatch-front.webp'; } document.querySelectorAll('.mon-admin').forEach((x) => { x.hidden = !isAdm(); }); bgPick = null; bgArm = ''; draw(); } });
    window.addEventListener('gold:change', () => { if ((document.querySelector('.screen--mon.active') || dexOn()) && !busy) draw(); });
    window.addEventListener('arena:prize', () => { if (document.querySelector('.screen--mon.active') && !busy) draw(); });
    window.addEventListener('game2048:xp', onXp);
    window.addEventListener('game2048:xpflush', (e) => { const q = !!(e.detail && e.detail.quiet); if (q) lineAt = Date.now(); flushXp(q); });
    window.addEventListener('cloud:ready', () => setTimeout(() => { flushXp(true); showEvo(); }, 2500));   // 못 올린 경험치·못 본 진화
  }

  // ============ 3단계: 경험치·진화 ============
  // 판이 끝나면(game2048:xp — game.js 일반 판·오늘의 도전 게임 오버·일반 판 도중 새 판·모든 규칙 듀얼/토너먼트(도중에 나가도), pyramid.js 층 판 깸·실패) 그 판 점수만큼
  // 함께하는 몬스터에게만 경험치 (한 판 최대 XP_CAP). 못 저장하면 기기에 모아 뒀다가 다음에 한꺼번에 (game2048.monxp)
  // 진화하면 바로 진화 연출 (못 보여 줬으면 game2048.monevo 에 남겨 두고 다음 화면에서)
  const PEND_KEY = 'game2048.monxp', EVO_KEY = 'game2048.monevo';
  const uidNow = () => (window.AppCloud && window.AppCloud.uid) || '';
  const lsGet = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 공간 없음 */ } };
  const monOpen = () => { try { return typeof window.MON_OPEN === 'function' && window.MON_OPEN(); } catch (e) { return false; } };
  // xp = 대표 100% · 나머지 파티 SHARE, all = 파티 모두 100% (결투장 승리. 대표가 파티 밖이면 싸우지 않았으니 못 받아요)
  // one = { 몬스터 id: 경험치 } 그 몬스터가 100%, 나머지 파티는 SHARE (폭주 몬스터: 때린 만큼 + 막타, 12/25)
  function addPending(n, all, mon) {
    const p = lsGet(PEND_KEY), uid = uidNow(), same = p && p.uid === uid;
    const one = Object.assign({}, same && p.one || {});
    if (mon) one[mon] = Math.min(9999999, (one[mon] | 0) + n);
    lsSet(PEND_KEY, { uid, xp: Math.min(9999999, (same ? p.xp | 0 : 0) + (all || mon ? 0 : n)), all: Math.min(9999999, (same ? p.all | 0 : 0) + (all ? n : 0)), one });
  }
  // 저장한 만큼만 빼요: 저장하는 동안 새로 쌓인 경험치(폭주 몬스터 다음 한 대 등)는 남겨 둬요
  function takePending(p) {
    const q = lsGet(PEND_KEY); if (!q || q.uid !== p.uid) return;
    const one = {}; Object.keys(q.one || {}).forEach((id) => { const n = (q.one[id] | 0) - ((p.one && p.one[id]) | 0); if (n > 0) one[id] = n; });
    const xp = Math.max(0, (q.xp | 0) - (p.xp | 0)), all = Math.max(0, (q.all | 0) - (p.all | 0));
    lsSet(PEND_KEY, xp || all || Object.keys(one).length ? { uid: q.uid, xp, all, one } : null);
  }
  let flushing = false, again = false;
  async function flushXp(quiet) {
    if (!G()) return;
    if (flushing) { again = true; return; }   // 저장 중이면 끝나고 한 번 더
    const p = lsGet(PEND_KEY), uid = uidNow();
    if (!p || !(p.xp || p.all || (p.one && Object.keys(p.one).length)) || p.uid !== uid) { if (p && p.uid !== uid) lsSet(PEND_KEY, null); return; }
    flushing = true;
    let got = null;
    try {
      await G().monTx((cur) => {
        got = null;
        const st = parse(cur.owned), m = st.comp && monOf(st.comp);
        if (!m) return cur;   // 함께하는 몬스터가 없으면 그냥 버려요
        const xp = p.xp | 0, all = p.all | 0, one = p.one || {}, evos = [];
        let mates = 0, mateAdd = 0, focus = null;
        Object.keys(one).forEach((id) => {   // 한 마리만 받는 경험치 (파티에 없어도 가진 몬스터면)
          const om = monOf(id), add = one[id] | 0; if (!om || !(id in st.mons) || !add) return;
          const before = stageOf(om, st.mons[id]);
          st.mons[id] = Math.min(999999999, st.mons[id] + add);
          const after = stageOf(om, st.mons[id]);
          if (after > before) evos.push({ id, from: before, to: after });
          if (!xp && !all && !focus) focus = { m: om, add, before };
          st.party.forEach((pid) => {   // 나머지 파티는 평소처럼 SHARE (막타 3만이면 9천씩)
            const pm = monOf(pid), padd = Math.floor(add * SHARE); if (pid === id || !pm || !(pid in st.mons) || !padd) return;
            const pb = stageOf(pm, st.mons[pid]);
            st.mons[pid] = Math.min(999999999, st.mons[pid] + padd);
            const pa = stageOf(pm, st.mons[pid]);
            if (pa > pb) evos.push({ id: pid, from: pb, to: pa });
            mates++; mateAdd = Math.max(mateAdd, padd);
          });
        });
        [...new Set([m.id, ...st.party])].forEach((id) => {   // 대표는 파티 밖에 있어도 xp 를 받아요
          const pm = monOf(id); if (!pm || !(id in st.mons)) return;
          const lead = id === st.comp, add = (lead ? xp : Math.floor(xp * SHARE)) + (st.party.includes(id) ? all : 0);
          if (!add) return;
          const before = stageOf(pm, st.mons[id]);
          st.mons[id] = Math.min(999999999, st.mons[id] + add);
          const after = stageOf(pm, st.mons[id]);
          if (after > before) evos.push({ id, from: before, to: after });
          if (!lead) { mates++; mateAdd = Math.max(mateAdd, add); }
        });
        if (focus) { got = { m: focus.m, add: focus.add, xp: st.mons[focus.m.id], before: focus.before, after: stageOf(focus.m, st.mons[focus.m.id]), evos, mates, mateAdd }; cur.owned = [...cur.owned.filter((x) => !isMon(x)), ...pack(st)]; return cur; }
        const inP = st.party.includes(m.id), sm = xp || inP ? m : monOf(st.party[0]) || m;   // 토스트에 보여 줄 몬스터 (파티만 받은 경험치면 파티 1번)
        const before = evos.find((e) => e.id === sm.id);
        got = { m: sm, add: xp + (xp && !inP ? 0 : all), xp: st.mons[sm.id], before: before ? before.from : stageOf(sm, st.mons[sm.id]), after: stageOf(sm, st.mons[sm.id]), evos, mates: sm === m ? mates : mates - 1, mateAdd };
        cur.owned = [...cur.owned.filter((x) => !isMon(x)), ...pack(st)];
        return cur;
      });
      takePending(p);
    } catch (e) { flushing = again = false; return; }   // 인터넷이 없으면 다음에 (기기에 남아 있어요)
    flushing = false;
    if (again) { again = false; setTimeout(() => flushXp(true), 0); }
    if (!got) return;
    if (got.evos.length) { const q = lsGet(EVO_KEY) || []; got.evos.forEach((e) => q.push(Object.assign({ uid }, e))); lsSet(EVO_KEY, q); setTimeout(showEvo, 1400); }
    if (!quiet && !got.evos.some((e) => e.id === got.m.id)) {
      const g = gradeOf(got.m.g), s = got.after;
      setTimeout(() => Date.now() - lineAt > 6000 && toast(`🥚 ${nameOf(got.m, s)} 경험치 +${man(got.add)}` + (s < 3 ? ` · ${s + 1}단까지 ${man(g.evo[s - 1] - got.xp)}` : ` · ⚔️ 전투력 ${nf(powerOf(got.m, got.xp))}`) + (got.mates ? ` · 파티 ${got.mates}마리 +${man(got.mateAdd)}` : '')), 1600);
    }
    if (document.querySelector('.screen--mon.active')) draw();
  }
  function onXp(e) {
    const n = Math.min(XP_CAP, Math.max(0, Math.floor((e.detail && e.detail.score) || 0)));
    if (!n || !monOpen() || !uidNow()) return;
    const kind = e.detail && e.detail.kind;
    if (e.detail && e.detail.hold) { addPending(n, false, monOf(e.detail.mon) ? e.detail.mon : ''); return; }   // 모아 두기만: 폭주 몬스터는 한 대마다 저장하지 않고 잠들거나 나갈 때 한 번에 (game2048:xpflush)
    if (kind === 'arena' || kind === 'raid') lineAt = Date.now();   // 결투장은 결과 카드·막타 글자에 경험치 보드가 있어서 토스트는 안 띄워요 (12/20)
    setTimeout(() => xpLine(n, kind), 60);   // 판 끝 창에 경험치 줄 (창이 먼저 떠야 해서 살짝 뒤에)
    addPending(n, !!(e.detail && e.detail.party), e.detail && typeof e.detail.mon === 'string' && monOf(e.detail.mon) ? e.detail.mon : '');
    flushXp(false);
  }

  // 진화 연출: "어라...?" → 옛 모습과 새 모습이 하얗게 번갈아 깜빡 → 번쩍 → 새 모습
  let evoOn = false;
  async function showEvo() {
    if (evoOn) return;
    if (document.querySelector('.arxp--run')) { setTimeout(showEvo, 800); return; }   // 결투장 경험치 바가 다 차고 나서 (12/20)
    const q = (lsGet(EVO_KEY) || []).filter((x) => x.uid === uidNow() && monOf(x.id));
    if (!q.length) { lsSet(EVO_KEY, null); return; }
    const it = q.shift(); lsSet(EVO_KEY, q.length ? q : null);
    const m = monOf(it.id), g = gradeOf(m.g), rm = document.documentElement.dataset.rm === '1';
    evoOn = true;
    const ov = el('div', 'mevo mg-' + g.id), box = el('div', 'mevo__box');
    const say = el('p', 'mevo__say', `어라...? ${nameOf(m, it.from)}의 모습이...!`);
    const stage = el('div', 'mevo__stage');
    const a = sprite(m, it.from, 2, 'idle'), b = sprite(m, it.to, 2, 'idle');
    a.classList.add('mevo__a'); b.classList.add('mevo__b');
    stage.appendChild(a); stage.appendChild(b);
    box.appendChild(say); box.appendChild(stage); ov.appendChild(box);
    document.body.appendChild(ov);
    sfx('roll');
    await wait(900);
    ov.classList.add('mevo--glow');
    if (!rm) {   // 깜빡임이 점점 빨라져요 (동작 줄이기면 깜빡임 없이 천천히 바뀌어요)
      let t = 260;
      for (let i = 0; i < 12; i++) { ov.classList.toggle('mevo--b'); await wait(t); t = Math.max(60, t * 0.8); }
      ov.classList.add('mevo--b');
    } else { await wait(600); ov.classList.add('mevo--b'); await wait(600); }
    ov.classList.add('mevo--flash');
    await wait(rm ? 200 : 380);
    ov.classList.remove('mevo--glow'); ov.classList.add('mevo--done');
    const bi = b.querySelector('.mspr__img'); if (bi) setAct(b, 'happy');
    sfx('hype');
    say.textContent = `${nameOf(m, it.from)}이(가) ${nameOf(m, it.to)}(으)로 진화했어요!`;
    box.appendChild(el('p', 'mevo__sub', `${it.to}단 진화${it.to === 3 ? ` · 최종 진화! ⚔️ 전투력 ${gradeOf(m.g).pw} 생겼어요` : ''}`));
    const ok = el('button', 'btn btn--wide', '확인'); ok.type = 'button';
    ok.addEventListener('click', () => { ov.remove(); evoOn = false; if (document.querySelector('.screen--mon.active')) draw(); if (lsGet(EVO_KEY)) setTimeout(showEvo, 300); });
    box.appendChild(ok);
  }

  // ============ 2단계: 내 방의 몬스터 방 ============
  // 대문 아래 카드. 함께하는 몬스터가 방 안을 걸어 다니고(걷기·쉬기), 누르면 신나고, 밤(0~6시)엔 자요.
  let roomTok = 0;
  const KST_H = () => new Date(Date.now() + 9 * 3600e3).getUTCHours();
  function setAct(box, act) {
    if (box._mates) box._mates.forEach((b) => setAct(b, act));   // 여러 마리가 한 몸인 광장 주민 (참새 소대)
    const i = box.querySelector('.mspr__img'); if (!i) return;
    actImg(i, ROWS[act]);
    i.style.animation = 'none'; void i.offsetWidth; i.style.animation = '';   // 처음 칸부터 다시
  }
  // 방 바탕: bg '' = 기본 방(CSS 벽지·창문·러그), 아니면 그림 배경
  // 12/18 방 빛: 바닥 웅덩이 빛(__pool)·지평선 안개(__mist, 그림의 바닥 경계를 녹여요)·빛 덮개(__lt, 몬스터에도 방 색이 묻어요)·가장자리 어둡게(__vg)·입자(__fx)
  function roomEl(bg, night) {
    const r = (bg && roomOf(bg)) || ROOM_BASIC;
    const room = el('div', 'mroom ' + (bg ? 'mroom--img' : 'mroom--basic') + (night ? ' mroom--night' : ''));
    if (bg) room.style.backgroundImage = `url("${roomSrc(bg)}")`;
    else { room.appendChild(el('div', 'mroom__win')); room.appendChild(el('div', 'mroom__rug')); }
    room.style.setProperty('--fd', ((1 - (r.fl || ROOM_BASIC.fl)) * 100).toFixed(1) + '%');   // 바닥 깊이 (방 높이에 대한 %)
    room.style.setProperty('--lc', r.lc || ROOM_BASIC.lc);
    room.appendChild(el('i', 'mroom__pool'));
    room.appendChild(el('i', 'mroom__mist'));
    room.appendChild(el('i', 'mroom__lt'));
    room.appendChild(el('i', 'mroom__vg'));
    roomFx(room, r.fx || ROOM_BASIC.fx);
    return room;
  }
  // 떠다니는 입자: 종류마다 개수·한 바퀴 시간(초). 동작 줄이기면 반만, 천천히 (CSS html[data-rm='1'])
  const FX = { ember: [14, 5], snow: [18, 9], petal: [12, 8], bubble: [11, 7], rain: [24, 0.9], spark: [14, 3.2], bit: [14, 6], dust: [14, 9], leaf: [9, 9], seed: [10, 10], magic: [13, 6], wisp: [7, 11] };
  function roomFx(room, kind) {
    const f = FX[kind]; if (!f) return;
    const rm = !!(window.AppMotion && window.AppMotion.reduce());
    const box = el('div', 'mroom__fx mfx--' + kind), n = Math.round(f[0] * (rm ? 0.5 : 1)), R = Math.random;
    for (let i = 0; i < n; i++) {
      const p = el('i'), t = f[1] * (0.7 + R() * 0.6);
      p.style.cssText = `--x:${(R() * 100).toFixed(1)}%;--y:${(8 + R() * 70).toFixed(1)}%;--t:${t.toFixed(2)}s;--d:${(-R() * t).toFixed(2)}s;--k:${(0.6 + R() * 0.8).toFixed(2)};--dx:${Math.round((R() - 0.5) * 60)}px`;
      box.appendChild(p);
    }
    room.appendChild(box);
  }
  // 파티 무대 (12/18, 단체 사진 → 무대. 12/26: 대표가 파티 밖이면 대표 + 파티 4마리 = 5마리까지): 대표는 앞 가운데 크게 + 받침대·조명, 2·3번은 양옆 뒤로 조금 작게·높게(V자), 4번은 맨 뒤 대표 어깨 너머
  //   b = 발 높이(바닥 깊이 --fd 에 대한 비율), sc = 크기 배율, dim = 뒤일수록 조금 어둡게(깊이)
  const LINE_SC = [1.3, 0.85, 0.82];   // 단계별 크기 (1단은 그림이 작아서 키워요). 3단은 여기에 몬스터마다 배율(GROW)이 더 붙어서 2단보다 커요
  const STAGE_POS = {
    1: [{ x: 50, b: 0.2, sc: 1.75 }],
    2: [{ x: 40, b: 0.18, sc: 1.65 }, { x: 76, b: 0.62, sc: 1.12, dim: 1 }],
    3: [{ x: 50, b: 0.16, sc: 1.6 }, { x: 19, b: 0.58, sc: 1.1, dim: 1 }, { x: 81, b: 0.58, sc: 1.1, dim: 1 }],
    4: [{ x: 48, b: 0.14, sc: 1.58 }, { x: 16, b: 0.54, sc: 1.06, dim: 1 }, { x: 84, b: 0.54, sc: 1.06, dim: 1 }, { x: 68, b: 0.92, sc: 0.88, dim: 2 }],
    5: [{ x: 50, b: 0.08, sc: 1.3 }, { x: 14, b: 0.3, sc: 1, dim: 1 }, { x: 86, b: 0.3, sc: 1, dim: 1 }, { x: 31, b: 0.98, sc: 0.84, dim: 2 }, { x: 69, b: 0.98, sc: 0.84, dim: 2 }]
  };
  function partyStage(room, st, sleepy, onPick, scale) {
    const k = scale || 1, mons = [], ids = [st.comp, ...st.party.filter((id) => id !== st.comp)].filter(Boolean), n = Math.max(1, ids.length), pos = STAGE_POS[n];
    room.classList.add('mroom--party', 'mroom--n' + n);
    room.appendChild(el('i', 'mroom__beam'));
    ids.forEach((id, i) => {
      const m = monOf(id), xp = st.mons[id], s = stageOf(m, xp), P = pos[i], sc = LINE_SC[s - 1] * P.sc * k;
      const bot = `calc(var(--fd) * ${P.b})`, z = 20 - Math.round(P.b * 10);
      const ped = el('i', 'mroom__ped' + (i === 0 ? ' mroom__ped--lead' : ''));
      ped.style.cssText = `left:${P.x}%;bottom:${bot};z-index:${z - 1};--ps:${(P.sc * k).toFixed(2)}`; room.appendChild(ped);
      const mon = el('button', 'mroom__mon mroom__mon--p mroom__mon--p' + i + (P.dim ? ' mroom__mon--back' + P.dim : '')); mon.type = 'button'; mon.setAttribute('aria-label', nameOf(m, s));
      mon.style.cssText = `left:${P.x}%;bottom:calc(${bot} - ${Math.round(4 * P.sc * k)}px);width:${112 * sc}px;height:${112 * sc}px;margin-left:${-56 * sc}px;z-index:${z}`;
      const spr = sizeTo(sprite(m, s, sc, sleepy ? 'sleep' : 'idle'), m, s, 'big'); mon.appendChild(spr);
      const img = spr.querySelector('.mspr__img'); if (img) img.style.animationDelay = (-Math.random() * 2).toFixed(2) + 's';
      if (sleepy) mon.classList.add('mroom__mon--zz');
      if (n > 1 && P.x > 55) mon.classList.add('mroom__mon--left');   // 오른쪽은 가운데를 보게
      mon.addEventListener('click', () => onPick && onPick(i, mon, spr));
      room.appendChild(mon); mons[i] = { mon, spr, m, s, xp };
    });
    return mons;
  }
  function roomCard(u, mine, goMon) {
    const tok = ++roomTok;
    const card = el('div', 'card mroomcard');
    card.appendChild(el('h2', '', mine ? '내 몬스터 방' : '몬스터 방'));
    const st = parse(u.owned), m = st.comp && monOf(st.comp);
    const h = KST_H(), room = roomEl(roomsOf(u.owned).use, h < 6 || h >= 19);
    card.appendChild(room);
    const have = Object.keys(st.mons).length;
    if (!m) {
      room.classList.add('mroom--empty');
      room.appendChild(el('p', 'mroom__empty', mine ? '알을 깨면 몬스터가 여기서 함께 살아요' : '아직 몬스터가 없어요'));
    } else {
      const plate = el('div', 'mroom__plate');
      const showPlate = (x, i) => {
        const g = gradeOf(x.m.g); plate.textContent = '';
        if (i === 0) plate.appendChild(el('span', 'mparty__crown', '👑 대표'));
        plate.appendChild(gradeTag(g));
        plate.appendChild(el('b', '', nameOf(x.m, x.s)));
        plate.appendChild(el('small', '', `${x.s}단${powTxt(x.m, x.xp)} · 도감 ${have}/${MONS.length}`));
      };
      let back = 0;
      const mons = partyStage(room, st, h < 6, (i, mon, spr) => {
        if (tok !== roomTok) return;
        showPlate(mons[i], i);
        mons.forEach((x) => x && x.mon.classList.toggle('mroom__mon--sel', x.mon === mon));
        if (KST_H() >= 6) { setAct(spr, 'idle'); mon.classList.remove('mroom__mon--zz'); }
        const r = mon.getBoundingClientRect(), pr = room.getBoundingClientRect();
        const ht = el('span', 'mroom__heart', '♥'); ht.style.left = ((r.left + r.width / 2 - pr.left) / pr.width * 100) + '%'; ht.style.bottom = (pr.bottom - r.top - 10) + 'px'; room.appendChild(ht);
        setTimeout(() => ht.remove(), 1200);
        sfx('click');
        clearTimeout(back); back = setTimeout(() => { if (!plate.isConnected) return; showPlate(mons[0], 0); mons.forEach((x) => x && x.mon.classList.remove('mroom__mon--sel')); }, 6000);
      });
      showPlate(mons[0], 0);
      card.appendChild(plate);
    }
    if (mine && goMon) {
      const b = el('button', 'btn btn--sub btn--wide mroom__go', '🥚 알뽑기 · 키우기 · 방 배경'); b.type = 'button';
      b.addEventListener('click', goMon); card.appendChild(b);
    }
    return card;
  }
  // ============ 4단계: 방 배경 고르기·사기 (몬스터 화면 #monBgCard) ============
  let bgPick = null, bgArm = '';   // bgPick = 미리 보는 배경 ('' 기본 방), bgArm = 한 번 누른 사기 버튼
  function drawRooms() {
    const grid = $('monBgGrid'); if (!grid) return;
    const st = roomsOf(G() ? G().ownedList() : []), gold = G() ? G().gold : 0;
    if (bgPick === null || (bgPick && !roomOf(bgPick))) bgPick = st.use;
    const r = roomOf(bgPick), owned = !bgPick || st.have[bgPick], using = bgPick === st.use;
    const pv = $('monBgPv'); pv.replaceChildren();
    const room = roomEl(bgPick, false), c = mine();
    if (c.comp) partyStage(room, c, false, null, 0.8);
    pv.appendChild(room);
    $('monBgName').textContent = r ? r.name : '기본 방';
    $('monBgInfo').textContent = using ? '지금 쓰는 배경이에요' : owned ? '가지고 있는 배경이에요' : `${nf(r.price)}골드 · 내 골드 ${nf(gold)}`;
    const b = $('monBgBtn');
    b.textContent = using ? '✔ 사용 중' : owned ? '이 배경 쓰기' : bgArm === bgPick ? `한 번 더 누르면 ${nf(r.price)}골드로 사요` : `🪙 ${nf(r.price)}골드로 사기`;
    b.disabled = busy || using || (!owned && gold < r.price);
    b.classList.toggle('btn--sub', !!owned);
    grid.replaceChildren();
    [{ id: '', name: '기본 방', price: 0 }, ...ROOMS].forEach((x) => {
      const t = el('button', 'mbg' + (x.id === bgPick ? ' mbg--on' : '') + (x.id === st.use ? ' mbg--use' : '')); t.type = 'button';
      const th = el('span', 'mbg__th' + (x.id ? '' : ' mroom--basic')); if (x.id) th.style.backgroundImage = `url("${roomSrc(x.id, true)}")`;
      t.appendChild(th);
      t.appendChild(el('small', '', x.name));
      t.appendChild(el('em', '', x.id === st.use ? '사용 중' : (!x.id || st.have[x.id]) ? '보유' : nf(x.price) + 'G'));
      t.addEventListener('click', () => { bgPick = x.id; bgArm = ''; drawRooms(); });
      grid.appendChild(t);
    });
  }
  async function bgAct() {
    const st = roomsOf(G().ownedList()), id = bgPick;
    if (busy || id === st.use) return;
    try {
      if (!id || st.have[id]) { await roomUse(id); sfx('click'); toast((id ? roomOf(id).name : '기본 방') + '(으)로 바꿨어요'); }
      else if (bgArm !== id) { bgArm = id; drawRooms(); setTimeout(() => { if (bgArm === id) { bgArm = ''; drawRooms(); } }, 4000); return; }
      else { busy = true; await roomBuy(id); sfx('bell'); toast('🏠 ' + roomOf(id).name + ' 배경을 샀어요! 내 몬스터 방에 바로 걸렸어요'); }
    } catch (e) { toast(e && e.user ? e.message : '저장하지 못했어요. 잠시 뒤에 다시 해 주세요.'); }
    busy = false; bgArm = '';
    drawRooms();
    if ($('monGold')) $('monGold').textContent = nf(G().gold);
  }

  // ============ 몬스터 광장 (#plaza, 홈 커피바 아래) ============
  // 친구마다 함께하는 몬스터 1마리가 한 장면에서 돌아다녀요. 누르면 정보·방 구경, 아래 자랑 게시판.
  // 친구 문서(owned)만 읽어요 (랭킹이 읽는 것과 같아서 규칙·사용량 그대로). 배경 그림: images/monsters/plaza.webp (없으면 CSS 임시 배경)
  const PLAZA_IMG = './images/monsters/plaza.webp';
  const PLAZA_FRONT = './images/monsters/plaza-front.webp';   // plaza.webp(2:1) 아래로 이어 그린 앞쪽 돌바닥 (12/27, 장면이 4:3 이 됐어요)
  // 자리: x = 왼쪽 0 ~ 오른쪽 1, d = 앞 0 ~ 뒤 1. 바닥 높이(%)·크기·앞뒤 순서는 모두 d 로 정해요
  const PZ_BOT = 6, PZ_DEEP = 40;
  const pzBottom = (d) => PZ_BOT + d * PZ_DEEP, pzScale = (d) => 1 - d * 0.36, pzZ = (d) => 140 - Math.round(d * 100);
  const PZ_W = [0.11, 0.16, 0.2];   // 단계별 몸 폭 (장면 폭의 비율, 맨 앞에 섰을 때)
  const NO_FLIP = ['slime64', 'golem'];   // 몸에 숫자가 있고 정면을 보는 몬스터: 왼쪽으로 갈 때 뒤집으면 숫자가 거꾸로 보여서 안 뒤집어요

  let plazaTok = 0;
  // 광장을 나가면 바로 멈춰요 (다시 들어오면 새로 그려요). 예전엔 안 보이는 광장의 몬스터가 계속 걷고, 들어갈 때마다 옛 광장이 메모리에 남았어요
  window.addEventListener('screenchange', (e) => { if (e.detail !== 'plaza') { plazaTok++; townNow = 'plaza'; reTown = null; } });
  const gIdx = (id) => GRADES.findIndex((g) => g.id === id);
  // users → 광장 사람들 [{ u, m, xp, stage, dex, top: { m, stage, gi } }]
  function plazaFolk(users, me) {
    const out = [];
    (users || []).forEach((u) => {
      const st = parse(u.owned), m = st.comp && monOf(st.comp);
      if (!m) return;
      let top = null;
      Object.keys(st.mons).forEach((id) => {
        const x = monOf(id); if (!x) return;
        const t = { m: x, stage: stageOf(x, st.mons[id]), gi: gIdx(x.g), xp: st.mons[id] };
        if (!top || t.gi > top.gi || (t.gi === top.gi && (t.stage > top.stage || (t.stage === top.stage && t.xp > top.xp)))) top = t;
      });
      let pow = null;   // 가장 센 3단 몬스터
      Object.keys(st.mons).forEach((id) => { const x = monOf(id), p = x ? powerOf(x, st.mons[id]) : 0; if (p && (!pow || p > pow.p)) pow = { m: x, p }; });
      out.push({ u, m, xp: st.mons[m.id], pow, stage: stageOf(m, st.mons[m.id]), dex: Object.keys(st.mons).length, top, mons: st.mons, me: u.uid === me });
    });
    return out.sort((a, b) => (b.me - a.me) || (b.xp - a.xp));
  }
  // 시간대 조명 (한국 시간): 새벽 5~7 · 낮 7~17 · 노을 17~19 · 밤 19~5
  const plazaTime = (h) => (h >= 5 && h < 7 ? 'dawn' : h >= 7 && h < 17 ? 'day' : h >= 17 && h < 19 ? 'dusk' : 'night');
  // 광장 주민·동네·날씨는 js/monster-world.js (AppWorld)
  let townNow = 'plaza', reTown = null;   // 지금 보는 동네 · 동네 바꿔 그리기 (plaza 가 채워요)
  const BUBBLES = ['♥', '!', '♪', '?!', '♥', '★'];

  // 광장 소식: 지난번 광장에 왔을 때 친구들 몬스터 기록(이 기기에 저장)과 비교해서 그사이 생긴 일을 한 줄씩 (규칙 변경 없음)
  const NEWS_KEY = 'game2048.plazaSnap';
  const hasJong = (w) => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; };
  const josa = (w, a, b) => w + (hasJong(w) ? a : b);
  const roJ = (w) => { const c = String(w).charCodeAt(String(w).length - 1); const j = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : 0; return w + (j && j !== 8 ? '으로' : '로'); };
  function plazaNews(folk, me) {
    // { prev, cur }: 광장을 다시 그려도(같은 방문) 소식이 사라지지 않게, 10분 넘게 지나 다시 오면 그때 cur 를 prev 로
    const key = NEWS_KEY + '.' + (me || 'guest'), sv = lsGet(key) || {}, now = { at: Date.now(), u: {} };
    folk.forEach((f) => { now.u[f.u.uid] = { c: f.m.id, m: Object.assign({}, f.mons) }; });
    const fresh = !sv.cur || Date.now() - sv.cur.at > 10 * 60000;
    const old = fresh ? sv.cur : sv.prev;
    lsSet(key, { prev: old || null, cur: now });
    if (!old || !old.u) return { first: true, list: [] };
    const list = [];
    folk.forEach((f) => {
      if (f.me) return;
      const nick = f.u.nickname || '친구', was = old.u[f.u.uid];
      if (!was) { list.push({ p: 1, t: `👋 ${nick}님의 몬스터가 광장에 처음 나왔어요` }); return; }
      let fresh = 0;
      Object.keys(f.mons).forEach((id) => {
        const m = monOf(id); if (!m) return;
        const xp = f.mons[id], before = was.m ? was.m[id] : undefined;
        if (before === undefined) {
          fresh++;
          if (m.g === 'l' || m.g === 'h') list.push({ p: 4, t: `🌟 ${nick}님이 ${gradeOf(m.g).name} ${josa('「' + nameOf(m, 1) + '」', '을', '를')} 데려왔어요` });
          return;
        }
        const s0 = stageOf(m, before), s1 = stageOf(m, xp);
        if (s1 > s0) list.push({ p: 3 + (s1 === 3 ? 1 : 0), t: `🎉 ${nick}님의 몬스터가 ${s1}단 ${roJ('「' + nameOf(m, s1) + '」')} 진화했어요` });
      });
      if (fresh) list.push({ p: 2, t: `🥚 ${nick}님이 새 몬스터 ${fresh}마리를 얻었어요` });
      if (was.c && was.c !== f.m.id) list.push({ p: 1, t: `🤝 ${nick}님의 새 단짝은 ${josa('「' + nameOf(f.m, f.stage) + '」', '이에요', '예요')}` });
    });
    return { first: false, since: old.at, list: list.sort((a, b) => b.p - a.p).slice(0, 8).map((x) => x.t) };
  }
  function plazaNewsEl(news, rm) {
    const box = el('div', 'mpnews');
    box.appendChild(el('b', 'mpnews__t', '📰 광장 소식'));
    const line = el('div', 'mpnews__line'); box.appendChild(line);
    const ago = (t) => { const m = Math.floor((Date.now() - t) / 60000); return m < 60 ? `${Math.max(1, m)}분` : m < 1440 ? `${Math.floor(m / 60)}시간` : `${Math.floor(m / 1440)}일`; };
    if (news.first) { line.appendChild(el('span', 'mpnews__it', '다음에 광장에 오면 그사이 친구들 소식을 알려 드려요')); return box; }
    if (!news.list.length) { line.appendChild(el('span', 'mpnews__it', `지난 방문(${ago(news.since)} 전) 뒤로 새 소식이 없어요`)); return box; }
    box.appendChild(el('small', 'mpnews__n', `${ago(news.since)} 동안 ${news.list.length}개`));
    if (rm() || news.list.length === 1) { news.list.forEach((t) => line.appendChild(el('span', 'mpnews__it', t))); box.classList.add('mpnews--all'); return box; }
    let i = 0;
    const show = () => { const s = el('span', 'mpnews__it mpnews__it--in', news.list[i % news.list.length]); line.replaceChildren(s); i++; };
    show();
    const iv = setInterval(() => { if (!box.isConnected) { clearInterval(iv); return; } show(); }, 3600);
    return box;
  }
  function plaza(users, me, openRoom, avatar) {
    const W = window.AppWorld, town = townNow, T = W.TOWNS[town], wx = W.weather.now(), wk = wx ? wx.k : '';
    const tok = ++plazaTok, folk = plazaFolk(users, me);
    const here = folk.filter((f) => f.me || W.whereIs(f.u.uid) === town);   // 이 동네에 와 있는 친구들
    const away = (id) => folk.filter((f) => !f.me && W.whereIs(f.u.uid) === id).length;
    const alive = () => tok === plazaTok && scene.isConnected;
    const rm = () => document.documentElement.dataset.rm === '1';
    const wrap = el('div', 'mplazawrap');
    const h = KST_H(), tm = plazaTime(h);
    const scene = el('div', 'mplaza mplaza--' + tm + (tm === 'night' ? ' mplaza--night' : '') + (T.img ? ' mplaza--town' : '') + (wk === 'rain' || wk === 'storm' ? ' mplaza--rain' : wk === 'snow' ? ' mplaza--snow' : wk === 'cloudy' || wk === 'fog' ? ' mplaza--grey' : ''));
    const img = new Image(); img.onload = () => { scene.style.backgroundImage = T.img ? `url("${T.img}")` : `url("${PLAZA_FRONT}"), url("${PLAZA_IMG}")`; scene.classList.add('mplaza--img'); }; img.src = T.img || PLAZA_IMG;
    if (!T.img) scene.appendChild(plazaFx());
    const ny = town === 'plaza' && window.AppPlazaNY && window.AppPlazaNY.on() ? window.AppPlazaNY : null;   // 새해 장식 (12/27~1/15, js/plaza-newyear.js)
    const things = ny ? ny.decorate(scene, tm, { bottom: pzBottom, scale: pzScale, z: pzZ }) : [];   // 바닥에 놓인 물건 자리 [{ x, d, w }]
    if (wx && ny) { const f = scene.querySelector('.pny--snow'); if (f) f.remove(); }   // 진짜 날씨를 알면 장식 눈 대신 날씨대로
    const who = W.cast(town, tm, wk, !!ny);
    things.push(...W.furnish(scene, town, who, { bottom: pzBottom, z: pzZ }));
    W.drawWeather(scene, wk);
    // 가로로 긴 그림 전체를 화면 폭 꽉 차게 (2:1). '크게 보기'면 전체 화면 창에서 키워서 좌우로 밀어 보기
    const vp = el('div', 'mplaza-vp'); vp.appendChild(scene); wrap.appendChild(vp);
    vp.appendChild(el('i', 'mplaza__side mplaza__side--l')); vp.appendChild(el('i', 'mplaza__side mplaza__side--r'));   // 넓은 화면 양옆 풍경 (CSS)
    if (T.img) vp.querySelectorAll('.mplaza__side').forEach((i) => { i.style.background = `url("${T.img}") center bottom / cover no-repeat`; });
    const scr = document.querySelector('.screen--plaza'); if (scr) scr.dataset.tm = tm;   // 돌바닥도 같은 시간대 조명
    const zoomFit = () => { scene.style.setProperty('--z', Math.max(1, (scene.clientWidth || 390) / 390).toFixed(3)); };
    const bigBtn = el('button', 'mplaza__big', '🔍 크게 보기'); bigBtn.type = 'button'; vp.appendChild(bigBtn);
    // 동네 옮기기: 양옆 화살표, 장면을 옆으로 밀기, 섬 지도
    const goTown = (id) => {
      if (!alive() || (id && !W.TOWNS[id])) return;
      if (!id && ov) return;   // 날씨가 늦게 와서 다시 그리는 때, 크게 보는 중이면 그대로 둬요
      closeBig(); if (id) { townNow = id; sfx('click'); }
      const nav = document.getElementById('plazaNav'), nw = plaza(users, me, openRoom, avatar);
      wrap.parentNode.insertBefore(nw, wrap); nw.querySelector('.mplaza-vp').after(nav); wrap.remove();
    };
    reTown = goTown;
    const title = document.querySelector('.screen--plaza .topbar__title'); if (title) title.textContent = T.name;
    W.map(document.getElementById('plazaNav'), town);
    const bar = document.getElementById('plazaTowns'); bar.replaceChildren();   // 장면 바로 아래 동네 줄 (섬 지도와 같이 움직여요)
    T.to.forEach((id, i) => {
      if (!id) { bar.appendChild(el('span', 'mwbar__end')); return; }
      const n = away(id), b = el('button', 'mwbar__b'); b.type = 'button';
      b.appendChild(el('b', '', i ? W.TOWNS[id].name + ' ▶' : '◀ ' + W.TOWNS[id].name)); b.appendChild(el('small', '', n ? `친구 몬스터 ${n}마리` : '조용해요'));
      b.addEventListener('click', () => goTown(id)); bar.appendChild(b);
    });
    let tx = null;
    vp.addEventListener('touchstart', (e) => { const p = e.touches[0]; tx = e.touches.length === 1 && !ov && p.clientX > 24 ? [p.clientX, p.clientY] : null; }, { passive: true });   // 왼쪽 끝은 아이폰 '뒤로' 밀기
    vp.addEventListener('touchend', (e) => { if (!tx) return; const p = e.changedTouches[0], dx = p.clientX - tx[0], dy = p.clientY - tx[1]; tx = null; const t = T.to[dx < 0 ? 1 : 0]; if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.8 && t) goTown(t); }, { passive: true });
    let ov = null;
    const closeBig = () => {
      if (!ov) return;
      vp.classList.remove('mplaza-vp--big'); wrap.insertBefore(vp, wrap.firstChild); ov.remove(); ov = null;
      document.documentElement.classList.remove('mplaza-open'); zoomFit();
    };
    bigBtn.addEventListener('click', () => {
      if (ov) { closeBig(); return; }
      ov = el('div', 'mplaza-ov');
      const bar = el('div', 'mplaza-ov__bar'); bar.appendChild(el('b', '', T.name));
      const x = el('button', 'mplaza-ov__x', '✕ 닫기'); x.type = 'button'; x.addEventListener('click', closeBig); bar.appendChild(x);
      ov.appendChild(bar); vp.classList.add('mplaza-vp--big'); ov.appendChild(vp);
      ov.appendChild(el('p', 'mplaza-ov__hint', '← 손가락으로 좌우로 밀어 보세요 →'));
      document.body.appendChild(ov); document.documentElement.classList.add('mplaza-open');
      zoomFit();
      // 처음엔 내 몬스터(없으면 분수) 쪽을 가운데로
      const meNode = scene.querySelector('.mpz--me'), cx = meNode ? parseFloat(meNode.style.left) / 100 : 0.5;
      vp.scrollLeft = Math.max(0, cx * scene.clientWidth - vp.clientWidth / 2);
      sfx('click');
    });
    const rz = () => zoomFit();
    window.addEventListener('screenchange', function off() { closeBig(); if (!alive()) { window.removeEventListener('screenchange', off); window.removeEventListener('resize', rz); } });
    requestAnimationFrame(zoomFit);
    window.addEventListener('resize', rz);
    wrap.appendChild(plazaNewsEl(plazaNews(folk, me), rm));
    const info = el('div', 'card mpinfo'); info.hidden = true;
    if (!folk.length && town === 'plaza') scene.appendChild(el('p', 'mroom__empty', '아직 광장에 나온 몬스터가 없어요'));
    const actors = [];
    const room = plazaRoom(actors, things, T.dmax);
    const unpick = (node) => { scene.querySelectorAll('.mpz--sel').forEach((x) => x.classList.remove('mpz--sel')); if (node) node.classList.add('mpz--sel'); info.replaceChildren(); info.hidden = false; };
    const pick = (f, node) => {
      unpick(node);
      const g = gradeOf(f.m.g), head = el('div', 'mpinfo__head');
      if (avatar) { try { head.appendChild(avatar(f.u)); } catch (e) { /* 사진 없어도 돼요 */ } }
      const t = el('div', 'mpinfo__t');
      t.appendChild(el('small', '', (f.u.nickname || '친구') + (f.me ? ' (나)' : '') + '의 몬스터'));
      const nm = el('b'); nm.appendChild(gradeTag(g)); nm.appendChild(document.createTextNode(' ' + nameOf(f.m, f.stage))); t.appendChild(nm);
      t.appendChild(el('em', '', `${f.stage}단 · 경험치 ${nf(f.xp)}${powTxt(f.m, f.xp)} · 도감 ${f.dex}/${MONS.length}`));
      head.appendChild(t); info.appendChild(head);
      info.appendChild(xpBar(f.m, f.xp));
      const b = el('button', 'btn btn--sub btn--wide', f.me ? '🏠 내 방 가기' : `🏠 ${f.u.nickname || '친구'}님 방 구경`); b.type = 'button';
      b.addEventListener('click', () => openRoom && openRoom(f.u.uid)); info.appendChild(b);
    };
    // 주민
    who.forEach((p) => {
      const r = W.RES[p.id], base = monOf(r.m), m = { id: p.id, g: 'n', art: base.art, names: [r.name] };
      const a = plazaActor(scene, alive, rm, m, r.st, 'mpz mpz--npc mpz--' + p.id + (r.n ? ' mpz--trio' : ''), r.name, { x: p.x, d: p.d }, p.roam, room, { awake: r.awake, tagD: p.tagD });
      const body = a.node.querySelector('.mpz__body');
      if (r.n) { a.w *= 2; a.spr._mates = []; for (let i = 1; i < r.n; i++) { const s = sizeTo(sprite(m, r.st, 1, 'idle'), m, r.st, 'big'); body.appendChild(s); a.spr._mates.push(s); } }
      if (r.prop) body.appendChild(el('i', 'mpz__prop mpz__prop--' + r.prop));
      if (p.left) a.face(true);
      a.node.setAttribute('aria-label', '주민 ' + r.name);
      a.node.addEventListener('click', () => {
        a.say(W.lineOf(r, wk, ny && ny.SAY), 'line', 2400); a.happy(); unpick(a.node);
        const head = el('div', 'mpinfo__head'), t = el('div', 'mpinfo__t'); head.appendChild(miniMon(base, r.st));
        t.appendChild(el('small', '', T.name + ' 주민')); t.appendChild(el('b', '', r.name)); t.appendChild(el('em', '', r.bio)); head.appendChild(t); info.appendChild(head);
        const more = W.moreOf(r); if (more) info.appendChild(el('p', 'mpinfo__more', more));
        if (r.go) { const b = el('button', 'btn btn--sub btn--wide', r.go[1]); b.type = 'button'; b.dataset.go = r.go[0]; info.appendChild(b); }
      });
      actors.push(a);
    });
    // 친구들의 몬스터
    here.forEach((f, i) => {
const pos = i || !f.me || town === 'camp' ? room.spot(null, f.stage, null, tagW(f.u.nickname || '친구')) : { x: 0.42 + Math.random() * 0.16, d: 0.06 + Math.random() * 0.12 };   // 내 몬스터는 앞 가운데(모닥불이 있는 언덕은 빈 자리), 나머지는 빈 자리로
      const a = plazaActor(scene, alive, rm, f.m, f.stage, 'mpz' + (f.me ? ' mpz--me' : ''), f.u.nickname || '친구', pos, null, room);
      a.node.setAttribute('aria-label', (f.u.nickname || '친구') + '의 ' + nameOf(f.m, f.stage));
      a.node.addEventListener('click', () => { pick(f, a.node); a.happy(); });
      a.friend = true;
      actors.push(a);
    });
    plazaSocial(actors, alive, ny, room, town, wk);
    if (wx) {   // 서울 날씨 표시. 누르면 어디서 받아 오는지
      const c = el('button', 'mplaza__wx', `${tm === 'night' && (wk === 'clear' || wk === 'some') ? '🌙' : wx.icon} 서울 ${wx.name}${wx.temp == null ? '' : ` ${wx.temp}°`}`); c.type = 'button'; vp.appendChild(c);
      c.addEventListener('click', () => {
        unpick(null); const p = el('p', 'mpinfo__more', '진짜 서울 날씨에 따라 광장의 하늘과 주민이 바뀌어요. 날씨 자료: '), l = el('a', '', 'Open-Meteo'); l.href = 'https://open-meteo.com/'; l.target = '_blank'; l.rel = 'noopener'; p.appendChild(l); info.appendChild(p);
      });
    }
    actors.forEach((a) => a.start());
    wrap.appendChild(info);
    wrap.appendChild(plazaBoard(folk, avatar));
    return wrap;
  }

  // 배경 움직임: 분수 반짝임 · 가로등 · 별똥별 · 반딧불 (그림 위 % 자리, 동작 줄이기면 조용히)
  function plazaFx() {
    const fx = el('div', 'mplaza__fx');
    fx.appendChild(el('i', 'mpfx-fount'));
    [[2, 33], [14, 50], [33, 54], [66, 54], [88.5, 43], [98, 45], [11.5, 64]].forEach(([x, y], i) => {
      const l = el('i', 'mpfx-lamp'); l.style.left = x + '%'; l.style.top = y + '%'; l.style.animationDelay = (-i * 0.7) + 's'; fx.appendChild(l);
    });
    for (let i = 0; i < 3; i++) { const s = el('i', 'mpfx-star'); s.style.left = (25 + i * 24) + '%'; s.style.top = (4 + (i % 2) * 9) + '%'; s.style.animationDelay = (i * 2.7 + 1) + 's'; fx.appendChild(s); }
    for (let i = 0; i < 12; i++) {
      const f = el('i', 'mpfx-fly'); f.style.left = (4 + Math.random() * 92) + '%'; f.style.top = (58 + Math.random() * 36) + '%';
      f.style.animationDelay = (-Math.random() * 6) + 's'; f.style.animationDuration = (5 + Math.random() * 4) + 's'; fx.appendChild(f);
    }
    return fx;
  }

  const tagW = (t) => Math.min(84, String(t).length * 10 + 12) / Math.min(390, window.innerWidth || 390);   // 이름표 폭 어림 (장면 폭의 비율)
  // 광장 자리 나누기: 서 있을(걸어갈) 자리끼리 얼마나 떨어졌는지 재서 빈 곳을 골라요. 1 보다 작으면 몸이나 이름이 겹치는 거리예요
  function plazaRoom(actors, things, dmax) {
    const gap = (x, d, w, lw, skip) => {
      let min = 9;
      const see = (x2, d2, w2, lw2) => {
        const need = (w * pzScale(d) + w2 * pzScale(d2)) / 2 + 0.02, dx = Math.abs(x - x2), dd = Math.abs(d - d2);
        min = Math.min(min, Math.hypot(dx / need, dd / 0.4), Math.max(dx / ((lw + lw2) / 2 + 0.01), dd / 0.13));   // 몸끼리, 이름표끼리
      };
      actors.forEach((a) => { if (!skip.includes(a)) see(a.pos.x, a.pos.d, a.w, a.lw); });
      things.forEach((t) => see(t.x, t.d, t.w, t.w));
      return min;
    };
    return {
      dmax,
      gap: (a) => gap(a.pos.x, a.pos.d, a.w, a.lw, [a]),
      at: (a, x, d, b) => gap(x, d, a.w, a.lw, [a, b]),   // b 옆에 서러 갈 때 (b 는 빼고)
      // near 가 있으면 그 둘레에서, 없으면 광장 전체에서. 넉넉한 자리가 나오면 바로 쓰고, 없으면 그중 가장 빈 자리
      spot: (me, stage, near, lw) => {
        const w = me ? me.w : PZ_W[stage - 1] || PZ_W[0];
        let best = null; const ed = Math.max(0.08, w * 0.37);   // 큰 몬스터는 화면 끝에서 조금 더 안쪽에
        for (let i = 0; i < 40; i++) {
          const wide = !near || i >= 20;   // 둘레에 빈 자리가 없으면 멀리까지
          const x = Math.min(1 - ed, Math.max(ed, wide ? ed + Math.random() * (1 - ed * 2) : near.x + (Math.random() - 0.5) * near.dx));
          const d = Math.min(dmax, Math.max(0, wide ? Math.random() * dmax : near.d + (Math.random() - 0.5) * near.dd));
          const g = gap(x, d, w, me ? me.lw : lw, [me]);
          if (!best || g > best.g) best = { x, d, g };
          if (near && g >= 1.05) break;
        }
        return best;
      },
    };
  }

  // 광장에서 움직이는 하나 (친구 몬스터 · 주민). roam = [왼쪽, 오른쪽] 주민이 머무는 폭
  function plazaActor(scene, alive, rm, m, stage, cls, tag, pos, roam, room, opt) {
    const { awake, tagD } = opt || {};
    const node = el('button', cls); node.type = 'button';
    const body = el('div', 'mpz__body');
    body.appendChild(el('i', 'mroom__shadow'));
    const spr = sizeTo(sprite(m, stage, 1, 'idle'), m, stage, 'big'); body.appendChild(spr);
    node.appendChild(body);
    // 이름표는 몬스터 밖에 따로 (모든 몬스터보다 위라 앞사람에게 가려지지 않아요). 몬스터와 같은 자리로 같이 움직여요
    const label = el('span', 'mpz__tag' + (/mpz--me/.test(cls) ? ' mpz__tag--me' : '') + (/mpz--npc/.test(cls) ? ' mpz__tag--npc' : ''), tag);
    const tall = ([46, 76, 84][stage - 1] || 46) * growOf(m, stage, 'big');   // 말풍선 높이 (단계별 키)
    scene.appendChild(node); scene.appendChild(label);
    const a = { node, spr, pos, m, w: (PZ_W[stage - 1] || PZ_W[0]) * growOf(m, stage, 'big'), lw: tagW(tag), hold: false, timer: 0, walking: false };
    const place = (ms) => {
      node.style.transition = ms ? `left ${ms}ms linear, bottom ${ms}ms linear, transform ${ms}ms linear` : 'none';   // 크기(앞뒤 원근 --k)도 걸으면서 천천히 (안 그러면 걷기 시작할 때 크기가 툭 바뀌어요)
      node.style.left = label.style.left = (pos.x * 100) + '%';
      node.style.bottom = pzBottom(pos.d) + '%'; label.style.bottom = pzBottom(tagD == null ? pos.d : tagD) + '%';
      label.style.transition = ms ? `left ${ms}ms linear, bottom ${ms}ms linear` : 'none';
      node.style.setProperty('--k', pzScale(pos.d).toFixed(3));
      node.style.zIndex = String(pzZ(pos.d));
    };
    place(0);
    const sleepy = () => KST_H() < 6 && !awake;
    const clear = () => { clearTimeout(a.timer); a.timer = 0; };
    // 걷는 중에 멈추면 지금 보이는 자리로 맞춰요
    a.freeze = () => {
      clear();
      if (a.walking) {
        const r = node.getBoundingClientRect(), pr = scene.getBoundingClientRect();
        if (pr.width) { pos.x = (r.left + r.width / 2 - pr.left) / pr.width; pos.d = Math.min(1, Math.max(0, ((pr.bottom - r.bottom) / pr.height * 100 - PZ_BOT) / PZ_DEEP)); }
        a.walking = false;
      }
      place(0); setAct(spr, 'idle');
    };
    a.face = (left) => node.classList.toggle('mroom__mon--left', !!left && !NO_FLIP.includes(m.art));
    a.walkTo = (tx, td, cb, msFix) => {
      clear();
      const w = scene.clientWidth || 340;
      const dist = Math.hypot((tx - pos.x) * w, (td - pos.d) * PZ_DEEP / 100 * (scene.clientHeight || 290));
      const ms = msFix || Math.max(300, Math.round(dist / (rm() ? 8 : 16) / (parseFloat(scene.style.getPropertyValue('--z')) || 1) * 1000));
      if (Math.abs(tx - pos.x) > 0.004) a.face(tx < pos.x);
      pos.x = tx; pos.d = td; a.walking = true; setAct(spr, 'walk'); place(ms);
      a.timer = setTimeout(() => { a.walking = false; setAct(spr, 'idle'); if (cb) cb(); }, ms);
      return ms;
    };
    a.say = (txt, kind, ms) => {
      const b = el('span', 'mpz__say mpz__say--' + (kind || 'emo'), txt);
      // 말풍선도 장면에 바로 (앞 몬스터나 이름표에 안 가려져요). 한 번에 하나만
      if (a.bub) a.bub.remove(); a.bub = b;
      b.style.left = (pos.x * 100) + '%'; b.style.bottom = `calc(${pzBottom(pos.d)}% + ${(tall * 0.7 * pzScale(pos.d) + 5).toFixed(1)}px * var(--z, 1))`;
      scene.appendChild(b); setTimeout(() => b.remove(), ms || 1600);
      const sw = scene.clientWidth || 390, half = b.offsetWidth / 2 + 3, cx = pos.x * sw, ok = Math.min(sw - half, Math.max(half, cx));   // 화면 끝에서 잘리지 않게 안쪽으로 (꼬리는 그대로)
      if (ok !== cx) { b.style.left = (ok / sw * 100) + '%'; b.style.setProperty('--ax', (cx - ok).toFixed(1) + 'px'); }
    };
    a.happy = () => {
      if (!alive()) return;
      a.freeze(); a.hold = true; node.classList.remove('mroom__mon--zz'); setAct(spr, 'happy');
      sfx('click');
      a.timer = setTimeout(() => { a.hold = false; a.next(); }, 1600);
    };
    a.next = () => {
      if (!alive() || a.hold) return;
      if (sleepy()) { setAct(spr, 'sleep'); node.classList.add('mroom__mon--zz'); a.timer = setTimeout(a.next, 30000); return; }
      node.classList.remove('mroom__mon--zz');
      const r = Math.random();
      if (r < 0.4 && (roam || room.gap(a) >= 0.9)) { setAct(spr, 'idle'); a.timer = setTimeout(a.next, 1500 + Math.random() * 3000); return; }
      if (roam) {   // 주민은 자기 자리 근처만
        if (roam[0] === roam[1]) { setAct(spr, 'idle'); a.timer = setTimeout(a.next, 6000); return; }   // 가게·공연처럼 제자리
        const tx = roam[0] + Math.random() * (roam[1] - roam[0]);
        a.walkTo(tx, pos.d, () => { a.timer = setTimeout(a.next, 1200 + Math.random() * 2500); }, roam[1] - roam[0] < 0.15 ? 0 : Math.round(Math.abs(tx - pos.x) * (scene.clientWidth || 340) / 9 * 1000));
        return;
      }
      if (r < 0.5 && a.fountain) { a.fountain(); return; }
      if (r < 0.62 && a.visit) { a.visit(); return; }
      const to = room.spot(a, stage, { x: pos.x, d: pos.d, dx: rm() ? 0.24 : 0.5, dd: rm() ? 0.3 : 0.6 });
      a.walkTo(to.x, to.d, () => { a.timer = setTimeout(a.next, 800 + Math.random() * 2200); });
    };
    a.start = () => { a.timer = setTimeout(a.next, 400 + Math.random() * 1500); };
    window.addEventListener('screenchange', function stop() { if (!alive()) { clear(); window.removeEventListener('screenchange', stop); } });
    return a;
  }

  // 몬스터끼리: 친구 몬스터가 다른 몬스터에게 놀러 가서 인사(하트·! 말풍선) → 가끔 같이 걷기, 분수에서 물 마시기
  function plazaSocial(actors, alive, ny, room, town, wk) {
    const chirp = (a) => { const w = Math.random() < 0.3 && window.AppWorld.chirp(wk); if (w) a.say(w, 'line', 1600); else if (ny && Math.random() < 0.35) a.say('새해 복!', 'line', 1800); else a.say(BUBBLES[Math.floor(Math.random() * BUBBLES.length)]); };
    const apart = (a, b) => (a.w * pzScale(a.pos.d) + b.w * pzScale(b.pos.d)) / 2;   // 나란히 섰을 때 몸이 안 겹치는 거리
    const free = (a) => alive() && !a.hold && KST_H() >= 6;
    const greet = (a, b) => {
      a.freeze(); b.freeze(); a.hold = b.hold = true;
      a.face(b.pos.x < a.pos.x); b.face(a.pos.x < b.pos.x);
      setAct(a.spr, 'happy'); setAct(b.spr, 'happy');
      chirp(a);
      setTimeout(() => { if (alive()) chirp(b); }, 450);
      a.timer = setTimeout(() => {
        if (!alive()) return;
        const go = !b.npc && Math.random() < 0.45;
        if (!go) { setAct(a.spr, 'idle'); setAct(b.spr, 'idle'); a.hold = b.hold = false; a.timer = setTimeout(a.next, 900); b.timer = setTimeout(b.next, 1500); return; }
        // 같이 걷기: 나란히 같은 시간에 도착
        const dir = Math.random() < 0.5 ? -1 : 1, base = Math.min(0.8, Math.max(0.2, (a.pos.x + b.pos.x) / 2 + dir * (0.15 + Math.random() * 0.15)));
        const half = Math.max(apart(a, b), (a.lw + b.lw) / 2) / 2;
        const td = Math.min(room.dmax - 0.03, Math.max(0, a.pos.d + (Math.random() - 0.5) * 0.3));
        const lead = a.pos.x < b.pos.x === (dir > 0) ? b : a, back = lead === a ? b : a;
        const ms = Math.round(Math.abs(base - (a.pos.x + b.pos.x) / 2) * 340 / 14 * 1000) + 600;
        lead.walkTo(base + dir * half, td, () => { lead.hold = false; lead.timer = setTimeout(lead.next, 1200); }, ms);
        back.walkTo(base - dir * half, Math.min(1, td + 0.05), () => { back.say('♪'); back.hold = false; back.timer = setTimeout(back.next, 1800); }, ms);
      }, 1700);
    };
    actors.forEach((a) => {
      a.npc = !a.friend;
      if (!a.friend) return;
      a.visit = () => {   // 다른 몬스터 옆으로 가서 인사
        const others = actors.filter((b) => b !== a && free(b));
        if (!others.length) { a.timer = setTimeout(a.next, 1500); return; }
        const b = others[Math.floor(Math.random() * others.length)];
        // 주민은 앞으로 비켜서서, 친구 몬스터는 나란히. 이름표도 안 겹치는 거리. 양옆이 다 차 있으면 그냥 다른 데로 가요
        const off = Math.max(apart(a, b), (a.lw + b.lw) / 2) + 0.01, d = Math.min(room.dmax, b.npc ? b.pos.d - 0.16 : b.pos.d);
        const side = [-1, 1].map((k) => b.pos.x + k * off).filter((x) => x >= 0.08 && x <= 0.92 && room.at(a, x, d, b) >= 0.85).sort((p, q) => Math.abs(p - a.pos.x) - Math.abs(q - a.pos.x));
        if (!side.length) { a.timer = setTimeout(a.next, 300); return; }
        a.walkTo(side[0], d, () => {
          if (free(b) && !b.walking && Math.abs(a.pos.x - b.pos.x) < off + 0.05) greet(a, b);
          else a.timer = setTimeout(a.next, 1000);
        });
      };
      if (!ny && town === 'plaza') a.fountain = () => {   // (새해에는 분수 앞에 숫자 타일이 있어서 쉬어요) 분수 앞에서 물 마시기
        const free = [0.36, 0.43, 0.5, 0.57, 0.64].filter((x) => room.at(a, x, 0.84, null) >= 0.95);   // 분수 앞이 붐비면 다음에
        if (!free.length) { a.timer = setTimeout(a.next, 300); return; }
        a.walkTo(free[Math.floor(Math.random() * free.length)], 0.84, () => {
          a.hold = true; a.face(false); setAct(a.spr, 'happy'); a.say('💧', 'emo', 1500);
          a.timer = setTimeout(() => { setAct(a.spr, 'idle'); a.say('…!', 'emo', 1000); a.timer = setTimeout(() => { a.hold = false; a.next(); }, 1100); }, 1500);
        });
      };
    });
    // 우연히 가까이 선 두 마리도 인사 (서로 30초에 한 번)
    const met = {};
    const iv = setInterval(() => {
      if (!alive()) { clearInterval(iv); return; }
      const idle = actors.filter((x) => free(x) && !x.walking && x.friend);
      for (let i = 0; i < idle.length; i++) for (let j = i + 1; j < idle.length; j++) {
        const a = idle[i], b = idle[j], k = actors.indexOf(a) + ':' + actors.indexOf(b);
        if (Math.abs(a.pos.x - b.pos.x) < apart(a, b) + 0.06 && Math.abs(a.pos.d - b.pos.d) < 0.2 && Date.now() - (met[k] || 0) > 30000) { met[k] = Date.now(); greet(a, b); return; }
      }
    }, 1500);
  }
  // 광장 자랑 게시판: 명예의 전당 띠 → 탭(도감·최고 등급·경험치) → 1·2·3위 시상대 → 친구 전체 순위표(양피지)
  const MINI_K = [0.62, 0.52, 0.48];   // 작은 몬스터 그림 배율 (1단은 그림이 작아서 키워요)
  function miniMon(m, stage, act) {
    const box = el('span', 'mpb__mon');
    const s = sprite(m, stage, 1, act || 'idle'); s.style.setProperty('--mk', MINI_K[stage - 1] || 0.5);
    box.appendChild(s); return box;
  }
  let boardRank = null;
  function plazaBoard(folk, avatar) {
    const card = el('div', 'mpboard');
    const head = el('div', 'mpboard__head'); head.appendChild(el('h2', '', '📜 광장 자랑 게시판')); card.appendChild(head);
    // 명예의 전당: 영웅·전설을 가졌거나 3단까지 키운 몬스터
    const fame = [];
    folk.forEach((f) => {
      Object.keys(f.mons || {}).forEach((id) => {
        const m = monOf(id); if (!m) return;
        const st = stageOf(m, f.mons[id]);
        if (m.g === 'l' || m.g === 'h' || st === 3) fame.push({ f, m, st, gi: gIdx(m.g) });
      });
    });
    fame.sort((a, b) => (b.gi - a.gi) || (b.st - a.st));
    const hall = el('div', 'mphall');
    hall.appendChild(el('b', 'mphall__t', '🏛 명예의 전당'));
    const track = el('div', 'mphall__track'), line = el('div', 'mphall__line');
    if (!fame.length) line.appendChild(el('span', 'mphall__none', '아직 비어 있어요 · 영웅·전설 몬스터나 3단 진화를 기다려요'));
    fame.slice(0, 12).forEach((x) => {
      const it = el('span', 'mphall__it');
      it.appendChild(miniMon(x.m, x.st));
      const g = gradeOf(x.m.g);
      it.appendChild(el('em', 'mgrade mg-' + g.id, x.st === 3 && x.m.g !== 'l' && x.m.g !== 'h' ? '3단' : g.name));
      it.appendChild(document.createTextNode(`${x.f.u.nickname || '친구'}의 ${nameOf(x.m, x.st)}`));
      line.appendChild(it);
    });
    track.appendChild(line);
    if (fame.length > 1) { const dup = line.cloneNode(true); dup.setAttribute('aria-hidden', 'true'); track.appendChild(dup); track.classList.add('mphall__track--run'); track.style.setProperty('--dur', Math.max(14, fame.length * 6) + 's'); }
    hall.appendChild(track); card.appendChild(hall);
    // 탭
    const CATS = [
      { id: 'xp', t: '⭐ 경험치', sort: (a, b) => b.xp - a.xp, mon: (f) => [f.m, f.stage], v: (f) => man(f.xp) + '점',
        bar: (f) => xpBar(f.m, f.xp) },
      { id: 'dex', t: '📖 도감', sort: (a, b) => (b.dex - a.dex) || (b.xp - a.xp), mon: (f) => [f.m, f.stage], v: (f) => `${f.dex} / ${MONS.length}마리`,
        bar: (f) => { const w = el('div', 'mxp'); const i = el('i'); i.style.width = Math.round(f.dex / MONS.length * 100) + '%'; w.appendChild(i); w.appendChild(el('em', '', f.dex >= MONS.length ? '도감 완성!' : `${MONS.length - f.dex}마리 남음`)); return w; } },
      { id: 'top', t: '👑 등급', sort: (a, b) => (b.top.gi - a.top.gi) || (b.top.stage - a.top.stage) || (b.top.xp - a.top.xp), mon: (f) => [f.top.m, f.top.stage],
        v: (f) => nameOf(f.top.m, f.top.stage), chip: (f) => gradeOf(f.top.m.g) },
      { id: 'pow', t: '⚔️ 전투력', only: (f) => f.pow, none: '아직 3단까지 키운 몬스터가 없어요. 3단이 되면 전투력이 생겨요!',
        sort: (a, b) => b.pow.p - a.pow.p, mon: (f) => [f.pow.m, 3], v: (f) => '⚔️ ' + nf(f.pow.p), chip: (f) => gradeOf(f.pow.m.g),
        bar: (f) => { const w = el('div', 'mxp mxp--pow'); w.appendChild(el('em', '', nameOf(f.pow.m, 3))); return w; } },
    ];
    // 몬스터 결투장 친구 결투 점수 (arena.js, 이번 시즌). 결투장이 열린 사람에게만
    const AR = window.AppArena, arRank = () => (AR && AR.rank && AR.rank()) || null, arOf = (f) => { const r = arRank(); return r && f.u && r.get(f.u.uid); };
    if (AR && AR.rank && window.ARENA_OPEN && window.ARENA_OPEN()) {
      CATS.push({ id: 'duel', t: '🏆 결투왕', only: arOf, none: '이번 주 친구 결투 기록이 아직 없어요. 결투장에서 친구에게 도전해 보세요!',
        sort: (a, b) => arOf(b).r - arOf(a).r, mon: (f) => [f.m, f.stage], v: (f) => `${nf(arOf(f).r)}점`,
        bar: (f) => { const r = arOf(f), w = el('div', 'mxp mxp--pow'); w.appendChild(el('em', '', `${r.w}승 ${r.l}패`)); return w; } });
      if (boardRank) window.removeEventListener('arena:rank', boardRank);   // 예전 게시판 것은 떼요
      boardRank = () => { if (cat.id === 'duel' && card.isConnected) draw(); };
      window.addEventListener('arena:rank', boardRank);
    }
    let cat = CATS[0];
    const tabs = el('div', 'mpboard__tabs'), body = el('div', 'mpboard__body');
    CATS.forEach((c) => {
      const b = el('button', 'mpboard__tab', c.t); b.type = 'button';
      b.addEventListener('click', () => { cat = c; draw(); sfx('click'); });
      c.btn = b; tabs.appendChild(b);
    });
    card.appendChild(tabs); card.appendChild(body);
    const av = (u, cls) => { const w = el('span', 'mpb__av ' + (cls || '')); if (avatar) { try { w.appendChild(avatar(u)); } catch (e) { /* 사진 없어도 돼요 */ } } return w; };
    function draw() {
      CATS.forEach((c) => c.btn.classList.toggle('on', c === cat));
      body.replaceChildren();
      const list = folk.filter((f) => f.top && (!cat.only || cat.only(f))).slice().sort(cat.sort);
      if (!list.length) { body.appendChild(el('p', 'mpboard__none', (folk.length && cat.none) || '아직 광장에 나온 몬스터가 없어요')); return; }
      // 시상대 (2 · 1 · 3 순서)
      const pod = el('div', 'mppod');
      [1, 0, 2].forEach((i) => {
        const f = list[i], col = el('div', 'mppod__col mppod__col--' + (i + 1));
        if (f) {
          if (i === 0) col.appendChild(el('span', 'mppod__crown', '👑'));
          const [m, st] = cat.mon(f);
          col.appendChild(miniMon(m, st, i === 0 ? 'happy' : 'idle'));
          col.appendChild(av(f.u, 'mpb__av--pod'));
          col.appendChild(el('b', 'mppod__name' + (f.me ? ' mppod__name--me' : ''), f.u.nickname || '친구'));
          const v = el('small', 'mppod__v');
          if (cat.chip) { const g = cat.chip(f); v.appendChild(el('em', 'mgrade mg-' + g.id, g.name)); }
          v.appendChild(document.createTextNode(cat.v(f))); col.appendChild(v);
        }
        col.appendChild(el('i', 'mppod__step', String(i + 1)));
        pod.appendChild(col);
      });
      body.appendChild(pod);
      // 친구 전체 순위표 (양피지)
      const paper = el('div', 'mppaper');
      list.forEach((f, i) => {
        const row = el('div', 'mprow' + (f.me ? ' mprow--me' : ''));
        row.appendChild(el('i', 'mprow__n', String(i + 1)));
        row.appendChild(av(f.u));
        const t = el('div', 'mprow__t');
        const top = el('div', 'mprow__top'); top.appendChild(el('b', '', (f.u.nickname || '친구') + (f.me ? ' (나)' : '')));
        const v = el('small', ''); if (cat.chip) { const g = cat.chip(f); v.appendChild(el('em', 'mgrade mg-' + g.id, g.name)); } v.appendChild(document.createTextNode(cat.v(f)));
        top.appendChild(v); t.appendChild(top);
        if (cat.bar) t.appendChild(cat.bar(f));
        row.appendChild(t);
        const [m, st] = cat.mon(f); row.appendChild(miniMon(m, st));
        paper.appendChild(row);
      });
      body.appendChild(paper);
    }
    draw();
    return card;
  }

  // ============ 쉽게 알기 (12/18): 여정 카드 · 미션 보상 · 판 끝 경험치 줄 · 한 장 안내도 ============
  // 친구들이 "2048 하면 몬스터가 자란다"를 잘 몰라서, 그 한 줄을 여러 곳에서 보여 줘요.
  // 미션 보상 받은 표시는 owned 'mng:<미션 id>' (gold.js monTx 의 m(n[a-z]?) 로 저장돼요). 끝났는지는 몬스터 기록에서 바로 계산해요
  // 보상 골드는 MISSIONS 의 gold 한 곳만 바꾸면 돼요
  const MNG_RE = /^mng:([a-z0-9]{1,8})$/, MAC_RE = /^mac:(\d{1,2})$/;
  const anyStage = (st, s) => Object.keys(st.mons).some((id) => stageOf(monOf(id), st.mons[id]) >= s);
  const arenaBest = (owned) => (owned || []).reduce((n, x) => { const r = MAC_RE.exec(String(x)); return r ? Math.max(n, +r[1]) : n; }, 0);
  const arenaOn = () => { try { return typeof window.ARENA_OPEN === 'function' && window.ARENA_OPEN(); } catch (e) { return false; } };
  const MISSIONS = [
    { id: 'egg', name: '첫 알 깨기', gold: 500, ok: (st) => Object.keys(st.mons).length > 0 },
    { id: 'xp', name: '2048 한 판으로 경험치 받기', gold: 500, ok: (st) => Object.values(st.mons).some((x) => x > 0) },
    { id: 'p2', name: '파티에 2마리 넣기', gold: 500, ok: (st) => st.party.length >= 2 },
    { id: 'ar1', name: '결투장 챔피언 1명 이기기', gold: 1000, arena: true, ok: (st, o) => arenaBest(o) >= 1 },
    { id: 'ev2', name: '2단으로 진화시키기', gold: 1500, ok: (st) => anyStage(st, 2) },
    { id: 'care', name: '키우미집에 한 마리 맡기기', gold: 500, ok: (st) => Object.keys(st.care).length > 0 },
    { id: 'p4', name: '파티 4마리 꽉 채우기', gold: 1000, ok: (st) => st.party.length >= 4 },
    { id: 'ev3', name: '3단으로 진화시키기', gold: 3000, ok: (st) => anyStage(st, 3) }
  ];
  const missionsNow = () => MISSIONS.filter((x) => !x.arena || arenaOn());
  // owned → [{ ms, done, got }]
  function missionState(owned) {
    const st = parse(owned), got = new Set();
    (owned || []).forEach((x) => { const r = MNG_RE.exec(String(x)); if (r) got.add(r[1]); });
    return missionsNow().map((ms) => ({ ms, done: !!ms.ok(st, owned), got: got.has(ms.id) }));
  }
  async function missionClaim(ms) {
    await G().monTx((cur) => {
      if (cur.owned.includes('mng:' + ms.id)) throw monErr('이미 받은 보상이에요.');
      if (!ms.ok(parse(cur.owned), cur.owned)) throw monErr('아직 끝나지 않은 미션이에요.');
      cur.gold = (cur.gold || 0) + ms.gold; cur.owned.push('mng:' + ms.id);
      return cur;
    });
  }
  const goGame = (b) => { b.dataset.go = 'game'; b.addEventListener('click', () => { try { window.Game2048.setMode('normal'); } catch (e) { /* 무시 */ } }); };   // 클릭은 app.js 의 data-go 가 받아요
  const scrollTo = (b, sel) => b.addEventListener('click', () => { const t = document.querySelector(sel); if (!t) return; t.scrollIntoView({ behavior: 'smooth', block: 'center' }); t.classList.remove('mj-flash'); void t.offsetWidth; t.classList.add('mj-flash'); });
  // 지금 할 일 하나: { text, hint, btn(버튼 만들기) }
  function nextStep(st, ms) {
    const m = st.comp && monOf(st.comp), xp = m ? st.mons[m.id] : 0, s = m ? stageOf(m, xp) : 1, g = m ? gradeOf(m.g) : null;
    const nMons = Object.keys(st.mons).length, gold = G() ? G().gold : 0;
    const left = (to) => (m && s < to ? `${nameOf(m, s)} ${to}단까지 ${man(g.evo[to - 2] - xp)} 남았어요` : '');
    const morePart = (need) => (nMons >= need
      ? { hint: '파티 빈 칸(+)을 눌러 몬스터를 넣어요. 파티 몬스터는 판 경험치의 30%를 같이 받아요', btn: (b) => { b.textContent = '👆 파티 칸으로'; scrollTo(b, '#monComp'); } }
      : { hint: `알을 하나 더 깨요 (${nf(PRICE)}골드${gold >= PRICE ? ' · 지금 깰 수 있어요' : ''}). 미션 보상 골드로 깰 수 있어요`, btn: (b) => { b.textContent = '👇 알 깨러 가기'; scrollTo(b, '.mgacha'); } });
    switch (ms.id) {
      case 'egg': return { hint: '처음 알은 무료예요. 어떤 몬스터가 나올까요?', btn: (b) => { b.textContent = '🥚 첫 알 무료로 깨기'; b.addEventListener('click', () => doPull()); } };
      case 'xp': return { hint: '2048을 아무 모드로나 한 판 하면, 그 판 점수만큼 👑 대표 몬스터가 자라요', btn: (b) => { b.textContent = '🎮 2048 하러 가기'; goGame(b); } };
      case 'p2': return morePart(2);
      case 'p4': return morePart(4);
      case 'ar1': return { hint: '2048 퍼즐을 풀면 내 몬스터가 공격해요. 1단 몬스터도 나갈 수 있어요', btn: (b) => { b.textContent = '⚔️ 결투장 가기'; b.dataset.go = 'arena'; } };
      case 'ev2': return { hint: (left(2) || '2048을 하면 경험치가 쌓여요') + ` · 급하면 작은 영약(${nf(ELIXIR1)}골드)으로 바로`, btn: (b) => { b.textContent = '🎮 2048 하러 가기'; goGame(b); } };
      case 'care': return { hint: `2048을 안 하는 동안에도 시간마다 경험치 ${man(CARE.perH)} (최대 ${CARE.max}시간). 맡긴 몬스터는 잠시 파티에서 빠져요`, btn: (b) => { b.textContent = '👇 키우미집으로'; scrollTo(b, '#monCare'); } };
      case 'ev3': return { hint: (left(3) || '2단 몬스터를 더 키워요') + ` · 성장의 영약(${nf(ELIXIR)}골드)이면 2단→3단 바로`, btn: (b) => { b.textContent = '🎮 2048 하러 가기'; goGame(b); } };
    }
    return null;
  }
  let claimBusy = false;
  function drawJourney(st) {
    const box = $('monJourney'); if (!box) return;
    box.textContent = '';
    const owned = G() ? G().ownedList() : [], list = missionState(owned);
    const head = el('div', 'mj__head'); head.appendChild(el('b', '', '내 몬스터 여정'));
    const help = el('button', 'mj__help', '❔ 한눈에 보기'); help.type = 'button'; help.addEventListener('click', openGuide); head.appendChild(help);
    box.appendChild(head);
    // 길: 알 깨기 → 키우기 → 진화 → 결투장
    const fin = (id) => { const x = list.find((y) => y.ms.id === id); return !x || x.done; };
    const road = [['🥚', '알 깨기', fin('egg')], ['🎮', '키우기', fin('xp')], ['✨', '진화', fin('ev2')]];
    if (arenaOn()) road.push(['⚔️', '결투장', fin('ar1')]);
    const rd = el('div', 'mj__road'); let nowSet = false;
    road.forEach(([ic, nm, ok]) => {
      const s = el('div', 'mj__st' + (ok ? ' mj__st--ok' : !nowSet ? ' mj__st--now' : ''));
      if (!ok) nowSet = true;
      s.appendChild(el('i', '', ok ? '✔' : ic)); s.appendChild(el('span', '', nm)); rd.appendChild(s);
    });
    box.appendChild(rd);
    // 받을 보상
    list.filter((x) => x.done && !x.got).forEach((x) => {
      const b = el('button', 'mj__claim'); b.type = 'button';
      b.appendChild(el('span', '', '🎁 ' + x.ms.name)); b.appendChild(el('b', '', `+${nf(x.ms.gold)}골드 받기`));
      b.addEventListener('click', async () => {
        if (claimBusy) return; claimBusy = true; b.disabled = true;
        try { await missionClaim(x.ms); sfx('coin'); toast(`🎁 미션 보상 ${nf(x.ms.gold)}골드를 받았어요!`); } catch (e) { toast(e && e.user ? e.message : '받지 못했어요. 잠시 뒤에 다시 해 주세요.'); }
        claimBusy = false; draw();
      });
      box.appendChild(b);
    });
    // 지금 할 일
    const cur = list.find((x) => !x.done);
    const nx = el('div', 'mj__next');
    const m = st.comp && monOf(st.comp);
    if (m) nx.appendChild(sprite(m, stageOf(m, st.mons[m.id]), 0.6, 'idle'));
    else { const e = el('i', 'mj__egg'); e.style.backgroundImage = `url(${eggSrc('n')})`; nx.appendChild(e); }
    const t = el('div', 'mj__t');
    if (cur) {
      const ns = nextStep(st, cur.ms);
      t.appendChild(el('small', '', `지금 할 일 · 보상 ${nf(cur.ms.gold)}골드`)); t.appendChild(el('b', '', cur.ms.name)); if (ns) t.appendChild(el('p', '', ns.hint));
      nx.appendChild(t); box.appendChild(nx);
      if (ns) { const b = el('button', 'btn btn--wide mj__go'); b.type = 'button'; ns.btn(b); box.appendChild(b); }
    } else {
      t.appendChild(el('b', '', '🎉 여정 미션을 모두 끝냈어요!')); t.appendChild(el('p', '', '3단 몬스터는 경험치 1만 점마다 전투력 +1. 결투장에서 친구와 겨뤄 봐요'));
      nx.appendChild(t); box.appendChild(nx);
    }
    // 미션 목록 (받은 건 한 줄로)
    const ul = el('ul', 'mj__list'), gotN = list.filter((x) => x.got).length;
    if (gotN) ul.appendChild(el('li', 'mj__li mj__li--got', `✔ 보상 받은 미션 ${gotN}개`));
    const todo = list.filter((x) => !x.got && !x.done && x !== cur), SHOW = 3;   // 지금 할 일은 위 상자에 있으니 빼요
    if (todo.length) ul.appendChild(el('li', 'mj__li mj__li--h', '다음 미션'));
    todo.slice(0, SHOW).forEach((x) => {
      const li = el('li', 'mj__li');
      li.appendChild(el('span', '', x.ms.name)); li.appendChild(el('b', '', `+${nf(x.ms.gold)}`)); ul.appendChild(li);
    });
    if (todo.length > SHOW) ul.appendChild(el('li', 'mj__li mj__li--more', `그 밖에 ${todo.length - SHOW}개 더 · 남은 미션 보상 모두 ${nf(list.filter((x) => !x.got).reduce((a, x) => a + x.ms.gold, 0))}골드`));
    if (ul.childElementCount) box.appendChild(ul);
  }

  // 판이 끝난 창(게임 오버·듀얼·피라미드)에 "이 판으로 몬스터가 이만큼 자랐어요" 줄
  const LINE_KINDS = { normal: 'modal', challenge: 'modal', duel: 'modal', tourney: 'modal', pyramid: 'pyrModal' };
  let lineAt = 0;
  function xpLine(n, kind) {
    const mdId = LINE_KINDS[kind], md = mdId && $(mdId), box = md && $(mdId === 'modal' ? 'modalMonXp' : 'pyrMMonXp');
    if (!box || !md.classList.contains('show')) return;
    box.textContent = ''; box.hidden = false; lineAt = Date.now();
    const st = mine(), m = st.comp && monOf(st.comp), canGo = kind === 'normal' || kind === 'challenge';
    const t = el('div', 'mxl__t');
    if (!m) {
      const e = el('i', 'mj__egg'); e.style.backgroundImage = `url(${eggSrc('n')})`; box.appendChild(e);
      t.appendChild(el('b', '', '몬스터가 있었다면 +' + man(n) + ' 자랐어요!'));
      t.appendChild(el('small', '', st.pulls === 0 ? '첫 알은 무료예요. 판 점수만큼 몬스터가 자라요' : '알을 깨면 판 점수만큼 몬스터가 자라요'));
    } else {
      const g = gradeOf(m.g), x0 = st.mons[m.id], x1 = x0 + n, s0 = stageOf(m, x0), s1 = stageOf(m, x1);
      box.appendChild(sprite(m, s0, 0.7, s1 > s0 ? 'happy' : 'idle'));   // 판 끝 창에 이미 보여 준 줄은 토스트로 또 안 띄워요(flushXp)
      const top = el('b', ''); top.appendChild(document.createTextNode(nameOf(m, s0) + ' 경험치 ')); top.appendChild(el('em', '', '+' + man(n))); t.appendChild(top);
      if (s1 < 3) {
        const lo = s1 === 1 ? 0 : g.evo[0], hi = g.evo[s1 - 1], bar = el('div', 'mxl__bar'), fill = el('i');
        fill.style.width = Math.max(2, Math.min(100, Math.round((x1 - lo) / (hi - lo) * 100))) + '%'; bar.appendChild(fill); t.appendChild(bar);
        t.appendChild(el('small', '', (s1 > s0 ? `✨ ${s1}단 진화! · ` : '') + `${s1 + 1}단까지 ${man(hi - x1)} 남음`));
      } else t.appendChild(el('small', '', (s1 > s0 ? '✨ 3단 진화! · ' : '') + `⚔️ 전투력 ${nf(powerOf(m, x1))}`));
      const mates = st.party.filter((id) => id !== m.id).length;
      if (mates > 0) t.appendChild(el('small', 'mxl__mates', `파티 ${mates}마리도 +${man(Math.floor(n * SHARE))}씩`));
    }
    box.appendChild(t);
    if (canGo) { const b = el('button', 'btn btn--sub mxl__go', m ? '🥚 몬스터 보러 가기' : '🥚 첫 알 받으러 가기'); b.type = 'button'; b.dataset.go = 'mon'; box.appendChild(b); }
  }

  // 한 장 안내도: 몬스터 화면 '❔ 한눈에 보기'·광장 버튼, 몬스터 화면에 처음 들어오면 한 번 저절로 (game2048.monGuide)
  const GUIDE_KEY = 'game2048.monGuide';
  function openGuide() {
    if (document.querySelector('.mguide')) return;
    const ov = el('div', 'mguide'), bx = el('div', 'mguide__box');
    bx.appendChild(el('h2', '', '몬스터, 이것만 알면 돼요'));
    const node = (cls, title, sub) => { const d = el('div', 'mguide__nd' + (cls ? ' mguide__nd--' + cls : '')); d.appendChild(el('b', '', title)); d.appendChild(el('small', '', sub)); return d; };
    const arrow = (txt) => el('div', 'mguide__ar', '▼' + (txt ? ' ' + txt : ''));
    bx.appendChild(node('gold', '🪙 골드', '2048·미션·듀얼로 모아요 · 몬스터 여정 미션 보상도 있어요'));
    bx.appendChild(arrow(`알 하나 ${nf(PRICE)}골드 (첫 알 무료)`));
    bx.appendChild(node('', '🥚 알 깨기', `5등급 · ${PITY}번 안에 영웅 이상 확정 · 처음 나온 몬스터가 👑 대표`));
    bx.appendChild(arrow(''));
    const row = el('div', 'mguide__row');
    row.appendChild(node('blue', '🎮 2048 한 판', '판 점수 = 경험치 (모든 모드)'));
    row.appendChild(node('blue', '🏡 키우미집', `안 해도 시간마다 ${man(CARE.perH)}`));
    bx.appendChild(row);
    bx.appendChild(arrow(`👑 대표 100% · 파티 ${Math.round(SHARE * 100)}%`));
    bx.appendChild(node('', '✨ 진화 1단 → 2단 → 3단', '급하면 영약(골드)으로 바로 진화'));
    if (arenaOn()) {
      bx.appendChild(arrow(''));
      bx.appendChild(node('red', '⚔️ 결투장', '2048 퍼즐을 풀면 내 몬스터가 공격 · 이기면 골드 + 파티 모두 경험치'));
    }
    bx.appendChild(el('p', 'mguide__opt', '몰라도 되는 것: 타입 상성 · 특성 · 기술 고르기 · 폭주 · 조각 · 방 배경 — 결투장에서 막힐 때 단델 설명을 보면 돼요'));
    const ok = el('button', 'btn btn--wide', '알겠어요'); ok.type = 'button'; bx.appendChild(ok);
    ov.appendChild(bx); document.body.appendChild(ov);
    const close = () => ov.remove();
    ok.addEventListener('click', close); ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
    try { localStorage.setItem(GUIDE_KEY, '1'); } catch (e) { /* 무시 */ }
  }
  const guideSeen = () => { try { return localStorage.getItem(GUIDE_KEY) === '1'; } catch (e) { return true; } };

  // 홈 '몬스터 광장' 버튼 아래 줄 + 갈 곳 (app.js refreshHome). 몬스터가 없거나 받을 보상이 있으면 몬스터 화면으로 바로
  function homeLine(noTrade) {   // noTrade: 광장에서는 교환소 버튼이 따로 알려 줘요
    if (!G()) return null;
    const owned = G().ownedList(), st = parse(owned), m = st.comp && monOf(st.comp);
    const pz = window.AppArena && window.AppArena.prize ? window.AppArena.prize() : null;   // 받을 기한이 있어서 맨 먼저
    if (pz) return { text: pz.place ? `🏆 결투 시즌 ${pz.place}등 보상 받기` : '🎁 결투 시즌 참가 보상 받기', go: 'mon', hot: true };
    if (tickets(owned).length) return { text: '🐉 전설 몬스터 선택권 쓰기', go: 'mon', hot: true };
    const tk = Object.values(G().eggTkOf(owned)).reduce((a, n) => a + n, 0);
    if (tk) return { text: `🎟️ 몬스터 뽑기권 ${tk}장 쓰기`, go: 'mon', hot: true };
    if (!m) return { text: '🥚 첫 알 무료로 받기', go: 'mon', hot: true };
    const back = !noTrade && window.AppDispatch ? window.AppDispatch.back() : 0;
    if (back) return { text: '🎒 파견 간 몬스터가 돌아왔어요!', go: 'dispatch', hot: true };
    const tb = !noTrade && window.AppTrade && window.AppTrade.badge();
    if (tb && tb.hot) return { text: tb.text, go: 'trade', hot: true };
    const claim = missionState(owned).filter((x) => x.done && !x.got);
    if (claim.length) return { text: `🎁 몬스터 미션 보상 ${nf(claim.reduce((a, x) => a + x.ms.gold, 0))}골드 받기`, go: 'mon', hot: true };
    const xp = st.mons[m.id], s = stageOf(m, xp), g = gradeOf(m.g);
    if (s < 3) { const lo = s === 1 ? 0 : g.evo[0], hi = g.evo[s - 1]; return { text: `${nameOf(m, s)} ${s + 1}단까지 ${Math.floor((xp - lo) / (hi - lo) * 100)}%`, go: 'plaza' }; }
    return { text: `${nameOf(m, s)} · ⚔️ 전투력 ${nf(powerOf(m, xp))}`, go: 'plaza' };
  }

  window.AppMonster = {
    GRADES, MONS, WILD, giftMon, typeChip, PRICE, PITY, ROOMS, roomsOf, parse, stageOf, nameOf, monOf, gradeOf, gradeBar, gradeTag, sprite, artSrc, liveSrc, sizeTo, monScene, actImg, powerOf,   // powerOf: 결투장(arena.js)이 3단 전투력을 볼 때
    plazaTown(id) { if (reTown) reTown(id); },   // 동네 바꾸기 ('market' 등, 비우면 지금 동네를 다시 그려요)
    plaza,      // 몬스터 광장(app.js refreshPlaza): plaza(친구 문서들, 내 uid, 방 열기, 사진 만들기) → 화면
    roomCard,   // 친구 방(app.js refreshRoom): roomCard(친구 문서, 내 방인지, 알뽑기로 가기) → 카드
    // owned → 함께하는 몬스터 { m, stage, xp } 또는 null
    compOf(owned) { const st = parse(owned), m = st.comp && monOf(st.comp); return m ? { m, stage: stageOf(m, st.mons[m.id]), xp: st.mons[m.id] } : null; },
    openParty(opts) { openSlot(-1, opts); },   // 결투장에서 파티 바꾸기 창 (12/19): opts { vs: [타입], vsName, onClose }
    // owned → 결투 파티 [{ m, stage, xp, lead }] (1번부터, 최대 4). lead = 대표
    partyOf(owned) { const st = parse(owned); return st.party.map((id) => { const m = monOf(id); return { m, stage: stageOf(m, st.mons[id]), xp: st.mons[id], lead: id === st.comp }; }); },
    PARTY, TRAITS, XP_CAP, SHARE, TRAIN,   // 결투장 경험치 보드(arena.js xpBoard)가 계산할 때
    typeOfM, typeIc, typeInfo, monErr,   // 파견(dispatch.js)이 같이 써요
    repack: (owned, st) => [...owned.filter((x) => !isMon(x)), ...pack(st)],   // parse 한 st 를 고친 뒤 owned 로 되돌리기 (파견 표시는 그대로)
    // 진화 연출 예약하고 보여 주기: [{ id, from, to }]
    evolve(list) { if (list.length) lsSet(EVO_KEY, [...(lsGet(EVO_KEY) || []), ...list.map((x) => Object.assign({ uid: uidNow() }, x))]); showEvo(); },
    XFER, spareXp, xferGet, moveXp,   // 경험치 옮기기 창(monster-xp.js)
    guide: openGuide,   // 한 장 안내도 (광장 버튼)
    homeLine,   // 홈 광장 버튼 아래 줄 (app.js refreshHome)
    _debug: { setComp, partySet, partyDel, doPull, prizeTx, ticketTx, eggTkTx, fragFuse, careLeave, careTake, careOpen, careXp, elixir, roll, pull, resetAll, roomBuy, roomUse, flushXp, showEvo, XP_CAP, simulate(n) { const c = {}; let p = 0; for (let i = 0; i < n; i++) { const r = roll(p); c[r.g.id] = (c[r.g.id] || 0) + 1; p = HIGH.includes(r.g.id) ? 0 : p + 1; } return c; } }
  };
  bind();
})();
