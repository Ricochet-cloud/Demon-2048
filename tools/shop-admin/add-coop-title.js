// 둘이서 한 판 월간 짝꿍 순위 1위 칭호 '환상의 짝꿍'을 shopdata.js 에 넣어요. 골드로는 살 수 없고, 달이 끝난 뒤 1위 짝 두 사람에게 자동으로 들어와요 (coop.js crown → gold.js coopCrown)
// 사용: node tools/shop-admin/add-coop-title.js
//       node tools/shop-admin/add-coop-title.js "새 이름"   (이름만 바꾸기. 이미 받은 사람은 그대로 가지고 있어요)
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const ID = 'coop-best';

const name = String(process.argv[2] || '환상의 짝꿍').trim();
if (!name || [...name].length > 14) { console.log('칭호 이름은 1~14글자로 적어 주세요.'); process.exit(1); }
const shop = lib.load(FILE);
if (shop.titles.some((t) => t.id !== ID && t.name === name)) { console.log(`'${name}' 칭호가 이미 있어요. 다른 이름을 적어 주세요.`); process.exit(1); }
const row = { id: ID, name, group: '둘이서 한 판 칭호', how: '둘이서 한 판 월간 짝꿍 순위 1위' };
const i = shop.titles.findIndex((t) => t.id === ID);
if (i >= 0 && JSON.stringify(shop.titles[i]) === JSON.stringify(row)) { console.log('이미 들어 있어요. 바뀐 게 없어요.'); process.exit(0); }
if (i < 0) shop.titles.push(row); else shop.titles[i] = row;
lib.save(FILE, shop);
console.log(`칭호 '${name}' ${i < 0 ? '넣었어요' : '이름을 바꿨어요'} (${row.how})`);
