// 새해 종 만들기에 점수를 보탠 친구가 받는 칭호 '제야의 종지기'를 shopdata.js 에 넣어요. 골드로는 살 수 없어요 (newyear-bell.js → gold.js claimBell)
// 사용: node tools/shop-admin/add-newyear-bell-title.js
//       node tools/shop-admin/add-newyear-bell-title.js "새 이름"   (이름만 바꾸기. 이미 받은 사람은 그대로 가지고 있어요)
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const ID = 'ny-bell';

const name = String(process.argv[2] || '제야의 종지기').trim();
if (!name || [...name].length > 14) { console.log('칭호 이름은 1~14글자로 적어 주세요.'); process.exit(1); }
const shop = lib.load(FILE);
if (shop.titles.some((t) => t.id !== ID && t.name === name)) { console.log(`'${name}' 칭호가 이미 있어요. 다른 이름을 적어 주세요.`); process.exit(1); }
const row = { id: ID, name, group: '새해 칭호', how: '2026년 마지막 날 새해 종 만들기에 점수 보태기' };
const i = shop.titles.findIndex((t) => t.id === ID);
if (i >= 0 && JSON.stringify(shop.titles[i]) === JSON.stringify(row)) { console.log('이미 들어 있어요. 바뀐 게 없어요.'); process.exit(0); }
if (i < 0) shop.titles.push(row); else shop.titles[i] = row;
lib.save(FILE, shop);
console.log(`칭호 '${name}' ${i < 0 ? '넣었어요' : '이름을 바꿨어요'} (${row.how})`);
