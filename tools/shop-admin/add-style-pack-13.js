// 꾸미기 13차 묶음(몬스터 결투장 속성): 결투장 7속성(불·물·풀·번개·빛·어둠·코스믹)마다 프레임 · 카드 배경 · 이름 효과 한 벌, 모두 21개를 shopdata.js 에 추가해요.
// (이미 있는 id 는 건너뛰어서 여러 번 돌려도 안전해요)
// 모양(CSS)은 www/css/app.css 의 '꾸미기 13차 묶음' 에 있어요. pack: 13 을 같이 적어서 상점에서 '13차' 묶음으로 접혀요.
// 같은 속성 셋을 다 입으면 세트(www/js/sets.js '○ 속성 투사' 7벌)가 돼요. 이 스크립트를 돌려야 세트도 상점에 보여요.
// 사용: node tools/shop-admin/add-style-pack-13.js
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');
const T = [['fire', '불'], ['water', '물'], ['grass', '풀'], ['elec', '번개'], ['light', '빛'], ['dark', '어둠'], ['cosmic', '코스믹']];
const big = (t) => (t === 'cosmic' ? 2 : t === 'light' || t === 'dark' ? 1 : 0);   // 코스믹 > 빛·어둠 > 나머지
const BG = { fire: '불꽃 결투장', water: '물결 결투장', grass: '숲 결투장', elec: '번개 결투장', light: '빛의 결투장', dark: '어둠의 결투장', cosmic: '코스믹 결투장' };
const PACK = {
  frames: T.map(([t, n]) => ({ id: 'ar' + t, name: `${n} 문장`, price: [170, 190, 230][big(t)] })),
  bgs: T.map(([t]) => ({ id: 'ar' + t, name: BG[t], price: big(t) === 2 ? 220 : 160 })),
  nameFx: T.map(([t, n]) => ({ id: 'ar' + t, name: t === 'cosmic' ? '코스믹 기술' : `${n}의 기술`, price: big(t) === 2 ? 200 : 150 }))
};
const shop = lib.load(FILE);
let added = 0;
for (const k of Object.keys(PACK)) for (const it of PACK[k]) {
  if (shop[k].some((x) => x.id === it.id)) { console.log(`이미 있어서 건너뜀: ${k} ${it.id}`); continue; }
  shop[k].push(Object.assign({}, it, { pack: 13 }));
  added++;
}
if (added) lib.save(FILE, shop);
console.log(added ? `${added}개를 추가했어요.` : '이미 모두 들어 있어요. 바뀐 게 없어요.');
