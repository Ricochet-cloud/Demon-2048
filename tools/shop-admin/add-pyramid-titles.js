// 무한의 피라미드 칭호·프로필 사진·50층 세트(프레임·배경·이름)를 shopdata.js 에 넣어요. 골드로는 살 수 없고, 그 층을 처음 깰 때 자동으로 들어와요 (pyramid.js REWARDS → gold.js pyramidClear)
// - 프로필 사진은 images/avatars/<id>.webp (패치에 들어 있어요). 상점엔 안 보이고(off), 받은 사람만 프로필에서 골라요
// - 상점 칭호 탭에는 "얻는 법 · 무한의 피라미드 N층" 으로 보여요. 피라미드가 공개되기 전(app.js PYR_PUBLIC=false)에는 관리자와 이미 받은 사람에게만 보여요
// 사용: node tools/shop-admin/add-pyramid-titles.js
// 이름을 바꾸고 싶으면 아래 LIST 를 고친 뒤 다시 실행하면 돼요 (id 가 같으면 이름만 바뀌고, 이미 받은 사람은 그대로 가지고 있어요)
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const GROUP = '피라미드 칭호';
const LIST = [
  { id: 'pyr-30', name: '사막의 탐험가', pyr: 30 },
  { id: 'pyr-50', name: '피라미드의 주인', pyr: 50 },
  { id: 'pyr-100', name: '하늘 계단의 왕', pyr: 100 },   // 하늘 계단 (51층~)
  { id: 'pyr-200', name: '별을 걷는 자', pyr: 200 },
  { id: 'pyr-star', name: '완벽한 탐험가', pyr: 50, how: '피라미드 1~50층 모두 ★3' }   // 층 별점 150개 (pyramid.js STAR_TIERS)
];
const AVATARS = [
  { id: 'pyr-mocha', name: '탐험가 모카', pyr: 40 }
];
// 50층 세트 '파라오의 후계자' (js/sets.js pharaoh). 모양은 css/app.css .fr-pharaoh / .bg-pharaohroom / .nm-goldsand
const SET = [
  { sec: 'frames', what: '프레임', id: 'pharaoh', name: '파라오의 두건', pyr: 50 },
  { sec: 'bgs', what: '카드 배경', id: 'pharaohroom', name: '파라오의 왕실', pyr: 50 },
  { sec: 'nameFx', what: '이름 꾸미기', id: 'goldsand', name: '황금 모래', pyr: 50 }
];

const shop = lib.load(FILE);
let added = 0, changed = 0;
for (const p of LIST) {
  if (!p.name || p.name.length > 14) { console.log(`'${p.name}' 칭호 이름은 1~14글자로 적어 주세요.`); process.exit(1); }
  if (shop.titles.some((t) => t.id !== p.id && t.name === p.name)) { console.log(`'${p.name}' 칭호가 이미 있어요. 다른 이름을 적어 주세요.`); process.exit(1); }
  const row = { id: p.id, name: p.name, group: GROUP, how: p.how || `무한의 피라미드 ${p.pyr}층`, pyr: p.pyr };
  const i = shop.titles.findIndex((t) => t.id === p.id);
  if (i < 0) { shop.titles.push(row); added++; }
  else if (JSON.stringify(shop.titles[i]) !== JSON.stringify(row)) { shop.titles[i] = row; changed++; }
}
for (const a of AVATARS) {
  const row = { id: a.id, name: a.name, price: 1, off: true, pyr: a.pyr };   // price 가 있어야 잠기고, off 라 상점엔 안 나와요
  const i = shop.avatars.findIndex((x) => x.id === a.id);
  if (i < 0) { shop.avatars.push(row); added++; }
  else if (JSON.stringify(shop.avatars[i]) !== JSON.stringify(row)) { shop.avatars[i] = row; changed++; }
}
for (const a of SET) {
  const row = { id: a.id, name: a.name, price: 1, off: true, pyr: a.pyr };   // 상점엔 안 나오고, 50층을 깨면 들어와요
  const i = shop[a.sec].findIndex((x) => x.id === a.id);
  if (i < 0) { shop[a.sec].push(row); added++; }
  else if (JSON.stringify(shop[a.sec][i]) !== JSON.stringify(row)) { shop[a.sec][i] = row; changed++; }
}
if (!added && !changed) { console.log('이미 들어 있어요. 바뀐 게 없어요.'); process.exit(0); }
lib.save(FILE, shop);
console.log(`피라미드 칭호·프로필 사진: 새로 ${added}개, 바뀜 ${changed}개`);
LIST.forEach((p) => console.log(`  ${p.how || String(p.pyr).padStart(3) + '층'}  칭호 ${p.name}`));
AVATARS.forEach((p) => console.log(`  ${String(p.pyr).padStart(3)}층  프로필 사진 ${p.name}`));
SET.forEach((p) => console.log(`  ${String(p.pyr).padStart(3)}층  ${p.what} ${p.name}`));
