// 꾸미기 14차 묶음(새해 맞이): 프레임 5 · 카드 배경 5 · 이름 효과 5 를 shopdata.js 에 추가해요. (이미 있는 id 는 건너뛰어서 여러 번 돌려도 안전해요)
// 모양(CSS)은 www/css/app.css 의 '꾸미기 14차 묶음' 에 있어요. pack: 14 를 같이 적어서 상점에서 '14차' 묶음으로 접혀요.
// 세트 2벌(윷놀이·정미년 양)은 www/js/sets.js 에 있어요. 이 스크립트를 돌려야 세트도 상점에 보여요.
// 크리스마스 카드 테두리 3종(진저브레드·굴뚝에 낀 산타·호두까기 병정)은 듀얼 상점 물건이라 www/js/edges.js 에 바로 들어 있어요 (이 스크립트와 상관없어요).
// 사용: node tools/shop-admin/add-style-pack-14.js
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const PACK = {
  frames: [
    { id: 'bokju', name: '복주머니', price: 160 }, { id: 'sebae', name: '세뱃돈 봉투', price: 170 }, { id: 'yut', name: '윷가락', price: 180 },
    { id: 'saekdong', name: '색동 저고리', price: 170 }, { id: 'redsheep', name: '정미년 붉은 양', price: 200 }
  ],
  bgs: [
    { id: 'kite', name: '한옥 마당 연날리기', price: 170 }, { id: 'sipjang', name: '십장생 병풍', price: 190 }, { id: 'yut', name: '윷놀이 멍석', price: 170 },
    { id: 'magpie', name: '감나무 까치', price: 160 }, { id: 'redsheep', name: '붉은 양 떼 언덕', price: 180 }
  ],
  nameFx: [
    { id: 'brush', name: '붓글씨 휘호', price: 160 }, { id: 'kite', name: '연 꼬리', price: 140 }, { id: 'yut', name: '윷 던지기', price: 160 },
    { id: 'sebae', name: '세뱃돈 팔랑', price: 150 }, { id: 'redsheep', name: '메에~', price: 150 }
  ]
};
const shop = lib.load(FILE);
let added = 0;
for (const k of Object.keys(PACK)) for (const it of PACK[k]) {
  if (shop[k].some((x) => x.id === it.id)) { console.log(`이미 있어서 건너뜀: ${k} ${it.id}`); continue; }
  shop[k].push(Object.assign({}, it, { pack: 14 }));
  added++;
}
if (added) lib.save(FILE, shop);
console.log(added ? `${added}개를 추가했어요.` : '이미 모두 들어 있어요. 바뀐 게 없어요.');
