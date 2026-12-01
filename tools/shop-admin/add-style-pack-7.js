// 프레임·카드 배경 7차 묶음(각 10개)을 shopdata.js 에 추가해요. (이미 있는 id 는 건너뛰어서 여러 번 돌려도 안전해요)
// 사용: node tools/shop-admin/add-style-pack-7.js
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const PACK = {
  frames: [
    { id: 'puff', name: '몽글몽글', price: 110 }, { id: 'velvet', name: '벨벳', price: 120 }, { id: 'dew', name: '이슬', price: 150 },
    { id: 'molten', name: '쇳물', price: 200 }, { id: 'nebula', name: '성운', price: 220 }, { id: 'honey', name: '꿀', price: 140 },
    { id: 'chess', name: '체스판', price: 130 }, { id: 'zipper', name: '지퍼', price: 110 }, { id: 'rune', name: '룬', price: 190 },
    { id: 'sticker', name: '스티커', price: 100 }
  ],
  bgs: [
    { id: 'plaid', name: '타탄 체크', price: 100 }, { id: 'honeycomb', name: '벌집', price: 120 }, { id: 'sunbeam', name: '햇살 숲', price: 110 },
    { id: 'gear', name: '톱니바퀴', price: 130 }, { id: 'tile', name: '욕실 타일', price: 90 }, { id: 'skyline', name: '도시 야경', price: 150 },
    { id: 'mountain', name: '설산', price: 140 }, { id: 'party', name: '파티 폭죽', price: 130 }, { id: 'quilt', name: '퀼트', price: 110 },
    { id: 'arcade', name: '오락실', price: 160 }
  ]
};
const shop = lib.load(FILE);
let added = 0;
for (const k of Object.keys(PACK)) for (const it of PACK[k]) {
  if (shop[k].some((x) => x.id === it.id)) continue;
  shop[k].push(it);
  added++;
}
if (added) lib.save(FILE, shop);
console.log(added ? `${added}개를 추가했어요.` : '이미 모두 들어 있어요. 바뀐 게 없어요.');
