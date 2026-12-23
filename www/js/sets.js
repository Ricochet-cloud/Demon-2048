// 꾸미기 세트 — 이미 파는 프레임 · 카드 배경 · 이름 꾸미기 중 컨셉이 맞는 셋을 한 벌로 묶어요 (12/7)
// - 물건은 shopdata.js 에 있는 걸 그대로 쓰고, 여기엔 '어떤 셋이 한 세트인지'만 적어요 (shopdata 는 안 건드려요)
// - 셋을 다 입으면(장착하면) 카드 오른쪽 위에 세트 문양이 붙고, 세트마다 전용 효과가 카드 위에 겹쳐 보여요
// - 효과 모양은 css/sets.css 의 .setfx--<세트 id>. 동작 줄이기·간략 모드에선 문양만 남고 효과는 멈춘 모습이에요
// - 세트를 더하려면 아래 LIST 에 한 줄 + sets.css 에 효과 한 묶음 (n 은 효과에 쓰는 작은 조각 수)
(() => {
  const LIST = [
    { id: 'pirate', name: '해적 대모험', em: '🏴‍☠️', frame: 'porthole', bg: 'voyage', fx: 'captain', n: 3, fxName: '금화가 데굴데굴 굴러가요' },
    { id: 'afterlife', name: '저승 출근', em: '👻', frame: 'memorial', bg: 'afterlife', fx: 'soul', n: 2, fxName: '영혼이 둥실 떠올라요' },
    { id: 'wanted', name: '현상수배', em: '🚨', frame: 'wanted', bg: 'jail', fx: 'shiver', n: 2, fxName: '경광등 빛이 스쳐요' },
    { id: 'blanket', name: '이불 밖은 위험해', em: '🧶', frame: 'knit', bg: 'blanket', fx: 'yarn', n: 3, fxName: '따뜻해서 졸려요 zZ' },
    { id: 'newyear', name: '제야의 종', em: '🔔', frame: 'wreath', bg: 'bell', fx: 'countdown', n: 2, fxName: '종소리가 동그랗게 퍼져요' },
    { id: 'snow', name: '눈의 나라', em: '❄️', frame: 'snowcap', bg: 'snowglobe', fx: 'frozen', n: 5, fxName: '눈송이가 천천히 내려요' },
    { id: 'flame', name: '불꽃', em: '🔥', frame: 'flame', bg: 'flame', fx: 'flame', n: 5, fxName: '불씨가 톡톡 올라와요' },
    { id: 'water', name: '물결', em: '💧', frame: 'wave', bg: 'water', fx: 'water', n: 3, fxName: '물방울이 떨어져 파문이 번져요' },
    { id: 'thunder', name: '번개', em: '⚡', frame: 'thunder', bg: 'thunder', fx: 'thunder', n: 2, fxName: '가끔 번쩍!' },
    { id: 'sun', name: '해돋이', em: '☀️', frame: 'sun', bg: 'sun', fx: 'sun', n: 1, fxName: '햇살이 카드를 쓱 훑고 지나가요' },
    { id: 'moon', name: '달밤', em: '🌙', frame: 'moon', bg: 'moon', fx: 'moon', n: 5, fxName: '별이 하나둘 깜빡여요' },
    { id: 'sakura', name: '벚꽃', em: '🌸', frame: 'sakura', bg: 'sakura', fx: 'sakura', n: 5, fxName: '꽃잎이 흩날려요' },
    { id: 'aurora', name: '극광', em: '🌌', frame: 'aurora', bg: 'polar', fx: 'boreal', n: 2, fxName: '오로라 띠가 일렁여요' },
    { id: 'lava', name: '용암', em: '🌋', frame: 'molten', bg: 'lava', fx: 'magma', n: 4, fxName: '바닥이 뜨겁게 끓어요' },
    { id: 'galaxy', name: '은하 여행', em: '🌠', frame: 'nebula', bg: 'galaxy', fx: 'twinkle', n: 2, fxName: '별똥별이 스쳐 가요' },
    { id: 'arcade', name: '오락실', em: '👾', frame: 'pixel', bg: 'arcade', fx: 'retro3d', n: 2, fxName: "'1UP' 이 톡 튀어나와요" },
    { id: 'glitch', name: '버그 남', em: '🐞', frame: 'glitch', bg: 'bsod', fx: 'glitchfx', n: 3, fxName: '가끔 지지직 어긋나요' },
    { id: 'candy', name: '솜사탕', em: '🍭', frame: 'candy', bg: 'cotton', fx: 'candy', n: 2, fxName: '몽글몽글 구름이 지나가요' },
    { id: 'latte', name: '커피바 단골', em: '☕', frame: 'choco', bg: 'latte', fx: 'cream', n: 3, fxName: '커피 김이 모락모락' },
    { id: 'neon', name: '네온 시티', em: '🌃', frame: 'neon', bg: 'neon', fx: 'neon', n: 2, fxName: '간판처럼 지직 깜빡여요' },
    // 11차 음식 (12/7): 처음부터 세트로 만든 묶음 — 물건은 add-style-pack-11.js 로 shopdata 에 들어가요
    { id: 'chicken', name: '치킨', em: '🍗', frame: 'crispy', bg: 'chicken', fx: 'crunch', n: 3, fxName: "'바삭!' 소리가 톡톡 튀어요" },
    { id: 'pizza', name: '피자 한 판', em: '🍕', frame: 'pepperoni', bg: 'pizza', fx: 'cheesy', n: 3, fxName: '치즈가 주욱 늘어나요' },
    { id: 'sushi', name: '회전초밥', em: '🍣', frame: 'sushiplate', bg: 'conveyor', fx: 'wasabi', n: 4, fxName: '와사비가 코를 찡~' },
    // 12차 웃긴 꾸미기 (12/11): 물건은 add-style-pack-12.js 로 shopdata 에 들어가요
    { id: 'crush', name: '압살', em: '💥', frame: 'crush', bg: 'crush', fx: 'crush', n: 2, fxName: "'압살승!' 도장이 쾅 찍혀요" },
    { id: 'onair', name: '방송 불가', em: '📺', frame: 'mosaic', bg: 'tvtest', fx: 'bleep', n: 2, fxName: '지지직… 방송 불가!' },
    // 13차 몬스터 결투장 속성 (12/18): 물건은 add-style-pack-13.js 로 shopdata 에 들어가요. 효과는 sets.css .setfx--ar속성
    { id: 'arfire', name: '불 속성 투사', em: '🔥', frame: 'arfire', bg: 'arfire', fx: 'arfire', n: 4, fxName: '불 문장이 떠오르고 불씨가 피어올라요' },
    { id: 'arwater', name: '물 속성 투사', em: '💧', frame: 'arwater', bg: 'arwater', fx: 'arwater', n: 4, fxName: '물 문장이 떠오르고 물방울이 보글보글' },
    { id: 'argrass', name: '풀 속성 투사', em: '🌿', frame: 'argrass', bg: 'argrass', fx: 'argrass', n: 4, fxName: '풀 문장이 떠오르고 잎사귀가 팔랑팔랑' },
    { id: 'arelec', name: '번개 속성 투사', em: '⚡', frame: 'arelec', bg: 'arelec', fx: 'arelec', n: 4, fxName: '번개 문장이 떠오르고 전기가 찌릿' },
    { id: 'arlight', name: '빛 속성 투사', em: '✨', frame: 'arlight', bg: 'arlight', fx: 'arlight', n: 4, fxName: '빛 문장이 떠오르고 빛 조각이 반짝' },
    { id: 'ardark', name: '어둠 속성 투사', em: '🌑', frame: 'ardark', bg: 'ardark', fx: 'ardark', n: 4, fxName: '어둠 문장이 떠오르고 그림자 연기가 스멀스멀' },
    { id: 'arcosmic', name: '코스믹 속성 투사', em: '🌌', frame: 'arcosmic', bg: 'arcosmic', fx: 'arcosmic', n: 4, fxName: '코스믹 문장이 떠오르고 별이 반짝반짝' },
    // 14차 새해 맞이 (12/20): 물건은 add-style-pack-14.js 로 shopdata 에 들어가요
    { id: 'yut', name: '윷놀이', em: '🎲', frame: 'yut', bg: 'yut', fx: 'yut', n: 5, fxName: "윷가락이 휙 던져지고 '모!'" },
    { id: 'redsheep', name: '정미년 양', em: '🐑', frame: 'redsheep', bg: 'redsheep', fx: 'redsheep', n: 3, fxName: '분홍 양이 깡총깡총 지나가요' },
    // 15차 추억의 문방구 (12/23): 물건은 add-style-pack-15.js 로 shopdata 에 들어가요
    { id: 'gacha', name: '뽑기', em: '⭐', frame: 'capsule', bg: 'gacha', fx: 'capsule', n: 7, fxName: '캡슐이 톡 열리며 별이 뿅 나와요' },
    { id: 'ddakji', name: '딱지치기', em: '🎴', frame: 'ddakji', bg: 'ddakji', fx: 'ddakji', n: 4, fxName: "탁! 치면 딱지가 홀라당 '넘어갔다!'" },
    // 무한의 피라미드 50층 보상 (12/9): 상점에서 팔지 않아요(shopdata off). 물건은 tools/shop-admin/add-pyramid-titles.js 로 들어가요
    { id: 'pharaoh', name: '파라오의 후계자', em: '👑', frame: 'pharaoh', bg: 'pharaohroom', fx: 'goldsand', n: 4, fxName: '황금 모래가 흩날리고 태양이 빛나요', pyr: 50 }
  ];
  const S = window.SHOP || {};
  const has = (arr, id) => (arr || []).some((x) => x.id === id);
  // shopdata 에서 물건이 빠지면 그 세트는 조용히 숨겨요
  const list = LIST.filter((s) => has(S.frames, s.frame) && has(S.bgs, s.bg) && has(S.nameFx, s.fx));

  const byId = (id) => list.find((s) => s.id === id) || null;
  // 지금 입은 셋(프레임·배경·이름)이 딱 한 세트면 그 세트
  const match = (frame, bg, fx) => list.find((s) => s.frame === frame && s.bg === bg && s.fx === fx) || null;
  const items = (s) => [
    { kind: 'frame', key: 'frame:', x: S.frames.find((v) => v.id === s.frame) },
    { kind: 'bg', key: 'bg:', x: S.bgs.find((v) => v.id === s.bg) },
    { kind: 'fx', key: 'name:', x: S.nameFx.find((v) => v.id === s.fx) }
  ];

  // 카드(내 카드·순위 줄·입혀 보기)에 세트 문양 + 효과 층을 붙이거나 떼요. set 이 없으면 떼기만 해요
  function deco(host, set) {
    if (!host) return;
    const old = host.querySelector(':scope > .setfx');
    if (old) old.remove();
    host.classList.remove('has-set');
    if (host.dataset.setTip) { host.removeAttribute('title'); delete host.dataset.setTip; }
    if (!set) return;
    host.classList.add('has-set');
    const box = document.createElement('div');
    box.className = 'setfx setfx--' + set.id;
    box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < set.n; i++) box.appendChild(document.createElement('i'));
    const em = document.createElement('b'); em.className = 'setfx__em'; em.textContent = set.em;
    box.appendChild(em);
    host.appendChild(box);
    if (!host.title) { host.title = `${set.name} 세트`; host.dataset.setTip = '1'; }
  }
  // 사람(u: frame·bg·nameFx)으로 바로 붙이기
  const decoUser = (host, u) => deco(host, u ? match(u.frame, u.bg, u.nameFx) : null);

  window.AppSets = { list, byId, match, items, deco, decoUser };
})();
