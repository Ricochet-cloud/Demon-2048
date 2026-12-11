// 꾸미기 12차 묶음(웃긴 꾸미기): 프레임 5 · 카드 배경 5 · 이름 효과 5 를 shopdata.js 에 추가해요. (이미 있는 id 는 건너뛰어서 여러 번 돌려도 안전해요)
// 모양(CSS)은 www/css/app.css 의 '꾸미기 12차 묶음' 에 있어요. pack: 12 를 같이 적어서 상점에서 '12차' 묶음으로 접혀요.
// 세트 2벌(압살·방송 불가)은 www/js/sets.js 에 있어요. 이 스크립트를 돌려야 세트도 상점에 보여요.
// 모자이크 프레임은 사진을 작은 칸으로 다시 그리는 코드가 app.js avatarEl 에 있어요 (CSS만으로는 안 돼서).
// 사용: node tools/shop-admin/add-style-pack-12.js
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const PACK = {
  frames: [
    { id: 'mosaic', name: '모자이크 처리', price: 170 }, { id: 'crush', name: '압살 도장', price: 200 }, { id: 'mustache', name: '콧수염 신사', price: 140 },
    { id: 'shades', name: '썬글 장착', price: 160 }, { id: 'egg', name: '날계란 철퍽', price: 130 }
  ],
  bgs: [
    { id: 'crush', name: '압살 현장', price: 180 }, { id: 'tvtest', name: '방송 사고', price: 170 }, { id: 'banana', name: '바나나 껍질 주의', price: 140 },
    { id: 'duck', name: '고무 오리 목욕', price: 150 }, { id: 'lolchat', name: 'ㅋㅋㅋ 단톡방', price: 130 }
  ],
  nameFx: [
    { id: 'crush', name: '압살', price: 180 }, { id: 'bleep', name: '삐— 처리', price: 150 }, { id: 'lol', name: 'ㅋㅋㅋ', price: 130 },
    { id: 'tipsy', name: '알딸딸', price: 140 }, { id: 'gungseo', name: '궁서체', price: 150 }
  ]
};
const shop = lib.load(FILE);
let added = 0;
for (const k of Object.keys(PACK)) for (const it of PACK[k]) {
  if (shop[k].some((x) => x.id === it.id)) { console.log(`이미 있어서 건너뜀: ${k} ${it.id}`); continue; }
  shop[k].push(Object.assign({}, it, { pack: 12 }));
  added++;
}
if (added) lib.save(FILE, shop);
console.log(added ? `${added}개를 추가했어요.` : '이미 모두 들어 있어요. 바뀐 게 없어요.');
