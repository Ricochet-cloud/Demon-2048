// 꾸미기 8차 묶음(개그): 프레임 5 · 카드 배경 5 · 이름 효과 5 를 shopdata.js 에 추가해요. (이미 있는 id 는 건너뛰어서 여러 번 돌려도 안전해요)
// 모양(CSS)은 www/css/app.css 의 '꾸미기 8차 묶음' 에 있어요.
// 사용: node tools/shop-admin/add-style-pack-8.js
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const PACK = {
  frames: [
    { id: 'memorial', name: '영정사진', price: 200 }, { id: 'wanted', name: '현상수배', price: 180 }, { id: 'bread', name: '식빵 테두리', price: 120 },
    { id: 'heaven', name: '승천', price: 220 }, { id: 'censor', name: '흐림 처리', price: 150 }
  ],
  bgs: [
    { id: 'gukhwa', name: '국화 한 송이', price: 150 }, { id: 'afterlife', name: '저승 출근길', price: 160 }, { id: 'jail', name: '철창', price: 130 },
    { id: 'bsod', name: '블루스크린', price: 140 }, { id: 'ramen', name: '라면 국물', price: 110 }
  ],
  nameFx: [
    { id: 'soul', name: '영혼 이탈', price: 200 }, { id: 'shiver', name: '덜덜', price: 120 }, { id: 'blurry', name: '흐린 눈', price: 150 },
    { id: 'subtitle', name: '예능 자막', price: 170 }, { id: 'heartbeat', name: '두근두근', price: 130 }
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
