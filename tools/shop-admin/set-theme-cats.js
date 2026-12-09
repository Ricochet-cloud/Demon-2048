// 타일 테마 분류를 자세히 나눠서 shopdata.js 에 적어요 (theme.cat + 칩 순서 themeCats).
// 사용: node tools/shop-admin/set-theme-cats.js
// - 앞으로 분류는 shopdata.js 한 곳에만 있어요. 앱 칩(상점 테마 탭·프로필 타일 탭·도감)도 여기서 읽어요.
// - 새 분류를 만들거나 이름·순서를 바꾸는 건 관리 프로그램(npm run admin)에서 하면 돼요:
//     타일 테마 올릴 때 '분류' 칸 → 목록에서 고르거나 '+ 새 분류 직접 쓰기'
//     관리 탭 > 타일 테마 → 줄마다 분류 바꾸기, 위쪽 '분류 순서·이름' 카드에서 순서·이름 바꾸기
// - 아래 LIST 에 없는 테마는 지금 분류 그대로 둬요. 다시 실행해도 같은 결과예요.
const path = require('path');
const lib = require('./lib');
const FILE = path.join(__dirname, '..', '..', 'www', 'js', 'shopdata.js');

// 칩 순서대로 (기본은 늘 맨 끝)
const LIST = {
  '귀멸': 'default corps school items',
  '소년 만화': 'onpicee narutovivlan hunters jutchu ironsulsa baku attacktitan',
  '애니': 'jevri conan ikari inuyasha digimonster',
  '코믹·추억': 'zzangguvi zzanggufr blackgomu gyegueb',
  '히어로': 'marvel powerranger kamenrider kamenrider2',
  '게임': 'pokemin lolol kerby rythmheaven brawl',
  '음악': 'aimyon yoasobi sultan stellive',
  '일본 문화': 'hwatu yokai japan ninja irezumi animals hanja',
  '일본 음식': 'food wagashi ramen',
  '기본': 'plain'
};

const shop = lib.load(FILE);
const log = [];
Object.keys(LIST).forEach((cat) => LIST[cat].split(' ').forEach((id) => {
  const t = shop.themes.find((x) => x.id === id);
  if (!t || t.cat === cat) return;
  log.push(`${t.name} (${id}): ${t.cat || '-'} → ${cat}`);
  t.cat = cat;
}));
shop.themeCats = Object.keys(LIST).concat(shop.themeCats || []);   // 관리 프로그램에서 만든 분류가 있으면 뒤에 이어 붙여요
lib.save(FILE, shop);   // 저장할 때 쓰는 테마가 없는 분류는 빠지고, 겹친 건 하나로 정리돼요

console.log(log.length ? log.join('\n') : '바뀐 테마 없음');
console.log('\n분류 순서: ' + shop.themeCats.join(' · '));
console.log('shopdata.js 저장했어요. 변경된 www/js/shopdata.js 도 같이 커밋하세요.');
