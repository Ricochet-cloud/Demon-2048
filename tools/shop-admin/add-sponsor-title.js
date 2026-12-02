// 후원자 전용 칭호를 shopdata.js 에 넣어요. 골드로는 살 수 없고, 상점에는 "얻는 법 · 후원하기" 로 보여요.
// 지급: 관리 프로그램 "선물" 탭에서 받는 사람에 후원자 UID 를 넣고, "선물할 칭호"에서 이 칭호를 골라 저장 → push
// 사용: node tools/shop-admin/add-sponsor-title.js              (기본 이름으로 추가)
//       node tools/shop-admin/add-sponsor-title.js "서버비 요정"  (이름을 바꿔서 추가 / 이미 있으면 이름만 바꿔요)
// 이름을 나중에 바꿔도 id(sp-patron)는 그대로라서, 이미 받은 사람은 계속 가지고 있어요.
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const ID = 'sp-patron';
const NAME = String(process.argv[2] || '명예 후원자').replace(/\s+/g, ' ').trim();
if (!NAME || NAME.length > 14) { console.log('칭호 이름은 1~14글자로 적어 주세요.'); process.exit(1); }

const shop = lib.load(FILE);
if (shop.titles.some((t) => t.id !== ID && t.name === NAME)) { console.log(`'${NAME}' 칭호가 이미 있어요. 다른 이름을 적어 주세요.`); process.exit(1); }
const it = shop.titles.find((t) => t.id === ID);
if (it) {
  if (it.name === NAME && it.sponsor) { console.log('이미 들어 있어요. 바뀐 게 없어요.'); process.exit(0); }
  const old = it.name;
  Object.assign(it, { name: NAME, group: '후원자 칭호', how: '후원하기', sponsor: true });
  delete it.price; delete it.cond;
  lib.save(FILE, shop);
  console.log(`후원자 칭호 이름을 '${old}' → '${NAME}' 로 바꿨어요.`);
} else {
  shop.titles.push({ id: ID, name: NAME, group: '후원자 칭호', how: '후원하기', sponsor: true });
  lib.save(FILE, shop);
  console.log(`후원자 칭호 '${NAME}' 을(를) 추가했어요.`);
}
