// 라이벌전 칭호를 shopdata.js 에 넣어요. 라이벌로 찍은 친구와의 주간 점수 승부(rival.js)에서 이긴 주 수로 받는 칭호예요.
// - 골드로는 살 수 없고, 상점 칭호 탭에 "얻는 법 · 라이벌전 N승" 과 지금 승수가 보여요. 승수를 채우면 '받기' 버튼이 생겨요
// - 10승 단계 칭호를 받을 때 숙적 카드 테두리(edges.js 의 nemesis, rvw: 10)도 같이 들어와요
// 사용: node tools/shop-admin/add-rival-titles.js
// 이름이나 승수를 바꾸고 싶으면 아래 LIST 를 고친 뒤 다시 실행하면 돼요 (id 가 같으면 이름·승수만 바뀌고, 이미 받은 사람은 그대로 가지고 있어요)
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const GROUP = '라이벌 칭호';
const LIST = [
  { id: 'rv-1', name: '첫 승리의 맛', rvw: 1 },
  { id: 'rv-3', name: '라이벌 킬러', rvw: 3 },
  { id: 'rv-10', name: '숙적 사냥꾼', rvw: 10 },
  { id: 'rv-25', name: '영원한 맞수', rvw: 25 }
];

const shop = lib.load(FILE);
let added = 0, changed = 0;
for (const p of LIST) {
  if (!p.name || p.name.length > 14) { console.log(`'${p.name}' 칭호 이름은 1~14글자로 적어 주세요.`); process.exit(1); }
  if (shop.titles.some((t) => t.id !== p.id && t.name === p.name)) { console.log(`'${p.name}' 칭호가 이미 있어요. 다른 이름을 적어 주세요.`); process.exit(1); }
  const row = { id: p.id, name: p.name, group: GROUP, how: `라이벌전 ${p.rvw}승`, rvw: p.rvw };
  const i = shop.titles.findIndex((t) => t.id === p.id);
  if (i < 0) { shop.titles.push(row); added++; }
  else if (JSON.stringify(shop.titles[i]) !== JSON.stringify(row)) { shop.titles[i] = row; changed++; }
}
if (!added && !changed) { console.log('이미 들어 있어요. 바뀐 게 없어요.'); process.exit(0); }
lib.save(FILE, shop);
console.log(`라이벌전 칭호: 새로 ${added}개, 바뀜 ${changed}개`);
LIST.forEach((p) => console.log(`  ${String(p.rvw).padStart(3)}승  ${p.name}`));
