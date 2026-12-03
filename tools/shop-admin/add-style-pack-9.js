// 꾸미기 9차 묶음(겨울·연말): 프레임 5 · 카드 배경 5 · 이름 효과 5 를 shopdata.js 에 추가해요. (이미 있는 id 는 건너뛰어서 여러 번 돌려도 안전해요)
// 모양(CSS)은 www/css/app.css 의 '꾸미기 9차 묶음' 에 있어요. pack: 9 를 같이 적어서 상점에서 '9차' 묶음으로 접혀요.
// 사용: node tools/shop-admin/add-style-pack-9.js
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const PACK = {
  frames: [
    { id: 'knit', name: '니트', price: 130 }, { id: 'icicle', name: '고드름', price: 160 }, { id: 'wreath', name: '리스', price: 170 },
    { id: 'ribbon', name: '선물 리본', price: 150 }, { id: 'snowcap', name: '눈 쌓임', price: 140 }
  ],
  bgs: [
    { id: 'fireplace', name: '벽난로', price: 160 }, { id: 'snowglobe', name: '스노우볼', price: 170 }, { id: 'bungeo', name: '붕어빵 노점', price: 120 },
    { id: 'bell', name: '제야의 종', price: 150 }, { id: 'blanket', name: '이불 밖은 위험해', price: 130 }
  ],
  nameFx: [
    { id: 'breath', name: '입김', price: 150 }, { id: 'frozen', name: '꽁꽁', price: 140 }, { id: 'ornament', name: '오너먼트', price: 180 },
    { id: 'yarn', name: '털실', price: 120 }, { id: 'countdown', name: '카운트다운', price: 170 }
  ]
};
const shop = lib.load(FILE);
let added = 0;
for (const k of Object.keys(PACK)) for (const it of PACK[k]) {
  if (shop[k].some((x) => x.id === it.id)) continue;
  shop[k].push(Object.assign({}, it, { pack: 9 }));
  added++;
}
if (added) lib.save(FILE, shop);
console.log(added ? `${added}개를 추가했어요.` : '이미 모두 들어 있어요. 바뀐 게 없어요.');
