// 판수(플레이 횟수) 칭호를 shopdata.js 에 넣어요. 실력이 아니라 '끝까지 한 판 수'로 받는 칭호예요.
// - 골드로는 살 수 없고, 상점 칭호 탭에 "얻는 법 · N판 플레이" 와 지금 판수가 보여요. 판수를 채우면 '받기' 버튼이 생겨요
// - 가장 높은 단계 칭호를 받을 때 진흙탕 카드 테두리(edges.js 의 mud)도 같이 들어와요
// 사용: node tools/shop-admin/add-play-titles.js
// 이름이나 판수를 바꾸고 싶으면 아래 LIST 를 고친 뒤 다시 실행하면 돼요 (id 가 같으면 이름·판수만 바뀌고, 이미 받은 사람은 그대로 가지고 있어요)
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const GROUP = '노력 칭호';
const LIST = [
  { id: 'pl-10', name: '일단 해보는 사람', plays: 10 },
  { id: 'pl-50', name: '포기를 모르는 손가락', plays: 50 },
  { id: 'pl-150', name: '노력의 천재', plays: 150 },
  { id: 'pl-400', name: '근성 하나로 버팀', plays: 400 },
  { id: 'pl-1000', name: '진흙탕에서 올라온 자', plays: 1000 }
];

const shop = lib.load(FILE);
let added = 0, changed = 0;
for (const p of LIST) {
  if (!p.name || p.name.length > 14) { console.log(`'${p.name}' 칭호 이름은 1~14글자로 적어 주세요.`); process.exit(1); }
  if (shop.titles.some((t) => t.id !== p.id && t.name === p.name)) { console.log(`'${p.name}' 칭호가 이미 있어요. 다른 이름을 적어 주세요.`); process.exit(1); }
  const row = { id: p.id, name: p.name, group: GROUP, how: `${p.plays}판 플레이`, plays: p.plays };
  const i = shop.titles.findIndex((t) => t.id === p.id);
  if (i < 0) { shop.titles.push(row); added++; }
  else if (JSON.stringify(shop.titles[i]) !== JSON.stringify(row)) { shop.titles[i] = row; changed++; }
}
if (!added && !changed) { console.log('이미 들어 있어요. 바뀐 게 없어요.'); process.exit(0); }
lib.save(FILE, shop);
console.log(`판수 칭호: 새로 ${added}개, 바뀜 ${changed}개`);
LIST.forEach((p) => console.log(`  ${String(p.plays).padStart(4)}판  ${p.name}`));
