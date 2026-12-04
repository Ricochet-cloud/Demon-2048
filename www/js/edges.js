// 카드 테두리 — 프로필 줄 전체를 감싸는 테두리 (듀얼 포인트로 사는 듀얼 상점 전용 꾸미기)
// - 산 것은 내 문서의 owned 에 'ed:<id>', 지금 쓰는 것은 'eq:<id>' 표시 하나로 남겨요 (보안 규칙을 바꾸지 않아도 돼요)
// - plays 가 있는 테두리는 그 판수를 채우면 무료로 받아요 (판수 칭호 최고 단계를 받을 때도 같이 들어와요)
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
    { id: 'champ', name: '챔피언', price: 0, champ: true, desc: '지난 시즌 듀얼 1위 한 명만 받아요. 새 1위가 정해지면 그 사람에게 넘어가요' },
    { id: 'trophy', name: '우승 트로피', price: 0, tourney: true, desc: '토너먼트에서 우승한 사람만 받을 수 있어요' },
    { id: 'mud', name: '진흙탕', price: 0, plays: 1000, desc: '진흙탕을 기어 올라온 사람의 테두리. 1000판을 끝까지 한 사람만 받아요' }   // plays: 판수 칭호 최고 단계와 같은 판수
  ];
  const byId = (id) => LIST.find((e) => e.id === id);
  const owns = (owned, id) => (owned || []).includes('ed:' + id);
  // 챔피언 테두리는 "확정된 지난 시즌 듀얼 1위" 한 명에게만 보여요 (duel.js 가 확정되면 setChamp 로 알려줘요)
  // - null: 아직 몰라요(그대로 보여요) · '': 1위 없음 · 그 밖: 1위 uid
  let champ = null;
  // 지금 쓰고 있는 테두리 id (가지고 있지 않으면 쓰지 않은 것으로 봐요). uid 를 주면 1위가 아닌 사람의 챔피언 테두리는 빼요
  function of(owned, uid) {
    for (const x of owned || []) {
      const m = /^eq:([a-z0-9]{1,12})$/.exec(String(x));
      if (!m || !byId(m[1]) || !owns(owned, m[1])) continue;
      if (m[1] === 'champ' && champ !== null && uid && uid !== champ) continue;
      return m[1];
    }
    return '';
  }
  function setChamp(uid) {
    const v = uid == null ? null : String(uid);
    if (v === champ) return false;
    champ = v; return true;
  }
  window.AppEdges = { LIST, byId, owns, of, setChamp, champ: () => champ, cls: (owned, uid) => (of(owned, uid) ? ' edge-' + of(owned, uid) : '') };
})();
