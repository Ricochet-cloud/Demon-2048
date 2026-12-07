// 꾸미기 11차 묶음(음식): 프레임 5 · 카드 배경 5 · 이름 효과 5 를 shopdata.js 에 추가해요. (이미 있는 id 는 건너뛰어서 여러 번 돌려도 안전해요)
// 모양(CSS)은 www/css/app.css 의 '꾸미기 11차 묶음' 에 있어요. pack: 11 을 같이 적어서 상점에서 '11차' 묶음으로 접혀요.
// 처음부터 세트로 짝지어 만들었어요(www/js/sets.js 의 치킨·피자 한 판·회전초밥). 이 스크립트를 돌려야 세트도 상점에 보여요.
// 사용: node tools/shop-admin/add-style-pack-11.js
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const PACK = {
  frames: [
    { id: 'gochujang', name: '떡볶이 국물', price: 150 }, { id: 'crispy', name: '바삭 튀김옷', price: 160 }, { id: 'pepperoni', name: '페퍼로니', price: 150 },
    { id: 'gimbap', name: '김밥 한 줄', price: 130 }, { id: 'sushiplate', name: '회전초밥 접시', price: 160 }
  ],
  bgs: [
    { id: 'pocha', name: '포장마차', price: 160 }, { id: 'chicken', name: '치킨 상자', price: 150 }, { id: 'pizza', name: '치즈 피자', price: 160 },
    { id: 'dosirak', name: '소풍 도시락', price: 130 }, { id: 'conveyor', name: '회전초밥 레일', price: 170 }
  ],
  nameFx: [
    { id: 'spicy', name: '매운맛', price: 150 }, { id: 'crunch', name: '바삭바삭', price: 140 }, { id: 'cheesy', name: '쭉 치즈', price: 160 },
    { id: 'sesame', name: '참기름', price: 120 }, { id: 'wasabi', name: '와사비', price: 140 }
  ]
};
const shop = lib.load(FILE);
let added = 0;
for (const k of Object.keys(PACK)) for (const it of PACK[k]) {
  if (shop[k].some((x) => x.id === it.id)) { console.log(`이미 있어서 건너뜀: ${k} ${it.id}`); continue; }
  shop[k].push(Object.assign({}, it, { pack: 11 }));
  added++;
}
if (added) lib.save(FILE, shop);
console.log(added ? `${added}개를 추가했어요.` : '이미 모두 들어 있어요. 바뀐 게 없어요.');
