// 꾸미기 15차 묶음(추억의 문방구): 프레임 5 · 카드 배경 5 · 이름 효과 5 를 shopdata.js 에 추가해요. (이미 있는 id 는 건너뛰어서 여러 번 돌려도 안전해요)
// 모양(CSS)은 www/css/app.css 의 '꾸미기 15차 묶음' 에 있어요. pack: 15 를 같이 적어서 상점에서 '15차' 묶음으로 접혀요.
// 세트 2벌(뽑기·딱지치기)은 www/js/sets.js 에 있어요. 이 스크립트를 돌려야 세트도 상점에 보여요.
// 사용: node tools/shop-admin/add-style-pack-15.js
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const PACK = {
  frames: [
    { id: 'capsule', name: '뽑기 캡슐', price: 170 }, { id: 'ddakji', name: '접은 딱지', price: 160 }, { id: 'dalgona', name: '달고나', price: 170 },
    { id: 'guseul', name: '유리구슬', price: 180 }, { id: 'yoyo', name: '요요', price: 180 }
  ],
  bgs: [
    { id: 'gacha', name: '뽑기 기계', price: 170 }, { id: 'ddakji', name: '골목 딱지치기', price: 170 }, { id: 'pyeongsang', name: '문방구 앞 평상', price: 180 },
    { id: 'undonghoe', name: '가을 운동회', price: 170 }, { id: 'bangbang', name: '방방', price: 170 }
  ],
  nameFx: [
    { id: 'capsule', name: '캡슐 데굴데굴', price: 150 }, { id: 'ddakji', name: '홀라당', price: 160 }, { id: 'chamjal', name: '참 잘했어요', price: 150 },
    { id: 'pencil', name: '색연필 낙서', price: 150 }, { id: 'paperplane', name: '종이비행기', price: 150 }
  ]
};
const shop = lib.load(FILE);
let added = 0;
for (const k of Object.keys(PACK)) for (const it of PACK[k]) {
  if (shop[k].some((x) => x.id === it.id)) { console.log(`이미 있어서 건너뜀: ${k} ${it.id}`); continue; }
  shop[k].push(Object.assign({}, it, { pack: 15 }));
  added++;
}
if (added) lib.save(FILE, shop);
console.log(added ? `${added}개를 추가했어요.` : '이미 모두 들어 있어요. 바뀐 게 없어요.');
