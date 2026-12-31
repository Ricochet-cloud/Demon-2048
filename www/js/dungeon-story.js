// 몬스터 탐험대 스토리 — 대사(TEXT)와 대사 화면(play), 본 장면 기록. 부르는 곳은 js/dungeon.js
// - 배경: 같은 힘을 먹을 때마다 두 배로 커지는 '텅 빈 소년'(absorber)의 심장을 네 토막(코어 256)으로 갈라 안개 섬 미궁 넷에 봉인했다. 지금 그 봉인이 풀리고 있다
// - 한 장면 = 줄 목록. 줄: [누구, 글, 표정] 또는 { w: 누구, t: 글, f: [누구, 표정](설명 줄에 얼굴만), n: 타일, m: [몬스터, 단계](lit 이면 밝게), nm: 다른 이름, ask: [[고르기, 이어질 줄들]…], bg: 배경, out: 상대 몬스터 퇴장, down: 개구리 쓰러짐 }. 누구: s 사자 · m 원숭이 · f 개구리 · '' 설명 · p 쪽지 · b 5층 주인 · c 텅 빈 소년
// - 본 장면은 기기에 바로 적고(game2048.dunstory.<uid>), 탐험을 마칠 때 owned 'mni:<오프닝>:<1장>:<2장>:<3장>:<4장>' 에도 적어서 다른 기기와 이어져요
(() => {
  'use strict';
  const DIR = './images/monsters/dungeon/', BG = { war: DIR + 'scene-war.webp', camp: DIR + 'scene-camp.webp', graves: DIR + 'scene-graves.webp', gate: DIR + 'scene-gate.webp', sea: DIR + 'scene-moon.webp', ruin: DIR + 'scene-moon.webp', mushroom: DIR + 'scene-camp.webp', lava: DIR + 'scene-lava.webp', moon: DIR + 'scene-moon.webp', rainbow: DIR + 'scene-space.webp', black: '',
    sky: DIR + 'scene-high.webp', high: DIR + 'scene-high.webp', cliff: DIR + 'scene-cliff.webp', nest: DIR + 'scene-nest.webp', fall: DIR + 'scene-fall.webp',   // 2부
    fortress: DIR + 'scene-greysky.webp', greysky: DIR + 'scene-greysky.webp', chained: DIR + 'scene-chained.webp', free: DIR + 'scene-high.webp#g', stone: DIR + 'scene-stone.webp', peak: DIR + 'scene-throne.webp', summit: DIR + 'scene-summit.webp', awaken: DIR + 'scene-awaken.webp', home: DIR + 'scene-home.webp' };   // '#g' = 색을 뺀 채로 보여 줘요
  const DRAGON = ['nest', 'chained', 'stone', 'awaken'];   // 그림 속에 이미 용이 있는 배경: 무대에 용을 또 세우지 않아요
  const WHO = { s: ['sunlion', '해바라기 사자'], m: ['firemonkey', '불꽃 원숭이'], f: ['droplet', '물장구 개구리'], p: ['', '1차 탐험대의 기록'], b: ['', '???'], c: ['absorber', '텅 빈 소년', 1] };
  const FACE = { s: 'lion', m: 'monkey', f: 'frog' };   // 얼굴 그림 face-<이름>.webp 표정 4칸. 사자 0 침착 1 호통 2 놀람 3 슬픔 · 원숭이 0 비웃음 1 화남 2 놀람 3 씁쓸 · 개구리 0 멍함 1 겁먹음 2 결심 3 미소(가슴 빛)
  // 2부 얼굴: 소년 0 멍함 1 놀람 2 화남 3 미소 · 길드장 0 침착 1 놀람 2 비웃음 3 눈빛 · 하이에나 0 씩 웃음 1 폭소 2 식은땀 3 정색 · 형 0 지친 웃음 1 외침 2 아픔 3 흐뭇 · 용 0 눈 감음 1 노려봄 2 빛 꺼짐 3 포효. 오른쪽에 뜨는 상대는 왼쪽을 보게 구웠어요
  const FACE2 = { c: 'boy', 하이에나: 'hyena', 길드장: 'guild', '원숭이의 형': 'brother', '일곱 빛깔 용': 'dragon' }, faceOf = (w, nm, two) => FACE[w] || (two && (two === 7 && /^길드장/.test(nm) ? 'king' : FACE2[w === 'b' ? nm : w])) || '';   // 7장의 길드장은 완전각성한 얼굴 (0 침착 1 포효 2 경악 3 지침)
  const TEXT = {
    open: [
      { t: '백 년 전, 가슴에 구멍이 뚫린 소년이 있었다.', bg: 'black', m: ['absorber', 1] },
      { t: '소년은 배가 고팠다. 그래서 눈에 보이는 것을 전부 삼켰다.', bg: 'black', m: ['absorber', 2] },
      { t: '같은 힘을 삼킬 때마다, 두 배로 커졌다.', bg: 'war', n: 'grow' },
      { t: '사람들은 이름 대신 이렇게 불렀다. 만물을 삼킨 자.', bg: 'war', m: ['absorber', 3], n: [1024] },
      { t: '2048에 닿는 순간 세계가 먹힌다. 토벌군은 1024에서 놈의 심장을 네 토막으로 갈랐다.', bg: 'war', n: [256, 256, 256, 256] },
      { t: '심장 조각의 이름은 코어. 안개 섬의 미궁 넷에 하나씩 봉인했다.', bg: 'ruin', n: [256, 256, 256, 256], out: 1 },
      { t: '그리고 사흘 전, 안개가 다시 움직였다.', bg: 'sea' },
      ['s', '1차 탐험대 열두 명이 연락이 끊겼다. 우리가 2차다.'],
      ['m', '보수는 선불, 섬에서 죽어도 환불 없음. 길드다운 계약서네.'],
      ['f', '…들려. 아래에서 부르고 있어.'],
      ['m', '쟤 원래 저래?'],
      ['s', '섬에서 혼자 살아 나온 녀석이다. 흘려듣지 마라.'],
      { t: '안개를 마시면 이성을 잃는다. 각인을 가진 셋만 빼고.' },
      { t: '미궁은 한 번에 하나만 들여보낸다. 나머지 둘은 각인이 비추는 그림자로 곁을 따른다. 싸울 수는 없다.' },
      ['s', '누가 먼저 갈지 정해. 버섯 숲부터 뚫는다.', 1],
    ],
    mushroom: {
      no: 1, name: '포자 경보', host: ['jewelqueen', 'r'],   // host: 이 장을 끝낼 때까지 5층 주인은 늘 이 몬스터 [id, 세기, 1 = 동료로는 안 옴] (끝내면 랜덤)
      intro: [
        ['s', '입구 표식이 전부 안쪽을 가리킨다. 나온 흔적은 없다.'],
        ['f', '길이 바뀌었어. 방금. 우리가 들어와서.', 1],
        ['m', '야생 놈들 눈이 맛이 갔는데. 말로는 안 통하겠지?'],
        ['s', '침식이다. 쓰러뜨리면 풀린다. 죽이지는 마라.'],
        { t: '1차 탐험대는 층마다 기록을 남겼다. 찾아라.' },
      ],
      notes: [
        [['p', '1일째. 포자 농도 정상. 대원 열둘, 이상 없음. 지도를 그렸는데 돌아보니 길이 달랐다.'], ['m', '첫날부터 글렀네.']],
        [['p', '2일째. 정찰병이 야생에게 손을 뻗었다. 물리지는 않았다. 대신 정찰병이 우리를 못 알아봤다.'], ['s', '각인 없이 들어왔군. 길드가 말해 주지 않은 거다.', 3]],
        [['p', '2일째 밤. 대원 열하나. 통신병이 잠을 안 자고 같은 숫자를 적는다. 2, 4, 8, 16, 32…'], ['f', '…나도 알아, 그 숫자. 끝까지 세면 안 돼.', 1]],
        [['p', '3일째. 남은 대원 넷. 길드에 철수를 요청했다. 답신은 한 줄. "코어를 확보할 때까지 철수는 없다."'], ['m', '잠깐. 길드는 코어가 깨어난 걸 알고 있었다는 거잖아.', 1], ['s', '…내려가서 확인한다.']],
      ],
      scout: [
        { t: '돌무더기 뒤에 녹색 두건이 웅크리고 있다. 1차 탐험대의 표식이다.' },
        { w: 'b', nm: '1차 탐험대원', t: '…사람 말을 하네. 오랜만이다.' },
        ['s', '걸을 수 있나. 나머지는.'],
        { w: 'b', nm: '1차 탐험대원', t: '3층은 조심해. 정찰병이 아직 거기 서 있어. 우리를 못 알아봐.' },
        ['m', '못 알아보면 알아보게 해 줘야지.', 1],
      ],
      mid: [
        { t: '계단 앞에 이끼 덮인 기사가 서 있다. 가슴에 1차 탐험대의 표식이 남아 있다.', m: ['mossknight', 3] },
        ['f', '숨은 쉬어. 그런데 대답이 없어.', 1],
        { w: 'b', nm: '정찰병', t: '…통행… 금지. …명령….' },
        ['s', '포자가 머리까지 찼다. 눕혀서 깨운다.', 1],
      ],
      midwin: [
        { w: 'b', nm: '정찰병', t: '…여기가 어디지. 내가, 뭘 막고 있었지?', m: ['mossknight', 3], lit: 1 },
        ['s', '근무는 끝났다. 위로 올라가라.'],
        { w: 'b', nm: '정찰병', t: '아래에 여왕이 있다. 알을 품듯이 검은 돌을 품고 있어. …조심해라.' },
      ],
      boss: [
        ['f', '여기야. 목소리가 이 층에서 나.', 1],
        { t: '야영지였다. 천막 열두 개. 전부 안쪽에서 찢겨 있다.', bg: 'camp' },
        ['m', '밖에서 습격당한 게 아니네.', 2],
        { t: '숲의 벌레 소리가 한꺼번에 끊겼다. 잔해 위에서 날개가 펴진다.', m: ['jewelqueen', 3] },
        { w: 'b', t: '…부족해. …하나만 더. 하나만 더 삼키면.' },
        ['s', '주인이다. 코어를 삼켰어. 물러서지 마라.', 1],
      ],
      clear: [
        { t: '숙주가 쓰러지자 검은 조각이 떨어졌다. 표면에 숫자가 떠오른다.', n: [256], bg: 'camp' },
        ['m', '이게 코어? 생각보다 작네. 비싸게 팔리겠는데.'],
        ['f', '만지지 마. …그거, 나를 알아.', 1],
        { t: '찢어진 천막 안에 마지막 쪽지가 있었다.' },
        ['p', '꼬리에 불이 붙은 녀석이 오거든 전해라. 네 형은 살아 있다. 용암 동굴로 내려갔다. 길드는 믿지 마라.'],
        ['m', '…….', 3],
        ['s', '형이 있었나.', 2],
        ['m', '다음은 용암 동굴이다. 내가 앞장선다.', 1],
        { t: '1장 「포자 경보」 끝. 코어 1 / 4', n: [256] },
      ],
    },
    lava: {
      no: 2, name: '식지 않는 전장', host: ['firemonkey', 'r', 1],
      intro: [
        ['m', '덥다. 딱 고향 냄새네.'],
        ['s', '여기 출신이었나.'],
        ['m', '광산 마을이 있었어. 다 떠나고 형이랑 나만 남았지. 나중엔 나만.', 3],
        ['f', '벽이 뛰어. 심장처럼.', 1],
        { t: '바위에 누군가 손톱으로 글을 새겨 놓았다. 아직 뜨겁다.' },
      ],
      notes: [
        [{ w: 'p', nm: '벽에 새긴 글', t: '꼬마에게. 길드 일은 받지 마라. 이미 받았다면 지금 돌아가라.' }, ['m', '늦었어, 이 양반아.', 3]],
        [{ w: 'p', nm: '벽에 새긴 글', t: '1차 놈들을 여기까지 끌고 왔다. 넷 중 셋은 눈이 변했다. 내 눈도 곧 그렇게 될 거다.' }, ['s', '마지막까지 대원을 챙겼군.', 3]],
        [{ w: 'p', nm: '벽에 새긴 글', t: '코어는 힘을 준다. 때릴 때마다 두 배. 멈추는 법은 안 가르쳐 준다.' }, ['f', '배가 고픈 거야. 그 애도 그랬어.'], ['m', '그 애가 누군데.', 1], ['f', '…몰라.']],
        [{ w: 'p', nm: '벽에 새긴 글', t: '길드 놈들이 내려왔다. 코어를 꺼내러 온 게 아니다. 먹이를 주러 왔다. 나를.' }, ['s', '먹이라고?', 2], ['m', '…내려간다. 말리지 마.', 1]],
      ],
      scout: [
        { t: '무너진 갱도 옆에 대원 하나가 기대 있다. 손에 곡괭이 자루만 남았다.' },
        { w: 'b', nm: '1차 탐험대원', t: '불꼬리가 우리를 여기까지 업고 왔다. 그리고 자기는 더 내려갔어.' },
        ['m', '…바보 같은 짓은 여전하네.', 3],
        { w: 'b', nm: '1차 탐험대원', t: '너, 그 녀석이 말하던 꼬마구나.' },
      ],
      mid: [
        { t: '쇠사슬이 끊긴 자국. 그 끝에 용암을 뒤집어쓴 짐승이 서 있다. 목에 길드의 인식표가 걸려 있다.', m: ['lavadino', 3] },
        ['m', '길드가 여기서 개를 키우네.', 1],
        ['s', '우리보다 먼저 내려보낸 거다. 뒤처리용으로.'],
        ['f', '저것도 배가 고파.', 1],
      ],
      midwin: [
        { t: '인식표가 떨어졌다. 뒷면에 글자가 새겨져 있다. "회수 대상: 코어. 폐기 대상: 탐험대."' },
        ['m', '폐기.', 2],
        ['s', '이걸로 길드와는 끝이다. 계속 내려간다.', 1],
      ],
      boss: [
        { t: '용암 한가운데에 녀석이 서 있었다. 꼬리의 불이 천장까지 닿는다.', m: ['firemonkey', 3] },
        ['m', '형.', 2],
        { w: 'b', t: '꼬마? …오지 마. 지금은 전부, 먹을 걸로 보이니까.' },
        ['m', '맞고 정신 차려. 어릴 때 형이 나한테 그랬잖아.', 1],
        ['s', '코어만 떼어 낸다. 실수하지 마라.', 1],
      ],
      clear: [
        { t: '불길이 가라앉고 두 번째 코어가 굴러떨어졌다.', n: [256, 256] },
        { w: 'b', nm: '원숭이의 형', t: '…많이 컸네, 꼬마.' },
        ['m', '형은 늙었네.'],
        { w: 'b', nm: '원숭이의 형', t: '잘 들어. 길드는 봉인을 지키려는 게 아니다. 코어 네 개를 다시 붙이려는 거야.' },
        ['s', '증거는.'],
        { w: 'b', nm: '원숭이의 형', t: '달빛 유적. 백 년 전 기록이 거기 있다. 대장, 당신 부대가 왜 죽었는지도.' },
        ['s', '…….', 3],
        { w: 'b', nm: '원숭이의 형', t: '나는 여기서 길을 막는다. 위에서 또 내려올 거다. 가라.' },
        ['m', '…죽지 마. 이번엔 내가 데리러 온다.', 3],
        { t: '2장 「식지 않는 전장」 끝. 코어 2 / 4', n: [256, 256] },
      ],
    },
    moon: {
      no: 3, name: '지워진 기록', host: ['dullahan', 'h', 1],
      intro: [
        ['s', '여기서부터는 내가 안내한다. 길은 바뀌었어도 쇠 냄새는 그대로군.', 3],
        ['f', '대장, 손 떨려.'],
        ['s', '추워서다.', 3],
        ['m', '…그런 걸로 해 줄게.', 3],
        { t: '석판의 글자가 군데군데 깎여 있다. 누군가 일부러 지웠다. 전부 지우지는 못했다.' },
      ],
      notes: [
        [{ w: 'p', nm: '백 년 전의 석판', t: '토벌 37일째. 소년을 붙잡았다. 가슴의 구멍은 태어날 때부터 있던 게 아니었다.' }, ['m', '그럼 누가 뚫었는데?', 2]],
        [{ w: 'p', nm: '백 년 전의 석판', t: '실험 12호. 심장을 꺼낸 자리에 힘을 담았다. 같은 힘을 넣으면 두 배가 된다. 성공. 기록자, 길드.' }, ['s', '만든 게 그놈들이었나.', 1]],
        [{ w: 'p', nm: '백 년 전의 석판', t: '12호가 1024에서 멈췄다. 더 먹지 않겠다며 운다. 토막 내서 보관한다. 백 년쯤 굶기면 다시 먹을 것이다.' }, ['f', '…기억나. 추웠어. 어두웠고.', 1], ['m', '너 대체 뭐야.', 2]],
        [{ w: 'p', nm: '백 년 전의 석판', t: '다섯 번째 조각이 사라졌다. 아주 작다. 울던 부분이다. 개울로 떨어진 듯하다.' }, { t: '개구리는 아무 말도 하지 않았다. 가슴께가 희미하게 빛났다.', f: ['f', 3] }],
      ],
      scout: [
        { t: '무너진 기둥 아래에서 대원이 석판 조각을 끌어안고 있다.' },
        { w: 'b', nm: '1차 탐험대원', t: '이걸 지우라고 했다. 우리 진짜 임무가 그거였어. 나는 못 하겠더라.' },
        ['s', '잘했다. 그 석판은 내가 가져간다.'],
        { w: 'b', nm: '1차 탐험대원', t: '…당신 이름도 여기 있어. 11번 부대. 전원 투입, 회수 계획 없음.' },
        ['s', '…….', 3],
      ],
      mid: [
        { t: '벽마다 탈이 걸려 있다. 하나씩 입을 연다. 전부 사자가 아는 목소리다.', m: ['talmask', 3] },
        { w: 'b', nm: '백 개의 탈', t: '대장님. 왜 혼자 돌아가셨습니까.' },
        ['m', '대장, 저거 가짜야. 듣지 마.', 2],
        ['s', '안다. …그래서 더 못 봐주겠군.', 1],
      ],
      midwin: [
        { t: '탈이 모두 깨졌다. 마지막 하나가 바닥에서 중얼거린다.' },
        { w: 'b', nm: '깨진 탈', t: '…부관이 아래에서 기다린다. 아직도 명령을 지키면서.', m: ['talmask', 3] },
        ['s', '…내려간다.', 3],
      ],
      boss: [
        { t: '묘비 열한 개가 줄지어 서 있다. 머리 없는 기사가 그 앞을 지키고 있다.', bg: 'graves', m: ['dullahan', 3] },
        ['s', '부관.', 2],
        { w: 'b', nm: '부관이었던 것', t: '대장님. 늦으셨습니다. …명령대로, 전부 삼키고 있었습니다.' },
        ['s', '그런 명령은 내린 적 없다.', 3],
        ['s', '마지막 명령이다. 이제 쉬어라.', 3],
      ],
      clear: [
        { t: '투구가 떨어지고, 그 안에서 세 번째 코어가 나왔다.', bg: 'graves', n: [256, 256, 256] },
        { w: 'b', nm: '부관', t: '보고합니다. 길드가 저희를 이곳에 보냈습니다. 먹이로.' },
        ['s', '…알고 있다. 이제는.', 3],
        { w: 'b', nm: '부관', t: '대장님 탓이 아닙니다. 그럼, 먼저 쉬겠습니다.' },
        { t: '사자는 한참 동안 움직이지 않았다.', out: 1, f: ['s', 3] },
        ['m', '대장. 남은 건 하나야.', 3],
        ['s', '길드보다 먼저 간다. 레인보우 스페이스.', 1],
        ['f', '나도 가야 해. 석판에 있던 다섯 번째 조각, 그거 나야.', 2],
        { t: '3장 「지워진 기록」 끝. 코어 3 / 4', n: [256, 256, 256] },
      ],
    },
    rainbow: {
      no: 4, name: '끝의 문', host: ['absorber', 'l', 1],
      intro: [
        { t: '하늘이 갈라져 있었다. 틈에서 무지개가 길처럼 흘러내린다.', bg: 'gate' },
        ['f', '문이야. 그 애가 저 끝에 있어.', 2],
        ['m', '길드 놈들 장비가 널려 있네. 사람은 없고.'],
        ['s', '먼저 왔다가 먹힌 거다.'],
        ['m', '우리 코어 세 개는 어쩌고? 가까이 가면 뺏길 텐데.', 1],
        ['s', '두고 가면 길드가 줍는다. 들고 간다.'],
      ],
      notes: [
        [{ w: 'p', nm: '길드장의 무전', t: '2차 탐험대, 수고했다. 코어를 문 앞에 두고 철수해라. 보수는 두 배로 주지.' }, ['m', '두 배. 그 말 참 좋아하네.']],
        [{ w: 'p', nm: '길드장의 무전', t: '너희는 이해 못 한다. 2048이 되면 아무도 굶지 않는다. 하나가 전부를 먹으니까.' }, ['s', '미쳤군.', 1]],
        [{ w: 'p', nm: '길드장의 무전', t: '문이 열렸다! 네 번째 코어가 뛰고 있다! …잠깐. 왜 이쪽을 보지.' }, ['f', '배가 고프니까.']],
        [{ w: 'p', nm: '길드장의 무전', t: '(잡음) …살려…. (잡음)' }, ['m', '끊겼다.', 2], ['s', '이제 길드는 없다. 남은 건 저 녀석뿐이다.']],
      ],
      mid: [
        { t: '걸어온 길이 접혔다. 벽과 바닥이 눈을 뜬다. 미궁이 스스로 일어섰다.', m: ['maze', 3] },
        ['f', '길이 바뀐 게 아니었어. 얘가 움직인 거야. 처음부터.', 2],
        { w: 'b', nm: '살아있는 미궁', t: '백 년 동안 가뒀다. 내보낼 수 없다. 너희도, 그 아이도.' },
        ['m', '문지기 노릇은 오늘까지야.', 1],
      ],
      midwin: [
        { w: 'b', nm: '살아있는 미궁', t: '…나는 가두는 법만 배웠다. 꺼내는 법은, 아무도 안 가르쳐 줬다.', m: ['maze', 3], lit: 1 },
        ['f', '그럼 우리가 할게.', 3],
        { t: '벽이 물러나고 아래로 가는 길이 곧게 펴졌다.' },
      ],
      boss: [
        { t: '코어 세 개가 손을 떠나 떠올랐다. 네 번째가 그 사이로 끼어든다.', bg: 'gate', n: [256, 256, 256, 256] },
        { t: '1024. 백 년 만에 심장이 다시 뛴다.', n: [1024], m: ['absorber', 3] },
        { w: 'b', nm: '만물을 삼킨 자', t: '배고파. …너희도 맛있어 보여.' },
        ['f', '나야. 나 기억해?', 1],
        { w: 'b', nm: '만물을 삼킨 자', t: '몰라. 전부, 내 것.' },
        ['s', '전원 준비. 여기서 끝낸다.', 1],
      ],
      clear: [
        { t: '만물을 삼킨 자가 무너졌다. 그 자리에 소년이 앉아 있었다.', bg: 'gate', m: ['absorber', 1], lit: 1 },
        { w: 'c', t: '…더 먹어도 똑같아. 계속 비어 있어.' },
        ['f', '내가 네 심장이야. 제일 작은 조각.', 3],
        { t: '흩어진 코어 네 개와 개구리의 가슴이 같은 박자로 뛰고 있다.', n: [256, 256, 256, 256] },
        ['s', '코어를 부수면 끝난다. 하지만 저 녀석도 조각이다. …네가 골라라.', 3],
        { t: '어떻게 할까?', ask: [
          ['코어를 전부 부순다', [
            ['f', '괜찮아. 해.', 3],
            { t: '코어가 하나씩 깨졌다. 마지막이 부서지는 순간, 개구리가 쓰러졌다.', down: 1 },
            ['m', '야. 야! 눈 떠!', 2],
            { t: '각인이 타올랐다. 2단에 묶여 있던 힘이 사라지려는 몸을 붙들었다.', f: ['f', 3] },
            ['f', '…목소리가 안 들려. 조용하다.', 3],
            { w: 'c', t: '나도. …이제 배 안 고파.' },
          ]],
          ['소년에게 심장을 돌려준다', [
            { t: '코어가 소년의 가슴으로 돌아간다. 숫자가 치솟는다.', n: 'top' },
            ['m', '미쳤어? 2048이잖아!', 2],
            ['f', '괜찮아. 이번엔 혼자가 아니니까.', 3],
            { t: '숫자가 떨어졌다. 1024, 256, 2. 그리고 아무것도 남지 않았다.', n: [2] },
            { w: 'c', t: '…뛰어. 여기, 뛰고 있어.' },
            ['f', '나도 아직 여기 있네.', 3],
          ]],
        ] },
        ['s', '임무 끝이다. 돌아간다.'],
        ['m', '보수 줄 길드가 없어졌는데?'],
        { w: 'c', t: '…나도 가도 돼?' },
        ['s', '밥값은 해라.'],
        { t: '텅 빈 소년이 따라온다. 미궁을 나가면 내 몬스터가 된다.', m: ['absorber', 1], lit: 1 },
        { t: '4장 「끝의 문」 끝. 안개 섬에는 아직 길 잃은 몬스터가 많다.' },
      ],
    },
    // ===== 2부 「일곱 빛깔의 왕」 (12/31 사용자 확정 스토리) =====
    // 2부에서는 텅 빈 소년(c)도 같은 편이라 왼쪽에 같이 서요. 상대 줄은 { w: 'b', nm, m: [몬스터, 단계] } 로 누가 말하는지 바꿔요
    sky: {
      no: 5, part: 2, name: '잠든 용의 둥지', host: ['blacklion', 'h', 1, 2],
      intro: [
        { t: '사흘 뒤. 용암 동굴에는 아무도 없었다. 끌린 자국이 절벽 끝까지 이어진다. 그 끝에 부러진 이빨 하나.', bg: 'lava' },
        ['m', '형 이빨 아니야. 형은 이렇게 누렇지 않아.', 1],
        ['s', '맞아서 빠진 거다. 끌려가면서도 싸웠군.'],
        { t: '절벽 위로 쇠사슬 사다리가 걸려 있다. 끝은 갈라진 하늘 속으로 사라진다.', bg: 'cliff' },
        ['s', '길드 물건이다. 주인도 없는데 누가 걸었지.'],
        ['m', '형 찾고, 내려온다. 다른 건 신경 꺼.', 1],
        { t: '구름 위. 땅이 없는 곳에 섬이 떠 있다. 바위마다 거대한 발톱 자국이 있고, 자국마다 무지개가 고여 있다.', bg: 'sky' },
        ['s', '…전원, 소리 낮춰라. 여기는 전설의 땅이다.', 2],
        ['f', '알아?'],
        ['s', '길드 지도에 딱 한 군데 있던 빈칸이다. 이렇게 적혀 있었다.'],
        ['s', '"일곱 빛깔 용의 하늘. 들어간 자는 있어도 나온 자는 없음."'],
      ],
      notes: [
        [{ w: 'p', nm: '하이에나의 작업 일지', t: '불꼬리가 우리가 하늘로 올라가는 걸 봤다. 못 본 걸로 하자고 했더니 때렸다. 이빨 하나 나감. 힘은 좋길래 짐꾼으로 데려감.' }, ['m', '형을 짐꾼으로 써?', 1], ['s', '살아 있다는 뜻이다. 서두르자.']],
        [{ w: 'p', nm: '하이에나의 작업 일지', t: '무전 연기 건. 대장이 직접 하심. "살려"에서 웃음 참느라 죽는 줄. 덕분에 아무도 우리를 안 찾는다.' }, ['s', '…무전. 연기였다고.', 2], ['m', '잠깐. 그럼 여기 온 게.', 2]],
        [{ w: 'p', nm: '하이에나의 작업 일지', t: '용이 자면서 숨 한 번 쉬었는데 앞줄 천막이 다 날아갔다. 저걸 부린다고? 대장은 된다고 한다. 대장이 된다고 하면 되는 거다. 아마도.' }, ['f', '아까부터 나던 천둥 소리. 숨소리였어.', 1]],
        [{ w: 'p', nm: '하이에나의 작업 일지', t: '꼬맹이한테서 뽑아 둔 검은 코어를 옮김. 백 년 치라 무겁다. 뭐든 삼키는 힘이니까 용의 의지도 삼킬 거란다. 꼬맹이는 버렸고. 껍데기는 필요 없단다.' }, ['c', '껍데기. 나네.'], ['s', '네 힘으로 용을 부릴 셈이다.', 1], ['c', '그거, 배고픈 힘이야. 누구한테도 넣으면 안 돼.']],
      ],
      mid: [
        { t: '사다리 앞에 누가 쪼그려 앉아 인식표를 세고 있다. 허리에서 쇳소리가 찰랑거린다.', m: ['hyena', 2] },
        { w: 'b', nm: '하이에나', t: '어라. 크하하! 여긴 관광 코스가 아닌데.', e: 1, m: ['hyena', 2] },
        ['m', '불꼬리 어딨어.', 1],
        { w: 'b', nm: '하이에나', t: '아, 그쪽 가족? 성질은 집안 내력이구나. 있지, 조용히 내려가면 서로 편하지 않을까? 위에 주무시는 분도 계시고.', e: 0, m: ['hyena', 2] },
        ['m', '형한테도 그렇게 말했다가 이빨 나갔지. 우리 인식표에 "폐기 대상" 새긴 것도 너냐?', 1],
        { w: 'b', nm: '하이에나', t: '"퇴직"이 부드럽다고 건의는 했어. 기각됐지만.', e: 1, m: ['hyena', 2] },
      ],
      midwin: [
        { w: 'b', nm: '하이에나', t: '아야야. 항복, 항복. 나는 월급만큼만 싸우거든.', e: 2, m: ['hyena', 2] },
        { w: 'b', nm: '하이에나', t: '…근데 진짜로 하는 말인데, 올라가지 마. 저거 깨면 다 죽어.', e: 3, m: ['hyena', 2] },
        { t: '하이에나는 웃으며 구름 속으로 사라졌다.', out: 1 },
      ],
      boss: [
        { t: '섬의 꼭대기. 산인 줄 알았던 것이 천천히 오르내린다.', bg: 'nest' },
        { t: '은빛 비늘, 접힌 날개, 몸에 박힌 일곱 개의 보석. 용이 자고 있다.', bg: 'nest', m: ['gemdragon', 3], lit: 1 },
        { t: '그 머리맡에 검은 갈기의 사자가 서 있다. 손에는 빛을 빨아들이는 검은 코어.', bg: 'nest', m: ['blacklion', 2] },
        { w: 'b', nm: '원숭이의 형', t: '꼬마?! 여길 왜 와!', e: 1, bg: 'nest', m: ['firemonkey', 3] },
        { t: '검은 사자가 돌아섰다. 처음으로 놀란 얼굴이었다.', bg: 'nest', m: ['blacklion', 2], lit: 1 },
        ['s', '…길드장. 살아 있었나.', 2],
        { w: 'b', nm: '길드장', t: '불꼬리 한 마리 때문에 하늘 위까지 왔나. 계산에 없던 일이군.', e: 1, bg: 'nest', m: ['blacklion', 2] },
        ['m', '형을 계산에서 빼니까 그렇지.', 1],
        ['c', '그거, 내 거야.', 2],
        { w: 'b', nm: '길드장', t: '아직 움직이는군. 필요한 만큼 뽑았고, 껍데기는 버렸다. 네 것은 이제 없다.', e: 0, bg: 'nest', m: ['blacklion', 2] },
        ['s', '그걸로 용을 부려서 뭘 할 셈이지.', 1],
        { w: 'b', nm: '길드장', t: '저것은 숨 한 번으로 구름을 가르고, 눈 한 번으로 계절을 바꾼다. 그런 것이 백 년째 잠만 잔다. 낭비지.', bg: 'nest', m: ['blacklion', 2] },
        { w: 'b', nm: '길드장', t: '저 힘이 내 명령을 듣는 순간, 세상은 싸울 필요도 없이 내 것이다.', e: 2, bg: 'nest', m: ['blacklion', 2] },
        { w: 'b', nm: '길드장', t: '봤으니 돌려보낼 수는 없겠군.', e: 3, bg: 'nest', m: ['blacklion', 2] },
      ],
      clear: [
        { t: '길드장이 한쪽 무릎을 꿇었다. 입가의 피를 닦고, 장갑을 고쳐 낀다.', bg: 'nest', m: ['blacklion', 2], lit: 1 },
        { w: 'b', nm: '길드장', t: '목줄을 채우고도 이 정도인가. 잘 키웠군, 내가.', e: 2, bg: 'nest', m: ['blacklion', 2] },
        ['m', '형! 업혀!', 2],
        { t: '땅이 울린다. 산이 일어선다. 일곱 개의 보석이 차례로 켜지고, 구름이 전부 물러났다.', bg: 'high', m: ['gemdragon', 3], lit: 1 },
        { w: 'b', nm: '일곱 빛깔 용', t: '누가 내 하늘에 쇠 냄새를 들였나.', e: 1, bg: 'high', m: ['gemdragon', 3], lit: 1 },
        { t: '아무도 움직이지 못한다. 목소리만으로 무릎이 꺾인다. 단 한 명, 길드장만 웃고 있다.', bg: 'high', m: ['blacklion', 2], lit: 1 },
        { w: 'b', nm: '길드장', t: '눈을 떠야 했다. 잠든 의지는 삼킬 수 없으니까.', e: 2, bg: 'high', m: ['blacklion', 2] },
        { t: '검은 코어가 용의 이마에 박혔다. 하늘을 찢는 포효. 첫 번째 보석이 검게 물든다.', bg: 'high', m: ['gemdragon', 3] },
        ['c', '안 돼!', 1],
        { w: 'b', nm: '일곱 빛깔 용', t: '이 허기는… 무엇이냐….', e: 2, bg: 'high', m: ['gemdragon', 3], lit: 1 },
        { t: '두 번째. 세 번째. 용의 눈에서 빛이 꺼졌다.', bg: 'high', m: ['gemdragon', 3] },
        { w: 'b', nm: '길드장', t: '첫 명령이다. 치워라.', e: 3, bg: 'high', m: ['blacklion', 2] },
        { t: '날갯짓 한 번. 섬 절반이 무너지고, 탐험대가 구름 아래로 쓸려 나간다.', bg: 'fall', out: 1 },
        { w: 'b', nm: '원숭이의 형', t: '…데리러 온다더니, 진짜 왔네.', e: 0, bg: 'fall', m: ['firemonkey', 3] },
        ['m', '살 좀 빼. 무거워. 그리고 지금 감동할 때 아니야!', 3],
        { t: '섬 끝에 매달린 채로, 모두가 위를 본다. 하늘의 색이 하나씩 사라지고 있다.', bg: 'fall', out: 1 },
        ['c', '내 배고픔이 저 안에 있어. 내가 꺼내야 해.', 2],
        ['s', '혼자는 못 보낸다. 전원, 다시 올라간다.', 1],
        { t: '5장 「잠든 용의 둥지」 끝' },
      ],
    },
    // look: 용의 모습 ctl 지배당함 · stone 돌 · '' 원래대로 (바꿀 때까지 이어져요), grow: 소년이 2단으로 자람, inv: 화면 색이 잠깐 뒤집힘
    fortress: {
      no: 6, part: 2, name: '삼켜진 하늘', host: ['gemdragon', 'r', 1],
      intro: [
        { t: '하늘이 회색이다. 용이 머리 위를 지나갈 때마다 물이 거꾸로 흐르고, 낮이 밤이 된다.', bg: 'greysky' },
        { t: '둥지 둘레에는 검은 철벽이 서 있었다. 하룻밤 사이에 세운 것이 아니다.', bg: 'greysky' },
        ['s', '길드의 요새다. 처음부터 여기를 노렸군.'],
        ['m', '저걸 이기라고?', 2],
        ['s', '이기는 게 아니다. 이마의 코어까지만 간다.', 1],
        ['f', '용의 목소리가 안 들려. 배고프다는 소리만 들려.', 1],
        ['c', '그건 내 목소리야.'],
      ],
      notes: [
        [{ w: 'p', nm: '길드장의 장부', t: '소년. 구입가: 토벌대 한 부대. 백 년 사용. 뽑을 것은 다 뽑음. 폐기.' }, ['c', '나, 폐기래.'], ['m', '밑에 한 줄 써 놔. 폐기한 게 지금 올라간다고.', 1]],
        [{ w: 'p', nm: '길드장의 장부', t: '백 년간 소년의 힘을 조금씩 마셔 수명을 유지함. 늙음도 삼켜지더군.' }, ['s', '백 년 전 석판의 길드장도 저놈이었나.', 2]],
        [{ w: 'p', nm: '길드장의 장부', t: '목줄 지급 명단. 11번 부대장, 불꼬리 동생, 개울의 개구리. 재료: 소년의 힘 한 방울. 효과: 안개가 건드리지 않음. 부작용: 자라는 힘도 삼켜짐. 부작용 쪽이 마음에 든다.' }, ['m', '각인이 아니라 개목걸이였네. 떼는 법은 안 적혀 있어?', 1], ['s', '다음 장이 뜯겨 있다.']],
        [{ w: 'p', nm: '길드장의 장부', t: '용의 의지는 삼켰으나 일곱 빛은 뽑히지 않음. 용이 지칠 때까지 싸워 줄 상대가 필요하다. 그런 상대는 세상에 없다. …아니, 있군.' }, ['f', '이거, 우리 얘기야?', 1], ['s', '함정이다. 알고도 가야 하는 함정이다.', 1]],
      ],
      mid: [
        { t: '철문 앞에 주황빛 눈 하나가 켜졌다. 몸의 절반이 기계다. 갑옷마다 길드의 번호가 찍혀 있다.', m: ['deathknight', 3] },
        { w: 'b', nm: '사이보그 나이트', t: '침입자 넷. 그중 하나는 전직 부대장. 확인.', m: ['deathknight', 3] },
        ['s', '비켜라. 저 용이 풀리든 묶이든, 이 요새는 오늘 무너진다.', 1],
        { w: 'b', nm: '사이보그 나이트', t: '알고 있다. 그래도 나는 고철이 되기 싫다.', m: ['deathknight', 3] },
      ],
      midwin: [
        { w: 'b', nm: '사이보그 나이트', t: '…가라. 못 본 걸로 하겠다.', m: ['deathknight', 3] },
        { w: 'b', nm: '사이보그 나이트', t: '어차피 나도 곧 장부에서 지워진다.', m: ['deathknight', 3] },
      ],
      boss: [
        { t: '무너진 둥지. 용이 날개를 편다. 하늘이 전부 가려진다.', bg: 'chained', m: ['gemdragon', 3], look: 'ctl' },
        { t: '일곱 보석이 검은 테두리를 두르고 타오른다. 이마에는 검은 코어가 박혀 있다.', bg: 'chained', m: ['gemdragon', 3] },
        ['s', '용이여. 길을 열어 다오. 그대를 묶은 것을 끊으러 왔다.'],
        { w: 'b', nm: '일곱 빛깔 용', t: '…………명령. 대로. 전부, 삼킨다.', e: 2, bg: 'chained', m: ['gemdragon', 3] },
        ['c', '그 말, 내가 하던 말이야.'],
        ['m', '전설이랑 정면으로 붙네. 형, 나 죽으면 바나나는 같이 묻어 줘.', 3],
        ['s', '전원, 살아서 저 이마까지 간다!', 1],
      ],
      clear: [
        { t: '용의 머리가 처음으로 땅에 닿았다. 소년이 이마로 뛰어올라 검은 코어에 손을 얹는다.', bg: 'chained', m: ['gemdragon', 3], look: 'ctl', f: ['c'] },
        ['c', '돌아와. 거기 네 자리 아니야.', 2],
        { t: '검은 힘이 소년에게 빨려 들어간다. 소년의 몸이 자란다. 손끝이 떨린다.', bg: 'chained', grow: 1, f: ['c'] },
        ['f', '멈출 수 있어?', 1],
        ['c', '…응. 이제는 멈추는 법 알아.', 3],
        { t: '용의 눈에 일곱 빛이 돌아온다. 그 눈이 소년을 내려다본다.', bg: 'free', m: ['gemdragon', 3], look: '', lit: 1 },
        { w: 'b', nm: '일곱 빛깔 용', t: '네 허기였나. 백 년을 이런 것과 살았단 말이냐.', e: 1, bg: 'free', m: ['gemdragon', 3] },
        { t: '짝, 짝, 짝. 박수 소리.', bg: 'free', m: ['blacklion', 2], lit: 1 },
        { w: 'b', nm: '길드장', t: '수고했다. 용을 여기까지 지치게 할 수 있는 건 너희뿐이었지.', e: 2, bg: 'free', m: ['blacklion', 2] },
        { w: 'b', nm: '일곱 빛깔 용', t: '벌레가.', e: 3, bg: 'free', m: ['gemdragon', 3] },
        { w: 'b', nm: '길드장', t: '그 벌레 안에도 백 년 치 허기가 있다.', e: 3, bg: 'free', m: ['blacklion', 2] },
        { t: '검은 발톱이 허공을 그었다. 일곱 빛이 용의 몸에서 뜯겨 나간다. 은빛 비늘이 끝에서부터 돌로 굳는다.', bg: 'free', m: ['gemdragon', 3], look: 'ctl', lit: 1 },
        ['c', '안 돼!', 1],
        { t: '길드장이 남은 손을 탐험대에게 뻗는다. 검은 불꽃이 쏟아진다. 돌이 되어 가는 날개가 그 앞을 막아섰다.', bg: 'stone', m: ['gemdragon', 3], lit: 1 },
        { w: 'b', nm: '일곱 빛깔 용', t: '착각하지 마라. 빚을 지기 싫을 뿐이다. …가라, 땅의 것들아. 내 하늘을 되찾아 와라.', e: 1, bg: 'stone', m: ['gemdragon', 3] },
        { t: '용이 완전히 돌이 되었다. 날개를 편 채로. 불꽃은 단 하나도 그 뒤로 넘어오지 못했다.', bg: 'stone', m: ['gemdragon', 3], look: 'stone', lit: 1 },
        { t: '하늘 꼭대기. 맑던 일곱 빛이 검은 갈기에 닿는 순간 검게 물든다. 세상의 색이 한순간 뒤집힌다.', bg: 'peak', m: ['blacklion', 3], lit: 1, inv: 1 },
        { w: 'b', nm: '길드장', t: '물. 불. 풀. 번개. 빛. 어둠. 별.', bg: 'peak', m: ['blacklion', 3] },
        { w: 'b', nm: '길드장', t: '…좋군. 이제 전부 내 것이다.', bg: 'peak', m: ['blacklion', 3] },
        { t: '6장 「삼켜진 하늘」 끝' },
      ],
    },
    // full: 넷 다 3단(1) · 원래대로(0), down: 엎드린 이들, voice: 목소리만 (무대에 안 서요). break·wake 는 최종전 도중에 나와요 (dungeon-boss.js)
    summit: {
      no: 7, part: 2, name: '일곱 빛깔의 왕', host: ['blacklion', 'h', 1, 3],
      intro: [
        { t: '하늘이 일곱 조각으로 갈라졌다. 한쪽은 불타고, 한쪽은 얼고, 한쪽은 밤이다. 섬의 몬스터들이 한 방향으로 엎드려 있다.', bg: 'summit' },
        ['s', '싸우지도 않고 전부 꿇렸다.', 2],
        { t: '돌이 된 용의 날개가 하늘 꼭대기를 향해 뻗어 있다. 그 끝이 길이 된다.', bg: 'stone' },
        ['m', '밟고 올라가도 되는 거야? 깨어나면 화내는 거 아니지?', 2],
        ['s', '되찾아 오라고 했다. 그러니 이건 허락이다.'],
        ['c', '저 불꽃 안에도 내 힘이 있어. 빛이 검은 건 그것 때문이야.', 2],
        { w: 'b', nm: '원숭이의 형', t: '엎드린 녀석들은 내가 맡는다. 올라가라, 꼬마.', e: 3, m: ['firemonkey', 3] },
      ],
      notes: [
        [{ w: 'b', nm: '길드장의 목소리', t: '섬이 조용하지. 내가 원한 게 이거다. 아무도 다투지 않는 세상.', voice: 1 }, ['m', '다들 겁먹어서 그런 거잖아.', 1]],
        [{ w: 'b', nm: '길드장의 목소리', t: '부대장. 돌아와라. 자리를 비워 뒀다. 꽃은 떼고.', voice: 1 }, ['s', '거절한다. 꽃은 내 부하가 달아 준 거다.', 1]],
        [{ w: 'b', nm: '길드장의 목소리', t: '왜 너만 살아 돌아왔는지 아직도 모르나. 한 마리는 돌아와야 다음 부대를 데려오지.', voice: 1 }, ['s', '…….', 3], ['f', '대장.', 1], ['s', '괜찮다. 13년 동안 궁금했던 걸 이제 알았을 뿐이다. 올라간다.']],
        [{ w: 'b', nm: '길드장의 목소리', t: '소년. 너를 버린 건 후회하지 않는다. 다만 부수지 않고 버린 건 실수였군.', voice: 1 }, ['c', '응. 실수 맞아.', 2]],
      ],
      mid: [
        { w: 'b', nm: '하이에나', t: '크하하. …왔냐. 여기서 너희 막으면 승진이래.', e: 0, m: ['hyena', 3] },
        ['m', '그 말을 믿어?', 0],
        { w: 'b', nm: '하이에나', t: '안 믿지. 그런데 믿는 척을 하도 오래 해서, 그만두는 법을 모르겠네.', e: 3, m: ['hyena', 3] },
      ],
      midwin: [
        { w: 'b', nm: '길드장의 목소리', t: '하이에나. 졌나. 그럼 됐다.', voice: 1 },
        { w: 'b', nm: '하이에나', t: '됐다니요, 대장? 다음 일은요?', e: 2, m: ['hyena', 3] },
        { w: 'b', nm: '길드장의 목소리', t: '다음은 없다.', voice: 1 },
        { t: '바닥이 꺼졌다. 원숭이의 꼬리가 하이에나의 손목을 감았다.', m: ['hyena', 3], lit: 1, f: ['m', 1] },
        { w: 'b', nm: '하이에나', t: '…왜 잡냐. 네 형 팔아먹은 놈을.', e: 3, m: ['hyena', 3] },
        ['m', '형한테 직접 맞으라고.', 1],
        { w: 'b', nm: '하이에나', t: '크하. …장부 뜯긴 장, 내가 갖고 있다. 목줄 푸는 법. 재료가 저 꼬맹이 힘이래. 원래 주인이 도로 삼키면 끊어진다.', e: 0, m: ['hyena', 3] },
      ],
      boss: [
        { t: '왕좌는 없다. 검은 사자가 하늘 한가운데 서 있다. 갈기의 일곱 불꽃이 번갈아 타오른다.', bg: 'peak', m: ['blacklion', 3], lit: 1 },
        { w: 'b', nm: '길드장', t: '왔나. 도구들이 줄지어서.', bg: 'peak', m: ['blacklion', 3] },
        ['s', '11번 부대 대장이다. 오늘은 보고하러 온 게 아니다.', 1],
        ['m', '형 납치비, 정신적 피해, 이빨값 빼고 청구한다.', 1],
        ['f', '하늘 색, 돌려놔.', 2],
        ['c', '나는 쓸모없는 것. 그래서 너한테 안 묶여 있어.', 2],
        { w: 'b', nm: '길드장', t: '좋다. 세상을 갖기 전에 고장 난 도구부터 정리하지.', e: 1, bg: 'peak', m: ['blacklion', 3] },
      ],
      break: [
        { t: '길드장이 손을 들었다. 각인이 조여든다. 사자가, 원숭이가, 개구리가 바닥에 처박힌다.', bg: 'peak', m: ['blacklion', 3], lit: 1, down: 'smf' },
        { w: 'b', nm: '길드장', t: '꿇어라. 너희는 처음부터 내 것이었다.', bg: 'peak', m: ['blacklion', 3] },
        ['s', '크윽…!', 3],
        { t: '한 명만 서 있다.', bg: 'peak', f: ['c', 0] },
        { w: 'b', nm: '길드장', t: '너는 왜 서 있지.', e: 2, bg: 'peak', m: ['blacklion', 3] },
        ['c', '네가 풀어 줬잖아. 버릴 때.', 0],
        { t: '소년이 자기 안의 구멍에 손을 댔다. 청년으로.', bg: 'peak', grow: 1, f: ['c', 2] },
        { t: '그리고 만물을 삼킨 자로. 그런데 눈이 맑다.', bg: 'peak', grow: 2, inv: 1 },
        ['c', '그 목줄, 원래 내 거야. 돌려받을게.', 2],
        { t: '거대한 손이 세 개의 목줄을 한꺼번에 움켜쥐고, 삼켰다.', bg: 'peak' },
        { t: '목줄이 끊어졌다. 13년, 평생, 하루도 빠짐없이 눌려 있던 힘이 터져 나온다.', bg: 'peak', down: '', full: 1, inv: 1 },
        ['s', '11번 부대! 전원, 돌격!', 1],
        ['m', '계약 해지다, 이 자식아!', 1],
        ['f', '나도 이제, 안 숨어!', 2],
        { w: 'b', nm: '길드장', t: '…도구가. 감히.', e: 1, bg: 'peak', m: ['blacklion', 3] },
      ],
      wake: [
        { t: '발밑에서 돌이 갈라지는 소리. 은빛 날개가 하늘을 덮는다.', bg: 'stone', full: 1 },
        { t: '갈라졌던 하늘 일곱 조각이 숨 한 번에 붙는다.', bg: 'awaken' },
        { w: 'b', nm: '일곱 빛깔 용', t: '내 하늘에서 왕을 자칭한 것이 너냐.', e: 1, bg: 'awaken', m: ['gemdragon', 3] },
        { w: 'b', nm: '길드장', t: '꿇어라! 너는 내 명령을…!', e: 2, bg: 'awaken', m: ['blacklion', 3] },
        { w: 'b', nm: '일곱 빛깔 용', t: '땅의 것들아. 빚은 여기서 갚는다. 길을 열어 주마.', e: 3, bg: 'awaken', m: ['gemdragon', 3] },
        { t: '일곱 빛깔의 숨결이 검은 불꽃을 걷어 낸다. 길드장이 처음으로 맨몸이 되었다.', bg: 'awaken', m: ['blacklion', 3], lit: 1 },
        { t: '마지막 일격. 누가 끝낼까?', ask: [
          ['해바라기 사자', [['s', '11번 부대, 임무 완료. …전원 귀환.', 1]], 's'],
          ['불꽃 원숭이', [['m', '보수는 됐어. 이건 그냥 내가 때리고 싶었던 거야.', 1]], 'm'],
          ['물장구 개구리', [['f', '무서웠어. 지금도 무서워. 그래도 친다!', 2]], 'f'],
          ['텅 빈 소년', [['c', '나를 버려 줘서 고마워. 잘 가.', 3]], 'c'],
        ] },
      ],
      clear: [
        { t: '검은 갈기의 마지막 불꽃이 꺼졌다. 하늘에 제 색이 돌아온다. 엎드려 있던 섬이 고개를 든다.', bg: 'high', m: ['blacklion', 3], lit: 1, full: 1 },
        { w: 'b', nm: '길드장', t: '…끝내라. 진 왕은 쓸모가 없다.', e: 3, bg: 'high', m: ['blacklion', 3] },
        ['s', '그건 네 규칙이다.'],
        { t: '백 년 치 힘이 빠져나간 자리에, 새까만 새끼 사자 한 마리가 남았다. 눈빛만 그대로다.', bg: 'high', m: ['blacklion', 1], lit: 1 },
        { t: '탐험대도 원래 모습으로 돌아왔다. 3단의 힘은 안개 속에서 오래 버티지 못한다.', bg: 'high', m: ['blacklion', 1], lit: 1, full: 0 },
        { w: 'b', nm: '흑사자', t: '무슨 짓이냐. 나를 살려 두면 반드시 다시 일어선다.', bg: 'high', m: ['blacklion', 1] },
        ['s', '그때는 내가 다시 꿇린다. 내일 아침 여섯 시, 묘비 열한 개를 닦아라. 하나하나 이름을 외우면서.', 1],
        { w: 'b', nm: '흑사자', t: '…….', bg: 'high', m: ['blacklion', 1] },
        ['s', '대답은.', 1],
        { w: 'b', nm: '흑사자', t: '……알겠다.', bg: 'high', m: ['blacklion', 1] },
        ['m', '저 하이에나는?', 0],
        { w: 'b', nm: '원숭이의 형', t: '이빨값 받아야지.', e: 1, bg: 'high', m: ['firemonkey', 3] },
        { t: '주먹 한 방. 하이에나가 바닥을 두 바퀴 굴렀다.', bg: 'high', m: ['hyena', 3], lit: 1 },
        { w: 'b', nm: '하이에나', t: '크하…. 이걸로 퉁이지? 그런데 너희, 사람 안 구하냐?', e: 2, bg: 'high', m: ['hyena', 3] },
        { t: '머리 위로 거대한 그림자가 지나간다. 일곱 빛깔 용이 소년을 내려다본다.', bg: 'high', m: ['gemdragon', 3], lit: 1 },
        { w: 'b', nm: '일곱 빛깔 용', t: '빈 그릇아. 거기에 무엇을 담을지는 이제 네가 정해라.', e: 0, bg: 'high', m: ['gemdragon', 3] },
        { w: 'b', nm: '일곱 빛깔 용', t: '그리고 다음에 내 하늘에 사슬을 들고 오는 자는, 누구든 살려 보내지 않는다.', e: 1, bg: 'high', m: ['gemdragon', 3] },
        { t: '용이 구름 위로 사라졌다. 지나간 자리에 무지개가 오래 남았다.', bg: 'home', out: 1 },
        ['c', '있잖아. 나 지금, 배 안 고파.', 3],
        { t: '길드 간판이 내려갔다. 같은 자리에 새 간판이 걸렸다. 글씨가 삐뚤다. "탐험대. 보수는 선불."', bg: 'home' },
        { t: '7장 「일곱 빛깔의 왕」 끝. 미궁을 나가면 꼬마 흑사자가 내 몬스터가 된다.', bg: 'home', m: ['blacklion', 1], lit: 1 },
      ],
    },
  };

  // ============ 본 장면 기록 ============
  const RE = /^mni:([01]):(\d{1,3}):(\d{1,3}):(\d{1,3}):(\d{1,3})$/, ORDER = ['mushroom', 'lava', 'moon', 'rainbow', 'sky', 'fortress', 'summit'], N1 = 5;
  // 2부(5장~7장)는 'mnn:<5장>:<6장>:<7장>' 에 따로 (1부 기록 모양은 그대로). 순서는 ORDER, 아직 없는 장은 0
  const RE2 = /^mnn:(\d{1,3}):(\d{1,3}):(\d{1,3})$/, ZERO = [0, 0, 0, 0, 0, 0, 0, 0], PART = (maze) => (TEXT[maze] && TEXT[maze].part) || 1;
  const uid = () => (window.AppCloud && window.AppCloud.uid) || 'me', key = () => 'game2048.dunstory.' + uid();
  let mem = {};   // 저장소를 못 쓰는 기기는 켜져 있는 동안만
  const merge = (a, b) => a.map((v, i) => v | (b[i] || 0)), read = (s) => { const r = RE.exec(String(s)), q = r ? null : RE2.exec(String(s)); return r ? r.slice(1).map(Number) : q ? [0, 0, 0, 0, 0, ...q.slice(1).map(Number)] : null; }, pack = (s) => ['mni:' + s.slice(0, N1).join(':'), ...(s.slice(N1).some(Boolean) ? ['mnn:' + s.slice(N1).join(':')] : [])];
  function state(owned) {
    let s = merge(ZERO, mem[uid()] || []); try { [key(), key() + '.2'].forEach((k) => { s = merge(s, read(localStorage.getItem(k)) || []); }); } catch (e) { /* 무시 */ }
    (owned || (window.AppGold ? window.AppGold.ownedList() : [])).forEach((x) => { const r = read(x); if (r) s = merge(s, r); }); return s;
  }
  // 장면 이름: 'open' 또는 '<미로>.intro' · '<미로>.n1'~'n4' · '<미로>.boss' · '<미로>.clear'
  const BIT = { intro: 0, n1: 1, n2: 2, n3: 3, n4: 4, boss: 5, clear: 6 };
  const at = (id) => { if (id === 'open') return [0, 1]; const [m, k] = id.split('.'); return [ORDER.indexOf(m) + 1, 1 << BIT[k]]; };
  const lines = (id) => { if (id === 'open') return TEXT.open; const [m, k] = id.split('.'), c = TEXT[m]; return !c ? null : k[0] === 'n' ? c.notes[k[1] - 1] : c[k]; };
  const seen = (id) => { const [i, b] = at(id); return !!(state()[i] & b); };
  // 앞 장을 끝내야 다음 장이 열려요 (안 열린 미로도 탐험은 할 수 있고, 장면과 스토리 보스만 안 나와요)
  const open = (maze) => { const i = ORDER.indexOf(maze); return !!TEXT[maze] && (i < 1 || seen(ORDER[i - 1] + '.clear')); };
  // 그 장의 주인. again = 끝낸 장을 스토리로 다시 즐길 때
  const host = (maze, again) => { const c = TEXT[maze]; return open(maze) && (again || !seen(maze + '.clear')) ? { id: c.host[0], g: c.host[1], guest: c.host[2] || 0, st: c.host[3] || 3 } : null; };
  const fresh = (id) => !!lines(id) && !seen(id) && (id === 'open' || open(id.split('.')[0]));
  function mark(id) { const s = state(), [i, b] = at(id); s[i] |= b; mem[uid()] = s; try { pack(s).forEach((v, k) => localStorage.setItem(key() + (k ? '.2' : ''), v)); } catch (e) { /* 무시 */ } }
  // 기록에 안 남는 작은 장면(파수꾼·구조한 대원)은 이 기기에서 한 번만
  function once(id) { if (!lines(id)) return false; const k = 'game2048.dunonce.' + uid(); try { const l = JSON.parse(localStorage.getItem(k) || '[]'); if (l.includes(id)) return false; localStorage.setItem(k, JSON.stringify([...l, id])); } catch (e) { /* 무시 */ } return true; }
  // 다 깬 선물: 4장 끝 = 텅 빈 소년, 7장 끝 = 꼬마 흑사자. 아직 안 받은 것 하나 [칸, 몬스터]. 받은 표시는 그 장 칸의 128
  const PRIZES = [[4, 'absorber'], [7, 'blacklion']], prize = (owned) => { const s = state(owned); return PRIZES.filter(([i]) => (s[i] & 64) && !(s[i] & 128)); };
  // 탐험을 마칠 때 같이 저장할 owned (dungeon.js claim)
  const into = (owned, got) => { const s = state(owned); (got || []).forEach((i) => { s[i] |= 128; }); return s.some(Boolean) ? [...owned.filter((x) => !RE.test(String(x)) && !RE2.test(String(x))), ...pack(s)] : owned; };

  // ============ 대사 화면 ============
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const reduce = () => document.documentElement.dataset.rm === '1', sfx = (n) => { try { window.AppSound.play(n); } catch (e) { /* 소리는 없어도 돼요 */ } };
  let box = null, close = null, picked = '';
  const tile = (n) => el('i', 'dst__n dst__n--' + n, String(n));
  function play(id, bg, done) {
    // 배경은 모두 세로 그림 (가로 그림을 늘리면 도트가 깨져 보여요)
    stop(); picked = ''; bg = BG[id.split('.')[0]] || bg; const L = (lines(id) || []).slice(); if (!L.length) { done(); return; } let place = id.split('.')[0];
    const host = document.querySelector('.screen--dungeon'); box = el('div', 'dst'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '스토리'); box.tabIndex = -1;
    const pic = el('div', 'dst__bg'), num = el('div', 'dst__num'), who = el('div', 'dst__who'), tx = el('div', 'dst__box'), nm = el('b', 'dst__nm'), p = el('p'), sk = el('button', 'dst__skip', '건너뛰기'); sk.type = 'button';
    p.setAttribute('aria-live', 'polite'); tx.appendChild(nm); tx.appendChild(p); [pic, num, who, tx, sk].forEach((e) => box.appendChild(e)); host.appendChild(box); document.documentElement.classList.add('dun-tell');
    let i = -1, T = 0, G = 0, full = '', img = null; const my = box;
    // 무대: 셋이 왼쪽에 서고 상대(주인·텅 빈 소년)는 오른쪽에서 마주 봐요. 상대는 나온 뒤로 out 까지 계속 서 있어요 (12/30 사용자 "실제 몬스터가 있는 게 훨씬 좋다")
    const cast = {}, put = (k, m, g, s) => {
      const n = m ? m + g : ''; if ((cast[k] ? cast[k].n : '') === n) return; if (cast[k]) cast[k].e.remove(); delete cast[k]; if (!m) return;
      const e = el('div', `dst__a dst__a--${k}`); e.appendChild(window.AppMonster.sprite(window.AppMonster.monOf(m), g, s, 'idle')); who.appendChild(e); cast[k] = { n, e };
    };
    let foe = null, team = id !== 'open', down = '', grown = 0, look = '', full3 = 0; const two = PART(id.split('.')[0]) === 2 && TEXT[id.split('.')[0]].no, crew = two ? ['f', 's', 'm', 'c'] : ['f', 's', 'm'];
    const stage = (q, w) => {
      if (q.grow != null) grown = q.grow; if (q.full != null) { full3 = q.full; grown = full3 ? 2 : 0; } if (q.look != null) look = q.look; if (q.inv && !reduce()) { my.classList.add('inv'); setTimeout(() => my.classList.remove('inv'), 900); }
      if (q.bg === 'sea') team = true; if (q.out) foe = null; const maze = id.split('.')[0]; if (q.voice) foe = null; else if (w === 'b') foe = q.m || foe || (id.endsWith('.scout') ? null : [(TEXT[maze].host || [''])[0], 3]); else if (w === 'c' && !two) foe = ['absorber', 1]; else if (q.m) foe = q.m;   // 말하는 이가 이미 서 있으면 그대로
      if (q.down != null) down = q.down === 1 ? 'f' : q.down; else if (two !== 7 && (w === 'f' || (q.f && q.f[0] === 'f'))) down = '';
      who.className = 'dst__who ' + (two ? 'four ' : '') + (!team ? 'solo' : foe && !(foe[0] === 'gemdragon' && DRAGON.includes(place)) ? 'duel' : 'trio'); crew.forEach((k) => put(k, team ? WHO[k][0] : '', k === 'c' ? 1 + grown : full3 ? 3 : 2, k === 'c' ? [2, 1.4, 1.1][grown] : full3 ? 1.1 : 1.25)); const huge = !!foe && foe[0] === 'gemdragon', hid = huge && DRAGON.includes(place); put('foe', !hid && foe && foe[0], foe && foe[1], huge ? 2.9 : 1.7); if (huge && !hid) { const c = cast.foe.e.classList; c.add('huge'); c.toggle('ctl', look === 'ctl'); c.toggle('stone', look === 'stone'); }   // 전설의 용은 뒤에서 모두를 내려다봐요
      const on = w === 'b' || (w === 'c' && !two) ? 'foe' : w || (q.f && q.f[0]) || (q.m ? 'foe' : ''); Object.keys(cast).forEach((k) => { const c = cast[k].e.classList; c.toggle('on', k === on); c.toggle('off', !!on && on !== 'p' && k !== on); c.toggle('dark', k === 'foe' && !!q.m && !q.lit && !w && !look); c.toggle('down', !!down && down.includes(k)); });
    };
    const end = (ok) => { clearInterval(T); clearInterval(G); my.remove(); window.removeEventListener('keydown', key2, true); if (box === my) { box = null; close = null; document.documentElement.classList.remove('dun-tell'); } if (ok) { if (id === 'open' || id.split('.')[1] in BIT) mark(id); done(); } };
    const show = () => { clearInterval(T); T = 0; p.textContent = full; if (asking) { if (!tx.querySelector('.dst__ask')) tx.appendChild(asks(L[i].ask)); } else tx.classList.add('on'); };
    // 마지막 선택: 고른 쪽 줄들을 바로 뒤에 끼워요
    const asks = (l) => { const d = el('div', 'dst__ask'); l.forEach(([t, more, tag]) => { const b = el('button', '', t); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); if (!asking) return; asking = false; picked = tag || ''; d.remove(); L.splice(i + 1, 0, ...more); go(); }); d.appendChild(b); }); return d; };
    let asking = false, fk = '';
    // 얼굴: 사자·개구리는 왼쪽, 원숭이는 오른쪽에서 마주 봐요. 같은 이가 이어 말하면 표정만 바꿔요
    const face = (F) => {
      const cur = box.querySelector('.dst__face'); if (!F) { if (cur) cur.remove(); fk = ''; return; }
      if (F[0] === 'p') { if (fk !== 'p') { if (cur) cur.remove(); box.insertBefore(el('div', 'dst__face dst__face--p ' + id.split('.')[0]), tx); fk = 'p'; } return; }   // 기록: 종이·석판·무전기
      let e = cur; if (fk !== F[0]) { if (cur) cur.remove(); e = el('div', 'dst__face' + (F[0] === 'm' || F[2] ? ' r' : '')); e.style.backgroundImage = `url(${DIR}face-${FACE[F[0]] || F[0]}.webp)`; box.insertBefore(e, tx); fk = F[0]; } e.style.backgroundPosition = F[1] * 100 / 3 + '% 0';
    };
    // 이 장면에 나올 그림을 미리 받아요
    [bg, ...new Set(L.flatMap((q) => Array.isArray(q) ? [faceOf(q[0], '', two)].map((f) => f && DIR + `face-${f}.webp`) : [BG[q.bg], ...[faceOf(q.w, q.nm, two), q.f && faceOf(q.f[0], '', two)].map((f) => f && DIR + `face-${f}.webp`)]).filter(Boolean))].forEach((u) => { new Image().src = u; });
    function go() {
      if (T) { show(); return; } if (asking) return;
      if (++i >= L.length) { end(true); return; }
      const q = Array.isArray(L[i]) ? { w: L[i][0], t: L[i][1], e: L[i][2] } : L[i], w = q.w || ''; if (i) sfx('click');
      if (q.bg) place = q.bg; const b = q.bg ? BG[q.bg] : img == null ? bg : img; if (b !== img) { img = b; pic.classList.toggle('sc', /scene-/.test(b)); pic.classList.toggle('grey', /#g$/.test(b)); pic.style.setProperty('--px', q.bg === 'war' ? '66%' : '50%'); pic.style.backgroundImage = b ? `url(${b})` : 'none'; }
      clearInterval(G); num.textContent = '';
      if (q.n === 'grow' || q.n === 'top') { const Z = q.n === 'top' ? 2048 : 1024; let v = Z === 2048 ? 256 : 2; const put = () => { num.textContent = ''; num.appendChild(tile(v)); }; if (reduce()) v = Z; put(); if (v < Z) G = setInterval(() => { v *= 2; put(); if (v >= Z) clearInterval(G); }, Z === 2048 ? 420 : 190); }
      else (q.n || []).forEach((v, k) => { const t = tile(v); t.style.animationDelay = k * 90 + 'ms'; num.appendChild(t); });
      const fn = faceOf(q.f ? q.f[0] : w, q.nm, two), F = w === 'p' ? ['p'] : !fn ? null : q.f ? [FACE[q.f[0]] ? q.f[0] : fn, q.f[1] || 0] : [FACE[w] ? w : fn, q.e || 0, w === 'b']; face(F); stage(q, w);
      asking = !!q.ask; nm.textContent = q.nm || (w ? WHO[w][1] : ''); nm.hidden = !w; tx.className = 'dst__box dst__box--' + (w || 'x'); full = q.t; p.textContent = '';
      if (reduce()) { show(); return; } let c = 0; T = setInterval(() => { c++; p.textContent = full.slice(0, c); if (c >= full.length) show(); }, 26);
    }
    const key2 = (e) => { if (!document.querySelector('.screen--dungeon.active')) return; if (['Enter', ' ', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); if (!e.repeat && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight')) go(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(true); } };
    close = () => end(false); window.addEventListener('keydown', key2, true); box.addEventListener('click', go); sk.addEventListener('click', (e) => { e.stopPropagation(); sfx('click'); end(true); }); box.focus({ preventScroll: true }); go();
  }
  const stop = () => { if (close) close(); };   // 화면을 떠나면 안 본 걸로 두고 닫아요
  window.DunStory = { play, stop, on: () => !!box, has: (id) => !!lines(id), picked: () => picked, seen, fresh, once, open, host, prize, into, state, TEXT, ORDER, PART };
})();
