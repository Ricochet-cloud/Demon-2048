// 카드 테두리 — 프로필 줄 전체를 감싸는 테두리 (듀얼 포인트로 사는 듀얼 상점 전용 꾸미기)
// - 산 것은 내 문서의 owned 에 'ed:<id>', 지금 쓰는 것은 'eq:<id>' 표시 하나로 남겨요 (보안 규칙을 바꾸지 않아도 돼요)
// - tnw 가 있는 테두리는 토너먼트 우승 횟수를 채우면 무료로 받아요 (5·10·15회)
// - plays 가 있는 테두리는 그 판수를 채우면 무료로 받아요 (판수 칭호 최고 단계를 받을 때도 같이 들어와요)
// - cafe 가 있는 테두리는 커피바 단골 도장 수를 채우면 무료로 받아요 (cafe.js 가 등급이 오를 때 바로 넣어 줘요)
// - rvw 가 있는 테두리는 라이벌전(주간)에서 이긴 주 수를 채우면 무료로 받아요 (rival.js, 라이벌전 칭호 단계를 받을 때도 같이 들어와요)
// - 모양은 css/app.css 의 .edge-<id> 가 정해요. 새로 추가하려면 여기 목록과 CSS 를 같이 늘리면 돼요
(() => {
  'use strict';
  const LIST = [
    { id: 'steel', name: '강철 검', price: 150, desc: '은빛 칼날이 스치고 지나가요' },
    { id: 'thorn', name: '가시덤불', price: 200, desc: '붉고 푸른 가시가 둘러싸요' },
    { id: 'ice', name: '서리', price: 250, desc: '차갑게 반짝이며 돌아요' },
    { id: 'flame', name: '불꽃', price: 300, desc: '활활 타올라요' },
    { id: 'thunder', name: '번개', price: 350, desc: '번쩍번쩍 튀어요' },
    { id: 'crown', name: '왕관', price: 450, desc: '금빛 테두리에 보석이 박혀요' },
    { id: 'shadow', name: '그림자', price: 500, desc: '보랏빛 어둠이 휘감아요' },
    { id: 'rainbow', name: '무지개', price: 600, desc: '일곱 빛깔로 돌아요' },
    { id: 'tape', name: '다꾸 테이프', price: 150, desc: '마스킹테이프로 붙여 둔 것 같아요' },
    { id: 'sakura', name: '벚꽃', price: 200, desc: '분홍빛이 흐르고 꽃잎이 살랑거려요' },
    { id: 'candy', name: '사탕 지팡이', price: 200, desc: '빨강·하양 줄무늬가 굴러가요' },
    { id: 'night', name: '밤하늘', price: 250, desc: '별이 반짝이고 달이 떠 있어요' },
    { id: 'paw', name: '고양이 발자국', price: 250, desc: '고양이 귀가 쫑긋, 발자국이 걸어가요' },
    { id: 'cafe', name: '커피바', price: 250, desc: '원두 알갱이와 컵 자국이 남아 있어요' },
    { id: 'pixel', name: '픽셀 게임', price: 300, desc: '옛날 게임기 화면에 하트 세 개' },
    { id: 'sea', name: '바다', price: 300, desc: '아래로 파도가 넘실, 거품이 뽀글' },
    { id: 'neon', name: '네온사인', price: 350, desc: '분홍 네온이 가끔 지직거려요' },
    { id: 'tiles', name: '2048 타일', price: 400, desc: '타일이 줄지어 흘러가요' },
    { id: 'receipt', name: '영수증', price: 150, desc: '뜯어낸 영수증에 바코드, 스캐너 빛이 삑' },
    { id: 'ants', name: '개미 행렬', price: 200, desc: '개미들이 줄지어 위아래로 행진해요' },
    { id: 'melon', name: '수박', price: 200, desc: '빨간 속에 까만 씨, 수박 한 조각이 살랑' },
    { id: 'donut', name: '도넛', price: 250, desc: '분홍 글레이즈에 스프링클, 주르륵 흘러요' },
    { id: 'rail', name: '기찻길', price: 300, desc: '레일 위로 작은 기차가 칙칙폭폭 지나가요' },
    // 4차 크리스마스 (12/20)
    { id: 'ginger', name: '진저브레드', price: 250, desc: '생강쿠키 둘레에 흰 아이싱이 물결치고, 진저맨이 손을 흔들어요' },
    { id: 'chimney', name: '굴뚝에 낀 산타', price: 300, desc: '눈 덮인 지붕 굴뚝에 산타가 거꾸로 끼어 다리만 버둥버둥' },
    { id: 'nutcracker', name: '호두까기 병정', price: 300, desc: '빨간 제복 병정 인형들이 북을 메고 뚜벅뚜벅 행진해요' },
    { id: 'truechamp', name: '진정한 챔피언', price: 0, gift: true, desc: '진짜 1위에게 관리자가 직접 주는 챔피언 벨트예요' },   // gift: 관리자 화면에서만 줘요 (사기·받기 없음)
    { id: 'champ', name: '챔피언', price: 0, champ: true, desc: '지난 시즌 듀얼 1위가 받아요. 한 번 받으면 계속 가질 수 있어요' },
    { id: 'trophy', name: '우승 트로피', price: 0, tourney: true, desc: '토너먼트에서 우승한 사람만 받을 수 있어요' },
    { id: 'mud', name: '진흙탕', price: 0, plays: 1000, desc: '진흙탕을 기어 올라온 사람의 테두리. 1000판을 끝까지 한 사람만 받아요' },   // plays: 판수 칭호 최고 단계와 같은 판수
    // tnw: 토너먼트 우승 횟수 (AppTourney.myWins). 채우면 듀얼 상점에서 무료로 받아요. 단계가 오를수록 더 미쳐가요
    { id: 'daze', name: '어질어질', price: 0, tnw: 5, desc: '토너먼트 5회 우승. 눈앞이 살짝 빙글빙글 돌기 시작해요' },
    { id: 'trip', name: '환각', price: 0, tnw: 10, desc: '토너먼트 10회 우승. 무지개가 녹아 흘러내리고 뭔가 쳐다봐요' },
    { id: 'frenzy', name: '광란', price: 0, tnw: 15, desc: '토너먼트 15회 우승. 완전히 미쳐 버린 사람의 테두리' },
    // rvw: 라이벌전(주간) 이긴 주 수. 채우면 듀얼 상점에서 무료로 받아요 (라이벌전 칭호 10승 단계를 받을 때도 같이 들어와요)
    { id: 'nemesis', name: '숙적', price: 0, rvw: 10, desc: '라이벌전 10승. 금빛과 붉은빛이 한가운데서 맞부딪혀요' },
    // cafe: 커피바 단골 도장 수. '전설의 단골'(200개)이 되면 커피바에서 바로 받고, 듀얼 상점에서도 받을 수 있어요
    { id: 'crema', name: '골든 크레마', price: 0, cafe: 200, desc: '전설의 단골. 진한 에스프레소 위로 금빛 크레마가 흐르고, 월계수 원두 문장이 빛나요' }
  ];
  const byId = (id) => LIST.find((e) => e.id === id);
  const owns = (owned, id) => (owned || []).includes('ed:' + id);
  // 판매하지 않는 특별 테두리 (챔피언·우승·판수·토너먼트 우승 횟수·관리자 지급) — 듀얼 상점에서 따로 모아 보여요
  const special = (e) => !!(e && (e.champ || e.tourney || e.plays || e.tnw || e.rvw || e.cafe || e.gift));
  // 지금 쓰고 있는 테두리 id (가지고 있지 않으면 쓰지 않은 것으로 봐요)
  // 챔피언 테두리는 한 번 받으면 계속 보여요 (11월 시즌에 두 명이 받은 것도 그대로 둬요. 진짜 1위는 '진정한 챔피언'을 따로 받아요)
  function of(owned) {
    for (const x of owned || []) {
      const m = /^eq:([a-z0-9]{1,12})$/.exec(String(x));
      if (m && byId(m[1]) && owns(owned, m[1])) return m[1];
    }
    return '';
  }
  window.AppEdges = { LIST, byId, owns, of, special, cls: (owned) => (of(owned) ? ' edge-' + of(owned) : '') };
})();
