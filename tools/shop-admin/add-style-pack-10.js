// 꾸미기 10차 묶음(해적 대모험): 프레임 5 · 카드 배경 5 · 이름 효과 5 를 shopdata.js 에 추가해요. (이미 있는 id 는 건너뛰어서 여러 번 돌려도 안전해요)
// 모양(CSS)은 www/css/app.css 의 '꾸미기 10차 묶음' 에 있어요. pack: 10 을 같이 적어서 상점에서 '10차' 묶음으로 접혀요.
// 사용: node tools/shop-admin/add-style-pack-10.js
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const PACK = {
  frames: [
    { id: 'anchor', name: '닻 사슬', price: 140 }, { id: 'helm', name: '조타륜', price: 170 }, { id: 'coins', name: '금화 더미', price: 180 },
    { id: 'porthole', name: '선창 창문', price: 150 }, { id: 'stretch', name: '쭉쭉 고무', price: 160 }
  ],
  bgs: [
    { id: 'bounty', name: '현상금 수배지', price: 170 }, { id: 'voyage', name: '노을 대항해', price: 180 }, { id: 'tmap', name: '보물 지도', price: 150 },
    { id: 'kraken', name: '심해의 괴물', price: 160 }, { id: 'feast', name: '해적 잔치', price: 120 }
  ],
  nameFx: [
    { id: 'doubloon', name: '금화 반짝', price: 170 }, { id: 'stretchy', name: '쭉 늘어나기', price: 150 }, { id: 'bountyfx', name: '수배지 글씨', price: 130 },
    { id: 'tide', name: '밀물', price: 150 }, { id: 'captain', name: '선장의 기운', price: 180 }
  ]
};
const shop = lib.load(FILE);
let added = 0;
for (const k of Object.keys(PACK)) for (const it of PACK[k]) {
  if (shop[k].some((x) => x.id === it.id)) { console.log(`이미 있어서 건너뜀: ${k} ${it.id}`); continue; }
  shop[k].push(Object.assign({}, it, { pack: 10 }));
  added++;
}
if (added) lib.save(FILE, shop);
console.log(added ? `${added}개를 추가했어요.` : '이미 모두 들어 있어요. 바뀐 게 없어요.');
